// A 360° cylindrical landscape. Bearings, including all the trees, repeat at north.
(() => {
  const W = 5760, H = 144, unit = W / 360;
  const mix = (a, b, k) => a + (b - a) * k;
  const clamp = x => Math.max(0, Math.min(1, x));
  const index = x => (x % W + W) % W;
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // A periodic height field with irregular, progressively smaller features.
  function noise(seed, period, decay = .62) {
    const rnd = random(seed);
    const values = new Float32Array(W);
    for (let amp = 1; period >= 1; amp *= decay, period /= 2) {
      const n = Math.round(W / period);
      const knots = Float32Array.from({length:n}, () => 2 * rnd() - 1);
      for (let x = 0; x < W; x++) {
        const f = x * n / W, i = Math.floor(f);
        values[x] += amp * mix(knots[i], knots[(i + 1) % n], f - i);
      }
    }
    return values;
  }

  // Broad passes recorded as [bearing, height]. Finer ridgelines vary independently.
  const contours = [
    [[0,67],[11,103],[17,89],[23,124],[31,80],[38,91],[48,57],[57,82],[66,71],
     [74,94],[83,82],[89,117],[93,105],[98,129],[104,90],[108,98],[117,63],
     [123,55],[132,74],[136,66],[145,109],[149,90],[157,122],[166,70],
     [172,83],[181,54],[192,88],[198,76],[207,113],[213,96],[217,104],[225,72],[230,83],
     [241,51],[247,69],[252,60],[262,110],[266,93],[272,120],[283,100],[291,84],[297,122],[302,97],
     [307,109],[322,69],[333,92],[341,70],[346,77],[353,53],[360,67]],
    [[0,30],[18,70],[30,43],[38,81],[55,40],[64,45],[77,86],[82,62],[88,78],
     [97,45],[103,58],[114,38],[127,26],[140,55],[146,47],[152,63],[160,79],
     [168,50],[177,32],[194,47],[201,68],[207,57],[221,83],[226,55],[234,42],
     [241,26],[248,37],[262,60],[269,78],[279,37],[291,73],[305,52],[317,81],[337,51],[352,40],[360,30]],
    [[0,16],[22,40],[50,20],[73,48],[84,32],[93,40],[110,17],[121,23],[128,14],
     [138,20],[153,42],[167,28],[178,14],[201,38],[236,19],[243,13],[267,45],[280,17],
     [286,34],[302,25],[317,46],[332,27],[344,36],[360,16]],
    [[0,4],[26,12],[51,5],[84,15],[104,9],[113,4],[123,7],[129,3],[139,6],
     [152,17],[178,4],[223,13],[240,4],[247,7],[266,15],[278,4],[289,14],[311,5],[325,12],[360,4]]
  ];

  function profile(layer) {
    const pts = contours[layer], values = noise(347 + layer * 2024, 104, [.64,.63,.52,.52][layer]);
    let n = 1;
    const roughness = [9.5,6,3,1.8][layer];
    for (let x = 0; x < W; x++) {
      if (x > pts[n][0] * unit) n++;
      const [a, low] = pts[n - 1], [b, high] = pts[n];
      const t = (x / unit - a) / (b - a);
      const altitude = mix(low, high, t) + values[x] * roughness;
      values[x] = Math.min(H - 3, Math.max(2, altitude));
    }
    return values;
  }

  // The mountain crests are displaced along their steepest slopes. Cache the
  // lighting and snow deposition once for the whole panorama.
  function relief(profiles) {
    const light = new Uint8Array(W * H), snow = new Uint8Array(W * H);
    for (let layer = 0; layer < 2; layer++) {
      const edge = profiles[layer];
      const ravine = noise(2001 + layer * 39, 54);
      const wind = noise(771 + layer * 81, 88, .44);
      const grain = noise(492 + layer, 13, .74);
      const bevel = new Float32Array(W), drift = new Float32Array(W);
      const cap = new Float32Array(W);
      for (let x = 0; x < W; x++) {
        const slope = (edge[index(x + 9)] - edge[index(x - 9)]) / 18;
        const face = (edge[index(x + 2)] - edge[index(x - 2)]) / 4;
        const crevice = ravine[x] + .32 * grain[x];
        bevel[x] = clamp(.42 + .32 * slope + .29 * face + .23 * crevice);
        drift[x] = .44 * wind[x] + .42 * (edge[index(x + 30)] - edge[index(x - 30)]) / 32 - .06;
        cap[x] = 13 * crevice + 17 * bevel[x] - 8 * Math.abs(face) + 4 * grain[x] - 17 * layer;
      }
      for (let x = 0; x < W; x++) {
        const end = Math.max(1, Math.floor(profiles[layer + 1][x]) - 1);
        const peak = edge[x], offset = drift[x];
        let seq = (x * 371 + 18) % (W - H);
        for (let z = Math.floor(peak); z >= end; z--) {
          const detail = grain[seq++];
          const depth = peak - z;
          const k = (W + x + Math.round(depth * offset +
            1.3 * grain[(x + z) % W] + .65 * grain[(W + 2 * x - z) % W] +
            depth * .07 * ravine[(x + z) % W])) % W;
          const i = (H - z) * W + x;
          light[i] = (clamp(bevel[k] + detail * .067) * 255) | 0;
          snow[i] = Math.max(0, z + cap[k] + 5 * detail);
        }
      }
    }
    const mist = noise(313, 191, .42);
    // Cache the solid runs of each row. Recolouring walks contiguous pixels and
    // skips empty sky, buried slopes and the forest floor.
    const rows = [[], []];
    for (let layer = 0; layer < 2; layer++) {
      const upper = profiles[layer], lower = profiles[layer + 1];
      for (let z = 1; z < H; z++) {
        let start = -1;
        for (let x = 0; x <= W; x++) {
          if (x < W && z <= upper[x] && z + 2 > lower[x]) {
            if (start < 0) start = x;
          } else if (start >= 0) {
            rows[layer].push([z, start, x]);
            start = -1;
          }
        }
      }
    }
    return {light, snow, mist, rows};
  }

  function pine(c, x, foot, size, rand) {
    const radius = size * (.11 + .105 * rand());
    const tip = x + (rand() - .5) * size * .13;
    c.moveTo(tip, foot - size);
    for (let n = 1; n <= 5; n++) {
      const y = foot - size * (1 - n / 5);
      const r = radius * (.24 + .76 * n / 5);
      c.lineTo(x - r * (.6 + .65 * rand()), y);
      c.lineTo(x - r * .31, y - .07 * size);
    }
    c.lineTo(x, foot + 1);
    for (let n = 5; n > 0; n--) {
      const y = foot - size * (1 - n / 5);
      const r = radius * (.24 + .76 * n / 5);
      c.lineTo(x + r * .31, y - .07 * size);
      c.lineTo(x + r * (.6 + .65 * rand()), y);
    }
    c.closePath();
  }

  function strip(height) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = height;
    return canvas;
  }

  // Pine outlines are independent of weather, season and solar elevation.
  // Store only the coastal bands, not another two full panoramas.
  function forestMask(edge, near) {
    const mask = strip(near ? 48 : 68);
    const c = mask.getContext('2d');
    c.translate(0, mask.height - H);
    const rnd = random(near ? 12731 : 39085);
    const groves = noise(near ? 311 : 17, 65, .43);
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W; x++) c.lineTo(x, H - edge[x % W]);
    c.lineTo(W, H);
    c.closePath();
    c.fill();
    c.beginPath();
    for (let x = 0; x < W; x += (near ? .98 : .82) + .55 * rnd()) {
      const i = Math.floor(x);
      const height = (near ? 10 : 5) * (.7 + .32 * groves[i]) * (.6 + rnd() ** 2 * 1.55);
      if (i % 20 === 0) {
        c.fill();
        c.beginPath();
      }
      pine(c, x, H - edge[i] + 1.5, height, rnd);
    }
    c.fill();
    c.resetTransform();
    return mask;
  }

  function forest(target, mask, near, season, day) {
    const c = mask.getContext('2d');
    const shades = near ?
      [['#102639','#265355'],['#0e2335','#215052'],['#1d2333','#55463e'],['#182d44','#46637b']] :
      [['#1c3349','#427076'],['#193046','#416b73'],['#2d3042','#70616a'],['#263b53','#667f98']];
    const grad = c.createLinearGradient(0, mask.height - (near ? 28 : 48), 0, mask.height);
    grad.addColorStop(0, shades[season][day]);
    grad.addColorStop(1, near ? ['#0b1928','#223d4b'][day] : ['#414b63','#8394a6'][day]);
    // The opaque gradient changes RGB while preserving the antialiased alpha.
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = grad;
    c.fillRect(0, 0, W, mask.height);
    target.drawImage(mask, 0, H - mask.height);
  }

  function hamlets(c, shore) {
    const rnd = random(2213);
    for (const bearing of [7, 40, 58, 91, 112, 134, 159, 188, 217, 235, 253, 275, 294, 321, 352]) {
      let x = bearing * unit;
      const count = 2 + Math.floor(rnd() * 5);
      for (let j = 0; j < count; j++) {
        x += 1.9 + rnd() * 8;
        const y = H - Math.min(shore[Math.floor(x)] * .65, 2.5 + rnd() * 4);
        const r = .44 + .48 * rnd();
        c.fillStyle = rnd() > .4 ? "#ffe2a6" : "#f5ae69";
        c.globalAlpha = .5 + rnd() * .5;
        c.shadowColor = "#ff9d49";
        c.shadowBlur = 4;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    c.shadowBlur = 0;
  }

  const palettes = [
    // shadowed rock, exposed rock, dark snow, bright snow, valley mist
    [[[56,66,93],[98,106,134],[88,104,137],[160,174,197],[128,123,149]],
     [[31,49,72],[67,77,107],[66,88,125],[127,151,179],[104,102,133]]],
    [[[76,99,129],[155,163,181],[153,183,207],[238,243,248],[192,196,216]],
     [[44,70,99],[104,127,148],[131,153,179],[208,224,235],[145,158,184]]]
  ];
  function paint(canvas, season, day) {
    const c = canvas.getContext('2d');
    const img = c.createImageData(W, H), pixels = img.data;
    const snowline = [89,108,96,67][season];
    const tint = [[-2,3,1],[-3,0,3],[8,1,-2],[2,5,10]][season];
    const {light, snow, mist, rows} = surface;
    // One palette per layer, indexed by lighting, to avoid interpolating the
    // rock shadow colors again in each pixel.
    for (let layer = 0; layer < 2; layer++) {
      const [a, b, s, t, fog] = palettes[day][layer];
      const stone = new Float32Array(768), ice = new Float32Array(768);
      for (let i = 0; i < 256; i++) {
        for (let k = 0; k < 3; k++) {
          stone[3*i+k] = mix(a[k], b[k], i / 255);
          ice[3*i+k] = mix(s[k], t[k], i / 255);
        }
      }
      for (const [z, start, end] of rows[layer]) {
        const cloud = 75 - 19 * layer - z;
        let i = (H - z) * W + start;
        for (let x = start; x < end; x++, i++) {
          const q = light[i] * 3;
          const snowCover = clamp((snow[i] - snowline) / 11);
          const f = clamp((cloud + mist[x] * 8) / 46), haze = .8 * f * f;
          for (let k = 0; k < 3; k++) {
            const rock = mix(stone[q+k], ice[q+k], snowCover);
            pixels[i * 4 + k] = mix(rock, fog[k], haze) + tint[k];
          }
          pixels[i * 4 + 3] = 255;
        }
      }
    }
    c.putImageData(img, 0, 0);
    forest(c, masks[0], false, season, day);
    forest(c, masks[1], true, season, day);
    if (!day) hamlets(c, profiles[3]);
  }

  let profiles, surface, masks, crest;
  const textures = [], seasons = [];

  function initProfiles() {
    profiles = contours.map((_, i) => profile(i));
    // Even the tallest forest tip is below this range of mountain peaks.
    crest = Uint8Array.from(profiles[0], (v, x) => H - Math.floor(Math.max(v, profiles[1][x])));
  }

  // Hit-test the same bilinear alpha as the texture, in CSS coordinates.
  // Avoid synchronous canvas readback for every star near the horizon.
  window.ridgeCovers = (x, y, width, height, az, span) => {
    if (!(x >= 0 && x < width && y >= 0 && y < height && span > 0) ||
        !Number.isFinite(x + y + width + height + az + span)) return false;
    if (!profiles) initProfiles();
    const u = index((az + (x / width - .5) * span) * unit - .5);
    const i = Math.floor(u), v = y / height * H + .5;
    return mix(clamp(v - crest[i]), clamp(v - crest[(i + 1) % W]), u - i) >= .5;
  };

  window.drawRidges = (ctx, width, height, az, span, season = 1, daylight = 0) => {
    if (!(width > 0 && height > 0 && span > 0) || !Number.isFinite(az + span)) return;
    if (!profiles) initProfiles();
    if (!surface) {
      surface = relief(profiles);
      masks = [forestMask(profiles[2], false), forestMask(profiles[3], true)];
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    const px = width / span;
    const start = ((az - span / 2) % 360 + 360) % 360;
    for (let day = 0; day <= 1; day++) {
      if ((!day && daylight >= 1) || (day && daylight <= 0)) continue;
      // Keep at most one panorama for each light state across all seasons.
      if (seasons[day] !== season) {
        if (!textures[day]) textures[day] = strip(H);
        paint(textures[day], season, day);
        seasons[day] = season;
      }
      if (day) ctx.globalAlpha *= clamp(daylight);
      for (let angle = -start; angle < span; angle += 360) {
        // Only submit visible source columns, plus a texel for interpolation.
        const left = Math.max(0, Math.floor(-angle * unit) - 1);
        const right = Math.min(W, Math.ceil((span - angle) * unit) + 1);
        const dx = (angle + left / unit) * px, dw = (right - left) / unit * px;
        ctx.drawImage(textures[day], left, 0, right - left, H, dx, 0, dw, height);
      }
    }
    ctx.restore();
  };
})();
