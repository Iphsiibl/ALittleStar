// Equal-angle map. The upper left corner is 180° W, 90° N.
(() => {
  const cities = [
    [39.9, 116.4, '北京'], [-33.9, 151.2, '悉尼'], [40.7, -74, '纽约'],
    [-33.9, 18.4, '开普敦'], [51.5, -0.1, '伦敦'], [-23.6, -46.6, '圣保罗'],
    [19.1, 72.9, '孟买'], [34.1, -118.2, '洛杉矶']
  ];
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const tenth = x => Math.round(x * 10) / 10;

  function makeLand(topology) {
    const {scale, translate} = topology.transform;
    const arcs = topology.arcs.map(arc => {
      let x = 0, y = 0;
      return arc.map(([dx, dy]) => [
        180 + translate[0] + (x += dx) * scale[0],
        90 - translate[1] - (y += dy) * scale[1]
      ]);
    });
    const path = new Path2D();
    for (const poly of topology.objects.land.geometries[0].arcs) {
      for (const ring of poly) {
        let start, last;
        for (const index of ring) {
          const points = index < 0 ? arcs[~index].slice().reverse() : arcs[index];
          for (const [x, y] of points) {
            if (last === undefined) {
              start = last = x;
              path.moveTo(x, y);
            } else {
              // Continue across the date line on the nearest copy of the world.
              last = x + 360 * Math.round((last - x) / 360);
              path.lineTo(last, y);
            }
          }
        }
        if (Math.abs(last - start) > 180) {
          // Antarctica wraps around the pole.
          path.lineTo(last, 181);
          path.lineTo(start, 181);
        }
        path.closePath();
      }
    }
    return path;
  }

  window.mountWorld = (canvas, onSelect) => {
    const land = makeLand(window.coastTopology);
    const base = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, selected, hover, markers = [];
    const point = ([lat, lon]) => [(180 + lon) / 360 * w, (90 - lat) / 180 * h];

    function drawBase() {
      const c = base.getContext('2d');
      c.setTransform(base.width / w, 0, 0, base.height / h, 0, 0);
      c.fillStyle = '#0b1a32';
      c.fillRect(0, 0, w, h);
      const sea = c.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, '#101f38');
      sea.addColorStop(.55, '#102b44');
      sea.addColorStop(1, '#0a152b');
      c.fillStyle = sea;
      c.fillRect(0, 0, w, h);
      const landColor = c.createLinearGradient(0, 0, 0, h);
      landColor.addColorStop(0, '#416583');
      landColor.addColorStop(.55, '#3b7285');
      landColor.addColorStop(1, '#355070');
      c.fillStyle = landColor;
      c.strokeStyle = '#9ed3db84';
      c.lineWidth = 250 / w;
      for (const shift of [-w, 0, w]) {
        c.save();
        c.translate(shift, 0);
        c.scale(w / 360, h / 180);
        c.fill(land, 'evenodd');
        c.stroke(land);
        c.restore();
      }
      c.lineWidth = .7;
      c.strokeStyle = '#bcdfed30';
      c.beginPath();
      for (let n = 1; n < 12; n++) {
        c.moveTo(w * n / 12, 0);
        c.lineTo(w * n / 12, h);
        if (n < 6) {
          c.moveTo(0, h * n / 6);
          c.lineTo(w, h * n / 6);
        }
      }
      c.stroke();
      c.strokeStyle = '#c2e2fc59';
      c.setLineDash([4, 5]);
      c.beginPath();
      c.moveTo(0, h / 2);
      c.lineTo(w, h / 2);
      c.stroke();
      c.setLineDash([]);
      markers = [];
      c.font = (w < 480 ? 11 : 12) + 'px system-ui, sans-serif';
      c.textBaseline = 'middle';
      for (const city of cities) {
        const [x, y] = point(city);
        const name = city[2], len = c.measureText(name).width;
        const tx = clamp(x - len / 2, 3, w - len - 3), ty = y + 15;
        if (markers.some(m => Math.abs(m.y - y) < 27 &&
          tx < m.tx + m.len + 6 && m.tx < tx + len + 6)) continue;
        markers.push({city, x, y, tx, ty, len});
        c.fillStyle = '#f0fbff';
        c.strokeStyle = '#0c1d36';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(x, y, 2.8, 0, 2 * Math.PI);
        c.stroke();
        c.fill();
        c.shadowColor = '#020e24';
        c.shadowBlur = 4;
        c.fillText(name, tx, ty);
        c.shadowBlur = 0;
      }
    }

    function draw() {
      if (!w || !h) return;
      ctx.drawImage(base, 0, 0, w, h);
      ctx.save();
      if (selected) {
        const [x, y] = point(selected);
        ctx.shadowColor = '#ffb95e';
        ctx.shadowBlur = 6;
        ctx.strokeStyle = ctx.fillStyle = '#ffdfa3';
        ctx.lineWidth = 1.6;
        for (const r of [8, 3.6]) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          if (r === 8) ctx.stroke();
          else ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
      if (hover) {
        const [x, y] = point(hover);
        const [lat, lon, name] = hover;
        const text = (name ? name + '  ' : '') + Math.abs(lat).toFixed(1)
          + (lat < 0 ? '°S  ' : '°N  ') + Math.abs(lon).toFixed(1) + (lon < 0 ? '°W' : '°E');
        ctx.strokeStyle = '#ffdfa3ae';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y); ctx.lineTo(w, y);
        ctx.moveTo(x, 0); ctx.lineTo(x, h);
        ctx.stroke();
        ctx.font = '12px system-ui, sans-serif';
        const len = ctx.measureText(text).width + 18;
        const left = clamp(x - len / 2, 4, w - len - 4);
        const top = y >= 42 ? y - 39 : y + 13;
        ctx.fillStyle = '#081323f5';
        ctx.beginPath();
        ctx.roundRect(left, top, len, 26, 6);
        ctx.fill();
        ctx.fillStyle = '#ffdfa3';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, left + 9, top + 13);
      }
      ctx.restore();
    }

    function resize() {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (width === w && height === h && Math.round(width * dpr) === canvas.width) return;
      w = width;
      h = height;
      canvas.width = base.width = Math.round(w * dpr);
      canvas.height = base.height = Math.round(h * dpr);
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      drawBase();
      draw();
    }
    function locate(e) {
      const rect = canvas.getBoundingClientRect();
      const x = clamp((e.clientX - rect.left) / rect.width, 0, 1) * w;
      const y = clamp((e.clientY - rect.top) / rect.height, 0, 1) * h;
      const radius = e.pointerType === 'touch' ? 9 : 5;
      const match = markers.find(m => Math.hypot(x - m.x, y - m.y) < radius ||
        (x >= m.tx && x <= m.tx + m.len && Math.abs(y - m.ty) <= 6));
      return match ? match.city : [tenth(90 - y / h * 180), tenth(x / w * 360 - 180)];
    }
    canvas.style.cursor = 'crosshair';
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      hover = locate(e);
      draw();
    });
    canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
    canvas.addEventListener('click', e => {
      selected = locate(e);
      hover = null;
      draw();
      onSelect(...selected);
    });
    new ResizeObserver(resize).observe(canvas);
    resize();
    return (lat, lon) => {
      selected = [lat, lon];
      hover = null;
      resize();
      draw();
    };
  };
})();
