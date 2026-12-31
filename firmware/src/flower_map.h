// The wall: 41 flowers, in the order the cable visits them, found with a webcam on Dec 26, 2026.
// The editor cannot draw this outline yet, so this map was not made by it. The flower in the middle is the 23rd.
// Base numbers count outward from the middle, clockwise round each ring.
#pragma once

struct Flower { unsigned char base; float x, y; }; // base number; mm from the middle, seen from the front

#define FLOWER_COUNT 41
const Flower FLOWERS[FLOWER_COUNT] = {
  { 29, -150.00f, 0.00f },
  { 28, -125.00f, -43.30f },
  { 17, -100.00f, 0.00f },
  { 16, -75.00f, -43.30f },
  { 6, -50.00f, 0.00f },
  { 18, -75.00f, 43.30f },
  { 30, -125.00f, 43.30f },
  { 31, -100.00f, 86.60f },
  { 19, -50.00f, 86.60f },
  { 32, -75.00f, 129.90f },
  { 39, -125.00f, 129.90f },
  { 40, -100.00f, 173.21f },
  { 41, -50.00f, 173.21f },
  { 33, -25.00f, 129.90f },
  { 8, 0.00f, 86.60f },
  { 20, 25.00f, 129.90f },
  { 9, 50.00f, 86.60f },
  { 21, 75.00f, 129.90f },
  { 22, 100.00f, 86.60f },
  { 10, 75.00f, 43.30f },
  { 2, 25.00f, 43.30f },
  { 7, -25.00f, 43.30f },
  { 1, 0.00f, 0.00f },
  { 3, 50.00f, 0.00f },
  { 11, 100.00f, 0.00f },
  { 23, 125.00f, -43.30f },
  { 34, 150.00f, -86.60f },
  { 35, 125.00f, -129.90f },
  { 36, 100.00f, -173.21f },
  { 37, 50.00f, -173.21f },
  { 38, 0.00f, -173.21f },
  { 27, -25.00f, -129.90f },
  { 15, -50.00f, -86.60f },
  { 5, -25.00f, -43.30f },
  { 4, 25.00f, -43.30f },
  { 12, 75.00f, -43.30f },
  { 24, 100.00f, -86.60f },
  { 25, 75.00f, -129.90f },
  { 26, 25.00f, -129.90f },
  { 14, 0.00f, -86.60f },
  { 13, 50.00f, -86.60f },
};
