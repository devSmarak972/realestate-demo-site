// Checks the generated drawings: every listing gets a valid plan, room areas add up, rooms stay inside the outline.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planRooms, planSVG, towerSVG } from '../js/plan.js';

const listings = JSON.parse(readFileSync(new URL('../data/listings.json', import.meta.url)));

for (const l of listings) {
  const rooms = planRooms(l);
  const beds = rooms.filter((r) => /bed/i.test(r.name)).length;
  if (l.beds === 0) assert.ok(rooms.some((r) => r.name === 'Living and sleeping'), l.id + ' studio');
  else assert.equal(beds, Math.min(l.beds, 5), l.id + ' bedroom count');
  const total = rooms.reduce((s, r) => s + r.sqft, 0);
  assert.ok(Math.abs(total - l.sqft) <= rooms.length, `${l.id} areas add up (${total} vs ${l.sqft})`);
  for (const r of rooms) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9, `${l.id} ${r.name} inside outline`);
  }
  const svg = planSVG(l);
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), l.id + ' svg closes');
  assert.equal((svg.match(/class="wall"/g) || []).length, rooms.length, l.id + ' one wall path per room');
  assert.ok(svg.includes('sketch not to scale'), l.id + ' honest caption');
}

const t = towerSVG(24);
assert.equal((t.match(/class="floor"/g) || []).length, 24, 'tower has 24 floors');
assert.ok(t.includes('id="f24"'), 'floor 24 is addressable');

console.log('plan tests passed');
