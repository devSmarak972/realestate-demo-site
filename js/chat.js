// Scripted listings assistant. Deterministic answers from data/listings.json.
// Optional OpenAI-compatible backend (CONFIG.ai) only handles messages the script does not understand.
import { filterListings, parseQuery, detectIntent, priceLabel, bedLabel, fmtAED } from './lib.js';
import { listingsReady, openListing, bookListing } from './app.js';
import { CONFIG } from './config.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DISCLOSURE = 'I am an automated assistant, not a person. I answer from the listings on this page.';

let listings = [];
let ctx = {};          // filters from the last search
let lastResults = [];  // listings shown in the last answer

document.body.insertAdjacentHTML('beforeend', `
  <button class="chat-toggle" id="chat-toggle" type="button" aria-expanded="false" aria-controls="chat-panel">
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
    Ask the assistant
  </button>
  <section class="chat-panel" id="chat-panel" role="dialog" aria-modal="false" aria-labelledby="chat-title" hidden>
    <div class="chat-head">
      <div><h2 id="chat-title">Listings assistant</h2><p>Automated, not a person</p></div>
      <button type="button" id="chat-close" aria-label="Close assistant">×</button>
    </div>
    <div class="chat-log" id="chat-log" role="log" aria-live="polite"></div>
    <div class="quick" id="chat-quick"></div>
    <form class="chat-form" id="chat-form">
      <label for="chat-input" class="sr-only">Message</label>
      <input id="chat-input" autocomplete="off" maxlength="300" placeholder="Try: 2 bed in Marina under 2.5m">
      <button class="btn btn-ink btn-sm" type="submit">Send</button>
    </form>
  </section>`);

const $ = (s) => document.querySelector(s);
const log = $('#chat-log'), panel = $('#chat-panel'), toggle = $('#chat-toggle'), input = $('#chat-input');

function say(html, who = 'bot') {
  const div = document.createElement('div');
  div.className = 'msg msg-' + who;
  if (who === 'user') div.textContent = html; else div.innerHTML = html;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function quick(options) {
  $('#chat-quick').innerHTML = options.map((o) => `<button type="button">${esc(o)}</button>`).join('');
}

function miniList(items) {
  return '<div class="mini">' + items.map((l) => `<div class="mini-item">
    <strong>${bedLabel(l.beds)} ${l.type.toLowerCase()}, ${esc(l.area)}</strong>
    <span>${priceLabel(l)} · ${l.sqft.toLocaleString('en-US')} sq ft · Ref ${l.id}</span>
    <div class="row"><button class="btn btn-ghost btn-sm" type="button" data-chat-open="${l.id}">Details</button>
    <button class="btn btn-ink btn-sm" type="button" data-chat-book="${l.id}">Book viewing</button></div>
  </div>`).join('') + '</div>';
}

function describe(q) {
  const parts = [];
  if (q.beds !== undefined) parts.push(q.beds === 0 ? 'studios' : q.beds >= 4 ? '4+ bed homes' : `${q.beds} bed homes`);
  else parts.push(q.type ? q.type.toLowerCase() + 's' : 'homes');
  if (q.beds !== undefined && q.type) parts[0] += ` (${q.type.toLowerCase()})`;
  if (q.purpose) parts.push(q.purpose === 'rent' ? 'to rent' : 'to buy');
  if (q.area) parts.push('in ' + q.area);
  if (q.maxPrice) parts.push('up to ' + fmtAED(q.maxPrice));
  return parts.join(' ');
}

function search(q) {
  const res = filterListings(listings, { ...q, sort: 'price-asc' });
  lastResults = res;
  if (res.length) {
    say(`<p>I found ${res.length} ${res.length === 1 ? 'match' : 'matches'} for ${describe(q)}.</p>${miniList(res.slice(0, 4))}${res.length > 4 ? `<p>Showing the 4 cheapest. Use the filters on the page to see all ${res.length}.</p>` : ''}`);
    quick(['Book a viewing', 'Start over']);
    return;
  }
  // Nothing matched: drop the budget, then the bedrooms, and say what was relaxed
  const loose = filterListings(listings, { ...q, maxPrice: 0, sort: 'price-asc' });
  const looser = loose.length ? loose : filterListings(listings, { area: q.area, purpose: q.purpose, sort: 'price-asc' });
  lastResults = looser;
  if (looser.length) {
    say(`<p>No ${describe(q)} right now. The closest ${loose.length ? 'without the budget limit' : 'in that area'}:</p>${miniList(looser.slice(0, 3))}`);
  } else {
    say(`<p>No ${describe(q)} on our list at the moment. Leave your details in the booking form notes and the team will look for you.</p>`);
  }
  quick(['Start over', 'Rentals under 150k', 'Villas to buy']);
}

function book(text) {
  const ref = text.toUpperCase().match(/HK-?\d{3}/);
  const id = ref ? ref[0].replace(/HK-?/, 'HK-') : lastResults.length === 1 ? lastResults[0].id : '';
  const l = listings.find((x) => x.id === id);
  if (l) {
    say(`<p>Good choice. I will open the booking form with ${esc(l.id)} selected. Fill in your name, number and a time, and the team confirms within two working hours.</p>
      <div class="mini"><button class="btn btn-ink btn-sm" type="button" data-chat-book="${l.id}">Open booking form</button></div>`);
  } else if (lastResults.length) {
    say(`<p>Which one would you like to see? Tap Book viewing on a home below, or give me its reference, for example ${lastResults[0].id}.</p>${miniList(lastResults.slice(0, 3))}`);
  } else {
    say('<p>Tell me what you are looking for first, for example "2 bed to rent in Marina". Or go straight to the form.</p><div class="mini"><a class="btn btn-ghost btn-sm" href="#book">Go to booking form</a></div>');
  }
}

async function askAI(text) {
  const { endpoint, model, apiKey } = CONFIG.ai;
  const system = `You are the website assistant for Harbor & Key Properties, a fictional Dubai agency on a demo site. ${DISCLOSURE} Never claim or imply to be human. Only discuss these listings and how to book a viewing through the form on the page. Use plain short sentences. Listings JSON: ${JSON.stringify(listings)}`;
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: 'Bearer ' + apiKey } : {}) },
    body: JSON.stringify({ model, temperature: 0.2, messages: [{ role: 'system', content: system }, { role: 'user', content: text }] })
  });
  if (!r.ok) throw new Error('ai ' + r.status);
  let reply = (await r.json()).choices?.[0]?.message?.content || '';
  // Hard guard in case a model still says it is a person
  if (/\b(i am|i'm)\s+(a\s+)?(human|real person|person|member of (the )?staff)\b/i.test(reply)) reply = DISCLOSURE;
  return reply;
}

async function handle(text) {
  const t = text.trim();
  if (!t) return;
  say(t, 'user');
  if (/^(start over|reset|clear)$/i.test(t)) { ctx = {}; lastResults = []; say('<p>Cleared. What are you looking for?</p>'); quick(starter); return; }
  const intent = detectIntent(t);
  if (intent === 'human') {
    say(`<p>${DISCLOSURE}</p><p>To reach a person on the team, use the WhatsApp button or the booking form. They reply Saturday to Thursday, 9am to 7pm.</p>`);
    return;
  }
  if (intent === 'book') return book(t);
  if (intent === 'mortgage') {
    say('<p>The calculator on this page gives a monthly estimate in AED. Most buyers put down at least 20%. Open any home for sale and press Estimate mortgage to prefill its price.</p><div class="mini"><a class="btn btn-ghost btn-sm" href="#mortgage">Open calculator</a></div>');
    return;
  }
  if (intent === 'contact') {
    say('<p>The team is on WhatsApp, Saturday to Thursday, 9am to 7pm. Use the green button at the bottom of the screen. For a viewing, the booking form is fastest.</p>');
    return;
  }
  if (intent === 'greet') { say('<p>Hello. Tell me the area, bedrooms and budget, and I will list what matches.</p>'); quick(starter); return; }

  const q = parseQuery(t);
  if (Object.keys(q).length) {
    // "what about rent" or "only villas" refine the last search, anything else starts a new one
    ctx = /^(and|what about|how about|only|also|cheaper|instead)\b/i.test(t) ? { ...ctx, ...q } : q;
    return search(ctx);
  }
  if (CONFIG.ai.enabled && CONFIG.ai.endpoint) {
    try { const reply = await askAI(t); if (reply) { say(`<p>${esc(reply)}</p>`); return; } } catch { /* fall through to the scripted help */ }
  }
  say('<p>I did not catch that. I can search by area, bedrooms, buy or rent and budget, for example "3 bed villa to rent in Dubai Hills" or "studio in JVC under 700k". I can also help you book a viewing.</p>');
  quick(starter);
}

const starter = ['2 bed in Marina under 2.5m', 'Studio to rent under 80k', 'Villas to buy', 'Are you a person?'];

function setOpen(open) {
  panel.hidden = !open;
  toggle.hidden = open;
  toggle.setAttribute('aria-expanded', String(open));
  if (open) {
    if (!log.children.length) {
      say(`<p>Hello. ${DISCLOSURE}</p><p>Ask me for a home by area, bedrooms and budget, or to book a viewing.</p>`);
      quick(starter);
    }
    input.focus();
  } else toggle.focus();
}

toggle.addEventListener('click', () => setOpen(true));
$('#chat-close').addEventListener('click', () => setOpen(false));
panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; handle(v); });
$('#chat-quick').addEventListener('click', (e) => { if (e.target.matches('button')) handle(e.target.textContent); });
log.addEventListener('click', (e) => {
  const o = e.target.closest('[data-chat-open]'), b = e.target.closest('[data-chat-book]'), a = e.target.closest('a[href^="#"]');
  if (o) openListing(o.dataset.chatOpen);
  if (b) { setOpen(false); bookListing(b.dataset.chatBook); }
  if (a && window.matchMedia('(max-width: 639px)').matches) setOpen(false);
});

listingsReady.then((d) => { listings = d; }).catch(() => {});
