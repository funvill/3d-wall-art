// WiFi and Home Assistant, over MQTT. The wall appears by itself as a light: on and off, brightness, and the patterns
// as its effects. Changes from the button show up in Home Assistant too. Included once, by main.cpp, after the
// wall's state and the functions that change it. Without src/secrets.h none of this is built.
#pragma once

#if __has_include("secrets.h")
#include "secrets.h"
#include <ArduinoJson.h>
#include <PubSubClient.h>
#include <WiFi.h>

WiFiClient network;
PubSubClient mqtt(network);
char wallId[20], commandTopic[48], stateTopic[48], aliveTopic[48];

void homeReport() {
  if (!mqtt.connected()) return;
  JsonDocument state;
  state["state"] = on ? "ON" : "OFF";
  state["brightness"] = level;
  state["effect"] = PATTERN_NAMES[pattern];
  char text[160];
  const size_t size = serializeJson(state, text);
  mqtt.publish(stateTopic, (const uint8_t *)text, size, true);
}

void homeCommand(char *, uint8_t *payload, unsigned int size) {
  JsonDocument command;
  if (deserializeJson(command, payload, size)) return;
  const uint32_t now = millis();
  if (command["state"].is<const char *>()) setOn(strcmp(command["state"], "ON") == 0, now);
  if (command["brightness"].is<int>()) setLevel(constrain(command["brightness"].as<int>(), 1, 255), now);
  if (command["effect"].is<const char *>())
    for (uint8_t p = 0; p < PATTERN_COUNT; p++)
      if (strcmp(command["effect"], PATTERN_NAMES[p]) == 0) setPattern(p, now);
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
  about["brightness"] = true;
  about["effect"] = true;
  JsonArray effects = about["effect_list"].to<JsonArray>();
  for (const char *name : PATTERN_NAMES) effects.add(name);
  JsonObject device = about["dev"].to<JsonObject>();
  device["ids"].to<JsonArray>().add(wallId);
  device["name"] = "Petal wall";
  device["mdl"] = "Petal wall, Seeed XIAO ESP32-C3";
  device["sw"] = FIRMWARE_VERSION;
  char topic[64], text[1024];
  snprintf(topic, sizeof topic, "homeassistant/light/%s/config", wallId);
  const size_t size = serializeJson(about, text);
  mqtt.publish(topic, (const uint8_t *)text, size, true);
}

void homeStart() {
  WiFi.mode(WIFI_STA);
  uint8_t mac[6];
  WiFi.macAddress(mac);
  snprintf(wallId, sizeof wallId, "petal_wall_%02x%02x", mac[4], mac[5]);
  snprintf(commandTopic, sizeof commandTopic, "%s/set", wallId);
  snprintf(stateTopic, sizeof stateTopic, "%s/state", wallId);
  snprintf(aliveTopic, sizeof aliveTopic, "%s/available", wallId);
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
