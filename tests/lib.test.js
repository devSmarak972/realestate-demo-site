// Run with: node tests/lib.test.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { monthlyPayment, mortgage, filterListings, parseQuery, detectIntent } from '../js/lib.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

// Textbook value: 100,000 at 6% over 30 years is 599.55 a month
near(monthlyPayment(100000, 6, 30), 599.55);
near(monthlyPayment(120000, 0, 10), 1000);
assert.equal(monthlyPayment(0, 4, 25), 0);
const m = mortgage(2000000, 20, 4.5, 25);
assert.equal(m.loan, 1600000);
near(m.monthly, 8893.32);
near(m.totalInterest, m.monthly * 300 - 1600000);

const list = JSON.parse(readFileSync(new URL('../data/listings.json', import.meta.url)));
assert.ok(list.length >= 9 && list.length <= 12);
const r = filterListings(list, { area: 'Dubai Marina', purpose: 'rent', beds: 2 });
assert.deepEqual(r.map((l) => l.id), ['HK-103']);
const priced = filterListings(list, { sort: 'price-asc' });
assert.ok(priced.every((l, i) => i === 0 || priced[i - 1].price <= l.price));
assert.ok(filterListings(list, { beds: 4 }).every((l) => l.beds >= 4));

assert.deepEqual(parseQuery('find a 2 bed in Marina under 2.5m'), { area: 'Dubai Marina', purpose: 'buy', beds: 2, maxPrice: 2500000 });
assert.deepEqual(parseQuery('studio to rent in JVC below 70k'), { area: 'Jumeirah Village Circle', purpose: 'rent', beds: 0, maxPrice: 70000 });
assert.deepEqual(parseQuery('villa to buy, budget 6 million'), { purpose: 'buy', type: 'Villa', maxPrice: 6000000 });
assert.equal(parseQuery('three bedroom downtown').beds, 3);
assert.equal(parseQuery('rent under 150,000').maxPrice, 150000);

assert.equal(parseQuery('Rentals under 150k').purpose, 'rent');
assert.equal(detectIntent('are you a real person?'), 'human');
assert.equal(detectIntent('can I book a viewing'), 'book');
assert.equal(detectIntent('2 bed marina'), 'search');
assert.equal(detectIntent('what would my mortgage be'), 'mortgage');

console.log('lib tests passed');
