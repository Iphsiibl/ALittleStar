"use strict";

const assert = require("node:assert/strict");

// 只替代 DOM 和绘图接口，星表、坐标变换、相机、渲染及命中检测都走实际代码。
function canvas(width = 480, height = 300) {
  const context = {
    globalAlpha: 1,
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createRadialGradient: () => ({ addColorStop() {} }),
    setTransform() {}, drawImage() {}, putImageData() {}, save() {}, restore() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {},
    fill() {}, fillRect() {}, setLineDash() {}, translate() {}, rotate() {}, scale() {}
  };
  return { clientWidth: width, clientHeight: height, getContext: () => context };
}

global.window = {};
global.document = { createElement: () => canvas() };
global.Image = class {};
global.devicePixelRatio = 2;
global.matchMedia = () => ({ matches: false });
require("../data/stars.js");
require("../astronomy.js");
require("../sky.js");
const { Astro, SkyView, starCatalog } = window;
const sky = new SkyView(canvas(), () => {});
const entry = id => starCatalog.find(row => row[0] === id);
const target = id => sky.targets.find(t => t.s.id === id);
const rad = Math.PI / 180;
const j2000 = Date.UTC(2000, 0, 1, 12);

function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) < tolerance,
    `Expected ${expected} ± ${tolerance}, got ${actual}`);
}

// 比较整表的三基向量投影和逐星直接投影，包含有岁差时的南北极、赤道和东西经。
assert.equal(sky.stars.length, starCatalog.length);
for (const [lat, lon] of [[90, 0], [-90, 180], [0, -78], [39.9, 116.4], [-33.9, 151.2]]) {
  const frame = Astro.frame(Date.UTC(2050, 6, 21, 9), lat, lon);
  sky.setFrame(frame);
  const visible = new Set(sky.objects.map(star => star.id));
  for (const [index, [id, ra, dec]] of starCatalog.entries()) {
    const expected = frame.project(ra, dec);
    const star = sky.stars[index];
    assert.equal(star.id, id);
    near(star.up, expected.up);
    assert.equal(visible.has(id), Boolean(window.starNotes[id]) && expected.alt >= 0);
    if (expected.alt >= 0) {
      near(star.east, expected.east);
      near(star.north, expected.north);
    }
  }
  if (Math.abs(lat) === 90) {
    assert.equal(visible.has(424), lat > 0);  // 北极星
    assert.equal(visible.has(4730), lat < 0); // 十字架二
  }
}

// J2000 时用天狼星的赤纬独立推算其西落时角，在三个纬度跨越几何地平线。
const [, ra, dec] = entry(2491);
const greenwich = Astro.frame(j2000, 0, 0).lst;
for (const lat of [-45, 0, 45]) {
  const setting = Math.acos(-Math.tan(lat * rad) * Math.tan(dec * rad)) / rad;
  const longitude = ra + setting - greenwich;
  for (const offset of [-2, 2]) {
    const frame = Astro.frame(j2000, lat, longitude + offset);
    sky.setFrame(frame);
    sky.az = frame.project(ra, dec).az;
    sky.alt = 0;
    sky.draw();
    assert.equal(Boolean(target(2491)), offset < 0);
    if (offset < 0) assert.ok(target(2491).y < sky.h / 2);
  }
}

// CSS 像素下检验镜头中心和偏轴位置。放大与缩小后仍应能在同一坐标选中目标。
for (const [id, date, lat, lon] of [
  [7001, "2026-07-21", 39.9, 116.4],   // 北京，织女星
  [2491, "2026-02-01", -33.87, 151.2], // 悉尼，天狼星
  [-31, "2026-10-24", 51.5, -0.127]    // 伦敦，仙女座星系
]) {
  const frame = Astro.frame(Astro.solarToUtc(date, 21, lon), lat, lon);
  sky.setFrame(frame);
  const [, ra, dec] = entry(id);
  const direction = frame.project(ra, dec);
  sky.az = direction.az;
  sky.alt = direction.alt;
  sky.zoom = 1;
  sky.draw();
  near(target(id).x, sky.w / 2);
  near(target(id).y, sky.h / 2);
  sky.az -= 28;
  sky.alt -= 16;
  sky.draw();
  const { x, y } = target(id);
  assert.ok(x > sky.w / 2 + 10 && y < sky.h / 2 - 10);
  for (const factor of [1.25, 1.6, 0.5]) {
    const zoom = sky.zoom;
    sky.zoomAt(factor, x, y);
    sky.draw(true);
    near(sky.zoom, zoom * factor);
    near(target(id).x, x, 0.5);
    near(target(id).y, y, 0.5);
    assert.equal(sky.hit(x, y)?.s.id, id);
  }
}

// Nearby bodies must remain independently selectable at a close approach.
window.Astronomy = require("../vendor/astronomy.js");
require("../solar.js");
const { Solar } = window;
const ms = Astro.solarToUtc("2026-11-03", 5, 116.4);
const bodies = Solar.positions(ms, 39.9, 116.4);
const jupiter = bodies.find(s => s.id === "Jupiter");
const moon = bodies.find(s => s.id === "Moon");
let lightDirection;
global.drawBodyDisc = (c, x, y, radius, s, angle) => {
  assert.equal(s.id, "Moon");
  lightDirection = angle;
};
const closePair = new SkyView(canvas(1366, 768), () => {});
closePair.setFrame(Astro.frame(ms, 39.9, 116.4), bodies);
closePair.az = jupiter.az;
closePair.alt = jupiter.alt;
closePair.zoom = 1.5;
closePair.draw(true);
assert.equal(closePair.hit(683, 384).s.id, "Jupiter");
const lunarTarget = closePair.targets.find(t => t.s.id === "Moon");
assert.equal(closePair.hit(lunarTarget.x, lunarTarget.y).s.id, "Moon");
closePair.az = moon.az;
closePair.alt = moon.alt;
closePair.draw(true);
near(lightDirection, Solar.brightLimb(moon), 1e-9);

console.log("Projection tests passed.");
