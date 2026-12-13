/* WanderWise AI: live data sources. All are free, keyless and allow browser requests.
   Open-Meteo (geocoding, forecast, history), OpenStreetMap Overpass (places), Wikipedia and Wikidata
   (descriptions, photos, fame), REST Countries, ExchangeRate API, Nager.Date (holidays). */
const API = (() => {
  const H = 3600e3, DAY = 24 * H;
  const cget = k => { try { const v = JSON.parse(localStorage.getItem('ww:c:' + k)); if (v && v.exp > Date.now()) return v.d; } catch (e) {} return null; };
  const cset = (k, d, ttl) => {
    try { localStorage.setItem('ww:c:' + k, JSON.stringify({ exp: Date.now() + ttl, d })); }
    catch (e) { try { Object.keys(localStorage).filter(x => x.startsWith('ww:c:')).forEach(x => localStorage.removeItem(x)); } catch (_) {} }
  };
  async function getJSON(url, opts = {}, ms = 20000) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(url, { ...opts, signal: c.signal });
      if (!r.ok) { let msg = r.status + ' ' + r.statusText; try { const b = await r.json(); msg = (b.error && (b.error.message || b.error)) || msg; } catch (_) {} throw new Error(msg); }
      if (r.status === 204) return null;
      return await r.json();
    } catch (e) { if (e.name === 'AbortError') throw new Error('timed out'); throw e; }
    finally { clearTimeout(t); }
  }
  async function cached(key, ttl, fn) { const v = cget(key); if (v !== null) return v; const d = await fn(); if (d !== null && d !== undefined) cset(key, d, ttl); return d; }

  /* Place search: curated list first, then Open-Meteo geocoding */
  async function geocode(text) {
    const q = text.trim(); if (!q) throw new Error('empty place');
    const low = q.toLowerCase();
    const cur = DESTS.find(d => d.name.toLowerCase() === low || d.id === low.replace(/\s+/g, '') || (d.base && d.base.toLowerCase() === low));
    if (cur) return { name: cur.name, country: cur.country, cc: cur.cc, lat: cur.lat, lon: cur.lon, wiki: cur.wiki, img: cur.img, cid: cur.id, idx: cur.idx, R: cur.r || (cur.base ? 15000 : 7000), min: cur.min, base: cur.base, mtn: cur.mtn, noTrain: cur.noTrain, air: cur.air };
    const [name, ctry] = q.split(',').map(s => s.trim());
    const d = await cached('geo:' + low, 30 * DAY, () => getJSON('https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=' + encodeURIComponent(name)));
    let res = (d && d.results) || [];
    if (ctry) { const f = res.filter(r => (r.country || '').toLowerCase().startsWith(ctry.toLowerCase()) || (r.country_code || '').toLowerCase() === ctry.toLowerCase()); if (f.length) res = f; }
    if (!res.length) throw new Error('could not find "' + q + '" on the map. Try a city name, for example "Rome" or "Rome, Italy".');
    res.sort((a, b) => (b.population || 0) - (a.population || 0));
    const r = res[0];
    const big = (r.population || 0) > 300000;
    return { name: r.name, country: r.country, cc: r.country_code, lat: r.latitude, lon: r.longitude, wiki: r.name, img: r.name,
      idx: COUNTRY_IDX[r.country_code] || 0.9, R: big ? 7000 : 9000, admin: r.admin1, tz: r.timezone };
  }

  /* Weather: live forecast when the trip is within 16 days, otherwise last year's observed weather on the same dates */
  async function weather(lat, lon, start, end) {
    const today = U.today(), limit = U.addDays(today, 15);
    const daily = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum';
    const pack = (d, kind) => ({ kind, days: (d.daily.time || []).map((t, i) => ({ date: t, max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i],
      rain: d.daily.precipitation_sum[i], prob: d.daily.precipitation_probability_max ? d.daily.precipitation_probability_max[i] : null, code: d.daily.weather_code[i] })) });
    if (start <= limit && end >= today) {
      const s = start < today ? today : start, e = end > limit ? limit : end;
      const d = await cached(`wx:${lat.toFixed(2)},${lon.toFixed(2)},${s},${e}`, 2 * H, () => getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&daily=${daily},precipitation_probability_max&start_date=${s}&end_date=${e}`));
      return pack(d, 'forecast');
    }
    const s = U.addDays(start, -364), e = U.addDays(end, -364);
    if (e >= U.addDays(today, -6)) return { kind: 'none', days: [] };
    const d = await cached(`wxh:${lat.toFixed(2)},${lon.toFixed(2)},${s},${e}`, 30 * DAY, () => getJSON(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&timezone=auto&daily=${daily}&start_date=${s}&end_date=${e}`));
    const p = pack(d, 'lastyear'); p.days.forEach(x => { x.date = U.addDays(x.date, 364); }); return p;
  }

  /* Places from OpenStreetMap, one Overpass request with five result groups */
  /* openstreetmap.fr answered reliably in tests (Dec 2026); the others are tried if it fails */
  const MIRRORS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
  function classify(t) {
    const tour = t.tourism, am = t.amenity;
    if (tour === 'museum' || tour === 'gallery') return 'museum';
    if (tour === 'viewpoint') return 'viewpoint';
    if (tour === 'zoo' || tour === 'aquarium' || tour === 'theme_park' || t.leisure === 'water_park') return 'family';
    if (t.natural === 'beach') return 'beach';
    if (t.natural === 'peak' || t.natural === 'glacier') return 'adventure';
    if (t.historic) return 'history';
    if (am === 'place_of_worship') return 'worship';
    if (am === 'theatre' || am === 'arts_centre') return 'culture';
    if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'nature_reserve' || t.natural === 'waterfall') return 'nature';
    if (t.shop) return 'shopping';
    if (am === 'marketplace') return 'market';
    if (am === 'restaurant' || am === 'cafe') return 'food';
    if (am === 'bar' || am === 'pub' || am === 'nightclub') return 'nightlife';
    if (['hotel', 'hostel', 'guest_house', 'apartment', 'motel'].includes(tour)) return 'hotel';
    if (t.railway === 'station') return 'station';
    if (tour === 'attraction') return 'attraction';
    return null;
  }
  const KEEP = ['stars', 'cuisine', 'diet:halal', 'diet:vegetarian', 'diet:vegan', 'opening_hours', 'website', 'fee', 'tourism', 'historic', 'wheelchair', 'addr:street', 'phone', 'description', 'station', 'internet_access'];
  /* Sights: Wikidata (fast and reliable; sitelinks = how many Wikipedias cover a place, a good fame signal).
     Restaurants, bars, hotels and stations: OpenStreetMap via Overpass, which is optional because its servers are often busy. */
  const WD_RULES = [
    [/zoo|aquarium|amusement|theme park|water park|planetarium/, 'family'], [/museum|gallery/, 'museum'],
    [/stadium|arena/, 'attraction'],
    [/mosque|church|cathedral|basilica|temple|shrine|synagogue|chapel|monastery|pagoda|stupa/, 'worship'], [/beach/, 'beach'],
    /* high peaks are seen from a viewpoint, not climbed in an afternoon */
    [/mountain|peak|glacier|volcano|massif|summit/, 'viewpoint'], [/canyon|gorge/, 'adventure'], [/observation|lookout|viewpoint/, 'viewpoint'],
    [/palace|castle|fort|tower|ruin|archaeolog|monument|mausoleum|tomb|gate|city wall|defensive wall|cistern|aqueduct|hippodrome|historic building|historic site|heritage|memorial|obelisk|citadel|landmark|caravanserai|madrasa/, 'history'],
    [/park|garden|forest|lake|waterfall|island|nature reserve|valley|lagoon|reef/, 'nature'], [/bazaar|market|souk/, 'market'],
    [/shopping|mall|department store/, 'shopping'], [/theatre|theater|opera|concert hall|cultural cent|arts cent/, 'culture'],
    [/hotel/, 'hotel'], [/restaurant|coffeehouse/, 'food'], [/railway station|metro station|train station/, 'station'],
    [/square|bridge|quarter|neighborhood|neighbourhood|street|avenue|boulevard|promenade|pier|fountain|statue|sculpture|lighthouse|stadium|waterfront/, 'attraction']];
  const WD_SKIP = /district of|municipality|province|region of|regency|megacity|big city|university|school|college|hospital|company|organization|council|siege|battle|attack|empire|treaty|contest|rapid transit|railway line|train service|club|bombing|election|ministry|embassy|consulate|headquarters/;
  const WD_NEVER = /empire|historical country|historical period|sovereign state|country|siege|battle|attack|bombing|pogrom|council|treaty|contest|edition|organization|language|dynasty|\bwar\b|event|protest|riot|massacre|disaster|earthquake|fire\b/;
  /* things that are not sights even when listed as heritage: airports, offices, exchanges, plain towers */
  const WD_BLOCK = /airport|stock exchange|\bbank\b|corporate|headquarters|school building|vocational school|residential|apartment building|condominium|hospital|courthouse|government building|power station|data cent|television station|broadcaster/;
  /* towers and office blocks count only when famous (40+ Wikipedias, for example Burj Khalifa or the Empire State Building) */
  const WD_TOWER = /skyscraper|high-rise|tower block|twin towers|office|business|commercial building/;
  const blocked = (types, cat, fame) => {
    if (cat === 'station' || /observation|museum|tourist attraction/.test(types)) return false;
    return WD_BLOCK.test(types) || (WD_TOWER.test(types) && !(fame >= 40));
  };
  async function sights(lat, lon, Rkm, min) {
    const q = `SELECT ?item ?name ?loc ?sl (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?types) (SAMPLE(?img) AS ?pic) (SAMPLE(?gone) AS ?g) WHERE {
 SERVICE wikibase:around { ?item wdt:P625 ?loc. bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral. bd:serviceParam wikibase:radius "${Rkm}". }
 ?item wikibase:sitelinks ?sl. FILTER(?sl >= ${min}) ?item rdfs:label ?name. FILTER(LANG(?name)="en")
 OPTIONAL { ?item wdt:P31 ?type. ?type rdfs:label ?tl. FILTER(LANG(?tl)="en") }
 OPTIONAL { ?item wdt:P18 ?img }
 OPTIONAL { ?item wdt:P576 ?gone }
} GROUP BY ?item ?name ?loc ?sl`;
    const d = await getJSON('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {}, 40000);
    const out = [];
    for (const b of d.results.bindings) {
      const types = (b.types ? b.types.value : '').toLowerCase(), n = b.name.value;
      let rule = WD_RULES.find(([r]) => r.test(types)); if (!rule || n.length > 70) continue;
      /* b.g: marked demolished or closed. Very famous places keep their entry, because a "demolished" date
         can belong to an earlier building on the site (Hagia Sophia has dates from 404 and 532). */
      if (b.g && +b.sl.value < 60) continue;
      if (WD_NEVER.test(types) || blocked(types, rule[1], +b.sl.value)) continue;
      /* hotel towers are stays, other famous towers are viewpoints (not "historic sites") */
      if (/\bhotel\b/.test(types) && !/museum|palace|castle|historic/.test(types)) rule = [null, 'hotel'];
      else if (WD_TOWER.test(types) && !/museum|worship|family/.test(rule[1])) rule = [null, 'viewpoint'];
      if (WD_SKIP.test(types) && !['museum', 'worship', 'history', 'family'].includes(rule[1])) continue;
      const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.loc.value); if (!m) continue;
      const id = b.item.value.split('/').pop();
      out.push({ id, n, la: +(+m[2]).toFixed(5), lo: +(+m[1]).toFixed(5), c: rule[1], w: id, f: +b.sl.value, en: n,
        pic: b.pic ? b.pic.value.replace(/^http:/, 'https:') : '', ty: types.split('|').slice(0, 2).join(', '), t: {} });
    }
    return out;
  }
  /* Backup source: Wikipedia articles near the point, typed by their short description */
  async function wikiNearby(lat, lon, radius = 10000) {
    const out = []; let cont = '';
    for (let page = 0; page < 3; page++) {
      const d = await getJSON('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=' + lat + '%7C' + lon +
        '&ggsradius=' + radius + '&ggslimit=100&prop=coordinates%7Cdescription%7Cinfo&colimit=100' + cont, {}, 15000);
      Object.values((d.query && d.query.pages) || {}).forEach(pg => {
        const ds = (pg.description || '').toLowerCase(), co = (pg.coordinates || [])[0]; if (!co || !ds) return;
        const rule = WD_RULES.find(([r]) => r.test(ds)); if (!rule || WD_NEVER.test(ds) || blocked(ds, rule[1], 0)) return;
        if (WD_SKIP.test(ds) && !['museum', 'worship', 'history', 'family'].includes(rule[1])) return;
        out.push({ id: 'w' + pg.pageid, n: pg.title, la: +co.lat.toFixed(5), lo: +co.lon.toFixed(5), c: rule[1], w: '', f: Math.max(1, Math.round((pg.length || 0) / 4000)), en: pg.title, ty: ds.slice(0, 60), t: {} });
      });
      if (!d.continue || !d.continue.ggsoffset) break;
      cont = '&ggsoffset=' + d.continue.ggsoffset + '&continue=' + encodeURIComponent(d.continue.continue || '');
    }
    return out;
  }
  async function osmExtras(lat, lon) {
    const f = `(around:4000,${lat},${lon})`, h = `(around:6000,${lat},${lon})`;
    const q = `[out:json][timeout:20];
(nwr${f}["amenity"~"^(restaurant|cafe)$"]["name"];);out center tags 260;
(nwr${f}["amenity"~"^(bar|pub|nightclub)$"]["name"];);out center tags 50;
(nwr${h}["tourism"~"^(hotel|hostel|guest_house)$"]["name"];);out center tags 260;
(nwr${h}["railway"="station"]["name"];);out center tags 30;`;
    let lastErr;
    for (const m of MIRRORS) {
      try {
        const d = await getJSON(m, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, m.includes('openstreetmap.fr') ? 35000 : 15000);
        const out = [], seen = new Set();
        for (const e of d.elements || []) {
          const t = e.tags || {}; const c = classify(t); if (!c) continue;
          const n = (t['name:en'] || t.name || '').trim(); if (!n || n.length > 70) continue;
          const la = e.lat != null ? e.lat : e.center && e.center.lat, lo = e.lon != null ? e.lon : e.center && e.center.lon; if (la == null) continue;
          const dk = c + '|' + n.toLowerCase(); if (seen.has(dk)) continue; seen.add(dk);
          const tg = {}; KEEP.forEach(k => { if (t[k]) tg[k] = String(t[k]).slice(0, 120); });
          out.push({ id: e.type[0] + e.id, n, la: +la.toFixed(5), lo: +lo.toFixed(5), c, w: t.wikidata || '', wp: t.wikipedia || '', t: tg });
        }
        return out;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('unavailable');
  }
  async function places(lat, lon, R, minFame) {
    const Rkm = Math.round(R / 1000), min = minFame || (R > 9000 ? 2 : 6);
    const key = `wd3:${lat.toFixed(3)},${lon.toFixed(3)},${Rkm}`;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    /* all three sources start at once, so a slow one does not add to the wait */
    let list = cget(key), err;
    const wdP = list ? null : (async () => {
      try { return await sights(lat, lon, Rkm, min); }
      catch (e) { err = e; if (/timed out/.test(e.message)) return null; await sleep(3000); try { return await sights(lat, lon, Rkm, min); } catch (e2) { err = e2; return null; } }
    })();
    const wikiP = list ? null : wikiNearby(lat, lon, Math.min(10000, Math.max(R, 5000))).catch(() => null);
    let extras = cget('osm5:' + key), osm = true;
    const osmP = extras ? null : osmExtras(lat, lon).catch(() => null);
    if (!list) {
      list = await wdP;
      const fromWd = !!list;
      /* too few sights (small towns, valleys) or no answer: add Wikipedia's nearby articles */
      if (!list || list.length < 12) {
        const more = await wikiP;
        if (!list && !more) throw new Error('the place services did not answer (' + (err && err.message) + '). Please try again in a minute.');
        if (more) { const have = new Set((list || []).map(x => x.n.toLowerCase())); list = (list || []).concat(more.filter(x => !have.has(x.n.toLowerCase()))); }
        if (list.length < 3) throw new Error('the place services are busy or found very little here' + (err ? ' (' + err.message + ')' : '') + '. Please try again in a minute, or try a nearby town.');
      }
      cset(key, list, fromWd ? 7 * DAY : DAY);
    }
    if (!extras) { extras = await osmP; if (extras) cset('osm5:' + key, extras, 7 * DAY); else { extras = []; osm = false; } }
    const names = new Set(list.map(x => x.c + '|' + x.n.toLowerCase()));
    return { list: list.concat(extras.filter(x => !names.has(x.c + '|' + x.n.toLowerCase()))), osm };
  }
  /* Wikidata: number of Wikipedia language editions (a fair fame signal) and the English article title */
  async function fame(qids) {
    const out = {}; const need = [];
    qids.forEach(q => { const v = cget('wd:' + q); if (v) out[q] = v; else need.push(q); });
    for (let i = 0; i < need.length; i += 50) {
      const ids = need.slice(i, i + 50).join('|');
      try {
        const d = await getJSON(`https://www.wikidata.org/w/api.php?action=wbgetentities&props=sitelinks&format=json&origin=*&ids=${ids}`, {}, 20000);
        for (const [q, ent] of Object.entries(d.entities || {})) {
          const sl = ent.sitelinks || {}; const wikis = Object.keys(sl).filter(k => /wiki$/.test(k) && !/(commons|species|quote|voyage|source|news|books)wiki$/.test(k));
          const v = { n: wikis.length, en: sl.enwiki ? sl.enwiki.title : '' }; out[q] = v; cset('wd:' + q, v, 30 * DAY);
        }
      } catch (e) { /* fame is a bonus signal; ignore failures */ }
    }
    return out;
  }

  async function wiki(title, lang = 'en') {
    if (!title) return null;
    return cached(`wp:${lang}:${title}`, 14 * DAY, async () => {
      try {
        const d = await getJSON(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`, {}, 12000);
        return { title: d.title, text: d.extract || '', thumb: d.thumbnail ? d.thumbnail.source : '', img: d.originalimage ? d.originalimage.source : '',
          url: d.content_urls ? d.content_urls.desktop.page : '' };
      } catch (e) { return { title, text: '', thumb: '', img: '', url: '' }; }
    });
  }

  /* Country facts. restcountries.com blocks browser requests (CORS, Dec 2026), so Wikidata comes first,
     with currency from the built in table; restcountries is only tried for currencies the table lacks. */
  async function country(cc) {
    const fb = CURRENCY_BY_CC[cc];
    let wd = null;
    try { wd = await countryWD(cc); } catch (e) { try { await new Promise(r => setTimeout(r, 1500)); wd = await countryWD(cc); } catch (_) {} }
    if (fb) return { name: (wd && wd.name) || '', currencies: [{ code: fb[0], name: fb[1], symbol: '' }], languages: (wd && wd.languages) || [], capital: (wd && wd.capital) || '' };
    try { const live = await countryLive(cc); if (wd) { live.capital = live.capital || wd.capital; if (!live.languages.length) live.languages = wd.languages; } return live; }
    catch (e) { return wd ? { name: wd.name, currencies: [], languages: wd.languages, capital: wd.capital } : null; }
  }
  async function countryWD(cc) {
    if (!/^[A-Z]{2}$/.test(cc || '')) return null;
    return cached('cwd:' + cc, 30 * DAY, async () => {
      const q = `SELECT ?cL ?capL (GROUP_CONCAT(DISTINCT ?lL; separator="|") AS ?langs) WHERE { ?c wdt:P297 "${cc}"; rdfs:label ?cL. FILTER(LANG(?cL)="en")
 OPTIONAL { ?c wdt:P36 ?cap. ?cap rdfs:label ?capL. FILTER(LANG(?capL)="en") } OPTIONAL { ?c wdt:P37 ?l. ?l rdfs:label ?lL. FILTER(LANG(?lL)="en") } } GROUP BY ?cL ?capL LIMIT 1`;
      const d = await getJSON('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), {}, 12000);
      const b = d.results.bindings[0]; if (!b) return null;
      return { name: b.cL.value, capital: b.capL ? b.capL.value : '', languages: b.langs && b.langs.value ? b.langs.value.split('|').map(s => s.replace(/ language$/, '')).slice(0, 4) : [] };
    });
  }
  async function countryLive(cc) {
    return cached('rc:' + cc, 30 * DAY, async () => {
      const d = await getJSON(`https://restcountries.com/v3.1/alpha/${cc}?fields=name,currencies,languages,demonyms,capital,flag`, {}, 12000);
      const x = Array.isArray(d) ? d[0] : d;
      const curr = Object.entries(x.currencies || {}).map(([code, v]) => ({ code, name: v.name, symbol: v.symbol }));
      return { name: x.name && x.name.common, currencies: curr, languages: Object.values(x.languages || {}), capital: (x.capital || [])[0] || '' };
    });
  }

  async function rates() {
    return cached('fx', 6 * H, async () => {
      const d = await getJSON('https://open.er-api.com/v6/latest/USD', {}, 12000);
      if (d.result !== 'success') throw new Error('rates unavailable');
      return { rates: d.rates, updated: d.time_last_update_utc, live: true };
    });
  }

  async function holidays(cc, start, end) {
    const years = [...new Set([start.slice(0, 4), end.slice(0, 4)])];
    let all = [];
    for (const y of years) {
      const d = await cached(`hol:${cc}:${y}`, 14 * DAY, () => getJSON(`https://date.nager.at/api/v3/PublicHolidays/${y}/${cc}`, {}, 12000).then(x => x || []));
      all = all.concat(d || []);
    }
    return all.filter(h => h.date >= start && h.date <= end).map(h => ({ date: h.date, name: h.name, local: h.localName }));
  }

  /* Optional AI: the visitor's own key, kept only in this browser */
  const AI_KEY = 'ww:ai';
  const aiSettings = () => { try { return JSON.parse(localStorage.getItem(AI_KEY)) || null; } catch (e) { return null; } };
  const saveAi = s => { try { if (s) localStorage.setItem(AI_KEY, JSON.stringify(s)); else localStorage.removeItem(AI_KEY); } catch (e) {} };
  async function ai(system, user) {
    const s = aiSettings(); if (!s || !s.key) throw new Error('no AI key');
    let text;
    if (s.provider === 'openai') {
      const d = await getJSON('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.key },
        body: JSON.stringify({ model: s.model || 'gpt-4o-mini', temperature: 0.5, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) }, 60000);
      text = d.choices[0].message.content;
    } else {
      const d = await getJSON(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.model || 'gemini-2.5-flash')}:generateContent`, { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': s.key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0.5, responseMimeType: 'application/json' } }) }, 60000);
      text = ((d.candidates || [])[0] || {}).content ? d.candidates[0].content.parts.map(p => p.text || '').join('') : '';
    }
    text = (text || '').replace(/^```(json)?/i, '').replace(/```\s*$/, '').trim();
    return JSON.parse(text);
  }
  return { geocode, weather, places, fame, wiki, country, rates, holidays, ai, aiSettings, saveAi };
})();
