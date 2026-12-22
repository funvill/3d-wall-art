// The patterns: the same maths as ledColours in site/src/glow.js, so the wall matches the editor's picture.
// tests/firmware.test.js checks the two against each other. Nothing here touches the hardware.
#pragma once
#include <math.h>
#include <stdint.h>

enum Pattern : uint8_t { ONE_COLOUR, CENTRE_TO_RIM, RIPPLE, RAINBOW, TWINKLE, PATTERN_COUNT };

struct Light { float r, g, b; }; // 0 to 1, linear, as an LED shines

const float TURN = 6.2831853f;

/** The brightness an LED needs to match one part (0 to 255) of a colour picked on a screen. */
inline float fromScreen(uint8_t part) {
  const float v = part / 255.0f;
  return v <= 0.04045f ? v / 12.92f : powf((v + 0.055f) / 1.055f, 2.4f);
}
inline Light screenColour(uint32_t hex) {
  return { fromScreen((hex >> 16) & 255), fromScreen((hex >> 8) & 255), fromScreen(hex & 255) };
}

inline Light mixed(const Light &a, const Light &b, float t) {
  return { a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t };
}

inline Light dimmed(const Light &c, float k) { return { c.r * k, c.g * k, c.b * k }; }

// Light spreads from flower to flower through the petals, softening every difference, so the moving patterns dip
// nearly to dark and the second colour of Centre to rim is turned down.
const float RIM = 0.55f, RIPPLE_LOW = 0.06f, TWINKLE_LOW = 0.05f;

inline float huePart(float h, float offset) {
  const float distance = fabsf(fmodf(fmodf(h - offset, 1.0f) + 1.5f, 1.0f) - 0.5f);
  return distance < 1.0f / 3 ? 1.0f - 3.0f * distance : 0.0f;
}

/**
 * Milliseconds after which a pattern is back where it began. The clock starts again there, so nothing jumps, and
 * the time stays small enough to be exact however long the wall has been on.
 */
inline uint32_t periodOf(uint8_t pattern) {
  return pattern == TWINKLE ? 628319UL : 50000UL; // twinkle: 200 pi s; ripple: 15 waves; rainbow: 3 turns
}

/**
 * One LED's colour. `out`: 0 in the middle, 1 at the farthest flower. `turn`: its direction from the middle, in turns.
 * `base`: its base number. `ms`: time since the pattern began, under periodOf(pattern).
 */
inline Light patternColour(uint8_t pattern, float out, float turn, uint8_t base, uint32_t ms, const Light &a, const Light &b) {
  const float time = ms / 1000.0f;
  switch (pattern) {
    case CENTRE_TO_RIM: return mixed(a, dimmed(b, RIM), out * out);
    case RIPPLE: {
      const float wave = 0.5f + 0.5f * cosf(TURN * (out - 0.3f * time));
      return dimmed(mixed(b, a, wave), RIPPLE_LOW + (1 - RIPPLE_LOW) * wave * wave);
    }
    case RAINBOW: {
      const float h = turn + 0.35f * out - 0.06f * time;
      return { huePart(h, 0.0f), huePart(h, 1.0f / 3), huePart(h, 2.0f / 3) };
    }
    case TWINKLE: {
      const int i = base - 1;
      const float phase = time * (0.8f + 0.37f * (i * 7 % 5)) + 2.4f * i, glow = 0.5f + 0.5f * sinf(phase + 2.1f);
      return dimmed(mixed(a, b, 0.5f + 0.5f * sinf(phase)), TWINKLE_LOW + (1 - TWINKLE_LOW) * glow * glow);
    }
    default: return a;
  }
}
