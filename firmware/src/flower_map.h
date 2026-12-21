// Where each LED of the wall is, in the order the cable visits them.
// Made with the petal wall generator, version 1.0.21. Copy it over firmware/src/flower_map.h.
// Design: https://blog.abluestar.com/3d-wall-art/#v=1.0.21
#pragma once

struct Flower { unsigned char base; float x, y; }; // base number; mm from the middle, seen from the front

#define FLOWER_COUNT 7
const Flower FLOWERS[FLOWER_COUNT] = {
  { 7, -25.00f, 43.30f },
  { 2, 25.00f, 43.30f },
  { 3, 50.00f, 0.00f },
  { 1, 0.00f, 0.00f },
  { 6, -50.00f, 0.00f },
  { 5, -25.00f, -43.30f },
  { 4, 25.00f, -43.30f },
};
