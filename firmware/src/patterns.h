// The patterns: the same maths as ledColours in site/src/glow.js, so the wall matches the editor's picture.
// tests/firmware.test.js checks the two against each other. Nothing here touches the hardware.
#pragma once
#include <math.h>
#include <stdint.h>

// The same patterns, in the same order, as EFFECTS in site/src/glow.js.
enum Pattern : uint8_t {
  ONE_COLOUR, CENTRE_TO_RIM, RIPPLE, RAINBOW, TWINKLE, RAINBOW_WASH, RAINBOW_RINGS, RAINBOW_BURST, TWO_COLOUR_BURST, SPIN,
  HEARTBEAT, BREATHE, SPARKLE, FIRE, FIREFLIES, PATTERN_COUNT
};

// Their names, as Home Assistant and the editor show them.
const char *const PATTERN_NAMES[PATTERN_COUNT] = {
  "One colour", "Centre to rim", "Ripple", "Rainbow", "Twinkle", "Rainbow wash", "Rainbow rings", "Rainbow burst",
  "Two-colour burst", "Spin", "Heartbeat", "Breathe", "Sparkle", "Fire", "Fireflies"
};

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

const float EPS = 1e-4f; // keeps whole steps of time the same here and in the editor's double-precision maths

inline float frac(float x) { return x - floorf(x); }

/** A bright ring leaving the middle: `u` from 0 to 1 over one burst. */
inline float burstRing(float out, float u) {
  const float d = (out - (1.5f * u - 0.25f)) / 0.22f;
  return expf(-d * d) * (1 - 0.6f * u);
}

/** A number from 0 to 2^32 - 1 for a step of time and a base, the same in the editor. */
inline uint32_t mash(uint32_t step, uint32_t n) {
  uint32_t x = (step * 73856093u) ^ (n * 19349663u);
  x ^= x >> 13;
  x *= 0x5bd1e995u;
  return x ^ (x >> 15);
}

// Fireflies: a few LEDs glow at a time. Each takes FLY_MS to rise and fall in one colour, and they start evenly
// spaced, so no two peak together. Every LED has one turn in each round, in a new order: the odd bases, then the
// even ones, so none is called again while it still glows.
const uint32_t FLY_MS = 8000, FLY_ROUNDS = 16; // the whole show repeats after FLY_ROUNDS

/** How many glow at once: about one in eight, and at least three. */
inline uint32_t fliesOf(uint32_t count) {
  const uint32_t few = count / 8 > 3 ? count / 8 : 3, most = count / 2 + 1;
  return few < most ? few : most;
}
/** Time from one starting to the next. */
inline uint32_t flyStep(uint32_t count) { return FLY_MS / fliesOf(count); }

inline float huePart(float h, float offset) {
  const float distance = fabsf(fmodf(fmodf(h - offset, 1.0f) + 1.5f, 1.0f) - 0.5f);
  return distance < 1.0f / 3 ? 1.0f - 3.0f * distance : 0.0f;
}

/**
 * Milliseconds after which a pattern is back where it began. The clock starts again there, so nothing jumps, and
 * the time stays small enough to be exact however long the wall has been on. `count`: how many flowers the wall has.
 */
inline uint32_t periodOf(uint8_t pattern, uint32_t count) {
  switch (pattern) {
    case TWINKLE: return 628319UL; // 200 pi s
    case RAINBOW_WASH: return 24000UL;
    case RAINBOW_RINGS: case BREATHE: return 6000UL;
    case RAINBOW_BURST: return 15000UL; // six bursts
    case TWO_COLOUR_BURST: return 5000UL; // two bursts
    case SPIN: return 4000UL;
    case HEARTBEAT: return 1400UL;
    case SPARKLE: case FIRE: return 60000UL; // 180 and 300 steps
    case FIREFLIES: return FLY_ROUNDS * count * flyStep(count);
    default: return 50000UL; // ripple: 15 waves; rainbow: 3 turns
  }
}

inline Light hueColour(float h) { return { huePart(h, 0.0f), huePart(h, 1.0f / 3), huePart(h, 2.0f / 3) }; }

inline Light firefly(uint8_t base, uint32_t ms, uint32_t count) {
  const uint32_t step = flyStep(count), glow = step * fliesOf(count), period = FLY_ROUNDS * count * step;
  const uint32_t now = ms / (count * step);
  for (uint32_t back = 0; back < 2; back++) { // a glow can run on into the next round
    const uint32_t round = (now + FLY_ROUNDS - back) % FLY_ROUNDS, mine = mash(round, base);
    uint32_t turn = base % 2 ? 0 : (count + 1) / 2;
    for (uint32_t n = base % 2 ? 1 : 2; n <= count; n += 2) {
      const uint32_t other = mash(round, n);
      if (other < mine || (other == mine && n < base)) turn++;
    }
    const uint32_t start = round * count + turn, age = (ms + period - start * step) % period;
    if (age >= glow) continue;
    const float level = sinf(TURN / 2 * age / glow);
    return dimmed(hueColour(frac(0.618034f * start + 0.25f * (mash(start, 0) / 4294967296.0f))), level * level);
  }
  return { 0, 0, 0 };
}

/**
 * One LED's colour. `out`: 0 in the middle, 1 at the farthest flower. `turn`: its direction from the middle, in turns.
 * `base`: its base number. `ms`: time since the pattern began, under periodOf(pattern, count).
 * `count`: how many flowers the wall has.
 */
inline Light patternColour(uint8_t pattern, float out, float turn, uint8_t base, uint32_t ms, const Light &a, const Light &b,
                           uint32_t count) {
  const float time = ms / 1000.0f;
  switch (pattern) {
    case CENTRE_TO_RIM: return mixed(a, dimmed(b, RIM), out * out);
    case RIPPLE: {
      const float wave = 0.5f + 0.5f * cosf(TURN * (out - 0.3f * time));
      return dimmed(mixed(b, a, wave), RIPPLE_LOW + (1 - RIPPLE_LOW) * wave * wave);
    }
    case RAINBOW: return hueColour(turn + 0.35f * out - 0.06f * time);
    case TWINKLE: {
      const int i = base - 1;
      const float phase = time * (0.8f + 0.37f * (i * 7 % 5)) + 2.4f * i, glow = 0.5f + 0.5f * sinf(phase + 2.1f);
      return dimmed(mixed(a, b, 0.5f + 0.5f * sinf(phase)), TWINKLE_LOW + (1 - TWINKLE_LOW) * glow * glow);
    }
    case RAINBOW_WASH: return hueColour(time / 24);
    case RAINBOW_RINGS: return hueColour(0.7f * out - time / 6);
    case RAINBOW_BURST: {
      const float step = time / 2.5f + EPS;
      return dimmed(hueColour(((int)floorf(step) % 6) / 6.0f), burstRing(out, frac(step)));
    }
    case TWO_COLOUR_BURST: {
      const float step = time / 2.5f + EPS;
      return dimmed((int)floorf(step) % 2 ? b : a, burstRing(out, frac(step)));
    }
    case SPIN: return mixed(dimmed(b, 0.08f), a, powf(fmaxf(0, cosf(TURN * (turn - time / 4))), 6));
    case HEARTBEAT: {
      const float beat = frac((time - 0.3f * out) / 1.4f), d1 = (beat - 0.08f) / 0.05f, d2 = (beat - 0.3f) / 0.06f;
      return dimmed(a, fminf(1, 0.04f + expf(-d1 * d1) + 0.6f * expf(-d2 * d2)));
    }
    case BREATHE: {
      const float level = 0.5f - 0.5f * cosf(TURN * time / 6);
      return dimmed(a, 0.04f + 0.96f * level * level);
    }
    case SPARKLE: {
      const float step = time * 3 + EPS, u = 1 - frac(step);
      const float flash = mash((uint32_t)floorf(step) % 180, base) % 6 == 0 ? u * u : 0;
      return mixed(dimmed(b, 0.12f), { 1, 1, 1 }, flash);
    }
    case FIRE: {
      const float step = time * 5 + EPS, u = frac(step), e = u * u * (3 - 2 * u);
      const uint32_t s = (uint32_t)floorf(step) % 300;
      const float v0 = mash(s, base) / 4294967296.0f, v = v0 + (mash((s + 1) % 300, base) / 4294967296.0f - v0) * e;
      return dimmed({ 1, 0.12f + 0.5f * v, 0.02f + 0.06f * v }, 0.3f + 0.7f * v);
    }
    case FIREFLIES: return firefly(base, ms, count);
    default: return a;
  }
}
