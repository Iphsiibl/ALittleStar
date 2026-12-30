(() => {
  "use strict";

  const DEG = Math.PI / 180;
  const HOUR = 3600000;
  const DAY = 24 * HOUR;
  const J2000 = Date.UTC(2000, 0, 1, 12);
  const { cos, sin, atan2, hypot } = Math;
  const wrap = angle => ((angle % 360) + 360) % 360;

  // 地方平太阳时按东经每 15° 加一小时，不依赖浏览器时区或夏令时。
  const solarOffset = lon => Math.round(lon * HOUR / 15);

  function solarToUtc(dateString, hour, lon) {
    const midnight = Date.parse(dateString + "T00:00:00Z");
    return midnight + Math.round(hour * HOUR) - solarOffset(lon);
  }

  function utcToSolar(ms, lon) {
    const local = ms + solarOffset(lon);
    const date = new Date(local).toISOString().slice(0, 10);
    const hour = (local - Math.floor(local / DAY) * DAY) / HOUR;
    return { date, hour };
  }

  // UTC 近似 UT1，忽略章动、恒星自行与大气折射。所有外部角度单位均为度。
  function frame(ms, lat, lon) {
    // https://aa.usno.navy.mil/faq/GAST
    const days = (ms - J2000) / DAY;
    const t = days / 36525;
    const midnight = Math.floor(ms / DAY) * DAY;
    const d0 = (midnight - J2000) / DAY;
    const hours = (ms - midnight) / HOUR;
    const gmst = 6.697375 + 0.065709824279 * d0 + 1.0027379 * hours + 0.0000258 * t * t;
    const lst = wrap(15 * gmst + lon);
    const sidereal = lst * DEG;
    const cl = cos(lat * DEG), sl = sin(lat * DEG);

    // 赤道直角坐标转东、北、天顶方向分量。方位角从正北向东递增。
    // https://aa.usno.navy.mil/faq/alt_az
    function horizontal(x, y, z, c, s) {
      const meridian = c * x + s * y;
      const east = c * y - s * x;
      const north = cl * z - sl * meridian;
      const up = sl * z + cl * meridian;
      const alt = atan2(up, hypot(east, north)) / DEG;
      const az = wrap(atan2(east, north) / DEG);
      return { east, north, up, alt, az };
    }

    // IAU 1976 岁差，起始历元 J2000。末次旋转合并到恒星时中。
    // https://github.com/liberfa/erfa/blob/master/src/prec76.c
    const scale = t * DEG / 3600;
    const zeta = (2306.2181 + (0.30188 + 0.017998 * t) * t) * scale;
    const z = (2306.2181 + (1.09468 + 0.018203 * t) * t) * scale;
    const theta = (2004.3109 - (0.42665 + 0.041833 * t) * t) * scale;
    const ct = cos(theta), st = sin(theta);
    const c = cos(sidereal - z), s = sin(sidereal - z);

    function project(raDeg, decDeg) {
      const ra = raDeg * DEG + zeta;
      const dec = decDeg * DEG;
      const radius = cos(dec);
      const x = radius * cos(ra), y = radius * sin(ra), pole = sin(dec);
      return horizontal(ct * x - st * pole, y, st * x + ct * pole, c, s);
    }

    // 太阳黄经与黄赤交角已对应观测日期，无需再做岁差修正。
    // https://aa.usno.navy.mil/faq/sun_approx
    const anomaly = (357.529 + 0.98560028 * days) * DEG;
    const meanLon = 280.459 + 0.98564736 * days;
    const lambda = (meanLon + 1.915 * sin(anomaly) + 0.020 * sin(2 * anomaly)) * DEG;
    const tilt = (23.439 - 0.00000036 * days) * DEG;
    const sun = horizontal(cos(lambda), cos(tilt) * sin(lambda), sin(tilt) * sin(lambda),
      cos(sidereal), sin(sidereal));

    return { project, sun, lst };
  }

  window.Astro = { frame, solarToUtc, utcToSolar };
})();
