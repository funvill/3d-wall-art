// Draws the light of the LEDs on the petals. Each LED is a small lamp with real
// shadows; light that petals pass on to each other is only an even fill.
import * as THREE from 'three';
import { FOOT_T, LED_LENS_D, LED_LENS_TOP } from './constants.js';
import { LED_Z } from './led.js';
import { boxTree, lightArriving, ledColours, isMoving } from './glow.js';

const SLOTS = 8;       // LEDs that can light one part
const REACH = 2;       // how far light is followed, in hex widths
const STRENGTH = 2600; // brightness 1, in units of mm²
const SLICE = 12;      // ms of shadow work between two frames
export const LAMP_Z = LED_Z + LED_LENS_TOP - LED_LENS_D / 2; // above the front of a base

const VERTEX = `attribute vec4 arrivingA;
attribute vec4 arrivingB;
varying vec4 vArrivingA;
varying vec4 vArrivingB;
varying vec3 vSpot;
varying vec3 vFacing;
`;
const FRAGMENT = `uniform vec3 lampAt[${SLOTS}];
uniform vec3 lampColour[${SLOTS}];
uniform float lampReach;
uniform float shadowsReady;
varying vec4 vArrivingA;
varying vec4 vArrivingB;
varying vec3 vSpot;
varying vec3 vFacing;
vec3 lampLight() {
  vec3 facing = normalize(vFacing), sum = vec3(0.0);
  for (int i = 0; i < ${SLOTS}; i++) {
    vec3 way = lampAt[i] - vSpot;
    float far = length(way), near = max(0.0, 1.0 - pow(far / lampReach, 2.0));
    float slope = dot(way / max(far, 0.001), facing);
    float arriving = i < 4 ? vArrivingA[i] : vArrivingB[i - 4];
    // Facing the lamp: lit. Facing away: what soaks through the plastic.
    float open = slope > 0.0 ? slope : 0.0;
    float lit = mix(open, arriving * (slope > 0.0 ? slope : -0.5 * slope), shadowsReady);
    sum += lampColour[i] * near * near * (lit / (far * far + 40.0) + 0.05 / (far * far + 500.0));
  }
  return sum;
}
`;

export function createLightView({ draw, room }) {
  let parts = [], lenses = [], leds = [], range = 1, work = 0;
  let state = { on: false, effect: 'solid', brightness: 1, a: [1, 1, 1], b: [1, 1, 1], room: 0.2 }, apart = 0;

  const halo = (() => { // a soft round spot, drawn over each LED
    const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    const pen = canvas.getContext('2d'), fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255,255,255,0.8)');
    fade.addColorStop(0.3, 'rgba(255,255,255,0.25)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  })();

  /** Forget everything on screen and start again with these LEDs, at { x, y }. */
  function reset(next, hexSize) {
    work++;
    for (const { material } of [...parts, ...lenses]) material.dispose();
    for (const { sprite } of lenses) sprite.material.dispose();
    parts = []; lenses = [];
    leds = next;
    range = REACH * hexSize;
  }

  /** A copy of `base` that LEDs shine on, for a part whose own zero sits at (x, y), `front` above it being the bases' front. */
  function lit(base, geometry, { x, y, front = 0, when = 'always' }) {
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
    const near = leds.map((led, index) => ({ index, at: new THREE.Vector3(led.x - x, led.y - y, front + LAMP_Z) }))
      .sort((p, q) => p.at.distanceToSquared(middle) - q.at.distanceToSquared(middle)).slice(0, SLOTS);
    const uniforms = {
      lampAt: { value: Array.from({ length: SLOTS }, (_, i) => near[i]?.at ?? new THREE.Vector3(1e6, 0, 0)) },
      lampColour: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) },
      lampReach: { value: range }, shadowsReady: { value: 0 },
    };
    const material = base.clone();
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = VERTEX + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvArrivingA = arrivingA; vArrivingB = arrivingB; vSpot = position; vFacing = normal;');
      // Bright light levels off instead of clipping.
      shader.fragmentShader = FRAGMENT + shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight += (1.0 - exp(-diffuseColor.rgb * lampLight())) * max(vec3(0.0), 1.0 - outgoingLight);\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => 'lamp-light';
    parts.push({ material, uniforms, near, when });
    return material;
  }

  /** Glowing material and halo for LED number `index`. */
  function lens(base, index) {
    const material = base.clone();
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.scale.setScalar(34);
    lenses.push({ material, sprite, index });
    return { material, sprite };
  }

  /** Works out the shadows a little at a time, so the page stays usable. `pieces`: { geometry, material, mesh, x, y }. */
  function castShadows(pieces) {
    const turn = ++work;
    const reach = pieces.map(p => p.geometry.boundingBox);
    const trees = [];
    function* all() {
      for (const p of pieces) { trees.push(boxTree(p.mesh)); yield; }
      for (const [i, piece] of pieces.entries()) {
        const part = parts.find(p => p.material === piece.material), box = reach[i];
        // Only petals that reach into the space between this one and its LEDs can be in the way.
        const span = new THREE.Box3().copy(box);
        for (const { at } of part.near) if (span.distanceToPoint(at) < range) span.expandByPoint(at);
        const blockers = pieces.map((p, j) => ({ tree: trees[j], x: p.x - piece.x, y: p.y - piece.y, box: reach[j] }))
          .filter(b => b.box.clone().translate(new THREE.Vector3(b.x, b.y, 0)).intersectsBox(span));
        const { data, count } = piece.geometry.getAttribute('position');
        const found = yield* lightArriving({
          points: data.array, stride: data.stride, count, leds: part.near.map(n => n.at.toArray()), range, floor: FOOT_T - 0.01, blockers,
        });
        const slots = part.near.length, a = new Float32Array(4 * count), b = new Float32Array(4 * count);
        for (let v = 0; v < count; v++)
          for (let k = 0; k < slots; k++) (k < 4 ? a : b)[4 * v + k % 4] = found[slots * v + k];
        piece.geometry.setAttribute('arrivingA', new THREE.BufferAttribute(a, 4));
        piece.geometry.setAttribute('arrivingB', new THREE.BufferAttribute(b, 4));
        part.uniforms.shadowsReady.value = 1;
        if (state.on) draw();
      }
    }
    const steps = all();
    const run = () => {
      if (turn !== work) return;
      const until = performance.now() + SLICE;
      while (performance.now() < until) if (steps.next().done) return;
      setTimeout(run);
    };
    setTimeout(run);
  }

  let petalsShown = true;
  function update(time = 0) {
    const colours = ledColours(state.effect, leds, time, state.a, state.b), power = state.on ? state.brightness : 0;
    for (const { uniforms, near, when } of parts) {
      // In the exploded view nothing is where its LED is, so the light fades out.
      const gain = STRENGTH * power * (1 - apart) * (when === 'always' || !petalsShown ? 1 : 0);
      near.forEach(({ index }, i) => uniforms.lampColour.value[i].fromArray(colours[index]).multiplyScalar(gain));
    }
    for (const { material, sprite, index } of lenses) {
      material.emissive.setRGB(...colours[index]).multiplyScalar(power ? 0.5 + 0.5 * Math.min(1, power) : 0);
      sprite.visible = power > 0;
      sprite.material.color.setRGB(...colours[index]);
      sprite.material.opacity = Math.min(1, 0.6 * power) * (1 - 0.7 * apart);
    }
    room(state.on ? state.room + (1 - state.room) * apart : 1);
  }

  // Moving effects redraw the view themselves; everything else draws on demand.
  let ticking = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function tick(now) {
    if (!state.on || !isMoving(state.effect) || calm.matches) { ticking = false; return; }
    update(now / 1000);
    draw();
    requestAnimationFrame(tick);
  }
  function refresh() {
    update(performance.now() / 1000);
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  }

  return {
    reset, lit, lens, castShadows, refresh,
    set(next) { state = { ...state, ...next }; refresh(); },
    setApart(value) { apart = value; refresh(); },
    showPetals(value) { petalsShown = value; refresh(); },
  };
}
