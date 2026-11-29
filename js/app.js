import { AREAS, fmtAED, priceLabel, bedLabel, mortgage, filterListings } from './lib.js';
import { CONFIG } from './config.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const LEADS_KEY = 'hk_leads';
export const WEBHOOK_KEY = 'hk_webhook';

export const listingsReady = fetch('data/listings.json').then((r) => {
  if (!r.ok) throw new Error('listings ' + r.status);
  return r.json();
});

// Generated illustration per listing, so there are no stock photos. Towers for apartments, low houses otherwise.
export function art(l) {
  const h = l.hue;
  const sky = `hsl(${h} 45% 82%)`, sky2 = `hsl(${(h + 30) % 360} 50% 92%)`;
  const b1 = `hsl(${h} 22% 30%)`, b2 = `hsl(${h} 18% 44%)`, b3 = `hsl(${h} 14% 58%)`;
  const seed = Number(l.id.replace(/\D/g, ''));
  let shapes = '';
  if (l.type === 'Apartment') {
    for (let i = 0; i < 6; i++) {
      const w = 40 + ((seed * (i + 3)) % 30), x = i * 58 + ((seed + i * 7) % 20), ht = 90 + ((seed * (i + 5) * 13) % 120);
      shapes += `<rect x="${x}" y="${250 - ht}" width="${w}" height="${ht}" fill="${[b3, b2, b1][i % 3]}"/>`;
    }
    shapes += `<rect x="130" y="40" width="62" height="210" fill="${b1}"/>`;
    for (let y = 56; y < 240; y += 16) shapes += `<rect x="140" y="${y}" width="42" height="5" fill="${sky2}" opacity=".35"/>`;
  } else {
    const roofs = l.type === 'Villa' ? 2 : 4;
    for (let i = 0; i < roofs; i++) {
      const w = 320 / roofs, x = 40 + i * w;
      shapes += `<rect x="${x}" y="150" width="${w - 8}" height="100" fill="${i % 2 ? b2 : b1}"/>` +
        `<path d="M${x - 6} 152 L${x + (w - 8) / 2} 112 L${x + w - 2} 152Z" fill="${b3}"/>` +
        `<rect x="${x + w / 2 - 16}" y="200" width="20" height="50" fill="${sky2}" opacity=".5"/>`;
    }
    shapes += `<circle cx="20" cy="225" r="26" fill="hsl(${(h + 90) % 360} 30% 40%)"/><circle cx="385" cy="220" r="30" fill="hsl(${(h + 90) % 360} 30% 34%)"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs><rect width="400" height="250" fill="url(#g)"/><circle cx="${300 - (seed % 5) * 30}" cy="70" r="26" fill="#fff" opacity=".7"/>${shapes}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/* ---------- Listings, search and filters ---------- */
const BUDGETS = {
  buy: [1e6, 2e6, 3e6, 5e6, 1e7],
  rent: [8e4, 12e4, 2e5, 35e4, 5e5]
};
const state = { purpose: 'buy', area: '', maxPrice: 0, beds: '', type: '', sort: 'newest' };
let all = [];

function fillBudget() {
  const sel = $('#s-budget');
  sel.innerHTML = '<option value="0">Any budget</option>' +
    BUDGETS[state.purpose].map((v) => `<option value="${v}">${fmtAED(v)}${state.purpose === 'rent' ? ' a year' : ''}</option>`).join('');
  state.maxPrice = 0;
}

function card(l) {
  return `<li class="card listing">
    <img src="${art(l)}" alt="Illustration of a ${l.type.toLowerCase()} in ${esc(l.area)}" loading="lazy" decoding="async" width="400" height="250">
    <div class="listing-body">
      <span class="tag">${l.purpose === 'buy' ? 'For sale' : 'For rent'} · ${esc(l.area)}</span>
      <p class="price">${fmtAED(l.price)}${l.purpose === 'rent' ? ' <small>a year</small>' : ''}</p>
      <h3><button type="button" data-open="${l.id}">${esc(l.title)}</button></h3>
      <ul class="facts"><li>${bedLabel(l.beds)}</li><li>${l.baths} bath</li><li>${l.sqft.toLocaleString('en-US')} sq ft</li><li>${l.type}</li></ul>
    </div>
  </li>`;
}

function render() {
  const res = filterListings(all, state);
  $('#grid').innerHTML = res.map(card).join('');
  $('#empty').hidden = res.length > 0;
  $('#count').textContent = `Showing ${res.length} of ${all.filter((l) => l.purpose === state.purpose).length} homes ${state.purpose === 'buy' ? 'for sale' : 'for rent'}${state.area ? ' in ' + state.area : ''}`;
}

export function openListing(id) {
  const l = all.find((x) => x.id === id);
  if (!l) return;
  const modal = $('#modal');
  $('#modal-body').innerHTML = `
    <button class="modal-close" type="button" aria-label="Close details">×</button>
    <img src="${art(l)}" alt="Illustration of a ${l.type.toLowerCase()} in ${esc(l.area)}">
    <div class="modal-content">
      <span class="tag">${l.purpose === 'buy' ? 'For sale' : 'For rent'} · Ref ${l.id}</span>
      <h2 id="modal-title">${esc(l.title)}</h2>
      <p class="price">${priceLabel(l)}</p>
      <dl class="spec">
        <div><dt>Area</dt><dd>${esc(l.area)}</dd></div>
        <div><dt>Bedrooms</dt><dd>${bedLabel(l.beds)}</dd></div>
        <div><dt>Bathrooms</dt><dd>${l.baths}</dd></div>
        <div><dt>Size</dt><dd>${l.sqft.toLocaleString('en-US')} sq ft</dd></div>
      </dl>
      <p>${esc(l.description)}</p>
      <ul class="chips" aria-label="Features">${l.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="modal-actions">
        <button class="btn btn-ink" type="button" data-book="${l.id}">Book a viewing</button>
        ${l.purpose === 'buy' ? `<button class="btn btn-ghost" type="button" data-calc="${l.price}">Estimate mortgage</button>` : ''}
      </div>
    </div>`;
  if (!modal.open) modal.showModal();
  $('.modal-close', modal).focus();
}

export function bookListing(id) {
  const modal = $('#modal');
  if (modal.open) modal.close();
  $('#b-listing').value = id;
  location.hash = '#book';
  $('#b-name').focus({ preventScroll: true });
}

/* ---------- Mortgage ---------- */
function calc() {
  const f = $('#calc');
  const price = Number(f.price.value), down = Number(f.down.value), rate = Number(f.rate.value), years = Number(f.years.value);
  $('#m-down-out').textContent = down + '%';
  if (!(price > 0) || !(rate >= 0) || !(years >= 1 && years <= 30)) return;
  const m = mortgage(price, down, rate, years);
  $('#m-monthly').textContent = fmtAED(m.monthly);
  $('#m-loan').textContent = fmtAED(m.loan);
  $('#m-downamt').textContent = fmtAED(m.down);
  $('#m-interest').textContent = fmtAED(m.totalInterest);
  $('#m-dld').textContent = fmtAED(price * 0.04);
}

/* ---------- Booking form ---------- */
const localDate = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function validate(form) {
  const v = Object.fromEntries(new FormData(form));
  const errs = {};
  if (!v.listing) errs.listing = 'Choose the property you want to see.';
  if (!v.name || v.name.trim().length < 2) errs.name = 'Enter your name.';
  const digits = (v.phone || '').replace(/[^\d]/g, '');
  if (!/^\+?[\d\s()-]+$/.test(v.phone || '') || digits.length < 9 || digits.length > 15) errs.phone = 'Enter a mobile number, for example +971 50 123 4567.';
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errs.email = 'That email address looks incomplete.';
  const today = localDate();
  if (!v.date) errs.date = 'Pick a date.';
  else if (v.date < today) errs.date = 'Pick today or a later date.';
  if (!v.time) errs.time = 'Pick a time of day.';
  if (!form.consent.checked) errs.consent = 'We need your permission to contact you about the viewing.';
  for (const k of ['listing', 'name', 'phone', 'email', 'date', 'time', 'consent']) {
    $('#e-' + k).textContent = errs[k] || '';
    form[k].setAttribute('aria-invalid', errs[k] ? 'true' : 'false');
  }
  return { ok: Object.keys(errs).length === 0, v, first: Object.keys(errs)[0] };
}

export function saveLead(lead) {
  let leads = [];
  try { leads = JSON.parse(localStorage.getItem(LEADS_KEY) || '[]'); } catch { leads = []; }
  leads.unshift(lead);
  try { localStorage.setItem(LEADS_KEY, JSON.stringify(leads)); return true; } catch { return false; }
}

export function webhookUrl() {
  try { return localStorage.getItem(WEBHOOK_KEY) || CONFIG.webhookUrl; } catch { return CONFIG.webhookUrl; }
}

async function onBook(e) {
  e.preventDefault();
  const form = e.currentTarget, status = $('#b-status');
  const { ok, v, first } = validate(form);
  if (!ok) { form[first].focus(); status.className = 'form-status bad'; status.textContent = 'Please fix the highlighted fields.'; return; }
  const l = all.find((x) => x.id === v.listing);
  const lead = {
    id: 'L' + Date.now().toString(36), createdAt: new Date().toISOString(), source: 'website-form',
    listingId: v.listing, listingTitle: l ? l.title : '', name: v.name.trim(), phone: v.phone.trim(),
    email: (v.email || '').trim(), date: v.date, time: v.time, notes: (v.notes || '').trim(), status: 'new'
  };
  const saved = saveLead(lead);
  const hook = webhookUrl();
  let sent = false;
  if (hook) {
    try {
      const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
      sent = r.ok;
    } catch { sent = false; }
  }
  form.reset();
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.setAttribute('aria-invalid', 'false'));
  status.className = 'form-status ok';
  status.textContent = `Thanks ${lead.name.split(' ')[0]}. Your request for ${lead.date} is in.` +
    (saved ? ' In this demo it is stored in your browser, open /admin.html to see it.' : '') +
    (hook ? (sent ? ' It was also sent to the webhook.' : ' The webhook did not respond, so it is saved here only.') : '');
  status.focus();
}

/* ---------- Wire up ---------- */
function init() {
  $('#s-area').insertAdjacentHTML('beforeend', AREAS.map((a) => `<option>${a}</option>`).join(''));
  fillBudget();
  $('#b-date').min = localDate();
  $('#wa').href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(CONFIG.whatsappMessage)}`;

  document.querySelectorAll('input[name=purpose]').forEach((r) => r.addEventListener('change', () => {
    state.purpose = r.value; fillBudget(); render();
  }));
  $('#search').addEventListener('submit', (e) => {
    e.preventDefault();
    state.area = $('#s-area').value;
    state.maxPrice = Number($('#s-budget').value);
    render();
    location.hash = '#listings';
  });
  $('#toolbar').addEventListener('change', (e) => { state[e.target.name] = e.target.value; render(); });
  $('#clear-filters').addEventListener('click', () => {
    Object.assign(state, { area: '', maxPrice: 0, beds: '', type: '', sort: 'newest' });
    $('#toolbar').reset(); $('#s-area').value = ''; $('#s-budget').value = '0';
    render();
  });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open],[data-book],[data-calc],.modal-close');
    if (!t) return;
    if (t.dataset.open) openListing(t.dataset.open);
    else if (t.dataset.book) bookListing(t.dataset.book);
    else if (t.dataset.calc) { $('#modal').close(); $('#m-price').value = t.dataset.calc; calc(); location.hash = '#mortgage'; }
    else $('#modal').close();
  });
  // Close the modal when the backdrop is clicked
  $('#modal').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  $('#calc').addEventListener('input', calc);
  $('#calc').addEventListener('submit', (e) => e.preventDefault());
  calc();
  $('#booking').addEventListener('submit', onBook);

  listingsReady.then((data) => {
    all = data;
    $('#b-listing').insertAdjacentHTML('beforeend', all.map((l) =>
      `<option value="${l.id}">${l.id} · ${bedLabel(l.beds)}, ${esc(l.area)}, ${priceLabel(l)}</option>`).join(''));
    render();
  }).catch(() => {
    $('#count').textContent = 'Listings could not load. If you opened the file directly, run a local server (see README).';
  });
}

if (typeof document !== 'undefined' && document.getElementById('search')) init();
