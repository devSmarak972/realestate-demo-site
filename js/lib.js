// Pure helpers shared by the page, the chat assistant and the tests. No DOM access here.

export const AREAS = [
  'Dubai Marina', 'Downtown Dubai', 'Jumeirah Village Circle', 'Business Bay',
  'Arabian Ranches', 'Palm Jumeirah', 'Dubai Hills Estate'
];

export const fmtAED = (n) => 'AED ' + Math.round(n).toLocaleString('en-US');

export const priceLabel = (l) => fmtAED(l.price) + (l.purpose === 'rent' ? ' / year' : '');

export const bedLabel = (b) => (b === 0 ? 'Studio' : b + ' bed');

// Standard amortization: M = P * r / (1 - (1 + r)^-n), r = monthly rate, n = months.
export function monthlyPayment(principal, annualRatePct, years) {
  const n = Math.round(years * 12);
  if (principal <= 0 || n <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

export function mortgage(price, downPct, ratePct, years) {
  const loan = Math.max(0, price * (1 - downPct / 100));
  const monthly = monthlyPayment(loan, ratePct, years);
  const total = monthly * Math.round(years * 12);
  return { loan, monthly, totalInterest: Math.max(0, total - loan), down: price - loan };
}

// f = { area, purpose, maxPrice, beds, type, sort }. beds: '' any, number exact, 4 means 4+.
export function filterListings(list, f = {}) {
  const out = list.filter((l) =>
    (!f.area || l.area === f.area) &&
    (!f.purpose || l.purpose === f.purpose) &&
    (!f.maxPrice || l.price <= f.maxPrice) &&
    (f.beds === undefined || f.beds === '' || (Number(f.beds) >= 4 ? l.beds >= 4 : l.beds === Number(f.beds))) &&
    (!f.type || l.type === f.type)
  );
  const sorts = {
    newest: (a, b) => b.added.localeCompare(a.added),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    size: (a, b) => b.sqft - a.sqft
  };
  return out.sort(sorts[f.sort] || sorts.newest);
}

const AREA_WORDS = [
  [/marina/, 'Dubai Marina'],
  [/downtown|burj|boulevard/, 'Downtown Dubai'],
  [/\bjvc\b|village circle/, 'Jumeirah Village Circle'],
  [/business bay|\bbb\b/, 'Business Bay'],
  [/ranches/, 'Arabian Ranches'],
  [/palm/, 'Palm Jumeirah'],
  [/hills/, 'Dubai Hills Estate']
];
const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };

// Turns "2 bed in marina under 2.5m" into filters. Returns only what it found.
export function parseQuery(text) {
  const t = ' ' + text.toLowerCase().replace(/,/g, '') + ' ';
  const q = {};
  for (const [re, area] of AREA_WORDS) if (re.test(t)) { q.area = area; break; }
  if (/\b(rent|rentals?|lease|per year|yearly)\b/.test(t)) q.purpose = 'rent';
  else if (/\b(buy|purchase|sale|invest|own)\b/.test(t)) q.purpose = 'buy';
  if (/\bstudio\b/.test(t)) q.beds = 0;
  const bed = t.match(/\b(\d|one|two|three|four|five)\s*-?\s*(bed|br|bhk|bedroom)/);
  if (bed) q.beds = Math.min(4, NUM_WORDS[bed[1]] ?? Number(bed[1]));
  const type = t.match(/\b(villa|townhouse|apartment|flat)s?\b/);
  if (type) q.type = type[1] === 'flat' ? 'Apartment' : type[1][0].toUpperCase() + type[1].slice(1);
  const money = t.match(/(?:under|below|less than|max|maximum|up to|upto|within|budget(?: of| is)?|<)\s*(?:aed\s*)?(\d+(?:\.\d+)?)\s*(k|m|mn|million|thousand)?\b/);
  if (money) {
    const unit = money[2] || '';
    const mult = unit.startsWith('m') ? 1e6 : unit === 'k' || unit === 'thousand' ? 1e3 : 1;
    q.maxPrice = Number(money[1]) * mult;
    // "under 2" for a purchase almost always means millions
    if (mult === 1 && q.maxPrice < 100) q.maxPrice *= q.purpose === 'rent' ? 1e3 : 1e6;
  }
  // Budget without buy or rent: rents here top out near AED 500k a year, sale prices start above that
  if (!q.purpose && q.maxPrice) q.purpose = q.maxPrice >= 600000 ? 'buy' : 'rent';
  return q;
}

export function detectIntent(text) {
  const t = text.toLowerCase();
  if (/\b(are you|r u|is this)\b.*\b(human|real|person|bot|ai|robot)\b|\b(talk|speak) to (a |an )?(human|person|agent|someone)\b/.test(t)) return 'human';
  if (/\b(book|viewing|visit|view it|see it|appointment|schedule)\b/.test(t)) return 'book';
  if (/\b(mortgage|loan|monthly payment|finance|interest)\b/.test(t)) return 'mortgage';
  if (/\b(whatsapp|call|phone|contact|email|office|hours)\b/.test(t)) return 'contact';
  if (/^\s*(hi|hello|hey|salam|good (morning|afternoon|evening))\b/.test(t)) return 'greet';
  return 'search';
}
