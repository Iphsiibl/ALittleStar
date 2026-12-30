"use strict";

const assert = require("node:assert/strict");
global.window = global;
global.Astronomy = { ...require("../vendor/astronomy.js") };
require("../astronomy.js");
require("../solar.js");
require("../planner.js");

const A = Astronomy;
const ids = ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
const dayMs = 86400000;
const lat = -33.87, lon = 151.2;
const observer = new A.Observer(lat, lon, 0);
const date = "2025-02-01";
const start = Astro.solarToUtc(date, 0, lon);
const altitude = (id, ms) => Solar.direction(id, new Date(ms), observer).alt;

// 用升落前后各半分钟的几何高度和上中天的时角检验事件，顺序可跨午夜。
for (const id of ids) {
  const events = Planner.day(id, date, lat, lon);
  for (const [key, ms] of Object.entries(events)) {
    assert.ok(Number.isInteger(ms) && ms >= start && ms < start + dayMs, id + " " + key);
    assert.equal(Astro.utcToSolar(ms, lon).date, date);
  }
  for (const [ms, sign] of [[events.rise, 1], [events.set, -1]]) {
    assert.ok(Math.abs(altitude(id, ms)) < 0.001, id + " geometric horizon");
    assert.ok(sign * altitude(id, ms - 30000) < 0);
    assert.ok(sign * altitude(id, ms + 30000) > 0);
  }
  const ha = A.HourAngle(id, new Date(events.transit), observer);
  assert.ok(Math.min(ha, 24 - ha) < 0.001, id + " upper transit");

  // 轨迹从指定时刻开始，包含恰好 24 小时后的末点，不舍入到整刻。
  const first = start + 1234567;
  const samples = Planner.track(id, first, lat, lon);
  assert.equal(samples.length, 97);
  for (const [i, point] of samples.entries()) {
    assert.equal(point.ms, first + i * 900000);
    assert.ok(Math.abs(point.alt) <= 90 && Math.abs(point.sun) <= 90);
  }
  for (const { ms, alt, sun } of [samples[0], samples[48], samples[96]]) {
    assert.equal(alt, altitude(id, ms));
    assert.equal(sun, altitude("Sun", ms));
  }
  const eligible = samples.filter(p => p.sun < -6 && p.alt >= 5);
  eligible.sort((a, b) => b.alt - a.alt);
  assert.deepEqual(Planner.best(id, first, lat, lon), eligible[0] ?? null, id);
}

// 月球连续两次上中天可以相隔超过 24 小时，不能把第二天的事件算到当天。
assert.equal(Planner.day("Moon", "2025-01-07", 0, 0).set, null);
assert.equal(Planner.day("Moon", "2025-01-13", 0, 0).transit, null);
assert.equal(Planner.day("Moon", "2025-01-22", 0, 0).rise, null);
assert.equal(Planner.day("Moon", "2025-01-14", 0, 179.99).transit, null);
assert.equal(Planner.day("Moon", "2025-01-13", 0, -179.99).transit, null);

// 同一天的木星在北极不落，在南极不升。北极极昼，南极虽暗但木星在地下。
const solstice = Date.UTC(2025, 5, 21);
for (const pole of [90, -90]) {
  const events = Planner.day("Jupiter", "2025-06-21", pole, 0);
  assert.equal(events.rise, null);
  assert.equal(events.set, null);
  assert.ok(Number.isInteger(events.transit));
  const samples = Planner.track("Jupiter", solstice, pole, 0);
  assert.ok(samples.every(p => pole * p.alt > 0 && pole * p.sun > 0));
  assert.equal(Planner.best("Jupiter", solstice, pole, 0), null);
}

// 用精确的临界值隔离星历数值误差，确认本日包含零点且不包含次日零点。
const event = ms => ({ date: new Date(ms) });
const { SearchAltitude, SearchHourAngle } = A;
A.SearchAltitude = (id, obs, sign) => event(sign === 1 ? start : start + dayMs);
A.SearchHourAngle = () => ({ time: event(start + dayMs - 1) });
assert.deepEqual(Planner.day("Mars", date, lat, lon), {
  rise: start, transit: start + dayMs - 1, set: null
});
Object.assign(A, { SearchAltitude, SearchHourAngle });

// 太阳正好 −6° 时不选，天体正好 5° 时可选。
const { direction } = Solar;
Solar.direction = (id, time) => {
  const i = (time.date.getTime() - start) / 900000;
  return { alt: id === "Sun" ? (i === 0 ? -6 : -7) : (i === 0 ? 80 : i === 1 ? 5 : 4.99) };
};
assert.deepEqual(Planner.best("Mars", start, lat, lon), { ms: start + 900000, alt: 5, sun: -7 });
Solar.direction = direction;

console.log("Planner tests passed.");
