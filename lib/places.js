// Where someone is, for Psyche Pair's "How far" (16 Dec 2026, asked by Jared: "Can we allow app to provide location?").
// The page asks the phone for its position only when they tap "Use my location", rounds it to two decimals (about a
// kilometre) before it leaves the phone, and sends that here. This server names the city from its own list
// (lib/cities.tsv, from GeoNames), so no outside service sees anyone's position. The rounded point is kept only to
// measure the distance between two people (lib/pairscore.js ruledOut): never on a card, never shown to anyone, never
// in what Gemini sees (lib/pairdrop.js summary), and gone if they type a different city or delete their account.

const fs = require('node:fs');
const path = require('node:path');

const METRO_KM = 25;      // within this of a city of a million or more, that city is the name
const NEAR_KM = 150;     // further than this from any city on the list, they type their own
let cities = null;
function load() {
  if (cities) return cities;
  cities = fs.readFileSync(path.join(__dirname, 'cities.tsv'), 'utf8').split('\n').filter(l => l && l[0] !== '#').map(l => {
    const [name, country, lat, lon, big] = l.split('\t');
    return { name, country, lat: Number(lat), lon: Number(lon), big: big === '1' };
  });
  return cities;
}

/** A point rounded to about a kilometre, as [lat, lon], or null if it isn't a point on Earth. */
function round(lat, lon) {
  const a = Number(lat), o = Number(lon);
  if (!Number.isFinite(a) || !Number.isFinite(o) || Math.abs(a) > 90 || Math.abs(o) > 180) return null;
  return [Math.round(a * 100) / 100, Math.round(o * 100) / 100];
}

/** Kilometres between two [lat, lon] points (great circle). */
function km(p, q) {
  const r = x => x * Math.PI / 180, dLat = r(q[0] - p[0]), dLon = r(q[1] - p[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(p[0])) * Math.cos(r(q[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The city a point is in or nearest to: { city, country, km }, preferring a big city close by (its suburbs take its name);
 * null if none is within NEAR_KM. */
function cityAt(point) {
  if (!point) return null;
  let near = null, metro = null;
  for (const c of load()) {
    // A cheap box first: a degree of latitude is about 111 km.
    if (Math.abs(c.lat - point[0]) > 3) continue;
    const d = km(point, [c.lat, c.lon]);
    if (!near || d < near.d) near = { c, d };
    if (c.big && d <= METRO_KM && (!metro || d < metro.d)) metro = { c, d };
  }
  const best = metro || (near && near.d <= NEAR_KM ? near : null);
  return best ? { city: best.c.name, country: best.c.country, km: Math.round(best.d) } : null;
}

/** The country of a city typed by name (the first on the list, which runs biggest first), or null. */
function countryOf(name) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  const c = load().find(x => x.name.toLowerCase() === n);
  return c ? c.country : null;
}

module.exports = { round, km, cityAt, countryOf, METRO_KM };
