/* WanderWise AI: the planning engine. Works without any AI key; an AI key only improves choices and wording. */
const U = {
  today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  addDays(s, n) { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); },
  diff(a, b) { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); },
  km(a, b, c, d) { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); },
  fmtDate(s, o) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' }); },
  hm(t) { t = Math.round(t); return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); },
  dur(m) { m = Math.round(m / 5) * 5; return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); },
  esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(new RegExp('[' + String.fromCharCode(768) + '-' + String.fromCharCode(879) + ']', 'g'), '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
};

const Planner = (() => {
  const styleOf = id => STYLES.find(s => s.id === id) || STYLES[1];
  const SHAPE = { relaxed: [1, 1], balanced: [2, 1], adventure: [2, 2], luxury: [1, 1], backpacking: [2, 2], family: [1, 1] };
  const PACE = { relaxed: 1.15, balanced: 1, adventure: 0.85, luxury: 1.15, backpacking: 0.85, family: 1.2 };
  const LOWER = { luxury: 'mid', mid: 'budget' };
  const heads = (p, k) => (+p.adults || 1) + (+p.children || 0) * k;
  const cats = p => { const s = {}; (p.interests || []).forEach(i => { const it = INTERESTS.find(x => x.id === i); if (it) it.cats.forEach(c => { s[c] = (s[c] || 0) + 1; }); }); return s; };

  const IDX = new WeakMap();
  function poi(stop, id) {
    let m = IDX.get(stop);
    if (!m) { m = new Map(); ['pool', 'food', 'night', 'hotels', 'stations'].forEach(k => (stop[k] || []).forEach(p => m.set(p.id, p))); IDX.set(stop, m); }
    return m.get(id);
  }
  const outdoor = p => !(CAT_INFO[p.c] || {}).indoor;

  function actCost(p, tier, idx) {
    if (!p || p.t.fee === 'no') return 0;
    let c = (CAT_INFO[p.c] || {}).cost || 0;
    if (p.c === 'history' && /monument|city_gate|tomb/.test(p.t.historic || '') && !p.t.fee) c = 0;
    if (tier === 'luxury') c *= 1.6; if (tier === 'budget') c *= 0.85;
    return Math.round(c * idx);
  }
  function hotelNight(h, tier, idx) {
    const st = parseFloat(h && h.t.stars) || 0;
    if (h && h.t.tourism === 'hostel') return Math.round(35 * idx);
    if (st) return Math.round(120 * idx * ({ 1: 0.4, 2: 0.55, 3: 0.8, 4: 1.3, 5: 2.6 }[Math.min(5, Math.round(st))] || 1));
    return Math.round(COSTS.hotel[tier] * idx);
  }

  /* Score every sight for this traveller */
  function score(stop, p, seed, jitter) {
    const want = cats(p), st = styleOf(p.style).id, rnd = U.rng(seed || 1);
    const must = (p.mustSee || '').split(/[,;\n]/).map(U.norm).filter(x => x.length > 2);
    stop.pool.forEach(s => {
      let v = Math.log2(1 + (s.f || 0)) * 1.6 + (s.wp ? 1 : 0) + (['attraction', 'museum'].includes(s.t.tourism) ? 1 : 0);
      v += (want[s.c] || 0) * 2.2;
      if (st === 'family' && (s.c === 'family' || s.c === 'nature')) v += 2.5;
      if ((st === 'adventure' || st === 'backpacking') && ['adventure', 'nature', 'viewpoint'].includes(s.c)) v += 1.5;
      if (st === 'luxury' && ['shopping', 'viewpoint', 'culture'].includes(s.c)) v += 1;
      if (st === 'relaxed' && ['nature', 'beach'].includes(s.c)) v += 1;
      if (st === 'backpacking' && actCost(s, 'mid', 1) === 0) v += 0.8;
      if (p.access && s.t.wheelchair === 'no') v -= 5; if (p.access && s.t.wheelchair === 'yes') v += 1;
      const n = U.norm(s.n); if (must.some(m => n.includes(m) || m.includes(n))) v += 100;
      s.s = +(v + rnd() * (jitter || 0)).toFixed(2);
    });
  }
  function pick(stop, k, p, avoid) {
    const want = cats(p), chosen = [], count = {};
    const cand = stop.pool.filter(s => !avoid.has(s.id)).sort((a, b) => b.s - a.s);
    while (chosen.length < k && cand.length) {
      let best = -1, bv = -1e9;
      for (let i = 0; i < Math.min(cand.length, 60); i++) {
        const s = cand[i]; const v = s.s - (count[s.c] || 0) * (want[s.c] ? 1.2 : 2.4);
        if (v > bv) { bv = v; best = i; }
      }
      const s = cand.splice(best, 1)[0];
      if (chosen.some(c => U.km(c.la, c.lo, s.la, s.lo) < 0.12)) continue;
      chosen.push(s); count[s.c] = (count[s.c] || 0) + 1;
    }
    return chosen;
  }
  function chooseHotels(stop, p, centre) {
    const tier = p.tier || 'mid', kids = +p.children > 0, pref = p.accom || 'any';
    const sc = h => {
      const st = parseFloat(h.t.stars) || 0, ty = h.t.tourism; let v;
      if (tier === 'luxury') v = st >= 5 ? 3 : st >= 4 ? 2.5 : ty === 'hotel' && !st ? 0.6 : 0.1;
      else if (tier === 'mid') v = st >= 3 && st < 5 ? 3 : ty === 'hotel' && !st ? 1.6 : ty === 'guest_house' ? 1.2 : st >= 5 ? 1 : 0.3;
      else v = ty === 'hostel' ? 3 : ty === 'guest_house' ? 2.6 : st && st <= 2 ? 2.5 : ty === 'hotel' && !st ? 1.2 : 0.4;
      if (pref === 'hostel' && ty === 'hostel') v += 2; if (pref === 'guesthouse' && ty === 'guest_house') v += 2; if (pref === 'hotel' && ty === 'hotel') v += 1;
      if (pref === 'apartment' && ty === 'apartment') v += 2;
      if (kids && ty === 'hostel') v -= 2; if (p.access && h.t.wheelchair === 'yes') v += 1.5;
      if (h.t.website) v += 0.3;
      return v - U.km(centre[0], centre[1], h.la, h.lo) * 0.45;
    };
    return stop.hotels.slice().sort((a, b) => sc(b) - sc(a)).slice(0, 3).map(h => h.id);
  }
  function leg(a, b, p) {
    if (!a || !b) return null;
    const d = U.km(a.la, a.lo, b.la, b.lo) * 1.3, walkMax = p.transport === 'walk' ? 2.5 : 1.2;
    if (d < walkMax) return { mode: 'Walk', min: Math.max(3, d / 4.5 * 60), km: d };
    if (p.transport === 'taxi' || p.tier === 'luxury' || (+p.children > 0 && d > 4)) return { mode: 'Taxi', min: d / 22 * 60 + 6, km: d };
    if (p.transport === 'car') return { mode: 'Car', min: d / 25 * 60 + 10, km: d };
    return { mode: 'Public transport', min: d / 15 * 60 + 10, km: d };
  }
  function nearest(list, from, used, filter) {
    let best = null, bd = 1e9;
    for (const x of list) { if (used.has(x.id) || (filter && !filter(x))) continue; const d = U.km(from.la, from.lo, x.la, x.lo); if (d < bd) { bd = d; best = x; } }
    return best ? { p: best, d: bd } : null;
  }
  const HALAL_CC = ['AE', 'SA', 'QA', 'PK', 'MY', 'ID', 'TR', 'EG', 'AZ', 'MV', 'OM', 'KW', 'BH', 'JO', 'MA', 'TN', 'BD'];
  function dietOk(r, p, cc) {
    const d = U.norm(p.diet), cu = U.norm(r.t.cuisine);
    if (/halal/.test(d) && !HALAL_CC.includes(cc)) return /yes|only/.test(r.t['diet:halal'] || '') || /turkish|pakistani|indian|arab|lebanese|middle eastern|kebab|malaysian|indonesian|persian|afghan|moroccan|halal/.test(cu);
    if (/vegan/.test(d)) return /yes|only/.test(r.t['diet:vegan'] || '') || /vegan/.test(cu);
    if (/veg/.test(d)) return /yes|only/.test(r.t['diet:vegetarian'] || '') || /vegetarian|vegan|indian/.test(cu);
    return true;
  }
  function meal(stop, from, used, p, cc) {
    if (!from) return null;
    let r = nearest(stop.food, from, used, x => dietOk(x, p, cc) && (p.tier !== 'budget' || x.t.tourism !== 'hotel'));
    let flag = false;
    if (!r || r.d > 2) { const any = nearest(stop.food, from, used); if (any && (!r || any.d < r.d - 1)) { r = any; flag = !!p.diet; } }
    if (!r || r.d > 6) return null;
    used.add(r.p.id); return { id: r.p.id, check: flag };
  }

  function dayKinds(n, stops) {
    const per = Math.floor(n / stops), extra = n % stops, out = [];
    for (let s = 0; s < stops; s++) { const len = per + (s < extra ? 1 : 0); for (let i = 0; i < len; i++) out.push({ stop: s, kind: i === 0 ? (s === 0 ? (n > 1 ? 'arrival' : 'full') : 'transfer') : 'full' }); }
    if (n >= 3) out[n - 1].kind = 'departure';
    return out;
  }

  /* Build the day by day plan. aiPlan (optional) is validated: unknown ids are dropped. */
  function plan(trip, opt = {}) {
    const p = trip.prefs, st = styleOf(p.style).id, seed = opt.seed || trip.seed || 7;
    const n = Math.max(1, U.diff(trip.start, trip.end) + 1);
    const kinds = dayKinds(n, trip.stops.length);
    trip.days = kinds.map((k, i) => ({ date: U.addDays(trip.start, i), stop: k.stop, kind: k.kind, items: [], lunch: null, dinner: null, tip: '' }));
    trip.stops.forEach((stop, si) => {
      score(stop, p, seed, opt.jitter);
      const days = trip.days.filter(d => d.stop === si);
      const shape = d => d.kind === 'arrival' || d.kind === 'transfer' ? [0, 1] : d.kind === 'departure' ? [1, 0] : SHAPE[st];
      const cap = days.map(d => shape(d)[0] + shape(d)[1]);
      const need = cap.reduce((a, b) => a + b, 0);
      const used = new Set();
      let groups;
      const aiDays = opt.ai && opt.ai.stops && opt.ai.stops[si] && opt.ai.stops[si].days;
      if (aiDays) {
        groups = days.map((d, i) => ((aiDays[i] && aiDays[i].sights) || []).map(id => poi(stop, id)).filter(x => x && stop.pool.includes(x) && !used.has(x.id) && used.add(x.id)).slice(0, cap[i]));
        const fill = pick(stop, need, p, used);
        groups.forEach((g, i) => { while (g.length < cap[i] && fill.length) { const c = g.length ? g[g.length - 1] : null; let bi = 0; if (c) { let bd = 1e9; fill.forEach((f, j) => { const dd = U.km(c.la, c.lo, f.la, f.lo); if (dd < bd) { bd = dd; bi = j; } }); } const f = fill.splice(bi, 1)[0]; g.push(f); used.add(f.id); } });
      } else {
        const chosen = pick(stop, need, p, used);
        chosen.forEach(c => used.add(c.id));
        groups = sweep(chosen, cap);
      }
      const all = groups.flat();
      const centre = all.length ? [all.reduce((a, b) => a + b.la, 0) / all.length, all.reduce((a, b) => a + b.lo, 0) / all.length] : [stop.dest.lat, stop.dest.lon];
      stop.hotelChoices = chooseHotels(stop, p, centre);
      if (!stop.hotel || !stop.hotelChoices.includes(stop.hotel)) stop.hotel = stop.hotelChoices[0] || null;
      const hotel = poi(stop, stop.hotel) || { la: centre[0], lo: centre[1] };
      const mealsUsed = new Set();
      days.forEach((d, i) => {
        const g = order(groups[i] || [], hotel); const sh = shape(d);
        d.items = g.map((x, j) => ({ id: x.id, slot: j < sh[0] ? 'morning' : 'afternoon' }));
        if (d.kind !== 'departure') {
          const last = g[g.length - 1] || hotel;
          const ev = eveningPick(stop, last, used, p);
          if (ev) { used.add(ev.id); d.items.push({ id: ev.id, slot: 'evening' }); }
        }
        if (aiDays && aiDays[i] && aiDays[i].tip) d.tip = String(aiDays[i].tip).slice(0, 300);
      });
      days.forEach(d => mealsFor(trip, d, mealsUsed));
    });
    trip.seed = seed;
    return trip;
  }
  function eveningPick(stop, from, used, p) {
    const night = (p.interests || []).includes('nightlife') && (stop.night || []).length;
    const r = night ? nearest(stop.night, from, used) : nearest(stop.pool, from, used, x => ['viewpoint', 'culture', 'market'].includes(x.c) || (x.c === 'beach' && U.km(from.la, from.lo, x.la, x.lo) < 3));
    return r && r.d < 4 ? r.p : null;
  }
  function mealsFor(trip, d, used) {
    const stop = trip.stops[d.stop], p = trip.prefs, cc = stop.dest.cc;
    const its = d.items.map(it => poi(stop, it.id)).filter(Boolean);
    const morning = d.items.filter(i => i.slot === 'morning').length;
    const hotel = poi(stop, stop.hotel);
    const lunchFrom = its[Math.max(0, morning - 1)] || hotel;
    const dinnerFrom = its[its.length - 1] || hotel;
    [d.lunch, d.dinner].forEach(m => { if (m) used.delete(m.id); });
    d.lunch = d.kind === 'departure' && !its.length ? null : meal(stop, lunchFrom, used, p, cc);
    d.dinner = d.kind === 'departure' ? null : meal(stop, dinnerFrom, used, p, cc);
  }
  function sweep(list, cap) {
    if (!list.length) return cap.map(() => []);
    const cx = list.reduce((a, b) => a + b.la, 0) / list.length, cy = list.reduce((a, b) => a + b.lo, 0) / list.length;
    const s = list.slice().sort((a, b) => Math.atan2(a.la - cx, a.lo - cy) - Math.atan2(b.la - cx, b.lo - cy));
    const out = []; let k = 0; cap.forEach(c => { out.push(s.slice(k, k + c)); k += c; });
    return out;
  }
  function order(g, from) {
    const left = g.slice(), out = []; let cur = from;
    while (left.length) { let bi = 0, bd = 1e9; left.forEach((x, i) => { const d = U.km(cur.la, cur.lo, x.la, x.lo); if (d < bd) { bd = d; bi = i; } }); cur = left.splice(bi, 1)[0]; out.push(cur); }
    return out;
  }

  /* Timeline for one day: times, travel legs, costs */
  function schedule(trip, di) {
    const d = trip.days[di], stop = trip.stops[d.stop], p = trip.prefs, st = styleOf(p.style), pace = PACE[st.id] || 1;
    const tier = p.tier || 'mid', idx = stop.dest.idx, hotel = poi(stop, stop.hotel);
    const rows = []; let t = (d.kind === 'arrival' || d.kind === 'transfer' ? 13.5 : st.start) * 60, cur = hotel, act = 0;
    if (d.kind === 'arrival') rows.push({ type: 'note', time: t - 90, text: 'Arrive, check in' + (hotel ? ' at ' + hotel.n : '') + ' and rest.' });
    if (d.kind === 'transfer') rows.push({ type: 'note', time: 9 * 60, text: 'Travel from ' + trip.stops[d.stop - 1].dest.name + ' to ' + stop.dest.name + '. Check in' + (hotel ? ' at ' + hotel.n : '') + '.' });
    const visit = (it, k) => {
      const x = poi(stop, it.id); if (!x) return;
      const l = leg(cur, x, p); if (l) { rows.push({ type: 'travel', time: t, leg: l }); t += l.min; }
      if (it.slot === 'evening' && t < 17.5 * 60) t = 17.5 * 60;
      const du = (it.dur || (CAT_INFO[x.c] || {}).dur || 60) * pace;
      const c = actCost(x, tier, idx); act += c;
      rows.push({ type: 'visit', time: t, end: t + du, poi: x, k, dur: du, cost: c, slot: it.slot }); t += du; cur = x;
    };
    const eat = (m, label) => {
      const x = m && poi(stop, m.id); if (!x) { rows.push({ type: 'meal', time: t, label, poi: null, dur: 60, near: cur }); t += 60; return; }
      const l = leg(cur, x, p); if (l && l.km > 0.15) { rows.push({ type: 'travel', time: t, leg: l }); t += l.min; }
      const du = tier === 'luxury' ? 90 : 60; rows.push({ type: 'meal', time: t, label, poi: x, dur: du, check: m.check }); t += du; cur = x;
    };
    const morn = d.items.map((it, k) => [it, k]).filter(([it]) => it.slot === 'morning');
    const aft = d.items.map((it, k) => [it, k]).filter(([it]) => it.slot === 'afternoon');
    const eve = d.items.map((it, k) => [it, k]).filter(([it]) => it.slot === 'evening');
    morn.forEach(([it, k]) => visit(it, k));
    if (d.lunch || d.items.length) { if (t < 12.5 * 60 && morn.length) t = Math.max(t, 12.5 * 60); eat(d.lunch, 'Lunch'); }
    aft.forEach(([it, k]) => visit(it, k));
    if (d.kind === 'departure') { rows.push({ type: 'note', time: t, text: 'Collect bags, check out and head to the airport or station. Leave 3 hours for international flights.' }); }
    else {
      eve.forEach(([it, k]) => visit(it, k));
      if (t < 19 * 60) t = 19 * 60;
      eat(d.dinner, 'Dinner');
      if (hotel && cur !== hotel) { const l = leg(cur, hotel, p); if (l) { rows.push({ type: 'travel', time: t, leg: l, home: true }); t += l.min; } }
    }
    const hc = heads(p, 0.5);
    const food = Math.round(COSTS.food[tier] * idx * heads(p, 0.6));
    const local = Math.round(p.transport === 'car' ? 45 * idx : COSTS.local[tier] * idx * hc);
    const acts = Math.round(act * hc);
    const warn = t > 23 * 60 ? 'This day runs late. Consider moving one stop to another day.' : '';
    return { rows, end: t, cost: { acts, food, local, total: acts + food + local }, warn };
  }

  /* Budget in USD; the UI converts to the traveller's currency */
  function flightLegs(trip) {
    if (!trip.origin) return [];
    const pts = [trip.origin, ...trip.stops.map(s => ({ lat: s.dest.lat, lon: s.dest.lon, name: s.dest.name, mtn: s.dest.mtn, noTrain: s.dest.noTrain, air: s.dest.air })), trip.origin];
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) { const k = U.km(pts[i].lat, pts[i].lon, pts[i + 1].lat, pts[i + 1].lon); if (k > 40) out.push({ from: pts[i].name, to: pts[i + 1].name, km: k, mtn: !!(pts[i].mtn || pts[i + 1].mtn), noTrain: !!(pts[i].noTrain || pts[i + 1].noTrain), air: pts[i + 1].air || pts[i].air || '' }); }
    return out;
  }
  function legPrice(km, tier) { const base = km < 450 ? 0.09 * km : 30 + 0.055 * km; return base * (tier === 'luxury' ? 3.2 : tier === 'budget' ? 0.85 : 1); }
  function budget(trip, over) {
    const p = Object.assign({}, trip.prefs, over || {}), tier = p.tier || 'mid', a = +p.adults || 1, c = +p.children || 0, rooms = +p.rooms || 1;
    const days = trip.days, n = days.length;
    const flights = Math.round(flightLegs(trip).reduce((s, l) => s + legPrice(l.km, tier), 0) * (a + c * 0.75));
    let acc = 0, food = 0, local = 0, acts = 0;
    days.forEach((d, i) => {
      const stop = trip.stops[d.stop], idx = stop.dest.idx;
      if (i < n - 1 || n === 1) acc += (over && over.tier ? Math.round(COSTS.hotel[tier] * idx) : hotelNight(poi(stop, stop.hotel), tier, idx)) * rooms;
      food += COSTS.food[tier] * idx * (a + c * 0.6);
      local += p.transport === 'car' ? 45 * idx : COSTS.local[tier] * idx * (a + c * 0.5);
      d.items.forEach(it => { acts += actCost(poi(stop, it.id), tier, idx) * (a + c * 0.5); });
    });
    if (n > 1 && days.length) acc = acc; // nights = days minus one
    const avgIdx = trip.stops.reduce((s, x) => s + x.dest.idx, 0) / trip.stops.length;
    const shop = COSTS.shopping[tier] * avgIdx * a * ((p.interests || []).includes('shopping') ? 1.8 : 1) * Math.min(2, Math.max(0.5, n / 5));
    const sub = flights + acc + food + local + acts + shop;
    const rows = [
      { k: 'flights', label: 'Flights', usd: flights, note: trip.origin ? 'From ' + trip.origin.name + ', return' : 'Add a departure city to include flights' },
      { k: 'stay', label: 'Accommodation', usd: acc, note: Math.max(1, n - 1) + ' night' + (n > 2 ? 's' : '') + ', ' + rooms + ' room' + (rooms > 1 ? 's' : '') },
      { k: 'food', label: 'Food and dining', usd: food, note: n + ' days of meals' },
      { k: 'local', label: 'Local transportation', usd: local, note: p.transport === 'car' ? 'Rental car and fuel' : 'Metro, buses, taxis' },
      { k: 'acts', label: 'Attractions and activities', usd: acts, note: 'Entry tickets in your plan' },
      { k: 'shop', label: 'Shopping', usd: shop, note: 'Allowance' },
      { k: 'emerg', label: 'Emergency reserve', usd: sub * 0.1, note: '10 percent buffer' }
    ].map(r => ({ ...r, usd: Math.round(r.usd) }));
    const total = rows.reduce((s, r) => s + r.usd, 0);
    return { rows, total, perDay: Math.round(total / n), perPerson: Math.round(total / (a + c)), days: n };
  }
  function cheaper(trip) {
    const p = trip.prefs, base = budget(trip).total, out = [];
    if (LOWER[p.tier]) { const b = budget(trip, { tier: LOWER[p.tier] }).total; out.push({ id: 'tier', label: 'Switch to ' + (LOWER[p.tier] === 'mid' ? 'mid range' : 'budget') + ' stays, food and transport', save: base - b }); }
    const paid = []; trip.days.forEach((d, di) => d.items.forEach((it, k) => { const x = poi(trip.stops[d.stop], it.id); const c = actCost(x, p.tier, trip.stops[d.stop].dest.idx); if (c > 0) paid.push({ di, k, c }); }));
    paid.sort((a, b) => b.c - a.c);
    if (paid.length) { const top = paid.slice(0, 3); out.push({ id: 'free', label: 'Swap the ' + (top.length > 1 ? top.length + ' priciest paid stops' : 'paid stop') + ' for free sights nearby', save: Math.round(top.reduce((s, x) => s + x.c, 0) * heads(p, 0.5)) }); }
    if (trip.days.length > 3) out.push({ id: 'shorter', label: 'Shorten the trip by one day', save: Math.round(budget(trip).perDay * 0.8) });
    if (+p.rooms > Math.ceil(heads(p, 1) / 3)) out.push({ id: 'rooms', label: 'Use one room fewer (family or triple room)', save: Math.round(budget(trip).rows[1].usd / (+p.rooms)) });
    if (trip.origin) out.push({ id: 'flex', label: 'Fly midweek and book 6 to 8 weeks ahead. Usually cheaper, but not applied automatically.', save: null });
    return out;
  }
  function applyCheaper(trip, id) {
    const p = trip.prefs;
    if (id === 'tier' && LOWER[p.tier]) { p.tier = LOWER[p.tier]; trip.stops.forEach(s => { s.hotel = null; }); plan(trip, { seed: trip.seed }); return 'Switched to ' + p.tier + ' level stays, food and transport.'; }
    if (id === 'free') {
      const paid = []; trip.days.forEach((d, di) => d.items.forEach((it, k) => { const c = actCost(poi(trip.stops[d.stop], it.id), p.tier, trip.stops[d.stop].dest.idx); if (c > 0) paid.push({ di, k, c }); }));
      paid.sort((a, b) => b.c - a.c); let n = 0;
      paid.slice(0, 3).forEach(x => { const alt = alternatives(trip, x.di, x.k, null, true)[0]; if (alt) { replace(trip, x.di, x.k, alt.id); n++; } });
      return n ? 'Replaced ' + n + ' paid stop' + (n > 1 ? 's' : '') + ' with free sights nearby.' : 'No free alternatives were found nearby.';
    }
    if (id === 'shorter' && trip.days.length > 1) { trip.end = U.addDays(trip.end, -1); p.end = trip.end; plan(trip, { seed: trip.seed }); return 'Trip shortened to ' + trip.days.length + ' days.'; }
    if (id === 'rooms' && +p.rooms > 1) { p.rooms = +p.rooms - 1; return 'Now planning ' + p.rooms + ' room' + (p.rooms > 1 ? 's' : '') + '.'; }
    return '';
  }

  /* Editing */
  function usedIds(trip, si) { const s = new Set(); trip.days.forEach(d => { if (d.stop === si) d.items.forEach(i => s.add(i.id)); }); return s; }
  function alternatives(trip, di, k, cat, freeOnly) {
    const d = trip.days[di], stop = trip.stops[d.stop], cur = poi(stop, d.items[k].id), used = usedIds(trip, d.stop);
    const pool = d.items[k].slot === 'evening' ? stop.pool.concat(stop.night || []) : stop.pool;
    return pool.filter(x => !used.has(x.id) && (!cat || x.c === cat || (cat === 'shopping' && (x.c === 'market' || /street|avenue|boulevard/.test(x.ty || '')))) && (!freeOnly || actCost(x, trip.prefs.tier, stop.dest.idx) === 0))
      .map(x => ({ x, v: (x.s || 0) - U.km(cur.la, cur.lo, x.la, x.lo) * 0.9 })).sort((a, b) => b.v - a.v).slice(0, 6).map(o => o.x);
  }
  function replace(trip, di, k, id) { const d = trip.days[di]; d.items[k] = { id, slot: d.items[k].slot }; refreshMeals(trip); }
  function remove(trip, di, k) { trip.days[di].items.splice(k, 1); refreshMeals(trip); }
  function add(trip, di, id, slot) { const d = trip.days[di]; const it = { id, slot: slot || 'afternoon' }; const ev = d.items.findIndex(i => i.slot === 'evening'); if (it.slot !== 'evening' && ev >= 0) d.items.splice(ev, 0, it); else d.items.push(it); refreshMeals(trip); }
  function move(trip, di, k, dir) { const a = trip.days[di].items, j = k + dir; if (j < 0 || j >= a.length) return; [a[k], a[j]] = [a[j], a[k]]; const s = a[k].slot; a[k].slot = a[j].slot; a[j].slot = s; refreshMeals(trip); }
  function moveToDay(trip, di, k, nd) { const it = trip.days[di].items.splice(k, 1)[0]; if (trip.days[nd].stop !== trip.days[di].stop) { trip.days[di].items.splice(k, 0, it); return false; } add(trip, nd, it.id, it.slot === 'evening' ? 'afternoon' : it.slot); return true; }
  function refreshMeals(trip) { const used = new Set(); trip.days.forEach(d => mealsFor(trip, d, used)); }
  function findPoi(trip, text, si) {
    const q = U.norm(text); if (q.length < 3) return null; let best = null, bv = 0;
    trip.stops.forEach((stop, i) => { if (si != null && si !== i) return; ['pool', 'night', 'food'].forEach(k => (stop[k] || []).forEach(x => {
      const n = U.norm(x.n); let v = 0; if (n === q) v = 100; else if (n.includes(q)) v = 60 - n.length / 10; else if (q.includes(n) && n.length > 4) v = 50; else { const w = q.split(' ').filter(z => z.length > 3 && n.includes(z)).length; v = w * 15; }
      v += Math.log2(1 + (x.f || 0)); if (v > bv) { bv = v; best = { x, si: i }; } })); });
    return bv >= 15 ? best : null;
  }
  function locate(trip, id) { for (let di = 0; di < trip.days.length; di++) { const k = trip.days[di].items.findIndex(i => i.id === id); if (k >= 0) return { di, k }; } return null; }
  function rainy(trip) { return (trip.weather || []).flatMap(w => (w.days || []).filter(x => (x.rain || 0) >= 4 || (x.prob || 0) >= 60).map(x => x.date)); }
  function rainProof(trip, dates) {
    let n = 0;
    trip.days.forEach((d, di) => { if (dates && !dates.includes(d.date)) return; d.items.forEach((it, k) => { const x = poi(trip.stops[d.stop], it.id); if (x && outdoor(x)) { const alt = alternatives(trip, di, k).filter(a => !outdoor(a))[0]; if (alt) { replace(trip, di, k, alt.id); n++; } } }); });
    return n;
  }

  /* Destination suggestions when the traveller is flexible */
  function suggest(p, origin) {
    const tags = { adventure: ['adventure'], history: ['history', 'museums'], beach: ['beach', 'relax'], shopping: ['shopping'], food: ['food'], nightlife: ['nightlife'], nature: ['nature'], culture: ['culture'], photography: ['photography'], family: ['family'], luxury: ['luxury'] };
    const tier = p.tier || 'mid', n = Math.max(1, U.diff(p.start, p.end) + 1), month = +p.start.slice(5, 7), a = +p.adults || 1, c = +p.children || 0;
    const rate = (typeof App !== 'undefined' && App.rate(p.currency)) || 1, budgetUsd = (+p.budget || 0) / rate;
    return DESTS.map(d => {
      const why = []; let v = 0;
      const hit = (p.interests || []).filter(i => (tags[i] || []).some(t => d.tags.includes(t)));
      v += hit.length * 2; if (hit.length) why.push('Matches ' + hit.map(i => INTERESTS.find(x => x.id === i).label.toLowerCase()).slice(0, 3).join(', '));
      if (d.best.includes(month)) { v += 3; why.push('Good season in ' + U.fmtDate(p.start, { month: 'long' })); } else v -= 1;
      const fl = origin ? legPrice(U.km(origin.lat, origin.lon, d.lat, d.lon), tier) * 2 * (a + c * 0.75) : 0;
      const est = fl + n * d.idx * (COSTS.hotel[tier] * (+p.rooms || 1) + (COSTS.food[tier] + COSTS.local[tier] + 15) * (a + c * 0.6)) * 1.1;
      if (budgetUsd) { if (est <= budgetUsd) { v += 3; why.push('Fits your budget (about ' + Math.round(est / budgetUsd * 100) + ' percent of it)'); } else v -= Math.min(6, (est / budgetUsd - 1) * 6); }
      if (origin && U.km(origin.lat, origin.lon, d.lat, d.lon) < 50) v -= 10;
      return { d, v, why, est };
    }).sort((x, y) => y.v - x.v).slice(0, 3);
  }

  /* Packing list */
  function packing(trip) {
    const p = trip.prefs, n = trip.days.length, ints = p.interests || [], items = [];
    const add = (cat, text) => items.push({ id: cat + ':' + U.norm(text).slice(0, 40), cat, text, done: false });
    const w = (trip.weather || []).flatMap(x => x.days || []);
    const hi = w.length ? Math.max(...w.map(x => x.max)) : null, lo = w.length ? Math.min(...w.map(x => x.min)) : null, wet = w.some(x => (x.rain || 0) >= 2);
    const intl = trip.origin && trip.stops.some(s => s.dest.cc !== trip.origin.cc);
    if (intl) { add('Documents', 'Passport (valid 6 months past return)'); add('Documents', 'Visa or e-visa printout'); }
    else add('Documents', 'National ID card');
    ['Flight or bus tickets', 'Hotel booking confirmations', 'Travel insurance details', 'Bank card plus a backup card', 'Some local cash'].forEach(t => add('Documents', t));
    const sets = Math.min(n, 7);
    add('Clothing', sets + ' sets of everyday clothes'); add('Clothing', 'Comfortable walking shoes'); add('Clothing', 'Sleepwear'); add('Clothing', sets + ' pairs of socks and underwear');
    if (trip.stops.some(s => ['AE', 'SA', 'PK', 'EG', 'MY', 'ID', 'TR', 'AZ', 'MV', 'TH', 'IT'].includes(s.dest.cc)) || ints.includes('culture') || ints.includes('history')) add('Clothing', 'Modest outfit and scarf for religious sites');
    if (hi != null && hi >= 26) { add('Weather', 'Sunscreen SPF 30 or higher'); add('Weather', 'Sunglasses and a hat'); add('Weather', 'Light breathable clothes'); add('Weather', 'Refillable water bottle'); }
    if (lo != null && lo <= 10) { add('Weather', 'Warm jacket'); add('Weather', 'Layers: thermal top and sweater'); }
    if (lo != null && lo <= 2) { add('Weather', 'Gloves, beanie and scarf'); add('Weather', 'Waterproof boots'); }
    if (wet) { add('Weather', 'Compact umbrella'); add('Weather', 'Light rain jacket'); }
    if (hi == null) add('Weather', 'Check the forecast a week before and add layers or rain gear');
    /* beach things only when it is warm enough to swim (or the weather is unknown) */
    if (ints.includes('beach') && (hi == null || hi >= 22)) { add('Activities', 'Swimwear'); add('Activities', 'Flip flops and a beach towel'); }
    else if (ints.includes('beach') && hi >= 15) add('Activities', 'Swimwear for a heated pool (too cool for the sea)');
    if (ints.includes('adventure') || ints.includes('nature')) { add('Activities', 'Hiking shoes with grip'); add('Activities', 'Small daypack'); }
    if (ints.includes('nightlife') || p.tier === 'luxury') add('Activities', 'One smart evening outfit');
    if (ints.includes('photography')) { add('Electronics', 'Camera, spare battery and memory cards'); add('Electronics', 'Lens cloth'); }
    const plugs = [...new Set(trip.stops.map(s => PLUGS[s.dest.cc]).filter(Boolean))];
    add('Electronics', 'Phone and charger'); add('Electronics', 'Power bank'); add('Electronics', plugs.length ? 'Plug adapter (type ' + plugs.join(' / ') + ')' : 'Universal plug adapter');
    add('Electronics', 'Offline maps and translation app downloaded');
    ['Personal medicines with prescriptions', 'Basic first aid kit', 'Toothbrush and toiletries', 'Hand sanitiser and tissues'].forEach(t => add('Health', t));
    if (+p.children > 0) ['Snacks and a water bottle for the kids', 'Kids medicines and plasters', 'Small games or tablet with headphones', 'Copies of the children\'s documents'].forEach(t => add('Kids', t));
    if (p.access) { add('Accessibility', 'Mobility aids and spare parts'); add('Accessibility', 'Doctor\'s letter for medical equipment'); }
    if (p.diet) add('Health', 'Translated card explaining your dietary needs');
    return items;
  }
  return { plan, schedule, budget, cheaper, applyCheaper, alternatives, replace, remove, add, move, moveToDay, findPoi, locate, rainy, rainProof, suggest, packing, poi, actCost, hotelNight, flightLegs, legPrice, styleOf, refreshMeals, usedIds, score };
})();
