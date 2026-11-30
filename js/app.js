import { AREAS, fmtAED, priceLabel, bedLabel, mortgage, filterListings } from './lib.js';
import { CONFIG } from './config.js';
import { planSVG } from './plan.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const LEADS_KEY = 'hk_leads';
export const WEBHOOK_KEY = 'hk_webhook';

export const listingsReady = fetch('data/listings.json').then((r) => {
  if (!r.ok) throw new Error('listings ' + r.status);
  return r.json();
});

const listed = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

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
  return `<li class="sheet-card" data-id="${l.id}">
    <div class="sc-plan">${planSVG(l)}</div>
    <div class="sc-body">
      <p class="sc-price"><span class="cnt" data-n="${l.price}">${fmtAED(l.price)}</span>${l.purpose === 'rent' ? ' <small>a year</small>' : ''}</p>
      <h3><button type="button" data-open="${l.id}">${esc(l.title)}</button></h3>
      <ul class="facts"><li>${bedLabel(l.beds)}</li><li>${l.baths} bath</li><li>${l.sqft.toLocaleString('en-US')} sq ft</li><li>${l.type}</li></ul>
      <dl class="titleblock">
        <div><dt>Ref</dt><dd>${l.id}</dd></div><div><dt>Area</dt><dd>${esc(l.area)}</dd></div>
        <div><dt>Listed</dt><dd>${listed(l.added)}</dd></div><div><dt>Status</dt><dd>${l.purpose === 'buy' ? 'For sale' : 'For rent'}</dd></div>
      </dl>
    </div>
  </li>`;
}

function render() {
  const res = filterListings(all, state);
  $('#grid').innerHTML = res.map(card).join('');
  $('#empty').hidden = res.length > 0;
  document.dispatchEvent(new CustomEvent('listings:render', { detail: { count: res.length } }));
  $('#count').textContent = `Showing ${res.length} of ${all.filter((l) => l.purpose === state.purpose).length} homes ${state.purpose === 'buy' ? 'for sale' : 'for rent'}${state.area ? ' in ' + state.area : ''}`;
}

export function openListing(id) {
  const l = all.find((x) => x.id === id);
  if (!l) return;
  const modal = $('#modal');
  $('#modal-body').innerHTML = `
    <button class="modal-close" type="button" aria-label="Close details">×</button>
    <div class="modal-plan">${planSVG(l, { big: true })}</div>
    <div class="modal-content">
      <p class="tag">${l.purpose === 'buy' ? 'For sale' : 'For rent'}, ref ${l.id}, listed ${listed(l.added)}</p>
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
  const tot = m.down + m.loan + m.totalInterest || 1;
  document.documentElement.style.setProperty('--st-down', (m.down / tot).toFixed(4));
  document.documentElement.style.setProperty('--st-loan', (m.loan / tot).toFixed(4));
  document.documentElement.style.setProperty('--st-int', (m.totalInterest / tot).toFixed(4));
  document.dispatchEvent(new CustomEvent('mortgage:calc', { detail: m }));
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
  status.textContent = `Thanks ${lead.name.split(' ')[0]}. ` + (sent
    ? `Your request for ${lead.date} is with us.`
    : saved
      ? `Your request for ${lead.date} is saved on this device. Online booking is not switched on yet, so it has not been sent.`
      : 'Online booking is not switched on yet, and your browser blocked saving, so this request was not kept.');
  status.focus();
  document.dispatchEvent(new CustomEvent('booking:sent'));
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
      `<option value="${l.id}">${l.id}, ${bedLabel(l.beds)}, ${esc(l.area)}, ${priceLabel(l)}</option>`).join(''));
    render();
  }).catch(() => {
    $('#count').textContent = 'Listings could not load. If you opened the file directly, run a local server (see README).';
  });
}

if (typeof document !== 'undefined' && document.getElementById('search')) init();
