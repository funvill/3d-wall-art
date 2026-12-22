// The first wall: wired ring by ring from the outside in, found with a webcam on Dec 21, 2026.
// Where each LED of the wall is, in the order the cable visits them.
// Made with the petal wall generator, version 1.0.21. Copy it over firmware/src/flower_map.h.
// Design: https://blog.abluestar.com/3d-wall-art/#v=1.0.21&rings=2
#pragma once

struct Flower { unsigned char base; float x, y; }; // base number; mm from the middle, seen from the front

#define FLOWER_COUNT 19
const Flower FLOWERS[FLOWER_COUNT] = {
  { 14, -50.00f, -86.60f },
  { 15, -75.00f, -43.30f },
  { 16, -100.00f, 0.00f },
  { 17, -75.00f, 43.30f },
  { 18, -50.00f, 86.60f },
  { 19, 0.00f, 86.60f },
  { 8, 50.00f, 86.60f },
  { 9, 75.00f, 43.30f },
  { 10, 100.00f, 0.00f },
  { 11, 75.00f, -43.30f },
  { 12, 50.00f, -86.60f },
  { 13, 0.00f, -86.60f },
  { 5, -25.00f, -43.30f },
  { 6, -50.00f, 0.00f },
  { 7, -25.00f, 43.30f },
  { 2, 25.00f, 43.30f },
  { 3, 50.00f, 0.00f },
  { 4, 25.00f, -43.30f },
  { 1, 0.00f, 0.00f },
};
