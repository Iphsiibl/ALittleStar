(() => {
  "use strict";

  const { Astronomy: A, Astro, Solar } = window;
  const DAY = 86400000;
  const STEP = 15 * 60000;

  function day(id, date, lat, lon) {
    const observer = new A.Observer(lat, lon, 0);
    const midnight = Astro.solarToUtc(date, 0, lon);
    const start = new Date(midnight);
    // 上中天可能在次日，升落搜索也可能恰好命中下一个午夜。
    function inDay(event) {
      const ms = event?.date.getTime();
      return ms >= midnight && ms < midnight + DAY ? ms : null;
    }
    // 星图和事件均以天体中心越过几何地平线为准，不计折射和视半径。
    return {
      rise: inDay(A.SearchAltitude(id, observer, 1, start, 1, 0)),
      transit: inDay(A.SearchHourAngle(id, observer, 0, start).time),
      set: inDay(A.SearchAltitude(id, observer, -1, start, 1, 0))
    };
  }

  function track(id, startMs, lat, lon) {
    const observer = new A.Observer(lat, lon, 0);
    const samples = [];
    for (let offset = 0; offset <= DAY; offset += STEP) {
      const ms = startMs + offset;
      const time = A.MakeTime(new Date(ms));
      const alt = Solar.direction(id, time, observer).alt;
      const sun = Solar.direction("Sun", time, observer).alt;
      samples.push({ ms, alt, sun });
    }
    return samples;
  }

  function best(id, startMs, lat, lon, samples = track(id, startMs, lat, lon)) {
    let highest = null;
    for (const sample of samples) {
      if (sample.sun < -6 && sample.alt >= 5 && (!highest || sample.alt > highest.alt)) {
        highest = sample;
      }
    }
    return highest;
  }

  window.Planner = { day, track, best };
})();
