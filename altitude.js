// 天体高度图。样本等间隔，首尾各含一个正午，横坐标的单位是小时。
(() => {
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const pad = value => String(value).padStart(2, "0");

  function clock(hour) {
    const minutes = ((Math.round(hour * 60) % 1440) + 1440) % 1440;
    return pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
  }

  // 太阳高度决定天光，-18° 至 0° 覆盖三段暮光。
  function skyColor(sun) {
    const stops = [
      [-18, 11, 23, 44], [-12, 19, 38, 68], [-6, 49, 59, 91],
      [0, 91, 71, 86], [8, 58, 85, 118], [35, 57, 105, 143]
    ];
    const s = clamp(sun, -18, 35);
    const i = stops.findIndex((stop, n) => n > 0 && s <= stop[0]);
    const a = stops[i - 1], b = stops[i];
    const p = (s - a[0]) / (b[0] - a[0]);
    return "rgb(" + [1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * p)).join(",") + ")";
  }

  // 返回指针事件到相对起点小时数 [0,24] 的转换函数，交互由外部负责。
  window.drawAltitude = (canvas, samples, fromHour = 12, cursorHour = fromHour) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const left = 34, right = w - 18, top = 12, bottom = h - 26;
    const width = right - left, height = bottom - top;
    const hitTest = event => {
      const box = canvas.getBoundingClientRect();
      if (!box.width || width <= 0) return 0;
      const x = (event.clientX - box.left) * w / box.width;
      return 24 * clamp((x - left) / width, 0, 1);
    };
    if (width <= 0 || height <= 0) return hitTest;

    const dpr = window.devicePixelRatio || 1;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    const c = canvas.getContext("2d");
    const gold = "#ffdfa3";
    const xAt = fraction => left + width * fraction;
    const yAt = altitude => top + height * (90 - altitude) / 180;
    const horizon = yAt(0);
    c.save();
    c.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    c.fillStyle = "#0b172c";
    c.fillRect(0, 0, w, h);
    if (!samples || samples.length < 2) {
      c.restore();
      return hitTest;
    }

    const last = samples.length - 1;
    const sky = c.createLinearGradient(left, 0, right, 0);
    const path = new Path2D();
    samples.forEach(({alt, sun}, i) => {
      const fraction = i / last;
      sky.addColorStop(fraction, skyColor(sun));
      if (i === 0) path.moveTo(left, yAt(alt));
      else path.lineTo(xAt(fraction), yAt(alt));
    });
    c.fillStyle = sky;
    c.fillRect(left, top, width, height);
    c.fillStyle = "rgba(5, 14, 31, 0.55)";
    c.fillRect(left, horizon, width, bottom - horizon);

    c.font = '11px system-ui, sans-serif';
    c.textBaseline = "middle";
    c.textAlign = "right";
    for (const degree of [90, 45, 0, -45, -90]) {
      const y = yAt(degree);
      c.fillStyle = degree === 0 ? "#edf4ff" : "#afc4dd";
      c.fillText(degree + "°", left - 6, y);
      c.fillStyle = degree === 0 ? "#bed6f29c" : "#bed6f223";
      c.fillRect(left, y - 0.5, width, 1);
    }
    c.textAlign = "center";
    const step = width >= 400 ? 3 : 6;
    for (let t = 0; t <= 24; t += step) {
      const x = xAt(t / 24);
      c.fillStyle = "#bed6f221";
      c.fillRect(x - 0.5, top, 1, height);
      c.fillStyle = "#bfd1e8";
      c.fillText(clock(fromHour + t), x, bottom + 14);
    }

    // 对同一路径分区裁剪，升落交点落在地平线上，两个采样点之间也连续。
    c.save();
    c.beginPath();
    c.rect(left - 1, top - 2, width + 2, horizon - top + 2);
    c.clip();
    const area = new Path2D(path);
    area.lineTo(right, bottom);
    area.lineTo(left, bottom);
    area.closePath();
    const fill = c.createLinearGradient(0, top, 0, horizon);
    fill.addColorStop(0, "#ffd2853b");
    fill.addColorStop(1, "#ffd28505");
    c.fillStyle = fill;
    c.fill(area);
    c.strokeStyle = gold;
    c.lineWidth = 2;
    c.lineJoin = "round";
    c.stroke(path);
    c.restore();
    c.save();
    c.beginPath();
    c.rect(left - 1, horizon, width + 2, bottom - horizon + 2);
    c.clip();
    c.strokeStyle = "#94aecb";
    c.lineWidth = 1.5;
    c.setLineDash([4, 4]);
    c.stroke(path);
    c.restore();

    const f = clamp((cursorHour - fromHour) / 24, 0, 1);
    const i = Math.min(last - 1, Math.floor(f * last));
    const alt = samples[i].alt + (samples[i + 1].alt - samples[i].alt) * (f * last - i);
    const x = xAt(f), y = yAt(alt);
    c.fillStyle = gold;
    c.fillRect(x - 0.65, top - 3, 1.3, height + 6);
    c.beginPath();
    c.arc(x, y, 4, 0, 2 * Math.PI);
    c.strokeStyle = "#0b172c";
    c.lineWidth = 3;
    c.stroke();
    c.fill();

    const label = clock(fromHour + f * 24) + "   " + alt.toFixed(1) + "°";
    c.font = "500 11px system-ui, sans-serif";
    const boxWidth = Math.ceil(c.measureText(label).width) + 14;
    const boxX = clamp(x - boxWidth / 2, left + 1, right - boxWidth - 1);
    const boxY = alt >= 0 ? bottom - 25 : top + 4;
    c.fillStyle = "#071328f2";
    c.beginPath();
    c.roundRect(boxX, boxY, boxWidth, 21, 5);
    c.fill();
    c.fillStyle = gold;
    c.fillText(label, boxX + boxWidth / 2, boxY + 10.5);
    c.restore();
    return hitTest;
  };
})();
