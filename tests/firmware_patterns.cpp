// Prints every LED's colour for tests/firmware.test.js: pattern, base, ms, then red, green and blue out of 255.
#include <cstdio>
#include <cstdlib>
#include "flower_map.h"
#include "patterns.h"

int main(int argc, char **argv) {
  const Light a = screenColour(0xFFA04D), b = screenColour(0x6A5CFF);
  float far = 1;
  for (const Flower &f : FLOWERS) far = fmaxf(far, sqrtf(f.x * f.x + f.y * f.y));
  for (int t = 1; t < argc; t++) for (uint8_t p = 0; p < PATTERN_COUNT; p++) for (const Flower &f : FLOWERS) {
    const uint32_t ms = strtoul(argv[t], nullptr, 10);
    const Light c = patternColour(p, sqrtf(f.x * f.x + f.y * f.y) / far, atan2f(f.y, f.x) / TURN, f.base, ms % periodOf(p, FLOWER_COUNT), a, b, FLOWER_COUNT);
    printf("%d %d %lu %.3f %.3f %.3f\n", p, f.base, (unsigned long)ms, c.r * 255, c.g * 255, c.b * 255);
  }
}
