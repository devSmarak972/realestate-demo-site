// Floor plan and tower drawings as SVG strings. Pure functions, no DOM, so the tests can run them in Node.
// The plans are layout sketches generated from bedrooms, bathrooms and size. They are not to scale.

const seedOf = (l) => Number(String(l.id).replace(/\D/g, '')) || 1;
const r1 = (n) => Math.round(n * 10) / 10;

// Rooms in plan units (0..1 of the inner box). Living on the left, bedrooms stacked on the right.
export function planRooms(l) {
  const seed = seedOf(l);
  const beds = Math.max(0, Math.min(5, l.beds | 0));
  const rooms = [];
  if (beds === 0) {
    rooms.push({ name: 'Living and sleeping', x: 0, y: 0, w: 0.66, h: 1 });
    rooms.push({ name: 'Kitchen', x: 0.66, y: 0, w: 0.34, h: 0.55 });
    rooms.push({ name: 'Bath', x: 0.66, y: 0.55, w: 0.34, h: 0.45 });
  } else {
    const lf = 0.42 + (seed % 5) * 0.025;
    rooms.push({ name: 'Living', x: 0, y: 0, w: lf, h: 0.62 });
    rooms.push({ name: 'Kitchen', x: 0, y: 0.62, w: lf * 0.6, h: 0.38 });
    rooms.push({ name: 'Bath', x: lf * 0.6, y: 0.62, w: lf * 0.4, h: 0.38 });
    const rw = 1 - lf, rh = 1 / beds;
    const ensuite = l.baths > 1;
    for (let i = 0; i < beds; i++) {
      const w = i === 0 && ensuite ? rw * 0.66 : rw;
      rooms.push({ name: i === 0 ? 'Main bed' : 'Bed ' + (i + 1), x: lf, y: i * rh, w, h: rh });
    }
    if (ensuite) rooms.push({ name: 'Ensuite', x: lf + rw * 0.66, y: 0, w: rw * 0.34, h: rh });
  }
  const total = rooms.reduce((s, r) => s + r.w * r.h, 0);
  return rooms.map((r) => ({ ...r, sqft: Math.round((r.w * r.h / total) * l.sqft) }));
}

// opts.labels: draw room names. opts.big: thicker lines for the hero plan.
export function planSVG(l, opts = {}) {
  const W = 400, H = 260, P = 22, IW = W - P * 2, IH = H - P * 2 - 14;
  const rooms = planRooms(l);
  const X = (u) => r1(P + u * IW), Y = (u) => r1(P + u * IH);
  const sw = opts.big ? 2.6 : 2;
  let fills = '', walls = '', doors = '', labels = '', wins = '';
  rooms.forEach((r, i) => {
    const x = X(r.x), y = Y(r.y), w = r1(r.w * IW), h = r1(r.h * IH);
    fills += `<rect class="room" data-i="${i}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
    walls += `<path class="wall" pathLength="1" d="M${x} ${y}h${w}v${h}h${-w}Z" stroke-width="${sw}"/>`;
    if (i > 0) {
      // Door: 14 unit leaf with its swing arc on the room's left wall
      const dx = x, dy = r1(y + Math.min(h - 18, 8)), d = 14;
      doors += `<path class="door" pathLength="1" d="M${dx} ${dy}l${d} 0M${dx} ${dy}a${d} ${d} 0 0 1 ${d} ${d}"/>`;
    }
    if (opts.labels !== false && w > 46 && h > 26) {
      const fs = opts.big ? 10 : 9;
      labels += `<text class="label" x="${r1(x + 6)}" y="${r1(y + 6 + fs)}" font-size="${fs}">${r.name}</text>` +
        `<text class="label label-sm" x="${r1(x + 6)}" y="${r1(y + 8 + fs * 2)}" font-size="${fs - 1.5}">${r.sqft} sq ft</text>`;
    }
  });
  // Windows on the top and right outside walls (most towers here have glazing on two faces)
  const top = rooms.filter((r) => r.y === 0);
  top.forEach((r) => { wins += `<path class="win" pathLength="1" d="M${r1(X(r.x) + 10)} ${P}H${r1(X(r.x + r.w) - 10)}"/>`; });
  rooms.filter((r) => Math.abs(r.x + r.w - 1) < 1e-6).forEach((r) => {
    wins += `<path class="win" pathLength="1" d="M${X(1)} ${r1(Y(r.y) + 8)}V${r1(Y(r.y + r.h) - 8)}"/>`;
  });
  const dim = `<path class="dim" pathLength="1" d="M${P} ${H - 12}H${W - P}M${P} ${H - 16}v8M${W - P} ${H - 16}v8"/>` +
    `<text class="label label-dim" x="${W / 2}" y="${H - 16}" text-anchor="middle" font-size="9">${l.sqft.toLocaleString('en-US')} sq ft, sketch not to scale</text>`;
  const title = `${l.beds === 0 ? 'Studio' : l.beds + ' bed'} ${l.type.toLowerCase()} layout sketch, ${l.sqft} sq ft`;
  return `<svg class="plan" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">` +
    `<g class="fills">${fills}</g><g class="sun"></g><g class="walls">${walls}</g><g class="wins">${wins}</g>` +
    `<g class="doors">${doors}</g><g class="labels">${labels}</g><g class="dims">${dim}</g></svg>`;
}

// Hero tower: 24 floors, each a group the scroll timeline lights in turn. Floor 24 has id f24.
export function towerSVG(floors = 24) {
  const W = 600, H = 900, base = 800, fh = 26, tw = 170, tx = 250;
  let back = '', mid = '', tower = '';
  const blocks = [[20, 260, 70], [96, 420, 54], [160, 330, 80], [452, 380, 60], [520, 250, 66]];
  blocks.forEach(([x, h, w], i) => {
    back += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="var(--t-back)"/>`;
    for (let y = base - h + 14; y < base - 10; y += 22) back += `<rect class="bw" x="${x + 8}" y="${y}" width="${w - 16}" height="4" fill="var(--t-glass)" opacity="${0.15 + (i % 3) * 0.08}"/>`;
  });
  [[60, 520, 84], [470, 600, 90]].forEach(([x, h, w]) => {
    mid += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="var(--t-mid)"/><path d="M${x} ${base - h}l${w / 2} -40l${w / 2} 40z" fill="var(--t-mid)"/>`;
  });
  for (let f = 1; f <= floors; f++) {
    const y = base - f * fh;
    let win = '';
    for (let k = 0; k < 6; k++) win += `<rect x="${tx + 12 + k * 26.5}" y="${y + 6}" width="20" height="${fh - 11}" rx="1"/>`;
    tower += `<g class="floor" id="f${f}" data-f="${f}"><rect class="slab" x="${tx}" y="${y}" width="${tw}" height="${fh}"/><g class="glass">${win}</g></g>`;
  }
  const crown = base - floors * fh;
  tower += `<path class="crown" d="M${tx} ${crown}L${tx + tw / 2} ${crown - 90}L${tx + tw} ${crown}Z"/><path class="mast" pathLength="1" d="M${tx + tw / 2} ${crown - 90}v-60"/>`;
  return `<svg class="tower" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop class="sky-a" offset="0"/><stop class="sky-b" offset="1"/></linearGradient></defs>
<rect class="skybox" width="${W}" height="${H}" fill="url(#sky)"/>
<g class="sunpath"><circle class="sun-disc" cx="90" cy="420" r="34"/></g>
<g class="layer-back">${back}</g><g class="layer-mid">${mid}</g><g class="layer-tower">${tower}</g>
<g class="water"><rect x="0" y="${base}" width="${W}" height="${H - base}"/>
<path class="wave w1" d="M0 ${base + 22}q25-8 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0"/>
<path class="wave w2" d="M0 ${base + 48}q25-8 50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0t50 0"/></g>
</svg>`;
}
