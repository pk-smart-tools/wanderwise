# WanderWise AI

A personal travel planner that works like a travel agent. Tell it where you want to go, your dates, budget, travellers and interests. It researches the destination with live open data, builds a day by day plan grouped by area, prices it, checks it against your budget and lets you change it by chatting.

Part of PK Smart Tools. Free to use, installable as an app, no sign up needed.

## What it does

1. **Trip planning form**: destination (or "I'm flexible"), fixed or flexible dates, adults, children, rooms, budget and currency, budget level, 11 interests, 6 travel styles, accommodation, diet, accessibility, transport and must see places. Every field is checked before planning.
2. **Destination research**: Wikipedia summary, season and weather, top picks, lesser known places and things to know (public holidays, heat, Friday prayers, Sunday closures).
3. **Day by day itinerary**: morning, afternoon and evening stops, lunch and dinner nearby, visit length, travel time and mode between stops, daily cost and a tip. Stops are grouped by area so you do not cross the city twice.
4. **Editing**: move up or down, move to another day, replace (with nearby suggestions), remove, add activities, new itinerary, more relaxed, more adventurous, rain plan, undo.
5. **Budget planner**: flights, stay, food, local transport, tickets, shopping and a 10 percent reserve. Total, per day, per traveller and remaining budget in 19 currencies. If you go over, it offers cheaper options you can apply with one click.
6. **Stays**: real hotels near your plan, matched to your level, with distance to your main stops and a link to check live prices and availability.
7. **Transport**: flight, train, bus and car comparison by time and cost, plus local tips (transport cards, ride apps).
8. **Travel companion chat**: understands your current plan and edits it, for example "make this trip cheaper", "replace a museum with shopping", "find restaurants near my hotel", "can I visit A, B and C in one day?", "it is raining on day 2".
9. **Packing list**: built from weather, length, activities, children, diet and accessibility. Tick items off, add your own.
10. **Travel info**: weather table, visa starting points, currency converter, emergency numbers, plug types, etiquette, safety advice links, public holidays.
11. **Map**: hotel, numbered stops in each day's colour, meals, stations and shopping, with a filter per day and details on click.
12. **My Trips**: upcoming and past trips with photo, dates, travellers, budget and packing progress. Open, edit, budget, packing, PDF and delete.
13. **PDF export**: a clean printable itinerary with budget, emergency numbers and packing list (Download PDF, then Save as PDF).

## Where the data comes from

| What | Source | Label in the app |
| --- | --- | --- |
| Sights and their fame | Wikidata (number of Wikipedia languages covering a place) | Live |
| Restaurants, bars, hotels, stations | OpenStreetMap through Overpass | Live |
| Descriptions and photos | Wikipedia | Live |
| Place search | Open-Meteo geocoding | Live |
| Weather forecast and last year's weather | Open-Meteo | Live |
| Exchange rates | open.er-api.com | Live |
| Public holidays | Nager.Date | Live |
| Prices for flights, stays, food, tickets | WanderWise cost model by destination and level | Estimate |
| Emergency numbers, etiquette, plugs | Built in reference list | Reference |

Nothing is invented: hotels, sights and restaurants are real places from open data. Prices are always marked as estimates, and visa rules are never guessed.

## The AI part

The planner and the chat work without any key. To let a large language model pick places, write notes and answer anything in the chat, open **AI settings** in the footer and add a free Google Gemini key (from Google AI Studio) or an OpenAI key. The AI may only choose from the real places WanderWise found, so it cannot make up hotels or attractions. WanderWise then checks distances, times and costs itself.

The key is saved only in your browser and sent only to that AI provider. There is no server, so no secret key is stored in the code.

## Privacy

No server, no tracking, no account. Trips, profile and notes stay in your browser.

## Run it on your computer

Open PowerShell in this folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open http://localhost:8780

## Files

| File | Purpose |
| --- | --- |
| index.html | All screens |
| styles.css | Design |
| data.js | Destinations, cost model, reference lists |
| api.js | Live data sources and the optional AI call |
| planner.js | The planning engine: scoring, grouping by area, timing, budget, packing |
| chat.js | The travel companion |
| app.js | Screens, editing, map, dashboard, PDF |
| sw.js, manifest.webmanifest, icons | Install as an app and offline start |
