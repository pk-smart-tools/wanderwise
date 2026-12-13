/* WanderWise AI: the travel companion. Uses the AI key when one is saved, otherwise a built in assistant
   that understands the common requests. Both edit the existing plan instead of starting over. */
const Companion = (() => {
  const P = Planner;
  const CAT_WORDS = [[/shop|mall|market|bazaar|souvenir/, 'shopping'], [/museum|gallery|art/, 'museum'], [/park|garden|nature|green|walk/, 'nature'],
    [/beach|sea|swim/, 'beach'], [/view|sunset|panorama/, 'viewpoint'], [/histor|fort|palace|castle|ruin|monument/, 'history'],
    [/mosque|church|temple|shrine/, 'worship'], [/bar|club|night|pub/, 'nightlife'], [/kid|family|zoo|aquarium|theme/, 'family'], [/show|theatre|theater|culture/, 'culture'], [/adventur|hike|peak|glacier/, 'adventure']];
  const catFrom = s => { const t = U.norm(s); const m = CAT_WORDS.find(([r]) => r.test(t)); return m ? m[1] : null; };
  const dayNum = (s, trip) => { const m = /day\s*(\d+)/i.exec(s); if (!m) return null; const n = +m[1] - 1; return n >= 0 && n < trip.days.length ? n : null; };
  const nameOf = (trip, di, k) => { const d = trip.days[di]; const x = P.poi(trip.stops[d.stop], d.items[k].id); return x ? x.n : 'that stop'; };
  function inPlan(trip, text) {
    const q = U.norm(text); let best = null, bv = 0;
    trip.days.forEach((d, di) => d.items.forEach((it, k) => { const x = P.poi(trip.stops[d.stop], it.id); if (!x) return; const n = U.norm(x.n);
      let v = n === q ? 100 : n.includes(q) && q.length > 2 ? 60 : q.includes(n) ? 55 : q.split(' ').filter(w => w.length > 3 && n.includes(w)).length * 15;
      const c = catFrom(q); if (!v && c && x.c === c) v = 12; if (v > bv) { bv = v; best = { di, k, x }; } }));
    return bv >= 12 ? best : null;
  }

  function local(trip, msg, app) {
    const m = msg.toLowerCase().trim(), p = trip.prefs;
    let r;
    if ((r = /(?:replace|swap|change)\s+(?:the\s+)?(.+?)\s+(?:with|for|to)\s+(?:a\s+|an\s+|some\s+)?(.+)/i.exec(msg))) {
      const target = inPlan(trip, r[1]); if (!target) return { reply: 'I could not find "' + r[1] + '" in your plan. Tap Replace on that stop in the Itinerary tab, or use its exact name.' };
      const named = P.findPoi(trip, r[2], trip.days[target.di].stop);
      const cat = catFrom(r[2]);
      const alt = named && named.x.c !== 'food' ? named.x : P.alternatives(trip, target.di, target.k, cat)[0];
      if (!alt) return { reply: 'I could not find a ' + (cat || 'matching') + ' place near ' + target.x.n + '. Try another type, for example a park or a market.' };
      P.replace(trip, target.di, target.k, alt.id);
      return { reply: 'Done. On day ' + (target.di + 1) + ' I replaced ' + target.x.n + ' with ' + alt.n + ' (' + (CAT_WORDS && (CAT_INFO[alt.c] || {}).label || alt.c).toLowerCase() + '), close to the rest of that day.', changed: true };
    }
    if ((r = /move\s+(.+?)\s+to\s+day\s*(\d+)/i.exec(msg))) {
      const t = inPlan(trip, r[1]), nd = +r[2] - 1;
      if (!t || nd < 0 || nd >= trip.days.length) return { reply: 'Tell me the stop name and a day between 1 and ' + trip.days.length + ', for example "move the Louvre to day 3".' };
      return P.moveToDay(trip, t.di, t.k, nd) ? { reply: 'Moved ' + t.x.n + ' to day ' + (nd + 1) + '.', changed: true } : { reply: 'Day ' + (nd + 1) + ' is in a different city, so I kept ' + t.x.n + ' where it is.' };
    }
    if (/can i (visit|see|do|fit)/.test(m) && /(one|same|a single) day/.test(m)) {
      const body = msg.replace(/.*?(visit|see|do|fit)\s+/i, '').replace(/\s+in (one|the same|a single) day.*/i, '');
      const parts = body.split(/,|\band\b|&/).map(s => s.trim()).filter(Boolean);
      const found = parts.map(s => P.findPoi(trip, s)).filter(Boolean).map(f => f.x);
      if (found.length < 2) return { reply: 'I could only match ' + found.length + ' of those places. Use names as they appear in your plan or on the map.' };
      let mins = 0; found.forEach((x, i) => { mins += (CAT_INFO[x.c] || {}).dur || 60; if (i) mins += (U.km(found[i - 1].la, found[i - 1].lo, x.la, x.lo) * 1.3 / 15) * 60 + 10; });
      const ok = mins <= 8 * 60;
      return { reply: (ok ? 'Yes, that works. ' : 'That is a lot for one day. ') + found.map(x => x.n).join(', ') + ' need about ' + U.dur(mins) + ' including travel between them (estimate). ' + (ok ? 'Start early and visit them in this order.' : 'I suggest splitting them across two days.') };
    }
    if (/(restaurant|eat|food|dinner|lunch|breakfast|cafe).*(near|close|around).*(hotel|stay)/.test(m) || /near (my )?hotel/.test(m)) {
      const out = trip.stops.map(s => { const h = P.poi(s, s.hotel); if (!h) return ''; return s.food.map(f => ({ f, d: U.km(h.la, h.lo, f.la, f.lo) })).sort((a, b) => a.d - b.d).slice(0, 5)
        .map(o => '• ' + o.f.n + (o.f.t.cuisine ? ' (' + o.f.t.cuisine.replace(/;/g, ', ') + ')' : '') + ', ' + (o.d * 1000 < 950 ? Math.round(o.d * 1000) + ' m' : o.d.toFixed(1) + ' km')).join('\n'); }).filter(Boolean).join('\n');
      const busy = trip.stops.some(s => s.osm === false) ? '\nRestaurant data was limited when this plan was made. In Google Maps, search "' + (/halal/i.test(p.diet) ? 'halal ' : '') + 'restaurants near ' + trip.stops.map(s => (P.poi(s, s.hotel) || {}).n).filter(Boolean)[0] + '" for more.' : '';
      if (out) return { reply: 'Places to eat near your hotel (from open map data):\n' + out + busy + (p.diet ? '\nCheck menus for your dietary needs (' + p.diet + ').' : '') };
      const want = (/halal/.test(m) ? 'halal ' : /vegan/.test(m) ? 'vegan ' : /vegetarian/.test(m) ? 'vegetarian ' : /halal/i.test(p.diet || '') ? 'halal ' : '') + 'restaurants';
      const hasStays = trip.stops.some(s => (s.hotels || []).length);
      return { reply: (hasStays ? 'Pick a hotel first in the Stay and transport tab, then ask again.' : 'No hotel is in your plan yet because the open map data had no stays for this area.') +
        '\nFor now, search Google Maps for "' + want + ' in ' + trip.stops.map(s => s.dest.name).join(' or ') + '" and check recent reviews.' };
    }
    if (/(cheap|cheaper|save money|lower (the )?cost|less expensive|too expensive|reduce (the )?(cost|budget))/.test(m)) {
      const before = P.budget(trip).total; const notes = [];
      notes.push(P.applyCheaper(trip, 'free'));
      const b = P.budget(trip); const lim = app.budgetUsd(trip);
      if (lim && b.total > lim && p.tier !== 'budget') notes.push(P.applyCheaper(trip, 'tier'));
      const after = P.budget(trip).total;
      if (after >= before - 1) return { reply: 'Your plan already uses the cheapest options I can find here (about ' + app.money(after) + ' in total). To save more, shorten the trip, switch to the Budget level in Edit preferences, or remove paid sights. The Budget tab shows where the money goes.', changed: false };
      return { reply: notes.filter(Boolean).join(' ') + ' Estimated total went from ' + app.money(before) + ' to ' + app.money(after) + '. See the Budget tab for more options.', changed: true };
    }
    if (/(relax|slower|less (busy|packed|rushed)|tired|chill|calmer)/.test(m)) { p.style = 'relaxed'; P.plan(trip, { seed: trip.seed }); return { reply: 'I made the plan more relaxed: fewer stops per day, later starts and longer meals.', changed: true }; }
    if (/(adventur|more activit|exciting|more packed|busier|more things)/.test(m)) {
      const c = catFrom(m.replace(/adventur\w*/, ''));
      p.style = 'adventure'; if (!(p.interests || []).includes('adventure')) p.interests = (p.interests || []).concat('adventure');
      P.plan(trip, { seed: trip.seed }); return { reply: 'Switched to an adventure packed plan with more outdoor and active stops each day.' + (c ? '' : ''), changed: true };
    }
    if (/rain/.test(m)) {
      const dn = dayNum(m, trip); const dates = dn != null ? [trip.days[dn].date] : (P.rainy(trip).length ? P.rainy(trip) : null);
      const n = P.rainProof(trip, dates);
      return { reply: n ? 'Rain plan ready: I swapped ' + n + ' outdoor stop' + (n > 1 ? 's' : '') + ' for indoor places nearby' + (dates ? ' on ' + dates.map(d => U.fmtDate(d)).join(', ') : '') + '.' : 'Those days are already mostly indoors, so nothing needed changing.', changed: n > 0 };
    }
    if ((r = /(?:remove|skip|drop|delete|cancel)\s+(?:the\s+)?(.+)/i.exec(msg))) {
      const t = inPlan(trip, r[1]); if (!t) return { reply: 'I could not find "' + r[1] + '" in your plan.' };
      P.remove(trip, t.di, t.k); return { reply: 'Removed ' + t.x.n + ' from day ' + (t.di + 1) + '.', changed: true };
    }
    if ((r = /(?:add|include|visit|go to|see)\s+(?:the\s+)?(.+)/i.exec(msg)) && !/^(can|should|what|how)/.test(m)) {
      const dn = dayNum(r[1], trip); const name = r[1].replace(/\s*(on|to)\s+day\s*\d+.*/i, '');
      const f = P.findPoi(trip, name);
      if (!f) { const c = catFrom(name); if (c) { const di = dn != null ? dn : 1 % trip.days.length; const used = P.usedIds(trip, trip.days[di].stop); const s = trip.stops[trip.days[di].stop].pool.filter(x => x.c === c && !used.has(x.id)).sort((a, b) => b.s - a.s)[0]; if (s) { P.add(trip, di, s.id, 'afternoon'); return { reply: 'Added ' + s.n + ' to day ' + (di + 1) + '.', changed: true }; } } return { reply: 'I could not find "' + name + '" in the open map data for this area. Try another spelling.' }; }
      if (P.locate(trip, f.x.id)) return { reply: f.x.n + ' is already in your plan (day ' + (P.locate(trip, f.x.id).di + 1) + ').' };
      let di = dn; if (di == null) { let bd = 1e9; trip.days.forEach((d, i) => { if (d.stop !== f.si || d.kind === 'departure') return; d.items.forEach(it => { const x = P.poi(trip.stops[d.stop], it.id); if (x) { const k = U.km(x.la, x.lo, f.x.la, f.x.lo); if (k < bd) { bd = k; di = i; } } }); }); }
      if (di == null) di = trip.days.findIndex(d => d.stop === f.si);
      P.add(trip, di, f.x.id, f.x.c === 'nightlife' ? 'evening' : 'afternoon');
      return { reply: 'Added ' + f.x.n + ' to day ' + (di + 1) + ', where it is closest to your other stops.', changed: true };
    }
    if (/(new|different|fresh) (itinerary|plan)|start over|regenerate|shuffle/.test(m)) { P.plan(trip, { seed: Math.floor(Math.random() * 1e6), jitter: 3 }); return { reply: 'Here is a fresh itinerary with a different mix of places.', changed: true }; }
    if (/pack/.test(m)) {
      const items = trip.packing || []; const left = items.filter(i => !i.done);
      const byCat = {}; left.forEach(i => { (byCat[i.cat] = byCat[i.cat] || []).push(i.text); });
      return { reply: 'Your packing list has ' + items.length + ' items (' + left.length + ' still to pack). Highlights:\n' + Object.entries(byCat).map(([c, a]) => '• ' + c + ': ' + a.slice(0, 3).join(', ')).join('\n') + '\nOpen the Packing tab to tick items off.' };
    }
    if (/(etiquette|custom|manners|culture|dress code|respect|tipping|tip )/.test(m)) {
      return { reply: trip.stops.map(s => s.dest.name + ':\n' + (ETIQUETTE[s.dest.cc] || ETIQUETTE_GENERIC).map(x => '• ' + x).join('\n')).join('\n\n') };
    }
    if (/(weather|temperature|forecast|hot|cold)/.test(m)) return { reply: app.weatherLine(trip) };
    if (/(visa|entry|passport)/.test(m)) return { reply: 'I do not check visa rules live, and rules change often. With a ' + (p.passport || 'your') + ' passport, confirm entry requirements on the official embassy or e-visa website before booking. The Travel info tab has links to start from.' };
    if (/(emergency|police|ambulance|hospital|fire)/.test(m)) return { reply: trip.stops.map(s => s.dest.name + ': ' + (EMERGENCY[s.dest.cc] || '112 works in many countries; confirm locally')).join('\n') + '\nNumbers are from WanderWise reference data; confirm on arrival.' };
    if (/(currency|exchange|rate|convert|cash)/.test(m)) return { reply: app.fxLine(trip) };
    if (/(budget|total|how much|cost)/.test(m)) { const b = P.budget(trip); return { reply: 'Estimated total: ' + app.money(b.total) + ' (' + app.money(b.perDay) + ' per day, ' + app.money(b.perPerson) + ' per traveller). These are planning estimates, not live prices.' }; }
    if (/hotel|stay|accommodation/.test(m)) return { reply: trip.stops.map(s => { const h = P.poi(s, s.hotel); return s.dest.name + ': ' + (h ? h.n + ', about ' + app.money(P.hotelNight(h, p.tier, s.dest.idx)) + ' a night (estimate)' : 'no hotel found in open data'); }).join('\n') + '\nCompare others in the Stay and transport tab.' };
    const question = /\?\s*$|^(is|are|can|do|does|should|what|how|where|when|which|why)\b/.test(m);
    return { reply: (question ? 'I do not have reliable information to answer that, so I will not guess. Check the official tourism website or a recent travel guide for ' + trip.stops.map(s => s.dest.name).join(' and ') + '. Add a Gemini or OpenAI key under AI settings for open questions.\n\n' : 'Sorry, I did not understand that. ') +
      'I can change your plan in plain words. Try:\n• Make this trip cheaper\n• Make it more relaxed\n• Replace ' + (trip.days[1] && trip.days[1].items[0] ? nameOf(trip, 1, 0) : 'a museum') + ' with a shopping experience\n• Find restaurants near my hotel\n• What should I pack?\n• It is raining on day 2\n• Move a place to day 3' };
  }

  async function ai(trip, msg, app) {
    const p = trip.prefs;
    const plan = trip.days.map((d, i) => ({ day: i + 1, date: d.date, city: trip.stops[d.stop].dest.name, stops: d.items.map(it => { const x = P.poi(trip.stops[d.stop], it.id); return x ? { id: x.id, name: x.n, type: x.c, slot: it.slot } : null; }).filter(Boolean) }));
    const cand = trip.stops.map((s, si) => { const used = P.usedIds(trip, si); return s.pool.concat(s.night || []).filter(x => !used.has(x.id)).sort((a, b) => (b.s || 0) - (a.s || 0)).slice(0, 45).map(x => ({ id: x.id, name: x.n, type: x.c, city: s.dest.name })); }).flat();
    const b = P.budget(trip);
    const ctx = { traveller: { adults: p.adults, children: p.children, style: p.style, tier: p.tier, interests: p.interests, diet: p.diet, access: p.access, budget: p.budget + ' ' + p.currency },
      estimatedTotal: app.money(b.total), hotel: trip.stops.map(s => { const h = P.poi(s, s.hotel); return h ? h.n : null; }), weather: app.weatherLine(trip), plan, candidates: cand };
    const sys = 'You are WanderWise, a friendly travel companion editing an EXISTING itinerary. Change only what the user asks; never restart unless they ask for a new itinerary. ' +
      'Use only place ids from the plan or the candidates. Never invent places, prices, ratings or visa rules. Money figures are estimates; say so. For visa or entry rules tell the user to verify with official sources. ' +
      'Return JSON only: {"reply": "short helpful answer in plain English, no markdown", "actions": [ ... ]}. Allowed actions: ' +
      '{"type":"remove","id":"..."}, {"type":"add","id":"...","day":1,"slot":"morning|afternoon|evening"}, {"type":"replace","id":"current id","with":"new id"}, {"type":"move","id":"...","day":2}, ' +
      '{"type":"style","value":"relaxed|balanced|adventure|luxury|backpacking|family"}, {"type":"tier","value":"budget|mid|luxury"}, {"type":"budget","value":1000}, {"type":"regenerate"}, {"type":"rainproof","day":2}, {"type":"cheaper"}. Use an empty list when only answering.';
    const hist = (trip.chat || []).slice(-8).map(c => (c.role === 'user' ? 'User: ' : 'You: ') + c.text).join('\n');
    const out = await API.ai(sys, 'Trip context:\n' + JSON.stringify(ctx) + '\n\nConversation so far:\n' + hist + '\n\nUser: ' + msg);
    let changed = false; const notes = [];
    for (const a of (out.actions || []).slice(0, 12)) {
      try {
        const loc = a.id ? P.locate(trip, a.id) : null;
        if (a.type === 'remove' && loc) { P.remove(trip, loc.di, loc.k); changed = true; }
        else if (a.type === 'add' && a.day) { const di = Math.min(trip.days.length - 1, Math.max(0, a.day - 1)); const st = trip.stops[trip.days[di].stop]; if (P.poi(st, a.id) && !P.locate(trip, a.id)) { P.add(trip, di, a.id, a.slot); changed = true; } }
        else if (a.type === 'replace' && loc) { const st = trip.stops[trip.days[loc.di].stop]; if (P.poi(st, a.with) && !P.locate(trip, a.with)) { P.replace(trip, loc.di, loc.k, a.with); changed = true; } }
        else if (a.type === 'move' && loc && a.day) { if (P.moveToDay(trip, loc.di, loc.k, Math.min(trip.days.length - 1, a.day - 1))) changed = true; }
        else if (a.type === 'style' && STYLES.some(s => s.id === a.value)) { p.style = a.value; P.plan(trip, { seed: trip.seed }); changed = true; }
        else if (a.type === 'tier' && COSTS.hotel[a.value]) { p.tier = a.value; trip.stops.forEach(s => { s.hotel = null; }); P.plan(trip, { seed: trip.seed }); changed = true; }
        else if (a.type === 'budget' && +a.value > 0) { p.budget = Math.round(+a.value); changed = true; }
        else if (a.type === 'regenerate') { P.plan(trip, { seed: Math.floor(Math.random() * 1e6), jitter: 3 }); changed = true; }
        else if (a.type === 'rainproof') { const n = P.rainProof(trip, a.day ? [trip.days[Math.min(trip.days.length - 1, a.day - 1)].date] : null); if (n) changed = true; }
        else if (a.type === 'cheaper') { notes.push(P.applyCheaper(trip, 'free')); changed = true; }
      } catch (e) { /* skip an action that does not fit */ }
    }
    return { reply: String(out.reply || 'Done.') + (notes.length ? ' ' + notes.join(' ') : ''), changed, ai: true };
  }
  return { local, ai };
})();
