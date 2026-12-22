// Copy this file to secrets.h, next to it, and fill it in. Git ignores secrets.h, so it stays on this computer.
// Without secrets.h the wall has no WiFi and no Home Assistant; the button still works.
#pragma once

#define WIFI_SSID "your network"
#define WIFI_PASSWORD "its password"

// The MQTT broker: in Home Assistant, the Mosquitto broker add-on. Use Home Assistant's IP address
// (Settings > System > Network), as homeassistant.local may not be found.
#define MQTT_HOST "192.168.1.10"
#define MQTT_PORT 1883
// A Home Assistant user made for the wall (Settings > People > Users).
#define MQTT_USER "petalwall"
#define MQTT_PASSWORD "its password"
