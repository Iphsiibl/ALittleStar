"use strict";

const assert = require("node:assert/strict");
global.window = {};
require("../astronomy.js");
const { frame, solarToUtc, utcToSolar } = window.Astro;

function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `Expected ${expected} ± ${tolerance}, got ${actual}`);
}

// J2000 时岁差为零。赤经等于当地恒星时、赤纬等于纬度的星位于天顶。
const j2000 = Date.UTC(2000, 0, 1, 12);
const equator = frame(j2000, 0, 0);
near(equator.lst, 280.460618, 0.0001);
near(frame(j2000, 0, 120).lst, 40.460618, 0.0001);
near(frame(j2000, 0, -120).lst, 160.460618, 0.0001);
near(equator.project(0, 90).az, 0);
near(equator.project(equator.lst + 90, 0).az, 90);
near(equator.project(0, -90).az, 180);
near(equator.project(equator.lst - 90, 0).az, 270);
for (const lat of [-45, 0, 45]) {
  const sky = frame(j2000, lat, 110);
  near(sky.project(sky.lst, lat).alt, 90);
  near(sky.project(0, 90).alt, lat);
  near(sky.project(0, -90).alt, -lat);
}

// 同一时刻相隔 180° 的赤道观测点昼夜相反。两极在至日也昼夜相反。
const june = Date.UTC(2026, 5, 21, 12);
const december = Date.UTC(2026, 11, 21, 12);
assert.ok(frame(june, 0, 0).sun.alt > 66);
assert.ok(frame(june, 0, 180).sun.alt < -66);
near(frame(june, 90, 0).sun.alt, 23.44, 0.02);
near(frame(june, -90, 90).sun.alt, -23.44, 0.02);
near(frame(december, 90, 180).sun.alt, -23.44, 0.02);

// 东经 120° 的凌晨仍是 UTC 前一天，西经 120° 的夜晚已是 UTC 次日。
assert.equal(solarToUtc("2028-03-01", 1.5, 120), Date.UTC(2028, 1, 29, 17, 30));
assert.deepEqual(utcToSolar(Date.UTC(2028, 0, 1, 4, 30), -120),
  { date: "2027-12-31", hour: 20.5 });

// 在赤道上，由东向、天顶和北向分量反推 J2050 平赤经与平赤纬。
const future = frame(Date.UTC(2050, 0, 1), 0, 0);
const origin = future.project(0, 0);
near(future.lst + Math.atan2(origin.east, origin.up) * 180 / Math.PI, 0.6407, 0.0001);
near(Math.asin(origin.north) * 180 / Math.PI, 0.27834, 0.0001);

// 含日期变更线、Unix 纪元前的时刻及两极，检查毫秒往返和单位向量。
for (const lon of [-180, -120.123457, 0, 116.4098, 180]) {
  for (const ms of [Date.UTC(1949, 7, 1), -1, 0, june + 123, Date.UTC(2050, 5, 1)]) {
    const { date, hour } = utcToSolar(ms, lon);
    assert.equal(solarToUtc(date, hour, lon), ms);
    for (const lat of [-90, -35, 0, 39.9, 90]) {
      const { sun, project } = frame(ms, lat, lon);
      for (const p of [sun, project(0, 90), project(120, -90), project(321.8, 35.1)]) {
        near(Math.hypot(p.east, p.north, p.up), 1);
        assert.ok(p.az >= 0 && p.az < 360 && p.alt >= -90 && p.alt <= 90);
      }
    }
  }
}

console.log("Astronomy tests passed.");
