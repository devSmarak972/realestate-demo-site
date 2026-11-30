// All motion for the page. With reduced motion, or if the animation libraries fail to load, the page stays static and complete.
import { towerSVG, planSVG } from './plan.js';
import { listingsReady } from './app.js';

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const aed = (n) => 'AED ' + Math.round(n).toLocaleString('en-US');

if (!window.gsap || !window.ScrollTrigger || !window.SplitText || !window.Flip || !window.Lenis) root.classList.add('still');
const still = root.classList.contains('still');

$('#tower').innerHTML = towerSVG();

// Sunlight across the hero plan, clipped to the inside of the outer walls
function addSunbeam(svg) {
  const g = $('.sun', svg);
  g.innerHTML = '<clipPath id="hp-clip"><rect x="22" y="22" width="356" height="202"/></clipPath>' +
    '<g clip-path="url(#hp-clip)"><polygon class="sunbeam" points="300,0 380,0 180,260 100,260"/></g>';
}

// Booking stamp works in every mode
document.addEventListener('booking:sent', () => {
  const sheet = $('#booking');
  sheet.classList.remove('sent'); void sheet.offsetWidth; sheet.classList.add('sent');
});

const heroPlanReady = listingsReady.then((ls) => {
  const l = ls.find((x) => x.id === 'HK-101');
  if (l) { $('#hp-sheet').innerHTML = planSVG(l, { big: true }); addSunbeam($('#hp-sheet svg')); }
}).catch(() => {});

if (still) {
  $$('.floor').forEach((f) => f.classList.add('lit'));
} else {
  run();
}

function run() {
  const { gsap, ScrollTrigger, SplitText, Flip, Lenis } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
  const mm = gsap.matchMedia();

  /* ---------- Smooth scroll ---------- */
  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href').length < 2) return;
    const t = document.querySelector(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { offset: -80, duration: 1.6, easing: (x) => 1 - Math.pow(1 - x, 4) });
  });
  // app.js moves focus and sets location.hash for some flows. Follow those with a smooth scroll too.
  window.addEventListener('hashchange', () => {
    const t = document.querySelector(location.hash);
    if (t) lenis.scrollTo(t, { offset: -80, duration: 1.4 });
  });

  /* ---------- Cursor ---------- */
  const cur = $('.cursor');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const dx = gsap.quickTo('.cursor-dot', 'x', { duration: 0.12 }), dy = gsap.quickTo('.cursor-dot', 'y', { duration: 0.12 });
    const rx = gsap.quickTo('.cursor-ring', 'x', { duration: 0.5, ease: 'power3' }), ry = gsap.quickTo('.cursor-ring', 'y', { duration: 0.5, ease: 'power3' });
    window.addEventListener('pointermove', (e) => { cur.classList.add('is-on'); dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); });
    document.addEventListener('pointerover', (e) => {
      const card = e.target.closest('.sheet-card');
      cur.classList.toggle('is-label', !!card);
      $('.cursor-text').textContent = card ? 'Open' : '';
    });
    document.addEventListener('pointerdown', () => gsap.fromTo('.cursor-ring', { scale: 0.7 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1, .4)' }));
    ['.mortgage', '.site-footer'].forEach((s) => ScrollTrigger.create({
      trigger: s, start: 'top 50%', end: 'bottom 50%', onToggle: (st) => cur.classList.toggle('is-dark', st.isActive)
    }));
  }

  /* ---------- Magnetic buttons ---------- */
  function magnetic(el) {
    if (el.dataset.mag) return;
    el.dataset.mag = '1';
    const x = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3' }), y = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * 0.35); y((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener('pointerleave', () => { gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, .35)' }); });
  }
  const magAll = () => { $$('.magnetic').forEach(magnetic); const ct = $('#chat-toggle'); if (ct) magnetic(ct); };
  magAll();

  /* ---------- Header and lift display ---------- */
  const header = $('.site-header');
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (st) => {
      const y = st.scroll();
      header.classList.toggle('is-solid', y > 40);
      header.classList.toggle('is-hidden', y > 300 && y > lastY && !header.contains(document.activeElement));
      $('.lift').classList.toggle('is-down', y < lastY);
      lastY = y;
      const f = Math.round(st.progress * 24);
      $('.lift-n').textContent = f === 0 ? 'G' : String(f);
      gsap.set('.lift-fill', { scaleY: st.progress });
    }
  });

  /* ---------- Plan drawing, shared by hero, cards and modal ---------- */
  function primePlan(svg) {
    gsap.set($$('.wall, .win, .door, .dim', svg), { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set($$('.label', svg), { opacity: 0, y: 6 });
    gsap.set($$('.room', svg), { fill: '#ffffff' });
  }
  function drawPlan(svg, speed = 1) {
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    tl.to($$('.wall', svg), { strokeDashoffset: 0, duration: 0.7 / speed, stagger: 0.07 / speed })
      .to($$('.win', svg), { strokeDashoffset: 0, duration: 0.4 / speed, stagger: 0.05 / speed }, '-=.3')
      .to($$('.door', svg), { strokeDashoffset: 0, duration: 0.4 / speed, stagger: 0.03 / speed }, '<')
      .to($$('.room', svg), { fill: '#eaf5f5', duration: 0.3 / speed, stagger: 0.06 / speed }, '-=.2')
      .to($$('.label', svg), { opacity: 1, y: 0, duration: 0.35 / speed, stagger: 0.03 / speed, ease: 'back.out(2)' }, '<')
      .to($$('.dim', svg), { strokeDashoffset: 0, duration: 0.5 / speed }, '<');
    return tl;
  }

  /* ---------- Loader, then the hero intro ---------- */
  const h1 = new SplitText('.split-floors', { type: 'lines,words,chars', mask: 'lines' });
  gsap.set(h1.chars, { yPercent: 115 });
  gsap.set('.lede, .scroll-hint', { opacity: 0, y: 24 });
  gsap.set('.search', { clipPath: 'inset(0 100% 0 0)' });
  gsap.set('.layer-tower .floor', { opacity: 0, y: 30 });
  gsap.set('.layer-back', { y: 160 });
  gsap.set('.layer-mid', { y: 240 });
  gsap.set('.crown, .sun-disc', { opacity: 0 });
  gsap.set('.header-row', { yPercent: -100, opacity: 0 });

  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  const count = { n: 0 };
  intro
    .to('.loader-line', { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' })
    .to(count, { n: 24, duration: 1.3, ease: 'power2.inOut', onUpdate: () => { $('.lc-n').textContent = String(Math.round(count.n)).padStart(2, '0'); } }, 0)
    .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'power4.inOut' }, '+=.1')
    .set('.loader', { display: 'none' })
    .to('.layer-back', { y: 0, duration: 1.6 }, '-=.5')
    .to('.layer-mid', { y: 0, duration: 1.6 }, '<.1')
    .to('.layer-tower .floor', { opacity: 1, y: 0, duration: 0.6, stagger: 0.025, ease: 'back.out(1.6)' }, '<')
    .to('.crown', { opacity: 1, duration: 0.4 }, '-=.2')
    .fromTo('.mast', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6 }, '<')
    .to('.sun-disc', { opacity: 1, duration: 0.8 }, '<')
    .to(h1.chars, { yPercent: 0, duration: 1.1, stagger: { each: 0.018, from: 'start' } }, 2.2)
    .to('.lede', { opacity: 1, y: 0, duration: 1 }, '-=.7')
    .to('.search', { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'power4.inOut' }, '-=.8')
    .from('.search > *', { y: 20, opacity: 0, stagger: 0.07, duration: 0.7 }, '-=.6')
    .to('.header-row', { yPercent: 0, opacity: 1, duration: 0.9 }, '-=.9')
    .to('.scroll-hint', { opacity: 1, y: 0, duration: 0.6 }, '-=.4');

  /* ---------- Hero: pinned climb to floor 24, then into the plan ---------- */
  heroPlanReady.then(() => {
    const svg = $('#hp-sheet svg');
    if (svg) primePlan(svg);
    gsap.set('.cap', { opacity: 0, y: 40 });

    // Where floor 24 sits inside the tower svg box, for the zoom origin
    const origin = () => {
      const t = $('.tower').getBoundingClientRect();
      const s = Math.min(t.width / 600, t.height / 900);
      return `${(t.width - 600 * s) / 2 + 335 * s}px ${t.height - 900 * s + 189 * s}px`;
    };
    const sun = { t: 0 };
    const sunUpdate = () => {
      const x = 90 + sun.t * 420, y = 430 - Math.sin(Math.PI * sun.t) * 330;
      gsap.set('.sun-disc', { attr: { cx: x, cy: y } });
    };

    mm.add({ desk: '(min-width: 861px)', mob: '(max-width: 860px)' }, (ctx) => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: '.hero-stage', pin: true, start: 'top top', end: ctx.conditions.desk ? '+=420%' : '+=320%', scrub: 1, invalidateOnRefresh: true }
      });
      for (let f = 1; f <= 24; f++) {
        tl.to(`#f${f} .glass rect`, { fill: f === 24 ? '#ffd8a8' : '#a9dcdd', duration: 0.12, stagger: 0.015 }, f * 0.12);
      }
      tl.to(sun, { t: 1, duration: 3.2, onUpdate: sunUpdate }, 0)
        .to('.sky-a', { attr: { 'stop-color': '#f4b787' }, duration: 3.2 }, 0)
        .to('.sky-b', { attr: { 'stop-color': '#fde6cf' }, duration: 3.2 }, 0)
        .to('.layer-back', { y: -60, duration: 3.2 }, 0)
        .to('.layer-mid', { y: -130, duration: 3.2 }, 0)
        .to('.scroll-hint', { opacity: 0, duration: 0.3 }, 0)
        .to(h1.chars, { yPercent: -120, stagger: { each: 0.01, from: 'random' }, duration: 0.6 }, 1.6)
        .to('.lede, .search', { y: -80, opacity: 0, stagger: 0.1, duration: 0.6 }, 1.8)
        .to('#f24 .slab', { fill: '#f28c28', duration: 0.3 }, 3)
        .to('.tower', { scale: 14, transformOrigin: origin, duration: 1.2, ease: 'power2.in' }, 3.1)
        .fromTo('.hero-plan', { autoAlpha: 0, clipPath: 'circle(0% at 50% 40%)' }, { autoAlpha: 1, clipPath: 'circle(150% at 50% 40%)', duration: 0.8, ease: 'power2.inOut' }, 3.9);
      if (svg) {
        tl.to($$('.wall', svg), { strokeDashoffset: 0, duration: 0.5, stagger: 0.08 }, 4.6)
          .to($$('.win', svg), { strokeDashoffset: 0, duration: 0.3, stagger: 0.05 }, 5.1)
          .to($$('.door', svg), { strokeDashoffset: 0, duration: 0.3, stagger: 0.04 }, 5.1)
          .to($$('.room', svg), { fill: '#eaf5f5', duration: 0.2, stagger: 0.07 }, 5.3)
          .to($$('.label', svg), { opacity: 1, y: 0, duration: 0.2, stagger: 0.04 }, 5.4)
          .to($$('.dim', svg), { strokeDashoffset: 0, duration: 0.4 }, 5.6)
          .fromTo($$('.sunbeam', svg), { x: 260 }, { x: -440, duration: 2.4, ease: 'none' }, 5.0);
      }
      const caps = $$('.cap');
      tl.to(caps[0], { opacity: 1, y: 0, duration: 0.3 }, 4.5).to(caps[0], { opacity: 0, y: -40, duration: 0.3 }, 5.5)
        .to(caps[1], { opacity: 1, y: 0, duration: 0.3 }, 5.7).to(caps[1], { opacity: 0, y: -40, duration: 0.3 }, 6.5)
        .to(caps[2], { opacity: 1, y: 0, duration: 0.3 }, 6.7);
      const odo = $('.cap .odo'), price = { n: 0 };
      tl.to(price, { n: 2350000, duration: 0.6, ease: 'power2.out', onUpdate: () => { odo.textContent = aed(price.n); } }, 6.7)
        .to({}, { duration: 0.6 });
    });
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });

  /* ---------- Marquees run faster with scroll speed and flip with direction ---------- */
  $$('.marquee').forEach((m) => {
    const track = $('.mq-track', m);
    track.insertAdjacentHTML('beforeend', `<span aria-hidden="true" style="display:contents">${track.innerHTML}</span>`);
    const dir = Number(m.dataset.dir);
    const loop = gsap.fromTo(track, { xPercent: dir > 0 ? 0 : -50 }, { xPercent: dir > 0 ? -50 : 0, duration: 30, ease: 'none', repeat: -1 });
    loop.totalTime(loop.duration() * 1000); // room to run backwards
    const skew = gsap.quickTo(track, 'skewX', { duration: 0.4, ease: 'power3' });
    ScrollTrigger.create({
      trigger: m, start: 'top bottom', end: 'bottom top',
      onUpdate: (st) => {
        const v = st.getVelocity();
        gsap.to(loop, { timeScale: (st.direction || 1) * (1 + Math.min(Math.abs(v) / 220, 7)), duration: 0.3, overwrite: true });
        skew(gsap.utils.clamp(-14, 14, v / -120));
      }
    });
    gsap.from(track, { yPercent: 100 * dir, rotate: 3 * dir, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'top 55%', scrub: true } });
  });

  /* ---------- Section headings: each animates in its own way ---------- */
  new SplitText('#listings-title', {
    type: 'lines', mask: 'lines', autoSplit: true,
    onSplit: (s) => gsap.from(s.lines, { yPercent: 110, rotate: 4, transformOrigin: '0 100%', stagger: 0.12, ease: 'none', scrollTrigger: { trigger: '#listings-title', start: 'top 92%', end: 'top 45%', scrub: 1 } })
  });
  new SplitText('#mortgage-title', {
    type: 'words,chars', autoSplit: true,
    onSplit: (s) => gsap.from(s.chars, { opacity: 0, yPercent: () => gsap.utils.random(-160, 160), rotate: () => gsap.utils.random(-50, 50), stagger: { each: 0.02, from: 'center' }, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '#mortgage-title', start: 'top 80%' } })
  });
  new SplitText('#book-title', {
    type: 'chars', autoSplit: true,
    onSplit: (s) => gsap.from(s.chars, { scale: 3, opacity: 0, stagger: 0.05, duration: 0.6, ease: 'back.out(2.5)', scrollTrigger: { trigger: '#book-title', start: 'top 82%' } })
  });
  gsap.from('.count', { opacity: 0, x: 40, scrollTrigger: { trigger: '.count', start: 'top 90%' } });
  gsap.from('.toolbar > *', { clipPath: 'inset(0 0 100% 0)', y: 30, stagger: 0.08, duration: 0.8, ease: 'power4.out', scrollTrigger: { trigger: '.toolbar', start: 'top 88%' } });

  /* ---------- Listing rail ---------- */
  let railTween = null, cardTriggers = [], flipState = null;
  const railMM = gsap.matchMedia();
  railMM.add('(min-width: 861px)', () => {
    const rail = $('#grid');
    railTween = gsap.to(rail, {
      x: () => -Math.max(0, rail.scrollWidth - window.innerWidth), ease: 'none',
      scrollTrigger: { trigger: '.rail-wrap', pin: true, start: 'center center', end: () => '+=' + Math.max(1, rail.scrollWidth - window.innerWidth), scrub: 1, invalidateOnRefresh: true }
    });
    const sk = gsap.quickTo('#grid', 'skewX', { duration: 0.5, ease: 'power3' });
    ScrollTrigger.create({ trigger: '.rail-wrap', start: 'top bottom', end: 'bottom top', onUpdate: (st) => sk(gsap.utils.clamp(-6, 6, st.getVelocity() / -300)) });
    setupCards();
    return () => { railTween = null; setupCards(); };
  });
  if (!railTween && $$('.sheet-card').length) setupCards();

  function setupCards() {
    cardTriggers.forEach((t) => t.kill());
    cardTriggers = [];
    $$('.sheet-card').forEach((card, i) => {
      card.dataset.flipId = card.dataset.id;
      const svg = $('svg', card), price = $('.cnt', card);
      if (!card.dataset.drawn) primePlan(svg);
      const reveal = () => {
        if (card.dataset.drawn) return;
        card.dataset.drawn = '1';
        drawPlan(svg, 1.4);
        const n = Number(price.dataset.n), o = { n: 0 };
        gsap.to(o, { n, duration: 1.2, ease: 'power3.out', onUpdate: () => { price.textContent = aed(o.n); } });
        gsap.from($$('.titleblock div', card), { opacity: 0, x: -14, stagger: 0.06, duration: 0.5, delay: 0.3 });
      };
      cardTriggers.push(ScrollTrigger.create(railTween
        ? { trigger: card, containerAnimation: railTween, start: 'left 92%', onEnter: reveal }
        : { trigger: card, start: 'top 88%', onEnter: reveal }));
      // Cards already on screen (after a filter change, or at the rail's first frame) draw right away
      const r = card.getBoundingClientRect();
      if (r.left < innerWidth * 0.92 && r.right > 0 && r.top < innerHeight * 0.95 && r.bottom > 0) requestAnimationFrame(reveal);
      if (!railTween) {
        cardTriggers.push(ScrollTrigger.create({ trigger: card, start: 'top bottom', end: 'top 70%', scrub: true, animation: gsap.fromTo(card, { rotate: i % 2 ? 2.5 : -2.5, y: 60 }, { rotate: 0, y: 0, ease: 'none' }) }));
      }
      // Paper tilt under the pointer
      if (!card.dataset.tilt && matchMedia('(hover: hover)').matches) {
        card.dataset.tilt = '1';
        const plan = $('.sc-plan', card);
        const rx = gsap.quickTo(plan, 'rotateX', { duration: 0.5 }), ry = gsap.quickTo(plan, 'rotateY', { duration: 0.5 });
        gsap.set(plan, { transformPerspective: 700 });
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 12); rx(((e.clientY - r.top) / r.height - 0.5) * -10);
        });
        card.addEventListener('pointerleave', () => { rx(0); ry(0); });
      }
    });
  }

  // Capture positions before app.js re-renders the list, then Flip into the new order
  const capture = (e) => {
    if (e.target.closest && e.target.closest('#toolbar, #search, #clear-filters')) {
      flipState = Flip.getState('.sheet-card');
      setTimeout(() => { flipState = null; }, 0); // app.js renders synchronously inside the same event
    }
  };
  document.addEventListener('change', capture, true);
  document.addEventListener('submit', capture, true);
  document.addEventListener('click', capture, true);
  document.addEventListener('listings:render', () => {
    const cards = $$('.sheet-card');
    cards.forEach((c) => { c.dataset.flipId = c.dataset.id; });
    if (flipState) {
      cards.forEach((c) => { c.dataset.drawn = ''; });
      Flip.from(flipState, {
        targets: cards, duration: 0.8, ease: 'power3.inOut', stagger: 0.03, absolute: false,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.85, rotate: -3 }, { opacity: 1, scale: 1, rotate: 0, duration: 0.6, ease: 'back.out(1.6)' })
      });
      flipState = null;
    }
    setupCards();
    ScrollTrigger.refresh();
  });

  /* ---------- Mortgage: elevator doors open, odometer figure, stacked bar ---------- */
  gsap.fromTo('.mortgage', { clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power2.inOut', scrollTrigger: { trigger: '.mortgage', start: 'top 95%', end: 'top 25%', scrub: 1 } });
  gsap.from('.mortgage .muted, .calc .field', { x: -60, opacity: 0, stagger: 0.08, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '.calc', start: 'top 85%' } });
  gsap.from('.stack span', { scaleX: 0, transformOrigin: '0 50%', stagger: 0.15, duration: 0.9, ease: 'power4.out', scrollTrigger: { trigger: '.stack', start: 'top 88%' } });
  gsap.from('.result-list div', { clipPath: 'inset(0 100% 0 0)', stagger: 0.08, duration: 0.7, ease: 'power3.inOut', scrollTrigger: { trigger: '.result-list', start: 'top 90%' } });

  const monthly = $('#m-monthly');
  let prevText = '';
  function odometer(text) {
    const chars = [...text], old = [...prevText.padStart(text.length, ' ')];
    const html = chars.map((c, i) => {
      if (!/\d/.test(c)) return `<span class="od-s">${c === ' ' ? '&nbsp;' : c}</span>`;
      const from = /\d/.test(old[i]) ? Number(old[i]) : 0;
      return `<span class="od"><span class="od-col" data-to="${c}" style="transform:translateY(${-from * 10}%)">${'0123456789'.split('').map((d) => `<span>${d}</span>`).join('')}</span></span>`;
    }).join('');
    monthly.innerHTML = `<span class="sr-only">${text}</span><span aria-hidden="true" class="od-wrap">${html}</span>`;
    void monthly.offsetWidth;
    $$('.od-col', monthly).forEach((col, i) => { col.style.transitionDelay = (i * 0.04) + 's'; col.style.transform = `translateY(${-Number(col.dataset.to) * 10}%)`; });
    prevText = text;
  }
  document.addEventListener('mortgage:calc', () => odometer(monthly.textContent));
  ScrollTrigger.create({ trigger: '.result', start: 'top 80%', once: true, onEnter: () => { const real = $('.sr-only', monthly)?.textContent || monthly.textContent; prevText = real.replace(/\d/g, '0'); odometer(real); } });
  odometer(monthly.textContent);

  /* ---------- Booking ---------- */
  gsap.from('.steps li', { x: -80, opacity: 0, stagger: 0.15, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: '.steps', start: 'top 85%' } });
  gsap.from('.step-n', { scale: 0, stagger: 0.15, duration: 0.8, ease: 'back.out(2)', scrollTrigger: { trigger: '.steps', start: 'top 85%' } });
  gsap.fromTo('.sheet', { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', ease: 'none', scrollTrigger: { trigger: '.sheet', start: 'top 90%', end: 'top 40%', scrub: 1 } });
  gsap.from('.sheet .field, .sheet .check, .sheet .btn', { clipPath: 'inset(0 100% 0 0)', stagger: 0.06, duration: 0.7, ease: 'power3.inOut', scrollTrigger: { trigger: '.sheet', start: 'top 60%' } });
  document.addEventListener('booking:sent', () => gsap.fromTo('.sheet', { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1.2, .3)' }));
  $('#booking').addEventListener('submit', () => {
    requestAnimationFrame(() => $$('#booking .err').filter((e) => e.textContent).forEach((e) => gsap.fromTo(e.closest('.field') || e, { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, .3)' })));
  });

  /* ---------- Footer wordmark builds up floor by floor ---------- */
  const wm = new SplitText('.wordmark', { type: 'chars' });
  gsap.fromTo(wm.chars, { yPercent: 100, color: 'rgba(169,220,221,0)' }, { yPercent: 0, color: 'rgba(169,220,221,1)', stagger: 0.06, ease: 'none', scrollTrigger: { trigger: '.site-footer', start: 'top 85%', end: 'bottom bottom', scrub: 1 } });
  gsap.from('.footer-row > *', { y: 40, opacity: 0, stagger: 0.1, scrollTrigger: { trigger: '.site-footer', start: 'top 85%' } });

  /* ---------- Modal slides in and redraws its plan ---------- */
  const modal = $('#modal');
  new MutationObserver(() => {
    if (!modal.open) return;
    gsap.fromTo(modal, { xPercent: 100 }, { xPercent: 0, duration: 0.7, ease: 'expo.out' });
    const svg = $('.modal-plan svg', modal);
    if (svg) { primePlan(svg); drawPlan(svg, 1.2).delay(0.25); }
    gsap.from($$('.modal-content > *', modal), { y: 30, opacity: 0, stagger: 0.05, duration: 0.6, delay: 0.2, ease: 'power3.out' });
    $$('.magnetic, .modal .btn', modal).forEach(magnetic);
  }).observe(modal, { attributes: true, attributeFilter: ['open'] });

  /* ---------- Always moving: nothing on the page sits still while you scroll ---------- */

  // Hero life: clouds drift, a boat and an abra cross the marina, gulls fly, windows flicker
  const tower = $('.tower');
  tower.querySelector('.layer-back').insertAdjacentHTML('beforebegin',
    '<g class="clouds">' + [[60, 140, 1], [330, 90, 0.8], [470, 210, 1.2], [180, 260, 0.7]].map(([x, y, s]) =>
      `<g class="cloud" transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="46" ry="14"/><ellipse cx="-22" cy="-8" rx="22" ry="14"/><ellipse cx="16" cy="-12" rx="26" ry="18"/></g>`).join('') + '</g>' +
    '<g class="gulls">' + [0, 1, 2].map((i) => `<path class="gull" d="M${i * 26} ${i * 9}q7-8 14 0q7-8 14 0"/>`).join('') + '</g>');
  tower.querySelector('.water').insertAdjacentHTML('beforeend',
    '<g class="boat"><path d="M0 808h70l-12 14H10z"/><rect x="22" y="790" width="26" height="18"/><path d="M35 790v-18" stroke-width="2"/></g>' +
    '<g class="abra"><path d="M0 836h46l-8 9H6z"/><rect x="10" y="826" width="26" height="10"/></g>');
  gsap.to('.cloud', { x: '+=140', duration: (i) => 40 + i * 12, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  gsap.fromTo('.gulls', { x: -120, y: 260 }, { x: 680, y: 120, duration: 16, repeat: -1, ease: 'none' });
  gsap.to('.gull', { scaleY: 0.4, transformOrigin: '50% 100%', duration: 0.35, repeat: -1, yoyo: true, stagger: 0.12, ease: 'sine.inOut' });
  gsap.fromTo('.boat', { x: -90 }, { x: 640, duration: 26, repeat: -1, ease: 'none' });
  gsap.fromTo('.boat', { y: -2 }, { y: 2, duration: 1.4, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  gsap.fromTo('.abra', { x: 640 }, { x: -60, duration: 19, repeat: -1, ease: 'none' });
  const flicker = () => {
    const w = gsap.utils.random($$('.layer-tower .glass rect'));
    gsap.fromTo(w, { opacity: 0.25 }, { opacity: 1, duration: 0.6, ease: 'steps(3)' });
    gsap.delayedCall(gsap.utils.random(0.15, 0.6), flicker);
  };
  flicker();

  // Paragraphs light up word by word, tied to scroll position
  $$('.muted, .fine, .foot-addr, .demo-note').forEach((p) => {
    const s = new SplitText(p, { type: 'words' });
    gsap.fromTo(s.words, { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: p, start: 'clamp(top 88%)', end: 'clamp(bottom 60%)', scrub: true } });
  });

  // Every content block leans with scroll speed
  const leaners = $$('.section-head, .toolbar, .split > *, .footer-row, .marquee');
  const lean = leaners.map((el) => gsap.quickTo(el, 'skewY', { duration: 0.5, ease: 'power3' }));
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (st) => { const k = gsap.utils.clamp(-3.5, 3.5, st.getVelocity() / -500); lean.forEach((f) => f(k)); } });

  // Depth inside each section, scrubbed
  const par = (sel, from, to, trig) => gsap.fromTo(sel, from, { ...to, ease: 'none', scrollTrigger: { trigger: trig || sel, start: 'top bottom', end: 'bottom top', scrub: true } });
  par('.section-head h2', { y: 70 }, { y: -50 }, '.listings');
  par('.toolbar', { x: 60 }, { x: -20 }, '.listings');
  par('#mortgage-title', { y: 90 }, { y: -90 }, '.mortgage');
  par('.result-big', { scale: 0.82, x: 40 }, { scale: 1.06, x: -10 }, '.mortgage');
  par('.stack', { scaleX: 0.7, transformOrigin: '0 50%' }, { scaleX: 1 }, '.mortgage');
  par('.book-copy', { y: 80 }, { y: -80 }, '.book');
  par('.sheet', { rotate: 2.5, y: 60 }, { rotate: -1.5, y: -40 }, '.book');
  gsap.fromTo('.step-n', { rotate: -360 }, { rotate: 0, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top bottom', end: 'top 55%', scrub: true } });
  par('.wordmark', { xPercent: 8 }, { xPercent: -6 }, '.site-footer');
  // Drafting grid behind listings and booking slides as you scroll
  ['.listings', '.book'].forEach((s) => gsap.fromTo(s, { backgroundPosition: '0px 0px' }, { backgroundPosition: '0px -360px', ease: 'none', scrollTrigger: { trigger: s, start: 'top bottom', end: 'bottom top', scrub: true } }));

  // Sheets in the rail swing as they travel across the screen
  railMM.add('(min-width: 861px)', () => {
    const swing = () => $$('.sheet-card').forEach((card) => {
      if (card.dataset.swing || !railTween) return;
      card.dataset.swing = '1';
      gsap.fromTo(card, { rotate: 3, y: 30 }, { rotate: -3, y: -30, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: railTween, start: 'left right', end: 'right left', scrub: true } });
    });
    swing();
    document.addEventListener('listings:render', swing);
    return () => document.removeEventListener('listings:render', swing);
  });

  // Links and buttons scramble their letters on hover, like a departures board
  const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  function scramble(el) {
    if (el.dataset.scr || el.children.length) return;
    el.dataset.scr = '1';
    const text = el.textContent;
    el.addEventListener('pointerenter', () => {
      let f = 0;
      const id = setInterval(() => {
        el.textContent = [...text].map((c, i) => (c === ' ' || i < f / 2 ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
        if (++f > text.length * 2) { clearInterval(id); el.textContent = text; }
      }, 22);
    });
  }
  const scrambleAll = () => $$('.ul-link, .btn, .quick button').forEach(scramble);
  scrambleAll();
  setTimeout(scrambleAll, 600);

  // Chat toggle is added by chat.js, and fonts change line breaks: re-measure once both settle
  setTimeout(magAll, 500);
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh());
}
