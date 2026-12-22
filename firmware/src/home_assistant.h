// WiFi and Home Assistant, over MQTT. The wall appears by itself as a light: on and off, brightness, and the patterns
// as its effects and the first colour as its colour. Beside it on the dashboards: the second colour and a speed slider. Changes from the button show up in Home Assistant too. Included once, by main.cpp, after the
// wall's state and the functions that change it. Without src/secrets.h none of this is built.
#pragma once

#if __has_include("secrets.h")
#include "secrets.h"
#include <ArduinoJson.h>
#include <PubSubClient.h>
#include <WiFi.h>

WiFiClient network;
PubSubClient mqtt(network);
const char *const DEMO_NAME = "Demo"; // after the patterns in the effect list
char wallId[20], commandTopic[48], stateTopic[48], aliveTopic[48];
char colourCommand[2][48], colourState[2][48], speedCommand[48];

/** Home Assistant splits a colour into its hue at full strength and a brightness: the largest of r, g and b. */
uint8_t strengthOf(uint32_t rgb) { return max(rgb >> 16, max((rgb >> 8) & 0xFF, rgb & 0xFF)); }

uint32_t scaled(uint32_t rgb, uint8_t from, uint8_t to) {
  if (!from) return to ? (uint32_t)to << 16 | to << 8 | to : 0; // black has no hue: grey
  uint32_t out = 0;
  for (int shift = 16; shift >= 0; shift -= 8) out |= (((rgb >> shift) & 0xFF) * to + from / 2) / from << shift;
  return out;
}

/** A colour picker's state: Home Assistant shows it as a light that is always on. */
void reportColour(uint8_t which) {
  const uint32_t rgb = which ? rgbB : rgbA, full = scaled(rgb, strengthOf(rgb), 255);
  JsonDocument state;
  state["state"] = "ON";
  state["brightness"] = max<uint8_t>(1, strengthOf(rgb));
  state["color_mode"] = "rgb";
  state["color"]["r"] = full >> 16;
  state["color"]["g"] = (full >> 8) & 0xFF;
  state["color"]["b"] = full & 0xFF;
  char text[120];
  const size_t size = serializeJson(state, text);
  mqtt.publish(colourState[which], (const uint8_t *)text, size, true);
}

void homeReport() {
  if (!mqtt.connected()) return;
  JsonDocument state;
  state["state"] = on ? "ON" : "OFF";
  state["brightness"] = level;
  state["effect"] = demo ? DEMO_NAME : PATTERN_NAMES[pattern];
  state["speed"] = speed;
  const uint32_t full = scaled(rgbA, strengthOf(rgbA), 255); // the first colour, as its hue
  state["color_mode"] = "rgb";
  state["color"]["r"] = full >> 16;
  state["color"]["g"] = (full >> 8) & 0xFF;
  state["color"]["b"] = full & 0xFF;
  char text[240];
  const size_t size = serializeJson(state, text);
  mqtt.publish(stateTopic, (const uint8_t *)text, size, true);
  reportColour(0);
  reportColour(1);
}

void homeCommand(char *topic, uint8_t *payload, unsigned int size) {
  const uint32_t now = millis();
  if (strcmp(topic, speedCommand) == 0) {
    char text[12] = {};
    memcpy(text, payload, min<unsigned>(size, sizeof text - 1));
    setSpeed(atoi(text), now);
    return;
  }
  JsonDocument command;
  if (deserializeJson(command, payload, size)) return;
  for (uint8_t which = 0; which < 2; which++)
    if (strcmp(topic, colourCommand[which]) == 0) {
      const uint32_t old = which ? rgbB : rgbA;
      uint32_t hue = scaled(old, strengthOf(old), 255);
      uint8_t strength = strengthOf(old);
      JsonObject c = command["color"];
      if (c["r"].is<int>() && c["g"].is<int>() && c["b"].is<int>())
        hue = (c["r"].as<uint32_t>() & 0xFF) << 16 | (c["g"].as<uint32_t>() & 0xFF) << 8 | (c["b"].as<uint32_t>() & 0xFF);
      if (command["brightness"].is<int>()) strength = constrain(command["brightness"].as<int>(), 1, 255);
      if (c.isNull() && !command["brightness"].is<int>()) homeReport(); // turned off: a colour stays as it was
      else setColour(which, scaled(hue, strengthOf(hue), strength), now);
      return;
    }
  if (command["state"].is<const char *>()) setOn(strcmp(command["state"], "ON") == 0, now);
  if (command["brightness"].is<int>()) setLevel(constrain(command["brightness"].as<int>(), 1, 255), now);
  JsonObject c = command["color"]; // the light's colour is the first colour; it keeps its own strength
  if (c["r"].is<int>() && c["g"].is<int>() && c["b"].is<int>()) {
    const uint32_t hue = (c["r"].as<uint32_t>() & 0xFF) << 16 | (c["g"].as<uint32_t>() & 0xFF) << 8 | (c["b"].as<uint32_t>() & 0xFF);
    setColour(0, scaled(hue, strengthOf(hue), max<uint8_t>(1, strengthOf(rgbA))), now);
  }
  if (command["effect"].is<const char *>()) {
    if (strcmp(command["effect"], DEMO_NAME) == 0) setDemo(true, now);
    for (uint8_t p = 0; p < PATTERN_COUNT; p++)
      if (strcmp(command["effect"], PATTERN_NAMES[p]) == 0) setPattern(p, now);
  }
  homeReport(); // even if nothing changed, so Home Assistant shows what the wall is doing
}

/** Tells Home Assistant what the wall is: MQTT discovery. */
void homeAnnounce() {
  JsonDocument about;
  about["name"] = nullptr; // the device's own name
  about["uniq_id"] = wallId;
  about["obj_id"] = wallId;
  about["schema"] = "json";
  about["cmd_t"] = commandTopic;
  about["stat_t"] = stateTopic;
  about["avty_t"] = aliveTopic;
  about["supported_color_modes"].to<JsonArray>().add("rgb"); // brightness comes with it
  about["effect"] = true;
  JsonArray effects = about["effect_list"].to<JsonArray>();
  for (const char *name : PATTERN_NAMES) effects.add(name);
  effects.add(DEMO_NAME);
  JsonObject device = about["dev"].to<JsonObject>();
  device["ids"].to<JsonArray>().add(wallId);
  device["name"] = "Petal wall";
  device["mdl"] = "Petal wall, Seeed XIAO ESP32-C3";
  device["sw"] = FIRMWARE_VERSION;
  char topic[64], text[1024];
  snprintf(topic, sizeof topic, "homeassistant/light/%s/config", wallId);
  size_t size = serializeJson(about, text);
  mqtt.publish(topic, (const uint8_t *)text, size, true);

  const char *const names[2] = {"First colour", "Second colour"};
  for (uint8_t which = 0; which < 2; which++) {
    JsonDocument picker;
    picker["name"] = names[which];
    char id[32];
    snprintf(id, sizeof id, which ? "%s_second_colour" : "%s_colour_a", wallId); // new id: Home Assistant keeps an
    // entity's first placement, and firmware 0.4.0 kept the second colour off the dashboards
    picker["uniq_id"] = id;
    picker["obj_id"] = id;
    picker["schema"] = "json";
    picker["cmd_t"] = colourCommand[which];
    picker["stat_t"] = colourState[which];
    picker["avty_t"] = aliveTopic;
    if (!which) picker["ent_cat"] = "config"; // the light's own panel has the first colour; the second is a tile
    picker["icon"] = "mdi:palette";
    picker["supported_color_modes"].to<JsonArray>().add("rgb");
    picker["dev"]["ids"].to<JsonArray>().add(wallId);
    snprintf(topic, sizeof topic, "homeassistant/light/%s/config", id);
    size = serializeJson(picker, text);
    mqtt.publish(topic, (const uint8_t *)text, size, true);
  }

  JsonDocument slider;
  slider["name"] = "Speed";
  char id[32];
  snprintf(id, sizeof id, "%s_pattern_speed", wallId); // new id, as for the second colour
  slider["uniq_id"] = id;
  slider["obj_id"] = id;
  slider["cmd_t"] = speedCommand;
  slider["stat_t"] = stateTopic;
  slider["val_tpl"] = "{{ value_json.speed }}";
  slider["avty_t"] = aliveTopic;
  slider["icon"] = "mdi:speedometer";
  slider["min"] = SPEED_MIN;
  slider["max"] = SPEED_MAX;
  slider["step"] = 5;
  slider["unit_of_meas"] = "%";
  slider["mode"] = "slider";
  slider["dev"]["ids"].to<JsonArray>().add(wallId);
  snprintf(topic, sizeof topic, "homeassistant/number/%s/config", id);
  size = serializeJson(slider, text);
  mqtt.publish(topic, (const uint8_t *)text, size, true);

  // Firmware 0.4.0's settings entities, gone: an empty config removes them from Home Assistant.
  snprintf(topic, sizeof topic, "homeassistant/light/%s_colour_b/config", wallId);
  mqtt.publish(topic, "", true);
  snprintf(topic, sizeof topic, "homeassistant/number/%s_speed/config", wallId);
  mqtt.publish(topic, "", true);
}

void homeStart() {
  WiFi.mode(WIFI_STA);
  uint8_t mac[6];
  WiFi.macAddress(mac);
  snprintf(wallId, sizeof wallId, "petal_wall_%02x%02x", mac[4], mac[5]);
  snprintf(commandTopic, sizeof commandTopic, "%s/set", wallId);
  snprintf(stateTopic, sizeof stateTopic, "%s/state", wallId);
  snprintf(aliveTopic, sizeof aliveTopic, "%s/available", wallId);
  for (uint8_t which = 0; which < 2; which++) {
    snprintf(colourCommand[which], sizeof colourCommand[which], "%s/colour_%c/set", wallId, 'a' + which);
    snprintf(colourState[which], sizeof colourState[which], "%s/colour_%c/state", wallId, 'a' + which);
  }
  snprintf(speedCommand, sizeof speedCommand, "%s/speed/set", wallId);
  WiFi.onEvent([](WiFiEvent_t, WiFiEventInfo_t info) { // why the router let go: 15 or 202 wrong password, 201 not found
    static uint8_t last = 0;
    if (info.wifi_sta_disconnected.reason != last) Serial.printf("WiFi: dropped, reason %d\n", last = info.wifi_sta_disconnected.reason);
  }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  WiFi.setHostname(wallId);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(homeCommand);
  mqtt.setBufferSize(1536);
  mqtt.setSocketTimeout(2); // a missing broker pauses the patterns for at most this long
}

void homeLoop(uint32_t now) {
  static bool online = false;
  static uint32_t triedAt = 0, saidAt = 0;
  if (WiFi.status() != WL_CONNECTED) {
    if (online) Serial.println("WiFi lost");
    online = false;
    if (now - saidAt >= 10000) { // 1: network not found, 4: refused (password?), 6: still joining
      saidAt = now;
      Serial.printf("WiFi: not connected to \"%s\" (status %d)\n", WIFI_SSID, WiFi.status());
    }
    return;
  }
  if (!online) { online = true; Serial.printf("WiFi: %s as %s\n", WiFi.localIP().toString().c_str(), wallId); }
  if (!mqtt.connected()) {
    if (now - triedAt < 10000 && triedAt) return;
    triedAt = now;
    if (!mqtt.connect(wallId, MQTT_USER, MQTT_PASSWORD, aliveTopic, 0, true, "offline")) {
      Serial.printf("MQTT: no connection to %s (state %d)\n", MQTT_HOST, mqtt.state());
      return;
    }
    Serial.println("MQTT: connected");
    mqtt.publish(aliveTopic, "online", true);
    homeAnnounce();
    mqtt.subscribe(commandTopic);
    mqtt.subscribe(colourCommand[0]);
    mqtt.subscribe(colourCommand[1]);
    mqtt.subscribe(speedCommand);
    homeReport();
  }
  mqtt.loop();
}

/** Over USB, "w": what the board hears, to find out why it does not join. */
void homeScan() {
  WiFi.disconnect(); // a scan fails while the board is trying to join
  delay(100);
  const int count = WiFi.scanNetworks();
  int strongest = -1000, mine = -1000, channel = 0, near = 0;
  for (int i = 0; i < count; i++) {
    strongest = max(strongest, (int)WiFi.RSSI(i));
    if (WiFi.SSID(i) == WIFI_SSID) { mine = WiFi.RSSI(i); channel = WiFi.channel(i); }
    else if (WiFi.SSID(i).equalsIgnoreCase(WIFI_SSID)) near++;
  }
  Serial.printf("WiFi scan: %d networks, strongest %d dBm. ", count, strongest);
  if (mine > -1000) Serial.printf("Yours: %d dBm, channel %d.\n", mine, channel);
  else Serial.printf("Yours not heard%s.\n", near ? " (one differs only in capitals)" : "");
  WiFi.scanDelete();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

#else
inline void homeScan() {}
inline void homeStart() {}
inline void homeLoop(uint32_t) {}
inline void homeReport() {}
#endif
