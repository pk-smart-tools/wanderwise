/* WanderWise AI: screens and interactions */
const App = (() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const E = U.esc, P = Planner;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ww:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) {
      try { localStorage.setItem('ww:' + k, JSON.stringify(v)); return true; }
      catch (e) { try { Object.keys(localStorage).filter(x => x.startsWith('ww:c:')).forEach(x => localStorage.removeItem(x)); localStorage.setItem('ww:' + k, JSON.stringify(v)); return true; } catch (_) { toast('Your browser storage is full. Delete an old trip in My Trips.'); return false; } }
    }
  };
  const S = { trip: null, rates: null, tab: 'overview', cur: null, undo: [], map: null, editId: null, imgs: {} };
  const WMO = c => c == null ? '' : c === 0 ? 'Clear' : c <= 3 ? 'Partly cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : 'Thunderstorms';
  const DAYCOL = ['#1f5f4a', '#3f6f9f', '#b5652b', '#7a4e9c', '#2f8f8a', '#a23b5a', '#6b7d2a', '#2d4f7c', '#9a6b14', '#4c6a5c'];
  const CATCOL = { museum: '#3f6f9f', history: '#8a5a2b', worship: '#7a4e9c', attraction: '#1f5f4a', viewpoint: '#2f8f8a', nature: '#4f8a3a', beach: '#d39b2a', adventure: '#a2482b', family: '#c2577a', shopping: '#5a5f9c', market: '#9a6b14', culture: '#a23b5a', nightlife: '#433a6b', food: '#b5652b', hotel: '#1b2f27', station: '#555' };

  /* Money */
  function rate(cur) { const r = S.rates && S.rates.rates; return (r && r[cur]) || FALLBACK_RATES[cur] || 1; }
  function curCur() { return S.cur || (S.trip && S.trip.prefs.currency) || 'USD'; }
  function money(usd, cur) {
    cur = cur || curCur(); const v = usd * rate(cur);
    try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(v); } catch (e) { return cur + ' ' + Math.round(v).toLocaleString('en'); }
  }
  const budgetUsd = t => (+t.prefs.budget || 0) / rate(t.prefs.currency);
  async function loadRates() { try { S.rates = await API.rates(); } catch (e) { S.rates = { rates: FALLBACK_RATES, live: false, updated: '' }; } }
  const badge = (k, t) => '<span class="badge ' + k + '">' + (t || { live: 'Live', est: 'Estimate', sample: 'Sample', ai: 'AI written', ref: 'Reference' }[k]) + '</span>';

  /* Toast and dialogs */
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3200); }
  function ask(title, body, okText) {
    return new Promise(res => {
      const d = $('#dlg-confirm'); $('h3', d).textContent = title; $('p', d).textContent = body; $('.ok', d).textContent = okText || 'Confirm';
      d.showModal(); d.onclose = () => res(d.returnValue === 'ok');
    });
  }

  /* Routing */
  const VIEWS = ['home', 'explore', 'plan', 'trip', 'trips', 'about'];
  function route() {
    let v = (location.hash || '#home').slice(1); if (!VIEWS.includes(v)) v = 'home';
    if (v === 'trip' && !S.trip) { const id = sessionStorage.getItem('ww:open'); const t = id && trips().find(x => x.id === id); if (t) S.trip = t; else v = 'trips'; }
    show(v);
  }
  function show(v) {
    $$('.view').forEach(x => x.hidden = x.id !== 'v-' + v);
    $$('.nav a[data-v]').forEach(a => a.classList.toggle('on', a.dataset.v === v));
    $('#menu').classList.remove('open');
    if (v === 'trips') renderTrips(); if (v === 'trip') renderTrip(); if (v === 'explore') renderExplore(); if (v === 'plan') fillForm(); if (v === 'home') renderHome();
    window.scrollTo(0, 0);
  }
  const go = v => { if (location.hash === '#' + v) route(); else location.hash = v; };

  /* Images from Wikipedia */
  async function img(title) { if (!title) return ''; if (S.imgs[title] !== undefined) return S.imgs[title]; const w = await API.wiki(title); const s = (w && (w.thumb || w.img)) || ''; S.imgs[title] = /\.svg/i.test(s) ? '' : s; return S.imgs[title]; }
  function fillImgs(root) {
    $$('[data-wimg]', root).forEach(async el => {
      const src = await img(el.dataset.wimg); if (!src) return;
      const want = +(el.dataset.w || 500), size = [250, 330, 500, 960, 1280].find(x => x >= want) || 1280; const big = src.replace(/\/(\d+)px-/, '/' + size + 'px-');
      el.style.backgroundImage = 'url("' + big.replace(/"/g, '%22') + '")'; el.classList.add('has');
    });
  }

  /* Home */
  function destCard(d) {
    return '<article class="dcard"><div class="ph" data-wimg="' + E(d.img) + '" data-w="500"></div><div class="dc-b"><h3>' + E(d.name) + '</h3><p class="muted">' + E(d.country) + '</p><p>' + E(d.blurb) + '</p>' +
      '<p class="tags">' + d.tags.slice(0, 3).map(t => '<span>' + E(t) + '</span>').join('') + '</p><button class="btn sm" data-plan="' + E(d.name) + '">Plan a trip here</button></div></article>';
  }
  let homeDone = false;
  function renderHome() {
    if (!homeDone) { $('#popular').innerHTML = POPULAR.map(id => destCard(DESTS.find(d => d.id === id))).join(''); fillImgs($('#v-home')); homeDone = true; }
    renderReviews();
  }
  function renderReviews() {
    const r = store.get('reviews', []);
    $('#reviews').innerHTML = r.length ? r.slice(-6).reverse().map(x => '<blockquote class="rev"><p>' + E(x.text) + '</p><footer><b>' + E(x.name) + '</b> on ' + E(x.trip) + ' · ' + '★'.repeat(x.stars) + '<span class="dim">' + '★'.repeat(5 - x.stars) + '</span></footer></blockquote>').join('')
      : '<p class="empty">No traveller notes yet. Plan a trip, then come back and tell others how it went. Notes are saved in this browser only.</p>';
  }

  /* Explore */
  function renderExplore() {
    const f = $('#ex-int').value, m = +$('#ex-month').value, q = U.norm($('#ex-q').value);
    const list = DESTS.filter(d => (!f || d.tags.includes(f)) && (!m || d.best.includes(m)) && (!q || U.norm(d.name + ' ' + d.country).includes(q)));
    $('#ex-grid').innerHTML = list.length ? list.map(destCard).join('') : '<p class="empty">No curated destination matches. You can still plan any city: type it in the box and press Plan.</p>';
    fillImgs($('#ex-grid'));
  }

  /* Planner form */
  function draft() { return store.get('draft', null); }
  function fillForm(pr) {
    const prof = store.get('profile', {});
    const p = pr || draft() || {};
    const t0 = U.addDays(U.today(), 30);
    $('#f-dest').value = p.dests ? p.dests.join(', ') : ($('#f-dest').value || '');
    $('#f-flex').checked = !!p.flexible; $('#f-origin').value = p.origin || prof.home || ''; $('#f-passport').value = p.passport || prof.passport || '';
    $('#f-start').value = p.start && p.start >= U.today() ? p.start : t0; $('#f-end').value = p.end && p.end >= $('#f-start').value ? p.end : U.addDays($('#f-start').value, 4);
    $('#f-flexdates').checked = !!p.flexDates; $('#f-month').value = p.month || t0.slice(0, 7); $('#f-len').value = p.len || 5;
    $('#f-adults').value = p.adults || 2; $('#f-children').value = p.children || 0; $('#f-rooms').value = p.rooms || 1;
    $('#f-budget').value = p.budget || ''; $('#f-currency').value = p.currency || 'USD';
    $$('[name=tier]').forEach(r => r.checked = r.value === (p.tier || 'mid'));
    $$('[name=int]').forEach(c => c.checked = (p.interests || ['history', 'food', 'culture']).includes(c.value));
    $$('[name=style]').forEach(r => r.checked = r.value === (p.style || 'balanced'));
    $('#f-accom').value = p.accom || 'any'; $('#f-diet').value = p.diet || ''; $('#f-access').value = p.access || ''; $('#f-transport').value = p.transport || 'public'; $('#f-must').value = p.mustSee || '';
    syncForm(); $$('.err').forEach(e => e.textContent = '');
    $('#plan-title').textContent = S.editId ? 'Edit your trip' : 'Plan your trip';
  }
  function syncForm() {
    $('#f-dest').disabled = $('#f-flex').checked; $('#dest-row').classList.toggle('off', $('#f-flex').checked);
    const fd = $('#f-flexdates').checked; $('#fixed-dates').hidden = fd; $('#flex-dates').hidden = !fd;
    const st = $('#f-start').value, en = $('#f-end').value;
    $('#date-note').textContent = st && en && en >= st ? (U.diff(st, en) + 1) + ' days, ' + U.diff(st, en) + ' nights' : '';
  }
  function readForm() {
    const v = id => $('#' + id).value.trim();
    const p = {
      dests: v('f-dest').split(/[,;]|\band\b|\+/).map(s => s.trim()).filter(Boolean).slice(0, 3), flexible: $('#f-flex').checked,
      origin: v('f-origin'), passport: v('f-passport'), flexDates: $('#f-flexdates').checked, month: v('f-month'), len: +v('f-len'),
      start: v('f-start'), end: v('f-end'), adults: +v('f-adults'), children: +v('f-children'), rooms: +v('f-rooms'),
      budget: +v('f-budget'), currency: v('f-currency'), tier: ($('[name=tier]:checked') || {}).value || 'mid',
      interests: $$('[name=int]:checked').map(c => c.value), style: ($('[name=style]:checked') || {}).value || 'balanced',
      accom: v('f-accom'), diet: v('f-diet'), access: v('f-access'), transport: v('f-transport'), mustSee: v('f-must')
    };
    if (p.flexDates && p.month) { p.start = p.month + '-15'; if (p.start < U.today()) p.start = U.addDays(U.today(), 7); p.end = U.addDays(p.start, Math.max(1, p.len) - 1); }
    return p;
  }
  function validate(p) {
    const errs = {}; const today = U.today();
    if (!p.flexible && !p.dests.length) errs['f-dest'] = 'Enter a city or country, or tick "I\'m flexible".';
    if (p.flexDates) { if (!p.month) errs['f-month'] = 'Pick a month.'; if (!(p.len >= 1 && p.len <= 21)) errs['f-len'] = 'Choose 1 to 21 days.'; }
    else {
      if (!p.start) errs['f-start'] = 'Choose a departure date.'; else if (p.start < today) errs['f-start'] = 'Departure must be today or later.';
      if (!p.end) errs['f-end'] = 'Choose a return date.'; else if (p.start && p.end < p.start) errs['f-end'] = 'Return must be on or after departure.';
      else if (p.start && U.diff(p.start, p.end) > 20) errs['f-end'] = 'Plans can cover up to 21 days.';
    }
    if (!(p.adults >= 1 && p.adults <= 12)) errs['f-adults'] = '1 to 12 adults.';
    if (!(p.children >= 0 && p.children <= 10)) errs['f-children'] = '0 to 10 children.';
    if (!(p.rooms >= 1 && p.rooms <= p.adults + p.children)) errs['f-rooms'] = 'At least 1 room, and not more than travellers.';
    if (!(p.budget > 0)) errs['f-budget'] = 'Enter your total budget, for example 2000.';
    if (p.flexible && !p.origin) errs['f-origin'] = 'Add your departure city so I can suggest places that fit your budget.';
    return errs;
  }

  /* Generation workflow */
  const STEPS = [['prefs', 'Collecting your preferences'], ['budget', 'Understanding your budget and limits'], ['research', 'Researching the destination'],
    ['places', 'Finding attractions, hotels, restaurants and stations'], ['distance', 'Checking distances and travel time'], ['itinerary', 'Building an optimised day by day itinerary'],
    ['cost', 'Calculating the estimated budget'], ['check', 'Checking the plan against your requirements'], ['present', 'Presenting your plan']];
  function stepUI() { $('#steps').innerHTML = STEPS.map(([k, t]) => '<li id="st-' + k + '"><span class="dot"></span><span>' + t + '</span><small></small></li>').join(''); }
  function step(k, state, note) { const li = $('#st-' + k); if (!li) return; li.className = state; if (note != null) $('small', li).textContent = note; }

  async function generate(p) {
    store.set('draft', p);
    $$('.view').forEach(x => x.hidden = x.id !== 'v-loading'); window.scrollTo(0, 0); stepUI(); $('#gen-err').hidden = true;
    const fail = (k, msg) => { step(k, 'bad', msg); $('#gen-err').hidden = false; $('#gen-err-msg').textContent = msg; };
    try {
      step('prefs', 'on'); await tick();
      step('prefs', 'done', (p.adults + p.children) + ' travellers, ' + (U.diff(p.start, p.end) + 1) + ' days, ' + p.interests.length + ' interests');
      step('budget', 'on'); if (!S.rates) await loadRates();
      let origin = null;
      if (p.origin) { try { const o = await API.geocode(p.origin); origin = { name: o.name, lat: o.lat, lon: o.lon, cc: o.cc }; } catch (e) { step('budget', 'on', 'Could not find departure city; flights left out'); } }
      step('budget', 'done', p.budget.toLocaleString('en') + ' ' + p.currency + ', ' + p.tier + ' level' + (S.rates.live ? '' : ' (offline exchange rates)'));
      if (p.flexible) { showSuggestions(p, origin); return; }
      step('research', 'on');
      const dests = [];
      for (const name of p.dests) { try { dests.push(await API.geocode(name)); } catch (e) { return fail('research', 'Place search: ' + e.message); } }
      const n = U.diff(p.start, p.end) + 1;
      if (dests.length > n) return fail('research', 'You chose ' + dests.length + ' destinations for ' + n + ' days. Add days or remove a destination.');
      const stops = dests.map(d => ({ dest: d, pool: [], food: [], night: [], hotels: [], stations: [] }));
      await Promise.all(stops.map(async s => {
        const w = await API.wiki(s.dest.wiki); s.wiki = w;
        try { s.country = await API.country(s.dest.cc); } catch (e) { s.country = null; }
      }));
      step('research', 'done', 'Wikipedia summary and country facts for ' + dests.map(d => d.name).join(', '));
      step('places', 'on', 'OpenStreetMap can take up to 30 seconds');
      for (const s of stops) {
        let all; try { const r = await API.places(s.dest.lat, s.dest.lon, s.dest.R, s.dest.min); all = r.list; s.osm = r.osm; } catch (e) { return fail('places', 'Place search for ' + s.dest.name + ': ' + e.message); }
        s.pool = all.filter(x => !['food', 'nightlife', 'hotel', 'station'].includes(x.c)); s.food = all.filter(x => x.c === 'food'); s.night = all.filter(x => x.c === 'nightlife');
        s.hotels = all.filter(x => x.c === 'hotel'); s.stations = all.filter(x => x.c === 'station');
        if (s.pool.length < 3) return fail('places', 'Open data has very few sights around ' + s.dest.name + '. Try a nearby bigger town.');
      }
      step('places', stops.every(s => s.osm) ? 'done' : 'warn', stops.map(s => s.pool.length + ' sights (Wikidata), ' + s.hotels.length + ' stays and ' + s.food.length + ' places to eat (OpenStreetMap) near ' + s.dest.name).join('; ') +
        (stops.every(s => s.osm) ? '' : '. OpenStreetMap is busy, so restaurant and hotel suggestions are limited; booking links still work.'));
      step('distance', 'on');
      const per = Math.floor(n / stops.length);
      const weather = [];
      for (let i = 0; i < stops.length; i++) {
        const a = U.addDays(p.start, i * per), b = i === stops.length - 1 ? p.end : U.addDays(p.start, (i + 1) * per - 1);
        try { weather.push(await API.weather(stops[i].dest.lat, stops[i].dest.lon, a, b)); } catch (e) { weather.push({ kind: 'error', days: [], msg: e.message }); }
        try { stops[i].holidays = await API.holidays(stops[i].dest.cc, a, b); } catch (e) { stops[i].holidays = null; }
      }
      step('distance', 'done', 'Weather and public holidays checked');
      step('itinerary', 'on');
      const trip = { id: S.editId || 't' + Date.now(), v: 1, created: Date.now(), prefs: p, start: p.start, end: p.end, origin, stops, weather, chat: [], seed: 1 + Math.floor(Math.random() * 1e5) };
      P.plan(trip);
      const aiOn = !!(API.aiSettings() && API.aiSettings().key);
      if (aiOn) {
        step('itinerary', 'on', 'Asking your AI model to choose and order places');
        try { const out = await aiPlan(trip); trip.aiText = out; P.plan(trip, { ai: out, seed: trip.seed }); step('itinerary', 'done', 'AI chose places from real map data; times and distances checked by WanderWise'); }
        catch (e) { step('itinerary', 'done', 'AI unavailable (' + e.message + '); used the built in planner'); }
      } else step('itinerary', 'done', trip.days.length + ' days planned by the built in planner (add an AI key for smarter picks)');
      step('cost', 'on'); const b = P.budget(trip); step('cost', 'done', 'About ' + money(b.total, p.currency) + ' estimated');
      step('check', 'on'); const lim = budgetUsd(trip);
      step('check', b.total > lim ? 'warn' : 'done', b.total > lim ? 'Over budget by ' + money(b.total - lim, p.currency) + '. Cheaper options are in the Budget tab.' : 'Fits your budget with ' + money(lim - b.total, p.currency) + ' to spare');
      trip.packing = P.packing(trip);
      trimTrip(trip);
      const old = S.editId && trips().find(t => t.id === S.editId);
      if (old) { trip.created = old.created; trip.packing.forEach(i => { const o = (old.packing || []).find(x => x.id === i.id); if (o) i.done = o.done; }); }
      S.editId = null; S.trip = trip; S.undo = []; S.cur = null; S.tab = 'overview';
      saveTrip(trip);
      step('present', 'done', 'Saved to My Trips');
      await tick(350);
      sessionStorage.setItem('ww:open', trip.id); go('trip');
    } catch (e) { console.error(e); fail('present', 'Something went wrong: ' + e.message); }
  }
  const tick = (ms = 60) => new Promise(r => setTimeout(r, ms));
  function trimTrip(t) {
    const keep = new Set(); t.days.forEach(d => { d.items.forEach(i => keep.add(i.id)); if (d.lunch) keep.add(d.lunch.id); if (d.dinner) keep.add(d.dinner.id); });
    t.stops.forEach(s => { (s.hotelChoices || []).forEach(h => keep.add(h)); });
    const cut = (arr, n, by) => { const a = arr.slice().sort(by); return a.filter((x, i) => i < n || keep.has(x.id)); };
    t.stops.forEach(s => {
      s.pool = cut(s.pool, 160, (a, b) => (b.s || 0) - (a.s || 0)); s.food = cut(s.food, 220, () => 0); s.night = cut(s.night, 40, () => 0);
      s.hotels = cut(s.hotels, 90, () => 0); s.stations = cut(s.stations, 25, () => 0);
    });
  }
  async function aiPlan(trip) {
    const p = trip.prefs;
    const input = { traveller: { adults: p.adults, children: p.children, interests: p.interests, style: p.style, tier: p.tier, diet: p.diet, access: p.access, mustSee: p.mustSee, transport: p.transport },
      stops: trip.stops.map((s, si) => ({ city: s.dest.name, country: s.dest.country,
        days: trip.days.filter(d => d.stop === si).map(d => ({ date: d.date, kind: d.kind, sightsNeeded: d.items.filter(i => i.slot !== 'evening').length })),
        weather: (trip.weather[si] || {}).days ? trip.weather[si].days.map(w => w.date + ' ' + Math.round(w.max) + 'C ' + WMO(w.code)).join('; ') : 'unknown',
        candidates: s.pool.slice().sort((a, b) => (b.s || 0) - (a.s || 0)).slice(0, 55).map(x => ({ id: x.id, name: x.n, type: x.c, fame: x.f || 0, lat: x.la, lon: x.lo })) })) };
    const sys = 'You are WanderWise, an expert travel planner. Choose places ONLY by the candidate ids given; never invent places, prices or facts. Group each day geographically to cut travel time, match the traveller\'s interests and pace, and put outdoor places on dry days. Return JSON only.';
    const user = JSON.stringify(input) + '\n\nReturn: {"overview":"2 to 3 sentences on why this destination suits this traveller","season":"1 sentence on season and weather","gems":["ids of 3 lesser known picks"],"considerations":["3 to 5 short practical notes"],"etiquette":["3 short local etiquette notes"],"stops":[{"days":[{"sights":["ids in visiting order, exactly sightsNeeded"],"tip":"one practical tip for that day"}]}]}';
    return API.ai(sys, user);
  }
  function showSuggestions(p, origin) {
    const list = P.suggest(p, origin);
    $$('.view').forEach(x => x.hidden = x.id !== 'v-suggest');
    $('#sug-grid').innerHTML = list.map(o => '<article class="dcard"><div class="ph" data-wimg="' + E(o.d.img) + '"></div><div class="dc-b"><h3>' + E(o.d.name) + '</h3><p class="muted">' + E(o.d.country) + ' · about ' + money(o.est, p.currency) + ' ' + badge('est') + '</p><ul class="why">' +
      o.why.map(w => '<li>' + E(w) + '</li>').join('') + '</ul><button class="btn" data-sug="' + E(o.d.name) + '">Plan ' + E(o.d.name) + '</button></div></article>').join('');
    fillImgs($('#sug-grid'));
    $('#sug-grid').onclick = e => { const b = e.target.closest('[data-sug]'); if (b) generate({ ...p, flexible: false, dests: [b.dataset.sug] }); };
  }

  /* Storage of trips */
  const trips = () => store.get('trips', []);
  function saveTrip(t) { t.updated = Date.now(); const all = trips().filter(x => x.id !== t.id); all.unshift(t); if (store.set('trips', all)) $('#saved').textContent = 'Saved to My Trips · ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  function snapshot() { S.undo.push(JSON.stringify({ days: S.trip.days, prefs: S.trip.prefs, end: S.trip.end, stops: S.trip.stops.map(s => ({ hotel: s.hotel, hotelChoices: s.hotelChoices })) })); if (S.undo.length > 15) S.undo.shift(); }
  function undo() { const u = S.undo.pop(); if (!u) return toast('Nothing to undo.'); const o = JSON.parse(u); Object.assign(S.trip, { days: o.days, prefs: o.prefs, end: o.end }); S.trip.stops.forEach((s, i) => Object.assign(s, o.stops[i])); changed('Undone.', true); }
  function changed(msg, noSnap) { saveTrip(S.trip); renderTrip(); if (msg) toast(msg); }

  /* Trip page */
  const TABS = [['overview', 'Overview'], ['itinerary', 'Itinerary'], ['map', 'Map'], ['budget', 'Budget'], ['stay', 'Stay and transport'], ['packing', 'Packing'], ['info', 'Travel info']];
  function renderTrip() {
    const t = S.trip; if (!t) return; const p = t.prefs;
    const names = t.stops.map(s => s.dest.name).join(' and ');
    $('#t-title').textContent = names;
    $('#t-meta').textContent = U.fmtDate(t.start, { day: 'numeric', month: 'short' }) + ' to ' + U.fmtDate(t.end, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + t.days.length + ' days · ' +
      p.adults + ' adult' + (p.adults > 1 ? 's' : '') + (p.children ? ', ' + p.children + ' child' + (p.children > 1 ? 'ren' : '') : '') + ' · ' + P.styleOf(p.style).label + ' · ' + p.tier + ' level';
    const hero = $('#t-hero'); hero.dataset.wimg = t.stops[0].dest.img || t.stops[0].dest.wiki; hero.dataset.w = 1280; hero.classList.remove('has'); hero.style.backgroundImage = ''; fillImgs(hero.parentNode);
    $('#t-tabs').innerHTML = TABS.map(([k, l]) => '<button role="tab" aria-selected="' + (S.tab === k) + '" data-tab="' + k + '">' + l + '</button>').join('');
    const body = $('#t-body');
    ({ overview: tabOverview, itinerary: tabItinerary, map: tabMap, budget: tabBudget, stay: tabStay, packing: tabPacking, info: tabInfo })[S.tab](body, t);
    renderChat();
  }
  function weatherLine(t) {
    return t.stops.map((s, i) => { const w = t.weather[i] || {}; if (!w.days || !w.days.length) return s.dest.name + ': no forecast yet for these dates. Check again closer to the trip.';
      const hi = Math.max(...w.days.map(d => d.max)), lo = Math.min(...w.days.map(d => d.min)), wet = w.days.filter(d => (d.rain || 0) >= 2).length;
      return s.dest.name + ': ' + Math.round(lo) + ' to ' + Math.round(hi) + ' °C, ' + (wet ? wet + ' wet day' + (wet > 1 ? 's' : '') : 'mostly dry') + (w.kind === 'forecast' ? ' (live forecast)' : ' (observed on the same dates last year, not a forecast)') + '.'; }).join(' ');
  }
  function ctry(s) { if (s.country && s.country.currencies && s.country.currencies.length) return s.country; const f = CURRENCY_BY_CC[s.dest.cc]; return f ? { name: s.dest.country, currencies: [{ code: f[0], name: f[1], symbol: '' }], languages: [] } : {}; }
  function fxLine(t) {
    return t.stops.map(s => { const c = (ctry(s).currencies || [])[0]; if (!c) return s.dest.name + ': currency data unavailable.'; const pc = t.prefs.currency;
      const r = rate(c.code) / rate(pc); return s.dest.name + ' uses the ' + c.name + ' (' + c.code + '). 1 ' + pc + ' = ' + (r >= 100 ? Math.round(r).toLocaleString('en') : r.toFixed(r < 1 ? 4 : 2)) + ' ' + c.code + (S.rates.live ? ' (live rate)' : ' (offline approximate rate)') + '.'; }).join(' ');
  }
  function tabOverview(el, t) {
    const b = P.budget(t), lim = budgetUsd(t), over = b.total > lim, p = t.prefs, a = t.aiText || {};
    const top = t.stops.map((s, si) => { const used = new Set(t.days.filter(d => d.stop === si).flatMap(d => d.items.map(i => i.id))); return s.pool.filter(x => used.has(x.id)).sort((x, y) => (y.f || 0) - (x.f || 0)).slice(0, 6); });
    const gems = t.stops.map((s, si) => { const ids = (a.gems || []).filter(id => P.poi(s, id)); const g = ids.map(id => P.poi(s, id)); const pickd = g.length ? g : s.pool.filter(x => (x.f || 0) <= (s.pool.map(y => y.f || 0).sort((m, n) => m - n)[Math.floor(s.pool.length / 2)] || 0) && x.c !== 'attraction').sort((x, y) => (y.s || 0) - (x.s || 0)).slice(0, 4); return pickd.slice(0, 4); });
    const cons = [];
    t.stops.forEach((s, i) => {
      (s.holidays || []).forEach(h => cons.push('Public holiday in ' + s.dest.name + ' on ' + U.fmtDate(h.date) + ': ' + h.name + '. Some places may close or be crowded.'));
      const w = t.weather[i] || {}; if (w.days && w.days.length) { const hi = Math.max(...w.days.map(d => d.max)), lo = Math.min(...w.days.map(d => d.min));
        if (hi >= 35) cons.push('Very hot in ' + s.dest.name + ' (up to ' + Math.round(hi) + ' °C). Plan indoor stops at midday and drink plenty of water.');
        if (lo <= 0) cons.push('Freezing nights in ' + s.dest.name + '. Pack warm layers; some mountain routes may close.'); }
      const cur = DESTS.find(d => d.id === s.dest.cid); if (cur && !cur.best.includes(+t.start.slice(5, 7))) cons.push(U.fmtDate(t.start, { month: 'long' }) + ' is not the peak season for ' + s.dest.name + '. Expect fewer crowds but check opening hours.');
      if (['AE', 'SA', 'PK', 'EG', 'MY', 'ID', 'AZ', 'TR', 'MV'].includes(s.dest.cc)) cons.push('Friday midday prayers in ' + s.dest.name + ' can change opening hours of mosques and some shops.');
      if (['FR', 'CH', 'DE', 'AT'].includes(s.dest.cc)) cons.push('Many shops in ' + s.dest.name + ' close on Sundays.');
    });
    if (p.access) cons.push('Accessibility: places marked wheelchair accessible in open data were preferred. Confirm details directly before visiting.');
    (a.considerations || []).forEach(c => cons.push(String(c)));
    const fit = [
      [!over, over ? 'Over your budget by ' + money(b.total - lim) + '. See cheaper options in the Budget tab.' : 'Fits your budget with ' + money(lim - b.total) + ' to spare.'],
      [t.days.every((d, i) => !P.schedule(t, i).warn), t.days.some((d, i) => P.schedule(t, i).warn) ? 'Some days run late. Consider a more relaxed pace.' : 'Every day ends at a reasonable hour.'],
      [!p.diet || t.days.every(d => !(d.lunch && d.lunch.check) && !(d.dinner && d.dinner.check)), p.diet ? (t.days.some(d => (d.lunch && d.lunch.check) || (d.dinner && d.dinner.check)) ? 'Some meals could not be matched to "' + p.diet + '" in open data; check those menus.' : 'Meals matched to your dietary needs where data allowed.') : 'No dietary needs set.'],
      [(p.interests || []).length > 0, (p.interests || []).length ? 'Matched to ' + p.interests.length + ' of your interests.' : 'No interests picked, so a general mix was used.']
    ];
    el.innerHTML = '<div class="ov">' +
      '<section class="card"><h2>About your destination</h2>' + t.stops.map(s => '<p>' + E((s.wiki && s.wiki.text) ? s.wiki.text.split('. ').slice(0, 3).join('. ').replace(/\.?$/, '.') : s.dest.name + ', ' + s.dest.country + '.') + '</p>' +
        (s.wiki && s.wiki.url ? '<p class="src">Source: <a href="' + E(s.wiki.url) + '" target="_blank" rel="noopener">Wikipedia</a> ' + badge('live') + '</p>' : '')).join('') +
        (a.overview ? '<p>' + E(a.overview) + ' ' + badge('ai') + '</p>' : '') +
        '<h3>Season and weather</h3><p>' + E(weatherLine(t)) + '</p>' + (a.season ? '<p>' + E(a.season) + ' ' + badge('ai') + '</p>' : '') + '</section>' +
      '<section class="card stats"><div><b>' + money(b.total) + '</b><span>Estimated total ' + badge('est') + '</span></div><div><b>' + money(lim) + '</b><span>Your budget</span></div>' +
        '<div class="meter ' + (over ? 'over' : '') + '"><i style="width:' + Math.min(100, Math.round(b.total / Math.max(1, lim) * 100)) + '%"></i></div>' +
        '<div><b>' + money(b.perDay) + '</b><span>Per day</span></div><div><b>' + money(b.perPerson) + '</b><span>Per traveller</span></div></section>' +
      '<section class="card"><h2>Plan check</h2><ul class="checks">' + fit.map(([ok, txt]) => '<li class="' + (ok ? 'ok' : 'no') + '">' + E(txt) + '</li>').join('') + '</ul></section>' +
      '<section class="card"><h2>Top picks for you</h2>' + top.map((l, i) => '<h3>' + E(t.stops[i].dest.name) + '</h3><ul class="picks">' + l.map(x => pickLi(x)).join('') + '</ul>').join('') + '</section>' +
      '<section class="card"><h2>Lesser known places</h2><p class="muted">Smaller spots that match your interests, from open map data.</p>' + gems.map((l, i) => '<ul class="picks">' + l.map(x => pickLi(x, t.stops[i])).join('') + '</ul>').join('') + '</section>' +
      '<section class="card"><h2>Good to know</h2><ul class="cons">' + (cons.length ? cons.map(c => '<li>' + E(c) + '</li>').join('') : '<li>No special considerations found for these dates.</li>') + '</ul>' + (a.considerations ? '<p class="src">Some notes ' + badge('ai') + ' check important facts.</p>' : '') + '</section>' +
      '<section class="card legend"><h2>How to read this plan</h2><p>' + badge('live') + ' fetched just now from a public source. ' + badge('est') + ' WanderWise planning estimate, not a live price. ' + badge('ref') + ' built in reference data. ' + badge('ai') + ' written by your AI model.</p></section></div>';
  }
  function pickLi(x, stop) {
    const loc = P.locate(S.trip, x.id);
    return '<li><span class="cat" style="--c:' + (CATCOL[x.c] || '#555') + '">' + E((CAT_INFO[x.c] || {}).label || x.c) + '</span> <b>' + E(x.n) + '</b>' + (loc ? ' <small>Day ' + (loc.di + 1) + '</small>' : stop ? ' <button class="link" data-addpoi="' + E(x.id) + '">Add to plan</button>' : '') + '</li>';
  }

  function tabItinerary(el, t) {
    const rainy = P.rainy(t);
    el.innerHTML = '<div class="toolbar"><button class="btn sm ghost" data-act="regen">New itinerary</button><button class="btn sm ghost" data-act="relaxed">More relaxed</button><button class="btn sm ghost" data-act="adventure">More adventurous</button>' +
      (rainy.length ? '<button class="btn sm ghost" data-act="rain">Rain plan for ' + rainy.length + ' wet day' + (rainy.length > 1 ? 's' : '') + '</button>' : '') + '<button class="btn sm ghost" data-act="undo"' + (S.undo.length ? '' : ' disabled') + '>Undo</button></div>' +
      t.days.map((d, di) => dayCard(t, d, di)).join('');
    fillImgs(el);
  }
  function dayCard(t, d, di) {
    const sc = P.schedule(t, di), stop = t.stops[d.stop], w = ((t.weather[d.stop] || {}).days || []).find(x => x.date === d.date);
    const wx = w ? '<span class="wx">' + E(WMO(w.code)) + ', ' + Math.round(w.min) + ' to ' + Math.round(w.max) + ' °C' + (t.weather[d.stop].kind === 'forecast' ? '' : ' (last year)') + '</span>' : '';
    const opts = t.days.map((x, i) => i !== di && x.stop === d.stop ? '<option value="' + i + '">Day ' + (i + 1) + '</option>' : '').join('');
    const rows = sc.rows.map(r => {
      if (r.type === 'note') return '<li class="note"><time>' + U.hm(r.time) + '</time><p>' + E(r.text) + '</p></li>';
      if (r.type === 'travel') return '<li class="leg"><span>' + E(r.leg.mode) + ' ' + U.dur(r.leg.min) + ' · ' + r.leg.km.toFixed(1) + ' km' + (r.home ? ' back to hotel' : '') + '</span></li>';
      if (r.type === 'meal') return '<li class="meal"><time>' + U.hm(r.time) + '</time><div><b>' + r.label + '</b>' + (r.poi ? ': ' + E(r.poi.n) + (r.poi.t.cuisine ? ' <small>' + E(r.poi.t.cuisine.replace(/;/g, ', ')) + '</small>' : '') + (r.check ? ' <small class="warn">check menu for your diet</small>' : '') : (r.near ? ' near your last stop: <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/' + (/halal/i.test(t.prefs.diet) ? 'halal+' : '') + 'restaurants/@' + r.near.la + ',' + r.near.lo + ',16z">find restaurants nearby</a>' : ' near your last stop')) + '</div></li>';
      const x = r.poi, wt = x.en || (x.wp && /^en:/.test(x.wp) ? x.wp.slice(3) : '');
      return '<li class="visit"><time>' + U.hm(r.time) + '</time><div class="vi">' + (wt ? '<div class="thumb" data-wimg="' + E(wt) + '" data-w="240"></div>' : '<div class="thumb none" style="--c:' + (CATCOL[x.c] || '#555') + '"></div>') +
        '<div><b><button class="link" data-focus="' + E(x.id) + '">' + E(x.n) + '</button></b><p class="muted">' + E((CAT_INFO[x.c] || {}).label || x.c) + ' · ' + U.dur(r.dur) + ' · ' + (r.cost ? money(r.cost) + ' entry ' + badge('est') : 'Free or low cost') + (x.t.opening_hours ? ' · Hours: ' + E(x.t.opening_hours.slice(0, 60)) : '') + '</p>' +
        '<div class="row-act"><button data-mv="' + di + ',' + r.k + ',-1" aria-label="Move up">Up</button><button data-mv="' + di + ',' + r.k + ',1" aria-label="Move down">Down</button><button data-rep="' + di + ',' + r.k + '">Replace</button>' +
        (opts ? '<select data-md="' + di + ',' + r.k + '" aria-label="Move to another day"><option value="">Move to…</option>' + opts + '</select>' : '') + '<button data-rm="' + di + ',' + r.k + '">Remove</button></div></div></div></li>';
    }).join('');
    return '<article class="day" style="--dc:' + DAYCOL[di % DAYCOL.length] + '"><header><h3>Day ' + (di + 1) + ' <span>' + E(U.fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })) + '</span></h3><p>' + E(stop.dest.name) + ' ' + wx + '</p><p class="dcost">' + money(sc.cost.total) + ' for the day ' + badge('est') + '</p></header>' +
      '<ol class="tl">' + rows + '</ol>' + (sc.warn ? '<p class="warn">' + E(sc.warn) + '</p>' : '') + (d.tip ? '<p class="tip"><b>Tip:</b> ' + E(d.tip) + ' ' + badge('ai') + '</p>' : '<p class="tip"><b>Tip:</b> ' + E(dayTip(t, d, sc)) + '</p>') +
      '<footer><button class="btn sm ghost" data-addday="' + di + '">Add activity</button><span class="muted">Activities ' + money(sc.cost.acts) + ' · Food ' + money(sc.cost.food) + ' · Local transport ' + money(sc.cost.local) + '</span></footer></article>';
  }
  function dayTip(t, d, sc) {
    if (d.kind === 'arrival') return 'Keep the first afternoon light. Buy a local SIM or eSIM and a transport card at the airport.';
    if (d.kind === 'departure') return 'Store bags at the hotel after check out so you can enjoy the morning.';
    if (d.kind === 'transfer') return 'Book intercity tickets in advance and keep snacks and water for the journey.';
    const walk = sc.rows.filter(r => r.type === 'travel' && r.leg.mode === 'Walk').reduce((s, r) => s + r.leg.km, 0);
    if (walk > 5) return 'About ' + walk.toFixed(1) + ' km on foot today. Wear comfortable shoes.';
    const mus = d.items.some(i => (P.poi(t.stops[d.stop], i.id) || {}).c === 'museum');
    if (mus) return 'Book museum tickets online to skip the queue and check the weekly closing day.';
    return 'Start early to beat crowds at the most popular stop.';
  }

  function tabMap(el, t) {
    el.innerHTML = '<div class="mapwrap"><div class="chips" id="map-days"><button class="chip on" data-md2="all">All days</button>' + t.days.map((d, i) => '<button class="chip" data-md2="' + i + '" style="--dc:' + DAYCOL[i % DAYCOL.length] + '">Day ' + (i + 1) + '</button>').join('') + '</div><div id="map"></div>' +
      '<p class="muted small">Map data © OpenStreetMap contributors. Routes are straight lines between stops in visiting order, not turn by turn directions.</p></div>';
    if (!window.L) { $('#map').innerHTML = '<p class="empty">The map library did not load. Check your connection and reload.</p>'; return; }
    if (S.map) { S.map.remove(); S.map = null; }
    const m = L.map('map', { scrollWheelZoom: false }); S.map = m;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    const layers = [], bounds = [];
    const pop = (x, extra) => '<b>' + E(x.n) + '</b><br>' + E((CAT_INFO[x.c] || {}).label || x.c) + (extra || '') + (x.t.opening_hours ? '<br>Hours: ' + E(x.t.opening_hours.slice(0, 80)) : '') +
      '<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + x.la + ',' + x.lo + '">Open in Google Maps</a>' + (x.en ? ' · <a target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/' + encodeURIComponent(x.en.replace(/ /g, '_')) + '">Wikipedia</a>' : '') + '<div class="pdesc" data-desc="' + E(x.en || '') + '"></div>';
    t.days.forEach((d, i) => {
      const g = L.layerGroup(); const stop = t.stops[d.stop], col = DAYCOL[i % DAYCOL.length]; const pts = [];
      const h = P.poi(stop, stop.hotel); if (h) pts.push([h.la, h.lo]);
      d.items.forEach((it, k) => { const x = P.poi(stop, it.id); if (!x) return; pts.push([x.la, x.lo]); bounds.push([x.la, x.lo]);
        L.marker([x.la, x.lo], { icon: L.divIcon({ className: 'pin', html: '<span style="background:' + col + '">' + (k + 1) + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] }) })
          .bindPopup(pop(x, '<br>Day ' + (i + 1) + ', ' + it.slot + ' · about ' + U.dur((CAT_INFO[x.c] || {}).dur || 60) + ' visit · ' + (P.actCost(x, t.prefs.tier, stop.dest.idx) ? money(P.actCost(x, t.prefs.tier, stop.dest.idx)) + ' entry (estimate)' : 'free or low cost'))).addTo(g); });
      [d.lunch, d.dinner].forEach((m2, j) => { const x = m2 && P.poi(stop, m2.id); if (x) L.circleMarker([x.la, x.lo], { radius: 6, color: '#fff', weight: 2, fillColor: CATCOL.food, fillOpacity: 1 }).bindPopup(pop(x, '<br>' + (j ? 'Dinner' : 'Lunch') + ', day ' + (i + 1) + (x.t.cuisine ? '<br>Cuisine: ' + E(x.t.cuisine) : ''))).addTo(g); });
      if (pts.length > 1) L.polyline(pts, { color: col, weight: 4, opacity: 0.8, dashArray: '6 6' }).addTo(g);
      layers.push(g); g.addTo(m);
    });
    const base = L.layerGroup().addTo(m);
    t.stops.forEach(s => {
      const h = P.poi(s, s.hotel); if (h) { bounds.push([h.la, h.lo]); L.marker([h.la, h.lo], { icon: L.divIcon({ className: 'pin', html: '<span class="hotel">H</span>', iconSize: [28, 28], iconAnchor: [14, 14] }) }).bindPopup(pop(h, '<br>Your hotel')).addTo(base); }
      s.stations.slice(0, 15).forEach(x => L.circleMarker([x.la, x.lo], { radius: 5, color: '#333', weight: 1, fillColor: '#ddd', fillOpacity: 1 }).bindPopup(pop(x, '<br>Station')).addTo(base));
      s.pool.filter(x => x.c === 'shopping' || x.c === 'market').slice(0, 15).forEach(x => L.circleMarker([x.la, x.lo], { radius: 5, color: '#fff', weight: 1, fillColor: CATCOL.shopping, fillOpacity: 0.9 }).bindPopup(pop(x, '<br>Shopping area')).addTo(base));
    });
    if (bounds.length) m.fitBounds(bounds, { padding: [30, 30] }); else m.setView([t.stops[0].dest.lat, t.stops[0].dest.lon], 12);
    m.on('popupopen', async e => { const d = e.popup.getElement().querySelector('[data-desc]'); if (d && d.dataset.desc && !d.textContent) { const w = await API.wiki(d.dataset.desc); if (w && w.text) { d.textContent = w.text.split('. ').slice(0, 2).join('. ') + '.'; e.popup.update(); } } });
    S.layers = layers;
    $('#map-days').onclick = e => { const b = e.target.closest('[data-md2]'); if (!b) return; $$('#map-days .chip').forEach(c => c.classList.toggle('on', c === b));
      layers.forEach((g, i) => { if (b.dataset.md2 === 'all' || +b.dataset.md2 === i) g.addTo(m); else m.removeLayer(g); });
      const sel = b.dataset.md2 === 'all' ? bounds : t.days[+b.dataset.md2].items.map(it => P.poi(t.stops[t.days[+b.dataset.md2].stop], it.id)).filter(Boolean).map(x => [x.la, x.lo]);
      if (sel.length) m.fitBounds(sel, { padding: [40, 40], maxZoom: 15 }); };
    setTimeout(() => m.invalidateSize(), 50);
  }
  function focusPoi(id) {
    S.tab = 'map'; renderTrip();
    setTimeout(() => { if (!S.map) return; S.map.eachLayer(l => { if (l.getPopup && l.getLatLng) { const pos = l.getLatLng(); const loc = P.locate(S.trip, id); if (!loc) return; const x = P.poi(S.trip.stops[S.trip.days[loc.di].stop], id); if (x && Math.abs(pos.lat - x.la) < 1e-5 && Math.abs(pos.lng - x.lo) < 1e-5) { S.map.setView(pos, 16); l.openPopup(); } } }); }, 120);
  }

  function tabBudget(el, t) {
    const b = P.budget(t), lim = budgetUsd(t), over = b.total > lim, mx = Math.max(...b.rows.map(r => r.usd), 1), cur = curCur();
    const opts = over ? P.cheaper(t) : [];
    el.innerHTML = '<div class="bud"><section class="card"><div class="bhead"><h2>' + (over ? 'Over budget by ' + money(b.total - lim) : money(lim - b.total) + ' left in your budget') + '</h2>' +
      '<label>Show in <select id="b-cur">' + CURRENCIES.map(c => '<option' + (c === cur ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></label></div>' +
      '<div class="stats"><div><b>' + money(b.total) + '</b><span>Estimated total</span></div><div><b>' + money(b.perDay) + '</b><span>Daily average</span></div><div><b>' + money(b.perPerson) + '</b><span>Per traveller</span></div><div><b class="' + (over ? 'neg' : 'pos') + '">' + money(lim - b.total) + '</b><span>Remaining</span></div></div>' +
      '<div class="bars">' + b.rows.map(r => '<div class="bar"><span>' + r.label + '<small>' + E(r.note) + '</small></span><i style="width:' + Math.max(2, r.usd / mx * 100) + '%"></i><b>' + money(r.usd) + '</b></div>').join('') + '</div>' +
      '<p class="src">' + badge('est') + ' All prices are planning estimates from typical costs for this destination and level, not live quotes. Exchange rates ' + (S.rates.live ? badge('live') + ' updated ' + E(S.rates.updated.replace(/ \+0000/, ' UTC')) : badge('ref', 'Offline') + ' approximate') + '.</p></section>' +
      (over ? '<section class="card"><h2>Cheaper alternatives</h2><ul class="cheap">' + opts.map(o => '<li><span>' + E(o.label) + '</span>' + (o.save != null ? '<b>saves about ' + money(o.save) + '</b><button class="btn sm" data-cheap="' + o.id + '">Apply</button>' : '') + '</li>').join('') + '</ul></section>' : '') +
      '<section class="card"><h2>Change budget or level</h2><form id="b-form" class="row"><label>Total budget (' + E(t.prefs.currency) + ')<input type="number" min="1" id="b-amt" value="' + E(t.prefs.budget) + '" required></label>' +
      '<label>Level<select id="b-tier"><option value="budget">Budget</option><option value="mid">Mid range</option><option value="luxury">Luxury</option></select></label><button class="btn">Recalculate and replan</button></form></section>' +
      '<section class="card"><h2>Day by day</h2><table class="stack"><thead><tr><th>Day</th><th>City</th><th class="num">Activities</th><th class="num">Food</th><th class="num">Transport</th><th class="num">Total</th></tr></thead><tbody>' +
      t.days.map((d, i) => { const c = P.schedule(t, i).cost; return '<tr><td>Day ' + (i + 1) + ', ' + E(U.fmtDate(d.date)) + '</td><td>' + E(t.stops[d.stop].dest.name) + '</td><td class="num">' + money(c.acts) + '</td><td class="num">' + money(c.food) + '</td><td class="num">' + money(c.local) + '</td><td class="num">' + money(c.total) + '</td></tr>'; }).join('') +
      '</tbody></table><p class="muted small">Daily totals leave out flights, hotel, shopping and the emergency reserve.</p></section></div>';
    $('#b-tier').value = t.prefs.tier;
  }

  function tabStay(el, t) {
    const p = t.prefs;
    const hotels = t.stops.map((s, si) => {
      const plan = t.days.filter(d => d.stop === si).flatMap(d => d.items.map(i => P.poi(s, i.id))).filter(Boolean).sort((a, b) => (b.f || 0) - (a.f || 0)).slice(0, 2);
      const cards = (s.hotelChoices || []).map(id => P.poi(s, id)).filter(Boolean).map(h => {
        const st = parseFloat(h.t.stars) || 0, price = P.hotelNight(h, p.tier, s.dest.idx), am = [];
        if (h.t.internet_access) am.push('Wi-Fi listed'); if (h.t.wheelchair === 'yes') am.push('Wheelchair access'); if (h.t.website) am.push('Own website');
        const type = { hotel: 'Hotel', hostel: 'Hostel', guest_house: 'Guest house', apartment: 'Apartment' }[h.t.tourism] || 'Hotel';
        return '<article class="hotel ' + (s.hotel === h.id ? 'sel' : '') + '"><div class="hph" style="--c:' + CATCOL.hotel + '"><span>' + E(type) + '</span></div><div class="hb"><h3>' + E(h.n) + '</h3>' +
          '<p class="muted">' + E(type) + (h.t['addr:street'] ? ' · ' + E(h.t['addr:street']) : '') + '</p>' +
          '<p><b>' + money(Math.round(price * 0.8)) + ' to ' + money(Math.round(price * 1.25)) + '</b> per night ' + badge('est') + '</p>' +
          '<p>' + (st ? '★'.repeat(Math.round(st)) + ' ' + st + ' star (OpenStreetMap)' : 'No verified rating in open data. Read reviews on the booking site.') + '</p>' +
          '<p class="muted">' + plan.map(x => U.km(h.la, h.lo, x.la, x.lo).toFixed(1) + ' km to ' + E(x.n)).join(' · ') + '</p>' + (am.length ? '<p class="muted">' + am.join(' · ') + '</p>' : '') +
          '<div class="hact">' + (s.hotel === h.id ? '<span class="badge live">In your plan</span>' : '<button class="btn sm" data-hotel="' + si + ',' + E(h.id) + '">Use this stay</button>') +
          '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://www.booking.com/searchresults.html?ss=' + encodeURIComponent(h.n + ', ' + s.dest.name) + '&checkin=' + t.start + '&checkout=' + t.end + '&group_adults=' + p.adults + '&group_children=' + p.children + '&no_rooms=' + p.rooms + '">Check live price</a>' +
          (h.t.website && /^https?:\/\//.test(h.t.website) ? '<a class="btn sm ghost" target="_blank" rel="noopener" href="' + E(h.t.website) + '">Website</a>' : '') + '</div></div></article>';
      }).join('');
      return '<section class="card"><h2>Where to stay in ' + E(s.dest.name) + '</h2><p class="muted">Real places from open data (OpenStreetMap and Wikidata), chosen for your level and closeness to your plan. Prices are estimates; check live prices before booking.</p><div class="hotels">' + (cards || '<p class="empty">No stays found in open data right now. <a target="_blank" rel="noopener" href="https://www.booking.com/searchresults.html?ss=' + encodeURIComponent(s.dest.name) + '&checkin=' + t.start + '&checkout=' + t.end + '">Search stays in ' + E(s.dest.name) + '</a></p>') + '</div></section>';
    }).join('');
    const legs = P.flightLegs(t);
    const fl = legs.map(l => { const hrs = l.km / 780 + 0.75 + (l.km > 5500 ? 3 : 0); const ground = l.km < 700;
      const rows = [['Flight', U.dur(hrs * 60) + (l.km > 5500 ? ' (likely 1 stop)' : '') + (l.air ? ' plus the road transfer' : ''), money(P.legPrice(l.km, p.tier) * (p.adults + p.children * 0.75)), l.air ? 'Fly to ' + l.air : l.km > 300 ? 'Fastest' : 'Rarely worth it this close']];
      /* roads are longer than a straight line, and much slower in the mountains */
      const road = l.km * (l.mtn ? 1.65 : 1.3), bus = road / (l.mtn ? 40 : 60) + 0.3, car = road / (l.mtn ? 45 : 75);
      if (ground || (l.mtn && l.km < 1200)) {
        if (!l.noTrain) rows.push(['Train', U.dur((road / 90 + 0.5) * 60), money(road * 0.09 * (p.adults + p.children * 0.5)), 'Only if a direct line exists. Check Rome2Rio before you plan on it']);
        rows.push(['Bus', U.dur(bus * 60), money(road * 0.05 * (p.adults + p.children * 0.5)), l.mtn ? 'Long mountain road; landslides and snow can close it' : 'Cheapest, slower']);
        rows.push(['Rental car', U.dur(car * 60), money(road * 0.18 + 45), l.mtn ? 'Needs an experienced mountain driver; plan an overnight stop' : 'Flexible stops, parking costs extra']);
      }
      return '<h3>' + E(l.from) + ' to ' + E(l.to) + ' <small>' + Math.round(l.km) + ' km</small></h3><table class="stack"><thead><tr><th>Option</th><th>Time</th><th class="num">Cost, all travellers</th><th>Notes</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="num">' + r[2] + '</td><td>' + r[3] + '</td></tr>').join('') + '</tbody></table>' +
        '<p><a target="_blank" rel="noopener" href="https://www.google.com/travel/flights?q=' + encodeURIComponent('Flights from ' + l.from + ' to ' + l.to + ' on ' + t.start) + '">Search Google Flights</a> · <a target="_blank" rel="noopener" href="https://www.skyscanner.net/transport/flights-to/?query=' + encodeURIComponent(l.to) + '">Skyscanner</a> · <a target="_blank" rel="noopener" href="https://www.rome2rio.com/map/' + encodeURIComponent(l.from) + '/' + encodeURIComponent(l.to) + '">Rome2Rio</a></p>'; }).join('');
    const local = t.stops.map(s => '<h3>Getting around ' + E(s.dest.name) + '</h3><ul class="cons"><li><b>Public transport:</b> ' + E(TRANSIT[s.dest.cid] || 'Check the city transport website for day passes. Stations near your plan are on the map.') + '</li>' +
      '<li><b>Taxis and ride apps:</b> ' + E(RIDES[s.dest.cc] || 'Uber or local taxi apps') + '. Use apps for upfront fares.</li><li><b>Rental car:</b> ' + (s.dest.R > 9000 ? 'Useful here for flexible day trips.' : 'Usually not worth it in the city because of traffic and parking.') + '</li>' +
      '<li><b>Walking:</b> stops within about 1 km are planned on foot.</li><li><b>Your preference:</b> ' + E({ public: 'Public transport', taxi: 'Taxis and ride apps', car: 'Rental car', walk: 'Walking where possible' }[p.transport] || 'Public transport') + '</li></ul>').join('');
    el.innerHTML = hotels + '<section class="card"><h2>Transportation</h2>' + (legs.length ? fl : '<p class="muted">Add a departure city in your preferences to compare flights and trains.</p>') + '<p class="src">' + badge('est') + ' Times and fares are estimates from distance. Check live fares on the linked sites.</p>' + local + '</section>';
  }

  function tabPacking(el, t) {
    const items = t.packing || [], done = items.filter(i => i.done).length, cats = [...new Set(items.map(i => i.cat))];
    el.innerHTML = '<section class="card"><div class="bhead"><h2>Packing list</h2><span>' + done + ' of ' + items.length + ' packed</span></div><div class="meter"><i style="width:' + (items.length ? done / items.length * 100 : 0) + '%"></i></div>' +
      '<p class="muted">Built from your destination, weather, ' + t.days.length + ' days and planned activities.</p><div class="pack">' +
      cats.map(c => '<div><h3>' + E(c) + '</h3>' + items.map((it, i) => it.cat === c ? '<label class="chk"><input type="checkbox" data-pk="' + i + '"' + (it.done ? ' checked' : '') + '> <span>' + E(it.text) + '</span><button class="x" data-pkdel="' + i + '" aria-label="Remove item">×</button></label>' : '').join('') + '</div>').join('') + '</div>' +
      '<form id="pk-add" class="row"><label>Add your own item<input id="pk-text" maxlength="80" required placeholder="For example: prayer mat"></label><button class="btn">Add</button><button type="button" class="btn ghost" data-act="pkreset">Rebuild list</button></form></section>';
  }

  function tabInfo(el, t) {
    const p = t.prefs;
    el.innerHTML = t.stops.map((s, si) => {
      const w = t.weather[si] || {}, c = ctry(s), cur = (c.currencies || [])[0];
      const wx = w.days && w.days.length ? '<table class="stack"><thead><tr><th>Date</th><th>Sky</th><th class="num">Low</th><th class="num">High</th><th class="num">Rain</th></tr></thead><tbody>' + w.days.map(d => '<tr><td>' + E(U.fmtDate(d.date)) + '</td><td>' + E(WMO(d.code)) + '</td><td class="num">' + Math.round(d.min) + ' °C</td><td class="num">' + Math.round(d.max) + ' °C</td><td class="num">' + (d.rain || 0).toFixed(1) + ' mm' + (d.prob != null ? ', ' + d.prob + '%' : '') + '</td></tr>').join('') + '</tbody></table>' +
        '<p class="src">' + (w.kind === 'forecast' ? badge('live') + ' Open-Meteo forecast.' : badge('live', 'Observed') + ' Open-Meteo weather from the same dates last year. This is a guide, not a forecast; a live forecast appears within 16 days of travel.') + '</p>' : '<p class="muted">No weather data yet for these dates.</p>';
      const fx = cur ? '<p>' + E(cur.name) + ' (' + E(cur.code) + (cur.symbol ? ', ' + E(cur.symbol) : '') + ')</p><div class="row conv"><label>' + E(p.currency) + '<input type="number" id="fx-a-' + si + '" value="100" min="0" data-fx="' + si + '" data-from="' + E(p.currency) + '" data-to="' + E(cur.code) + '"></label><span>=</span><b id="fx-b-' + si + '"></b></div>' +
        '<p class="src">' + (S.rates.live ? badge('live') + ' Rate from ExchangeRate API, updated ' + E(S.rates.updated.replace(/ \+0000/, ' UTC')) : badge('ref', 'Offline') + ' approximate rate') + '</p>' : '<p class="muted">Currency data unavailable.</p>';
      const slug = { TR: 'turkey', US: 'usa', AE: 'united-arab-emirates', KR: 'south-korea', CZ: 'czech-republic', GB: '' }[s.dest.cc];
      const fco = slug === '' ? '' : 'https://www.gov.uk/foreign-travel-advice/' + (slug || U.norm(c.name || s.dest.country).replace(/ /g, '-'));
      const dem = DEMONYM[p.passport] || '';
      return '<section class="card info"><h2>' + E(s.dest.name) + ', ' + E(s.dest.country) + '</h2><div class="grid2">' +
        '<div><h3>Weather</h3>' + wx + '</div>' +
        '<div><h3>Visa and entry</h3><p>' + (p.passport ? 'Passport: ' + E(p.passport) + '. ' : '') + 'WanderWise does not check visa rules live and will not guess them. Always confirm with the official embassy or e-visa portal before you book.</p><ul class="links">' +
          (dem ? '<li><a target="_blank" rel="noopener" href="https://en.wikipedia.org/wiki/Visa_requirements_for_' + encodeURIComponent(dem) + '_citizens">Visa requirements for ' + E(dem) + ' citizens</a> (community summary, a starting point only)</li>' : '') +
          '<li><a target="_blank" rel="noopener" href="https://www.google.com/search?q=' + encodeURIComponent(s.dest.country + ' official e-visa ' + (p.passport || '')) + '">Search for the official visa portal</a></li><li><a target="_blank" rel="noopener" href="https://www.iatatravelcentre.com/">IATA Travel Centre</a> (passport and health rules used by airlines)</li></ul>' +
          '<h3>Currency</h3>' + fx + '</div>' +
        '<div><h3>Emergency numbers</h3><p class="bignum">' + E(EMERGENCY[s.dest.cc] || '112 works in many countries') + '</p><p class="src">' + badge('ref') + ' Confirm with your hotel on arrival.</p>' +
          '<h3>Power plugs</h3><p>' + (PLUGS[s.dest.cc] ? 'Type ' + E(PLUGS[s.dest.cc]) : 'Bring a universal adapter') + '</p>' +
          (c.languages && c.languages.length ? '<h3>Languages</h3><p>' + E(c.languages.slice(0, 4).join(', ')) + '</p>' : '') + '</div>' +
        '<div><h3>Cultural etiquette</h3><ul class="cons">' + ((t.aiText && t.aiText.etiquette && si === 0 ? t.aiText.etiquette : null) || ETIQUETTE[s.dest.cc] || ETIQUETTE_GENERIC).map(x => '<li>' + E(x) + '</li>').join('') + '</ul>' +
          '<h3>Safety</h3><p>Check the latest official advice before you go.</p><ul class="links">' + (fco ? '<li><a target="_blank" rel="noopener" href="' + E(fco) + '">UK Foreign Office advice</a></li>' : '') + '<li><a target="_blank" rel="noopener" href="https://www.smartraveller.gov.au/destinations">Smartraveller (Australia)</a></li></ul>' +
          '<h3>Public holidays on your dates</h3>' + (s.holidays == null ? '<p class="muted">Holiday data is not available for this country.</p>' : s.holidays.length ? '<ul class="cons">' + s.holidays.map(h => '<li>' + E(U.fmtDate(h.date)) + ': ' + E(h.name) + '</li>').join('') + '</ul><p class="src">' + badge('live') + ' Nager.Date</p>' : '<p>None on your dates. ' + badge('live') + '</p>') + '</div></div></section>';
    }).join('');
    $$('[data-fx]', el).forEach(i => { const f = () => { const r = rate(i.dataset.to) / rate(i.dataset.from); $('#fx-b-' + i.dataset.fx).textContent = ((+i.value || 0) * r).toLocaleString('en', { maximumFractionDigits: 2 }) + ' ' + i.dataset.to; }; i.oninput = f; f(); });
  }
  const DEMONYM = { Pakistan: 'Pakistani', India: 'Indian', 'United Arab Emirates': 'Emirati', 'United Kingdom': 'British', 'United States': 'United_States', Canada: 'Canadian', Australia: 'Australian',
    'Saudi Arabia': 'Saudi', Türkiye: 'Turkish', Bangladesh: 'Bangladeshi', Malaysia: 'Malaysian', Indonesia: 'Indonesian', Egypt: 'Egyptian', China: 'Chinese', Germany: 'German', France: 'French', Nigeria: 'Nigerian', Philippines: 'Filipino' };

  /* Chat */
  function renderChat() {
    const t = S.trip, log = $('#chat-log');
    const aiOn = !!(API.aiSettings() && API.aiSettings().key);
    $('#chat-mode').textContent = aiOn ? 'Using your AI model' : 'Built in assistant · add an AI key for free form answers';
    log.innerHTML = (t.chat.length ? t.chat : [{ role: 'bot', text: 'Hi! I know your whole plan. Ask me to change it, for example "make this trip cheaper" or "replace a museum with shopping".' }])
      .map(m => '<div class="msg ' + m.role + '">' + E(m.text).replace(/\n/g, '<br>') + (m.ai ? ' ' + badge('ai') : '') + '</div>').join('');
    log.scrollTop = log.scrollHeight;
  }
  async function sendChat(text) {
    const t = S.trip; if (!text.trim() || !t) return;
    t.chat.push({ role: 'user', text }); renderChat();
    const log = $('#chat-log'); log.insertAdjacentHTML('beforeend', '<div class="msg bot typing">Thinking…</div>'); log.scrollTop = log.scrollHeight;
    snapshot(); let out;
    const aiOn = !!(API.aiSettings() && API.aiSettings().key);
    try { out = aiOn ? await Companion.ai(t, text, App) : Companion.local(t, text, App); }
    catch (e) { out = Companion.local(t, text, App); out.reply = '(AI unavailable: ' + e.message + '. Using the built in assistant.)\n' + out.reply; }
    if (!out.changed) S.undo.pop();
    t.chat.push({ role: 'bot', text: out.reply, ai: !!out.ai }); if (t.chat.length > 40) t.chat = t.chat.slice(-40);
    saveTrip(t); renderTrip();
  }

  /* Dashboard */
  function renderTrips() {
    const all = trips(), today = U.today(), prof = store.get('profile', null);
    $('#hello').textContent = prof && prof.name ? 'Welcome back, ' + prof.name + '.' : 'Your saved trips live in this browser.';
    const card = t => { let total = 0; try { total = P.budget(t).total; } catch (e) {}
      const s0 = t.stops[0];
      return '<article class="tcard"><div class="ph" data-wimg="' + E(s0.dest.img || s0.dest.wiki) + '" data-w="500"></div><div class="dc-b"><h3>' + E(t.stops.map(s => s.dest.name).join(' and ')) + '</h3>' +
        '<p class="muted">' + E(U.fmtDate(t.start, { day: 'numeric', month: 'short' })) + ' to ' + E(U.fmtDate(t.end, { day: 'numeric', month: 'short', year: 'numeric' })) + ' · ' + (t.prefs.adults + t.prefs.children) + ' traveller' + (t.prefs.adults + t.prefs.children > 1 ? 's' : '') + '</p>' +
        '<p><b>' + money(total, t.prefs.currency) + '</b> estimated · ' + (t.packing || []).filter(i => i.done).length + '/' + (t.packing || []).length + ' packed</p>' +
        '<div class="tact"><button class="btn sm" data-open="' + t.id + '">Open</button><button class="btn sm ghost" data-open="' + t.id + '" data-tab="budget">Budget</button><button class="btn sm ghost" data-open="' + t.id + '" data-tab="packing">Packing</button>' +
        '<button class="btn sm ghost" data-edit="' + t.id + '">Edit</button><button class="btn sm ghost" data-pdf="' + t.id + '">PDF</button><button class="btn sm ghost danger" data-del="' + t.id + '">Delete</button></div></div></article>'; };
    const up = all.filter(t => t.end >= today).sort((a, b) => a.start < b.start ? -1 : 1), past = all.filter(t => t.end < today);
    $('#trips-up').innerHTML = up.length ? up.map(card).join('') : '<p class="empty">No upcoming trips yet. <a href="#plan">Plan your first trip</a>.</p>';
    $('#trips-past').innerHTML = past.length ? past.map(card).join('') : '<p class="empty">Trips appear here after their return date.</p>';
    fillImgs($('#v-trips'));
  }

  /* PDF */
  function printTrip(t) {
    const b = P.budget(t), p = t.prefs;
    const days = t.days.map((d, i) => { const sc = P.schedule(t, i); return '<h3>Day ' + (i + 1) + ', ' + E(U.fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })) + ' · ' + E(t.stops[d.stop].dest.name) + '</h3><table>' +
      sc.rows.filter(r => r.type !== 'travel').map(r => '<tr><td class="tm">' + U.hm(r.time) + '</td><td>' + (r.type === 'visit' ? '<b>' + E(r.poi.n) + '</b> · ' + E((CAT_INFO[r.poi.c] || {}).label) + ' · ' + U.dur(r.dur) + (r.cost ? ' · ' + money(r.cost) + ' entry (est.)' : '') : r.type === 'meal' ? r.label + (r.poi ? ': ' + E(r.poi.n) : '') : E(r.text)) + '</td></tr>').join('') + '</table>'; }).join('');
    $('#print').innerHTML = '<h1>' + E(t.stops.map(s => s.dest.name).join(' and ')) + '</h1><p>' + E(U.fmtDate(t.start, { day: 'numeric', month: 'long' })) + ' to ' + E(U.fmtDate(t.end, { day: 'numeric', month: 'long', year: 'numeric' })) + ' · ' + p.adults + ' adults' + (p.children ? ', ' + p.children + ' children' : '') + ' · Made with WanderWise AI</p>' +
      '<h2>Stay</h2><ul>' + t.stops.map(s => { const h = P.poi(s, s.hotel); return '<li>' + E(s.dest.name) + ': ' + (h ? E(h.n) : 'not chosen') + '</li>'; }).join('') + '</ul>' +
      '<h2>Itinerary</h2>' + days + '<h2>Estimated budget</h2><table>' + b.rows.map(r => '<tr><td>' + r.label + '</td><td class="num">' + money(r.usd, p.currency) + '</td></tr>').join('') + '<tr><td><b>Total (estimate)</b></td><td class="num"><b>' + money(b.total, p.currency) + '</b></td></tr></table>' +
      '<h2>Emergency numbers</h2><ul>' + t.stops.map(s => '<li>' + E(s.dest.name) + ': ' + E(EMERGENCY[s.dest.cc] || '112') + '</li>').join('') + '</ul>' +
      '<h2>Packing checklist</h2><ul class="pk">' + (t.packing || []).map(i => '<li>' + (i.done ? '☑' : '☐') + ' ' + E(i.text) + '</li>').join('') + '</ul><p class="small">Prices are estimates. Confirm visa rules and opening hours with official sources.</p>';
    setTimeout(() => window.print(), 100);
  }

  /* Profile and AI dialogs */
  function renderProfile() { const p = store.get('profile', null); $('#signin').textContent = p && p.name ? p.name.split(' ')[0] : 'Sign In'; }

  /* Events */
  function bind() {
    window.addEventListener('hashchange', route);
    document.addEventListener('click', async e => {
      const a = e.target.closest('button, a'); if (!a) return; const d = a.dataset;
      if (d.plan) { S.editId = null; const dr = draft() || {}; fillForm({ ...dr, dests: [d.plan], flexible: false }); go('plan'); $('#f-dest').value = d.plan; return; }
      if (d.open) { const t = trips().find(x => x.id === d.open); if (t) { S.trip = t; S.tab = d.tab || 'overview'; S.undo = []; S.cur = null; sessionStorage.setItem('ww:open', t.id); go('trip'); } return; }
      if (d.edit) { const t = trips().find(x => x.id === d.edit); if (t) { S.editId = t.id; go('plan'); fillForm(t.prefs); } return; }
      if (d.pdf) { const t = trips().find(x => x.id === d.pdf); if (t) printTrip(t); return; }
      if (d.del) { const t = trips().find(x => x.id === d.del); if (t && await ask('Delete this trip?', 'The ' + t.stops.map(s => s.dest.name).join(' and ') + ' trip will be removed from this browser. This cannot be undone.', 'Delete')) { store.set('trips', trips().filter(x => x.id !== d.del)); renderTrips(); toast('Trip deleted.'); } return; }
      if (d.tab && a.closest('#t-tabs')) { S.tab = d.tab; renderTrip(); return; }
      if (d.focus) { focusPoi(d.focus); return; }
      const T = S.trip; if (!T) return;
      if (d.mv) { const [di, k, dir] = d.mv.split(',').map(Number); snapshot(); P.move(T, di, k, dir); changed(); return; }
      if (d.rm) { const [di, k] = d.rm.split(',').map(Number); const n = P.poi(T.stops[T.days[di].stop], T.days[di].items[k].id).n; snapshot(); P.remove(T, di, k); changed('Removed ' + n + '.'); return; }
      if (d.rep) { const [di, k] = d.rep.split(',').map(Number); openPicker('replace', di, k); return; }
      if (d.addday) { openPicker('add', +d.addday); return; }
      if (d.pick) { const [mode, di, k] = $('#dlg-pick').dataset.ctx.split(','); snapshot(); if (mode === 'replace') P.replace(T, +di, +k, d.pick); else P.add(T, +di, d.pick, $('#pk-slot').value); $('#dlg-pick').close(); changed(mode === 'replace' ? 'Replaced.' : 'Added to day ' + (+di + 1) + '.'); return; }
      if (d.addpoi) { const f = { x: P.poi(T.stops[0], d.addpoi) }; for (let si = 0; si < T.stops.length && !f.x; si++) f.x = P.poi(T.stops[si], d.addpoi); snapshot(); const r = Companion.local(T, 'add ' + f.x.n, App); changed(r.reply); return; }
      if (d.hotel) { const [si, id] = d.hotel.split(','); snapshot(); T.stops[+si].hotel = id; P.refreshMeals(T); changed('Hotel updated. Travel times now start from it.'); return; }
      if (d.cheap) { snapshot(); const msg = P.applyCheaper(T, d.cheap); changed(msg); return; }
      if (d.pkdel) { T.packing.splice(+d.pkdel, 1); saveTrip(T); renderTrip(); return; }
      if (d.act) {
        if (d.act === 'undo') return undo();
        snapshot();
        if (d.act === 'regen') { P.plan(T, { seed: Math.floor(Math.random() * 1e6), jitter: 3 }); return changed('Fresh itinerary created.'); }
        if (d.act === 'relaxed' || d.act === 'adventure') { T.prefs.style = d.act; P.plan(T, { seed: T.seed }); return changed(d.act === 'relaxed' ? 'Plan is now more relaxed.' : 'Plan is now more adventurous.'); }
        if (d.act === 'rain') { const n = P.rainProof(T, P.rainy(T)); return changed(n ? 'Swapped ' + n + ' outdoor stops for indoor ones on wet days.' : 'Wet days are already indoors.'); }
        if (d.act === 'pkreset') { const old = T.packing || []; T.packing = P.packing(T); T.packing.forEach(i => { const o = old.find(x => x.id === i.id); if (o) i.done = o.done; }); old.filter(o => o.cat === 'Your items').forEach(o => T.packing.push(o)); saveTrip(T); renderTrip(); return; }
      }
    });
    document.addEventListener('change', e => {
      const el = e.target, T = S.trip;
      if (el.dataset.md && T) { const [di, k] = el.dataset.md.split(',').map(Number); if (el.value === '') return; snapshot(); const ok = P.moveToDay(T, di, k, +el.value); changed(ok ? 'Moved to day ' + (+el.value + 1) + '.' : 'That day is in another city.'); return; }
      if (el.dataset.pk != null && T) { T.packing[+el.dataset.pk].done = el.checked; saveTrip(T); renderTrip(); return; }
      if (el.id === 'b-cur') { S.cur = el.value; renderTrip(); return; }
      if (['f-flex', 'f-flexdates', 'f-start', 'f-end'].includes(el.id)) { if (el.id === 'f-start' && $('#f-end').value < el.value) $('#f-end').value = U.addDays(el.value, 4); syncForm(); }
      if (['ex-int', 'ex-month'].includes(el.id)) renderExplore();
    });
    $('#ex-q').addEventListener('input', renderExplore);
    $('#ex-any').addEventListener('submit', e => { e.preventDefault(); const v = $('#ex-q').value.trim(); if (!v) return; S.editId = null; fillForm({ ...(draft() || {}), dests: [v], flexible: false }); go('plan'); $('#f-dest').value = v; });
    $('#hero-form').addEventListener('submit', e => { e.preventDefault(); const v = $('#hero-q').value.trim(); S.editId = null; fillForm({ ...(draft() || {}), dests: v ? [v] : [], flexible: !v }); go('plan'); if (v) $('#f-dest').value = v; else $('#f-flex').checked = true; syncForm(); });
    $('#plan-form').addEventListener('submit', e => {
      e.preventDefault(); const p = readForm(), errs = validate(p);
      $$('.err').forEach(x => x.textContent = ''); Object.entries(errs).forEach(([id, m]) => { const x = $('#e-' + id); if (x) x.textContent = m; });
      if (Object.keys(errs).length) { const first = $('#' + Object.keys(errs)[0]); first && first.focus(); toast('Please fix the highlighted fields.'); return; }
      generate(p);
    });
    $('#gen-retry').onclick = () => { const p = draft(); if (p) generate(p); };
    $('#gen-back').onclick = () => go('plan');
    $('#chat-form').addEventListener('submit', e => { e.preventDefault(); const i = $('#chat-in'); const v = i.value; i.value = ''; sendChat(v); });
    $('#chat-sug').onclick = e => { const b = e.target.closest('button'); if (b) sendChat(b.textContent); };
    $('#chat-toggle').onclick = () => { const c = $('#chat'); c.classList.toggle('open'); $('#chat-toggle').setAttribute('aria-expanded', c.classList.contains('open')); if (c.classList.contains('open')) $('#chat-in').focus(); };
    $('#chat-close').onclick = () => { $('#chat').classList.remove('open'); $('#chat-toggle').setAttribute('aria-expanded', 'false'); };
    $('#t-pdf').onclick = () => printTrip(S.trip);
    $('#t-edit').onclick = () => { S.editId = S.trip.id; go('plan'); fillForm(S.trip.prefs); };
    $('#menu-btn').onclick = () => $('#menu').classList.toggle('open');
    document.addEventListener('submit', e => {
      if (e.target.id === 'b-form') { e.preventDefault(); const T = S.trip; snapshot(); T.prefs.budget = +$('#b-amt').value; const tier = $('#b-tier').value; if (tier !== T.prefs.tier) { T.prefs.tier = tier; T.stops.forEach(s => { s.hotel = null; }); P.plan(T, { seed: T.seed }); } changed('Budget updated.'); }
      if (e.target.id === 'pk-add') { e.preventDefault(); const v = $('#pk-text').value.trim(); if (v) { S.trip.packing.push({ id: 'own:' + Date.now(), cat: 'Your items', text: v, done: false }); saveTrip(S.trip); renderTrip(); } }
    });
    // pickers
    $('#pk-q').addEventListener('input', () => fillPicker());
    $('#pk-cat').addEventListener('change', () => fillPicker());
    // sign in
    $('#signin').onclick = () => { const p = store.get('profile', {}); $('#p-name').value = p.name || ''; $('#p-home').value = p.home || ''; $('#p-pass').value = p.passport || ''; $('#p-out').hidden = !p.name; $('#dlg-signin').showModal(); };
    $('#signin-form').addEventListener('submit', e => { e.preventDefault(); if (e.submitter && e.submitter.value === 'cancel') { $('#dlg-signin').close(); return; } const n = $('#p-name').value.trim(); if (!n) { $('#p-name').focus(); return; } store.set('profile', { name: n, home: $('#p-home').value.trim(), passport: $('#p-pass').value.trim() }); $('#dlg-signin').close(); renderProfile(); toast('Signed in as ' + n + ' on this device.'); });
    $('#p-out').onclick = () => { try { localStorage.removeItem('ww:profile'); } catch (e) {} $('#dlg-signin').close(); renderProfile(); toast('Signed out. Your trips stay in this browser.'); };
    // AI settings
    $$('[data-ai]').forEach(b => b.onclick = e => { e.preventDefault(); const s = API.aiSettings() || {}; $('#ai-prov').value = s.provider || 'gemini'; $('#ai-model').value = s.model || ''; $('#ai-key').value = s.key || ''; $('#ai-msg').textContent = s.key ? 'A key is saved in this browser.' : ''; $('#dlg-ai').showModal(); });
    $('#ai-prov').onchange = () => { $('#ai-model').placeholder = $('#ai-prov').value === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash'; };
    $('#ai-form').addEventListener('submit', async e => {
      e.preventDefault(); const act = e.submitter && e.submitter.value;
      if (act === 'cancel') return $('#dlg-ai').close();
      if (act === 'remove') { API.saveAi(null); $('#dlg-ai').close(); toast('AI key removed from this browser.'); if (S.trip) renderChat(); return; }
      const s = { provider: $('#ai-prov').value, model: $('#ai-model').value.trim(), key: $('#ai-key').value.trim() };
      if (!s.key) { $('#ai-msg').textContent = 'Paste a key first.'; return; }
      API.saveAi(s); $('#ai-msg').textContent = 'Testing…';
      try { const r = await API.ai('Return JSON only.', 'Reply with {"ok":true}'); $('#ai-msg').textContent = r && r.ok ? 'Connected. New plans and the chat will use your AI model.' : 'Saved, but the reply looked unusual.'; if (S.trip) renderChat(); }
      catch (err) { $('#ai-msg').textContent = 'Saved, but the test failed: ' + err.message; }
    });
    // reviews
    $('#rev-form').addEventListener('submit', e => { e.preventDefault(); const r = store.get('reviews', []); r.push({ name: $('#r-name').value.trim().slice(0, 40), trip: $('#r-trip').value.trim().slice(0, 40), stars: +$('#r-stars').value, text: $('#r-text').value.trim().slice(0, 400) }); store.set('reviews', r); e.target.reset(); renderReviews(); toast('Thanks for your note.'); });
    // install
    let deferred = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#install').hidden = false; });
    $('#install').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#install').hidden = true; };
    window.addEventListener('afterprint', () => { $('#print').innerHTML = ''; });
  }
  function openPicker(mode, di, k) {
    const dlg = $('#dlg-pick'); dlg.dataset.ctx = mode + ',' + di + ',' + (k == null ? '' : k);
    $('#pk-title').textContent = mode === 'replace' ? 'Replace ' + P.poi(S.trip.stops[S.trip.days[di].stop], S.trip.days[di].items[k].id).n : 'Add an activity to day ' + (di + 1);
    $('#pk-slotrow').hidden = mode === 'replace'; $('#pk-q').value = ''; $('#pk-cat').value = '';
    fillPicker(); dlg.showModal();
  }
  function fillPicker() {
    const [mode, di, k] = $('#dlg-pick').dataset.ctx.split(','), T = S.trip, d = T.days[+di], stop = T.stops[d.stop];
    const q = U.norm($('#pk-q').value), cat = $('#pk-cat').value, used = P.usedIds(T, d.stop);
    const ref = mode === 'replace' ? P.poi(stop, d.items[+k].id) : (d.items.map(i => P.poi(stop, i.id)).filter(Boolean)[0] || P.poi(stop, stop.hotel) || { la: stop.dest.lat, lo: stop.dest.lon });
    const list = stop.pool.concat(stop.night || []).filter(x => !used.has(x.id) && (!cat || x.c === cat) && (!q || U.norm(x.n).includes(q)))
      .map(x => ({ x, km: U.km(ref.la, ref.lo, x.la, x.lo) })).sort((a, b) => q ? a.km - b.km : (b.x.s || 0) - b.km * 0.9 - ((a.x.s || 0) - a.km * 0.9)).slice(0, 25);
    $('#pk-list').innerHTML = list.length ? list.map(o => '<li><button data-pick="' + E(o.x.id) + '"><b>' + E(o.x.n) + '</b><span>' + E((CAT_INFO[o.x.c] || {}).label || o.x.c) + ' · ' + o.km.toFixed(1) + ' km away · ' + (P.actCost(o.x, T.prefs.tier, stop.dest.idx) ? money(P.actCost(o.x, T.prefs.tier, stop.dest.idx)) + ' (est.)' : 'free or low cost') + '</span></button></li>').join('') : '<li class="empty">Nothing matches. Try another type or word.</li>';
  }

  async function init() {
    $('#f-currency').innerHTML = CURRENCIES.map(c => '<option>' + c + '</option>').join('');
    $('#ints').innerHTML = INTERESTS.map(i => '<label class="pill"><input type="checkbox" name="int" value="' + i.id + '"><span>' + i.label + '</span></label>').join('');
    $('#styles').innerHTML = STYLES.map(s => '<label class="pill"><input type="radio" name="style" value="' + s.id + '"><span>' + s.label + '</span></label>').join('');
    $('#ex-int').innerHTML = '<option value="">Any interest</option>' + [...new Set(DESTS.flatMap(d => d.tags))].sort().map(t => '<option>' + t + '</option>').join('');
    $('#ex-month').innerHTML = '<option value="0">Any month</option>' + Array.from({ length: 12 }, (_, i) => '<option value="' + (i + 1) + '">' + new Date(2026, i, 1).toLocaleDateString('en-GB', { month: 'long' }) + '</option>').join('');
    $('#pk-cat').innerHTML = '<option value="">All types</option>' + Object.entries(CAT_INFO).filter(([k]) => !['food', 'hotel', 'station'].includes(k)).map(([k, v]) => '<option value="' + k + '">' + v.label + '</option>').join('');
    const labeler = new MutationObserver(() => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { let i = 0, q = c; while ((q = q.previousElementSibling)) i += q.colSpan; const h = c.closest('table').rows[0].cells[i]; c.dataset.l = h ? h.textContent : ''; } });
    labeler.observe(document.body, { childList: true, subtree: true });
    bind(); renderProfile(); route(); loadRates();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  document.addEventListener('DOMContentLoaded', init);
  return { rate, money, budgetUsd, weatherLine, fxLine };
})();
