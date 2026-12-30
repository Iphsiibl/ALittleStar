"use strict";

const assert = require("node:assert/strict");
global.window = global;
global.Astronomy = require("../vendor/astronomy.js");
require("../solar.js");

const ids = ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

// 独立参考值来自 Astropy 7.0.0 内置星历，IERS 离线，UTC，WGS84 海拔 0 米。
// get_body(name, time, location).transform_to(AltAz(obstime=time, location=location,
// pressure=0*u.hPa))。按 ids 顺序列出 [几何高度角, 自北向东方位角]，单位为度。
// 月相取地心真黄经差（月−日）。照明比例用地心日月距角和两天体距离求月球相位角。
const cases = [
  {
    city: "北京", utc: "2025-07-21T13:00:00Z", lat: 39.9, lon: 116.4,
    angles: [
      [-23.17099, 356.91956], [-9.88961, 295.67038], [-28.74977, 352.31530], [10.72651, 267.12158],
      [-21.41194, 331.05341], [-17.40471, 76.77128], [-28.91270, 13.41204], [-16.60274, 76.11685]
    ],
    phase: 316.95296, lit: 0.136622
  },
  {
    city: "悉尼", utc: "2025-02-01T10:43:00Z", lat: -33.87, lon: 151.2,
    angles: [
      [-0.04690, 265.83020], [-20.11046, 226.09594], [2.22573, 272.66141], [24.07000, 28.32792],
      [32.89674, 344.43371], [-0.06470, 261.84767], [29.08463, 323.83445], [5.08763, 271.04559]
    ],
    phase: 38.53820, lit: 0.109411
  },
  {
    city: "纽约", utc: "2024-04-08T18:00:00Z", lat: 40.713, lon: -74.006,
    angles: [
      [53.58432, 207.63822], [59.77279, 202.89336], [41.94823, 220.40289], [24.05614, 234.50934],
      [63.37231, 150.45218], [25.07039, 233.33248], [63.55004, 145.56940], [37.03160, 225.38873]
    ],
    phase: 359.79641, lit: 0.000011
  },
  {
    city: "圣地亚哥", utc: "2025-03-14T23:20:00Z", lat: -33.45, lon: -70.67,
    angles: [
      [0.07320, 90.88063], [0.77371, 278.56586], [-4.84876, 279.64064], [28.66064, 19.55166],
      [31.33085, 338.39738], [-4.30968, 261.38089], [25.26112, 317.19580], [-1.06046, 267.63135]
    ],
    phase: 187.55297, lit: 0.995670
  }
];

function near(actual, expected, tolerance, label) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`);
}

function phaseCheck(moon, phase, lit, tolerance, label) {
  assert.ok(moon.phase >= 0 && moon.phase < 360, label);
  const difference = ((moon.phase - phase + 540) % 360) - 180;
  near(difference, 0, 0.02, label + " phase error (deg)");
  near(moon.lit, lit, tolerance, label + " illuminated fraction");
}

const rad = Math.PI / 180;
for (const { city, utc, lat, lon, angles, phase, lit } of cases) {
  const bodies = Solar.positions(Date.parse(utc), lat, lon);
  assert.equal(bodies.length, ids.length, city);
  const byId = new Map(bodies.map(body => [body.id, body]));
  for (const [i, id] of ids.entries()) {
    const body = byId.get(id);
    const label = city + " " + id;
    assert.ok(body, label);
    const [alt, az] = angles[i];
    near(body.alt, alt, 0.02, label + " altitude");
    near(body.az, az, 0.02, label + " azimuth");
    assert.equal(body.up >= 0, alt >= 0, label + " horizon");
    const h = body.alt * rad, a = body.az * rad;
    near(body.up, Math.sin(h), 1e-9, label + " up");
    near(body.north, Math.cos(h) * Math.cos(a), 1e-9, label + " north");
    near(body.east, Math.cos(h) * Math.sin(a), 1e-9, label + " east");
    assert.ok(Number.isFinite(body.mag), label + " magnitude");
    assert.ok(body.lit >= 0 && body.lit <= 1, label + " illuminated fraction");
  }
  phaseCheck(byId.get("Moon"), phase, lit, 0.0005, city);
}

// 美国海军天文台给出的 UT 时刻，精确到分钟。黄纬及日地距离会影响实际照明比例。
// https://aa.usno.navy.mil/calculated/moon/phases?date=2024-12-15&format=p&nump=5&submit=Get+Data
for (const [utc, phase, lit] of [
  ["2024-12-22T22:18:00Z", 270, 0.5],
  ["2024-12-30T22:27:00Z", 0, 0],
  ["2025-01-06T23:56:00Z", 90, 0.5],
  ["2025-01-13T22:27:00Z", 180, 1]
]) {
  const moon = Solar.positions(Date.parse(utc), 0, 0).find(body => body.id === "Moon");
  phaseCheck(moon, phase, lit, 0.004, utc);
}

console.log("Ephemeris tests passed (32 positions and 4 principal lunar phases).");
