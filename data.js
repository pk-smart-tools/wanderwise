/* WanderWise AI: reference data.
   Everything here is curated planning guidance, not live data. The app labels it that way.
   Cost index: 1.0 is a typical mid priced world city. */
const DESTS = [
  { id: 'paris', name: 'Paris', country: 'France', cc: 'FR', lat: 48.8566, lon: 2.3522, wiki: 'Paris', img: 'Paris', idx: 1.3,
    tags: ['history', 'museums', 'food', 'culture', 'photography', 'shopping', 'luxury'], best: [4, 5, 6, 9, 10],
    blurb: 'Grand boulevards, world class museums and a cafe on every corner.' },
  { id: 'istanbul', name: 'Istanbul', country: 'Türkiye', cc: 'TR', lat: 41.0082, lon: 28.9784, wiki: 'Istanbul', img: 'Hagia Sophia', idx: 0.7,
    tags: ['history', 'culture', 'food', 'shopping', 'photography'], best: [4, 5, 9, 10],
    blurb: 'Two continents, Ottoman mosques, bazaars and ferries on the Bosphorus.' },
  { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', cc: 'AE', lat: 25.2048, lon: 55.2708, wiki: 'Dubai', img: 'Burj Khalifa', idx: 1.25,
    tags: ['shopping', 'luxury', 'beach', 'adventure', 'family', 'nightlife'], best: [11, 12, 1, 2, 3],
    blurb: 'Desert safaris, record breaking towers, beaches and giant malls.' },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', cc: 'JP', lat: 35.6852, lon: 139.7528, r: 9000, wiki: 'Tokyo', img: 'Senso-ji', idx: 1.1,
    tags: ['food', 'culture', 'shopping', 'nightlife', 'photography', 'history'], best: [3, 4, 5, 10, 11],
    blurb: 'Neon streets, quiet shrines, superb food and spotless trains.' },
  { id: 'bali', name: 'Bali', country: 'Indonesia', cc: 'ID', lat: -8.5069, lon: 115.2625, wiki: 'Bali', img: 'Pura Ulun Danu Bratan', idx: 0.55,
    tags: ['beach', 'nature', 'culture', 'adventure', 'relax', 'photography'], best: [4, 5, 6, 7, 8, 9],
    blurb: 'Rice terraces, temples, surf beaches and slow island evenings.', base: 'Ubud' },
  { id: 'london', name: 'London', country: 'United Kingdom', cc: 'GB', lat: 51.5072, lon: -0.1276, wiki: 'London', img: 'Tower Bridge', idx: 1.4,
    tags: ['history', 'museums', 'shopping', 'culture', 'nightlife', 'food'], best: [5, 6, 7, 8, 9],
    blurb: 'Free museums, royal history, markets and theatre every night.' },
  { id: 'switzerland', name: 'Switzerland', country: 'Switzerland', cc: 'CH', lat: 47.0502, lon: 8.3093, wiki: 'Switzerland', img: 'Lake Lucerne', idx: 1.6,
    tags: ['nature', 'adventure', 'photography', 'luxury', 'family'], best: [6, 7, 8, 9, 12, 1, 2],
    blurb: 'Alpine lakes, mountain railways and storybook old towns.', base: 'Lucerne' },
  { id: 'rome', name: 'Rome', country: 'Italy', cc: 'IT', lat: 41.9028, lon: 12.4964, wiki: 'Rome', img: 'Colosseum', idx: 1.15,
    tags: ['history', 'museums', 'food', 'culture', 'photography'], best: [4, 5, 6, 9, 10],
    blurb: 'Ancient ruins, Renaissance art and long Italian dinners.' },
  { id: 'barcelona', name: 'Barcelona', country: 'Spain', cc: 'ES', lat: 41.3874, lon: 2.1686, wiki: 'Barcelona', img: 'Sagrada Família', idx: 1.05,
    tags: ['beach', 'food', 'culture', 'nightlife', 'history', 'photography'], best: [5, 6, 9, 10],
    blurb: 'Gaudí buildings, a city beach and late night tapas.' },
  { id: 'bangkok', name: 'Bangkok', country: 'Thailand', cc: 'TH', lat: 13.7563, lon: 100.5018, wiki: 'Bangkok', img: 'Wat Arun', idx: 0.55,
    tags: ['food', 'culture', 'nightlife', 'shopping', 'history'], best: [11, 12, 1, 2],
    blurb: 'Golden temples, river boats, night markets and street food.' },
  { id: 'kualalumpur', name: 'Kuala Lumpur', country: 'Malaysia', cc: 'MY', lat: 3.139, lon: 101.6869, wiki: 'Kuala Lumpur', img: 'Kuala Lumpur', idx: 0.55,
    tags: ['food', 'shopping', 'culture', 'family', 'nature'], best: [1, 2, 3, 6, 7, 8],
    blurb: 'Twin towers, halal food everywhere and easy rainforest day trips.' },
  { id: 'baku', name: 'Baku', country: 'Azerbaijan', cc: 'AZ', lat: 40.4093, lon: 49.8671, wiki: 'Baku', img: 'Flame Towers', idx: 0.6,
    tags: ['history', 'culture', 'food', 'photography'], best: [5, 6, 9, 10],
    blurb: 'A walled old city beside the Caspian and bold modern skylines.' },
  { id: 'cairo', name: 'Cairo', country: 'Egypt', cc: 'EG', lat: 30.0300, lon: 31.1900, r: 13000, min: 8, wiki: 'Cairo', img: 'Giza pyramid complex', idx: 0.45,
    tags: ['history', 'museums', 'culture'], best: [10, 11, 12, 1, 2, 3],
    blurb: 'The pyramids, the Nile and centuries of Islamic architecture.' },
  { id: 'hunza', name: 'Hunza', country: 'Pakistan', cc: 'PK', lat: 36.3167, lon: 74.65, mtn: true, noTrain: true, air: 'Gilgit (flights mostly from Islamabad, often cancelled in bad weather), then about 2 hours by road', wiki: 'Hunza Valley', img: 'Baltit Fort', idx: 0.4,
    tags: ['nature', 'adventure', 'photography', 'history'], best: [4, 5, 6, 9, 10],
    blurb: 'Glaciers, apricot orchards and forts high in the Karakoram.', base: 'Karimabad' },
  { id: 'lahore', name: 'Lahore', country: 'Pakistan', cc: 'PK', lat: 31.5204, lon: 74.3587, wiki: 'Lahore', img: 'Badshahi Mosque', idx: 0.35,
    tags: ['history', 'food', 'culture', 'shopping'], best: [10, 11, 2, 3],
    blurb: 'Mughal monuments, the walled city and the best food streets.' },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', cc: 'SG', lat: 1.2900, lon: 103.8500, wiki: 'Singapore', img: 'Gardens by the Bay', idx: 1.3,
    tags: ['family', 'food', 'shopping', 'nature'], best: [2, 3, 4, 5, 6, 7, 8],
    blurb: 'Garden city, hawker centres and very easy family travel.' },
  { id: 'newyork', name: 'New York', country: 'United States', cc: 'US', lat: 40.7580, lon: -73.9855, r: 8000, wiki: 'New York City', img: 'Central Park', idx: 1.5,
    tags: ['museums', 'shopping', 'food', 'nightlife', 'culture'], best: [4, 5, 6, 9, 10, 12],
    blurb: 'Museums, Broadway, parks and food from every country.' },
  { id: 'maldives', name: 'Maldives', country: 'Maldives', cc: 'MV', lat: 4.1755, lon: 73.5093, wiki: 'Maldives', img: 'Malé', idx: 1.5,
    tags: ['beach', 'luxury', 'relax', 'nature'], best: [1, 2, 3, 4, 11, 12],
    blurb: 'Overwater villas, reef snorkelling and complete quiet.', base: 'Malé' }
];
const POPULAR = ['paris', 'istanbul', 'dubai', 'tokyo', 'bali', 'london', 'switzerland'];

const COUNTRY_IDX = { US: 1.4, GB: 1.35, FR: 1.25, DE: 1.2, IT: 1.1, ES: 1.0, PT: 0.9, NL: 1.3, CH: 1.6, AT: 1.15, GR: 0.9, TR: 0.7,
  AE: 1.2, SA: 1.0, QA: 1.2, OM: 0.9, EG: 0.45, MA: 0.55, JP: 1.1, KR: 1.0, CN: 0.8, TH: 0.55, MY: 0.55, ID: 0.55, VN: 0.45,
  SG: 1.3, IN: 0.4, PK: 0.35, LK: 0.45, NP: 0.4, MV: 1.4, AU: 1.3, NZ: 1.25, CA: 1.25, MX: 0.7, BR: 0.75, AZ: 0.6, GE: 0.55,
  UZ: 0.45, KE: 0.7, ZA: 0.7, NO: 1.6, SE: 1.3, DK: 1.4, IE: 1.35, BE: 1.2, CZ: 0.85, HU: 0.75, PL: 0.75, HR: 0.9, IS: 1.6 };

/* Rough planning costs in USD at cost index 1.0. Labeled as estimates everywhere. */
const COSTS = {
  hotel: { budget: 45, mid: 120, luxury: 350 },
  food: { budget: 20, mid: 45, luxury: 110 },
  local: { budget: 5, mid: 12, luxury: 40 },
  shopping: { budget: 30, mid: 100, luxury: 400 },
  meal: { budget: 8, mid: 18, luxury: 45 }
};

const EMERGENCY = {
  FR: '112 general, 17 police, 15 ambulance, 18 fire', DE: '112 ambulance and fire, 110 police', IT: '112 general',
  ES: '112 general', GB: '999 or 112', US: '911', CA: '911', AE: '999 police, 998 ambulance, 997 fire', TR: '112 general',
  JP: '110 police, 119 ambulance and fire', ID: '112 general, 110 police, 118 ambulance', TH: '191 police, 1669 ambulance, 1155 tourist police',
  MY: '999 general', SG: '999 police, 995 ambulance and fire', PK: '15 police, 1122 rescue and ambulance', AZ: '112 general, 102 police, 103 ambulance',
  EG: '122 police, 123 ambulance, 126 tourist police', CH: '117 police, 144 ambulance, 118 fire, 112 general', MV: '119 police, 102 ambulance',
  AU: '000', NZ: '111', IN: '112 general', SA: '911 general', QA: '999', CN: '110 police, 120 ambulance, 119 fire', KR: '112 police, 119 ambulance and fire',
  NL: '112 general', PT: '112 general', GR: '112 general', AT: '112 general', BE: '112 general', IE: '112 or 999', GE: '112 general'
};

const PLUGS = { FR: 'C, E', TR: 'C, F', AE: 'G', JP: 'A, B', ID: 'C, F', GB: 'G', CH: 'J (C also fits)', IT: 'C, F, L', ES: 'C, F',
  TH: 'A, B, C, O', MY: 'G', AZ: 'C, F', MV: 'G, D', EG: 'C, F', PK: 'C, D', US: 'A, B', SG: 'G', DE: 'C, F', NL: 'C, F', SA: 'G',
  QA: 'G, D', IN: 'C, D, M', CN: 'A, C, I', KR: 'C, F', AU: 'I', NZ: 'I', CA: 'A, B', GR: 'C, F', PT: 'C, F', IE: 'G' };

const ETIQUETTE = {
  FR: ['Greet shop staff with "Bonjour" before asking anything.', 'Service is included in bills; rounding up is a kind extra.', 'Many small shops close on Sunday.'],
  TR: ['Cover shoulders and knees in mosques; women carry a scarf.', 'Remove shoes inside mosques and homes.', 'Bargaining is normal in bazaars, not in shops with price tags.'],
  AE: ['Dress modestly in malls and old Dubai; swimwear only at beaches and pools.', 'Public affection and drinking in public are against the law.', 'Friday is the main prayer day; some places open later.'],
  JP: ['Tipping is not expected and can confuse staff.', 'Keep quiet on trains and avoid phone calls.', 'Carry your rubbish with you; public bins are rare.'],
  ID: ['Wear a sarong and sash at Balinese temples.', 'Use your right hand to give and receive.', 'Do not step on small offerings placed on the ground.'],
  GB: ['Queue patiently; cutting in line is frowned upon.', 'Stand on the right on Underground escalators.', 'Tipping around 10 to 12.5 percent in restaurants if service is not added.'],
  CH: ['Trains run to the minute, so be early.', 'Sunday is a quiet day; most shops close.', 'Keep noise down late in the evening.'],
  IT: ['Cover shoulders and knees in churches, including St Peter\'s.', 'Cappuccino is a morning drink for locals.', 'A small cover charge (coperto) on bills is normal.'],
  ES: ['Lunch is around 2 pm and dinner after 9 pm.', 'Greet with "Hola" when entering small shops.', 'Watch for pickpockets in crowded areas.'],
  TH: ['Never joke about or criticise the royal family.', 'Remove shoes at temples and cover shoulders and knees.', 'Do not touch anyone on the head.'],
  MY: ['Dress modestly at mosques; robes are often provided.', 'Use the right hand for eating and giving.', 'Point with the thumb, not a finger.'],
  AZ: ['Tea is a sign of hospitality; accept a glass if offered.', 'Dress modestly at religious sites.', 'Elders are greeted first.'],
  EG: ['Small tips (baksheesh) are expected for many services.', 'Agree taxi fares before you ride or use an app.', 'Dress modestly outside resorts.'],
  PK: ['Dress modestly; women often carry a dupatta.', 'Ask before photographing people, especially women.', 'Accept tea when offered; hospitality is a point of pride.'],
  US: ['Tip 15 to 20 percent in restaurants and for taxis.', 'Sales tax is added at the till, not shown on price tags.', 'Walk on the right on busy pavements.'],
  SG: ['Littering, chewing gum sales and jaywalking bring fines.', 'Eating and drinking on the MRT is not allowed.', 'Tipping is not expected.'],
  MV: ['Local islands follow Islamic customs; dress modestly there.', 'Alcohol is only served at resorts.', 'Bikinis only at resorts and marked beaches.']
};
const ETIQUETTE_GENERIC = ['Learn hello and thank you in the local language.', 'Dress modestly at religious sites.', 'Ask before taking photos of people.'];

const TRANSIT = {
  paris: 'Metro and RER cover the city; tap a contactless card or buy a Navigo Easy pass. Walking between central sights is often faster than changing lines.',
  istanbul: 'Buy an Istanbulkart for trams, metro and ferries. The T1 tram links Sultanahmet with the Galata bridge.',
  dubai: 'Get a Nol card for the Metro and trams. Taxis and Careem are affordable for short hops in the heat.',
  tokyo: 'Load a Suica or Pasmo card for all trains and buses. Avoid rush hour (7.30 to 9.30) with luggage.',
  bali: 'There is no real public transport. Hire a driver for day trips or use Grab and Gojek for short rides.',
  london: 'Tap a contactless card on the Tube and buses; daily fare caps apply automatically.',
  switzerland: 'Swiss trains, boats and buses connect neatly. A Swiss Travel Pass can pay off for several day trips.',
  rome: 'The centre is walkable; Metro lines A and B help for the Vatican and Colosseum.',
  barcelona: 'A T casual card covers ten metro or bus rides. Most sights are walkable from the Gothic Quarter.',
  bangkok: 'The BTS Skytrain and MRT beat traffic. River boats are a scenic link to the old town.',
  kualalumpur: 'LRT, MRT and the free GoKL buses cover the centre. Grab is cheap and reliable.',
  baku: 'The metro is cheap; buy a BakiKart. Bolt rides are inexpensive.',
  cairo: 'The metro is cheap but crowded. Use Uber or Careem to avoid fare haggling.',
  hunza: 'Hire a local jeep or car with a driver. Roads are mountainous; allow extra time.',
  lahore: 'The Orange Line metro and Metro Bus help on main corridors. Careem, Uber and InDrive are common.',
  singapore: 'The MRT is excellent; tap a contactless card. Taxis and Grab are easy to find.',
  newyork: 'The subway runs 24 hours; tap a contactless card (OMNY). Walk across Manhattan in short hops.',
  maldives: 'Resorts arrange speedboat or seaplane transfers from Malé airport. Book them with your stay.'
};
const RIDES = { AE: 'Careem, Uber', PK: 'Careem, Uber, InDrive', TR: 'BiTaksi, Uber', ID: 'Grab, Gojek', MY: 'Grab', SG: 'Grab, Gojek', TH: 'Grab, Bolt',
  JP: 'GO Taxi, Uber', US: 'Uber, Lyft', GB: 'Uber, Bolt, FreeNow', FR: 'Uber, Bolt, G7', IT: 'FreeNow, itTaxi', ES: 'Cabify, Uber, FreeNow',
  AZ: 'Bolt, Uber', EG: 'Uber, Careem', CH: 'Uber, local taxis', SA: 'Careem, Uber', IN: 'Uber, Ola' };

const INTERESTS = [
  { id: 'adventure', label: 'Adventure and outdoor activities', cats: ['adventure', 'nature', 'family'] },
  { id: 'history', label: 'Historical places and museums', cats: ['history', 'museum', 'worship'] },
  { id: 'beach', label: 'Beaches and relaxation', cats: ['beach', 'nature'] },
  { id: 'shopping', label: 'Shopping', cats: ['shopping', 'market'] },
  { id: 'food', label: 'Food and restaurants', cats: ['market'] },
  { id: 'nightlife', label: 'Nightlife', cats: ['nightlife'] },
  { id: 'nature', label: 'Nature and scenic locations', cats: ['nature', 'viewpoint', 'beach'] },
  { id: 'culture', label: 'Culture and local experiences', cats: ['culture', 'worship', 'market', 'museum'] },
  { id: 'photography', label: 'Photography', cats: ['viewpoint', 'history', 'nature'] },
  { id: 'family', label: 'Family friendly activities', cats: ['family', 'nature'] },
  { id: 'luxury', label: 'Luxury experiences', cats: ['shopping', 'viewpoint'] }
];
const STYLES = [
  { id: 'relaxed', label: 'Relaxed', slots: 3, start: 10 },
  { id: 'balanced', label: 'Balanced', slots: 4, start: 9 },
  { id: 'adventure', label: 'Adventure packed', slots: 5, start: 8 },
  { id: 'luxury', label: 'Luxury', slots: 3, start: 10 },
  { id: 'backpacking', label: 'Backpacking', slots: 5, start: 8 },
  { id: 'family', label: 'Family oriented', slots: 3, start: 9.5 }
];
/* Typical visit length (minutes) and entry cost (USD at index 1.0) by place type */
const CAT_INFO = {
  museum: { dur: 150, cost: 18, label: 'Museum', indoor: true },
  history: { dur: 90, cost: 10, label: 'Historic site' },
  worship: { dur: 45, cost: 0, label: 'Place of worship', indoor: true },
  attraction: { dur: 90, cost: 15, label: 'Attraction' },
  viewpoint: { dur: 45, cost: 0, label: 'Viewpoint' },
  nature: { dur: 90, cost: 0, label: 'Park or nature' },
  beach: { dur: 180, cost: 0, label: 'Beach' },
  adventure: { dur: 180, cost: 40, label: 'Outdoor adventure' },
  family: { dur: 180, cost: 35, label: 'Family attraction' },
  shopping: { dur: 120, cost: 0, label: 'Shopping', indoor: true },
  market: { dur: 75, cost: 0, label: 'Market' },
  culture: { dur: 120, cost: 30, label: 'Culture and shows', indoor: true },
  nightlife: { dur: 120, cost: 25, label: 'Nightlife', indoor: true },
  food: { dur: 75, cost: 0, label: 'Restaurant', indoor: true },
  hotel: { dur: 0, cost: 0, label: 'Stay', indoor: true },
  station: { dur: 0, cost: 0, label: 'Station', indoor: true }
};
const CURRENCIES = ['USD', 'EUR', 'GBP', 'PKR', 'AED', 'SAR', 'TRY', 'JPY', 'INR', 'MYR', 'CAD', 'AUD', 'CHF', 'CNY', 'SGD', 'THB', 'IDR', 'EGP', 'AZN'];
const FALLBACK_RATES = { USD: 1, EUR: 0.92, GBP: 0.79, PKR: 280, AED: 3.67, SAR: 3.75, TRY: 35, JPY: 150, INR: 85, MYR: 4.4, CAD: 1.38, AUD: 1.52,
  CHF: 0.88, CNY: 7.2, SGD: 1.34, THB: 34, IDR: 16000, EGP: 49, AZN: 1.7 };

/* Currency by country, used when the live country service is unavailable */
const CURRENCY_BY_CC = { FR: ['EUR', 'Euro'], DE: ['EUR', 'Euro'], IT: ['EUR', 'Euro'], ES: ['EUR', 'Euro'], PT: ['EUR', 'Euro'], NL: ['EUR', 'Euro'], AT: ['EUR', 'Euro'],
  BE: ['EUR', 'Euro'], GR: ['EUR', 'Euro'], IE: ['EUR', 'Euro'], HR: ['EUR', 'Euro'], GB: ['GBP', 'British pound'], US: ['USD', 'United States dollar'], CA: ['CAD', 'Canadian dollar'],
  AE: ['AED', 'UAE dirham'], SA: ['SAR', 'Saudi riyal'], QA: ['QAR', 'Qatari riyal'], OM: ['OMR', 'Omani rial'], TR: ['TRY', 'Turkish lira'], JP: ['JPY', 'Japanese yen'],
  ID: ['IDR', 'Indonesian rupiah'], CH: ['CHF', 'Swiss franc'], TH: ['THB', 'Thai baht'], MY: ['MYR', 'Malaysian ringgit'], AZ: ['AZN', 'Azerbaijani manat'],
  EG: ['EGP', 'Egyptian pound'], PK: ['PKR', 'Pakistani rupee'], SG: ['SGD', 'Singapore dollar'], MV: ['MVR', 'Maldivian rufiyaa'], IN: ['INR', 'Indian rupee'],
  CN: ['CNY', 'Chinese yuan'], KR: ['KRW', 'South Korean won'], AU: ['AUD', 'Australian dollar'], NZ: ['NZD', 'New Zealand dollar'], GE: ['GEL', 'Georgian lari'],
  UZ: ['UZS', 'Uzbek som'], MA: ['MAD', 'Moroccan dirham'], VN: ['VND', 'Vietnamese dong'], LK: ['LKR', 'Sri Lankan rupee'], NP: ['NPR', 'Nepalese rupee'],
  CZ: ['CZK', 'Czech koruna'], HU: ['HUF', 'Hungarian forint'], PL: ['PLN', 'Polish zloty'], NO: ['NOK', 'Norwegian krone'], SE: ['SEK', 'Swedish krona'], DK: ['DKK', 'Danish krone'],
  MX: ['MXN', 'Mexican peso'], BR: ['BRL', 'Brazilian real'], ZA: ['ZAR', 'South African rand'], KE: ['KES', 'Kenyan shilling'], IS: ['ISK', 'Icelandic krona'] };