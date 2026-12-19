import { CuisineType, MealType, Restaurant, RwpArea } from '../types';
import { PART1 } from './catalog/desiAndBbq';
import { PART2 } from './catalog/fastFoodAndPizza';
import { PART3 } from './catalog/cafesBakeriesAndMore';
import { RestDef } from './catalog/restaurantDefinition';
import { OSM_PLACES, OSM_POSITIONS } from './catalog/osmPlaces';
import { osmToDef } from './catalog/osmMenus';

// Maps each cuisine to the Meal Type filter tags used across the app.
const CUISINE_TO_MEAL_TYPES: Record<string, MealType[]> = {
  Pakistani: ['Traditional'], Desi: ['Traditional'], Biryani: ['Traditional'], Nashta: ['Traditional'],
  BBQ: ['BBQ', 'Traditional'], Chinese: ['Chinese'], 'Fast Food': ['Fast Food'],
  Burgers: ['Fast Food'], Pizza: ['Fast Food'], Turkish: ['Continental'],
  Continental: ['Continental'], Cafe: ['Healthy'], Bakery: ['Bakery'],
  Seafood: ['Healthy', 'Continental'], Vegetarian: ['Healthy'], Healthy: ['Healthy'],
};

function deriveMealTypes(cuisines: CuisineType[]): MealType[] {
  const set = new Set<MealType>();
  cuisines.forEach((c) => (CUISINE_TO_MEAL_TYPES[c] || []).forEach((mt) => set.add(mt)));
  if (set.size === 0) set.add('Traditional');
  return Array.from(set);
}

// ---------------------------------------------------------------------------
// CATALOG of well-known restaurants / chains of Rawalpindi & Islamabad.
// Names, signature dishes and serving sizes follow the real menus as closely
// as possible, but PRICES ARE ESTIMATES and nutrition values are rough
// demonstration figures. Restaurants change prices often: verify before
// relying on a price, and edit it from the Admin panel (Menu Management).
// ---------------------------------------------------------------------------

// Approximate centre points of each area (lat, lng)
export const AREAS: Record<RwpArea, [number, number]> = {
  'Saddar': [33.5989, 73.0479], 'Commercial Market': [33.6203, 73.0685], 'Bahria Town': [33.5227, 73.1478],
  'PWD': [33.570, 73.142], 'Chaklala': [33.5981, 73.0995], 'Satellite Town': [33.6461, 73.0551],
  'Raja Bazaar': [33.6293, 73.0454], 'Murree Road': [33.6157, 73.0631], 'Scheme 3': [33.6402, 73.0796],
  'Bahria Phase 4': [33.5505, 73.1245], '6th Road': [33.6088, 73.0562], 'Westridge': [33.5805, 73.023],
  'Peshawar Road': [33.605, 73.014], 'Adiala Road': [33.54, 73.07], 'Blue Area': [33.71, 73.056],
  'F-6': [33.728, 73.079], 'F-7': [33.722, 73.054], 'F-10': [33.695, 73.015], 'G-9': [33.691, 73.039],
  // added with the OpenStreetMap import
  'Golra': [33.624, 72.968], 'G-13': [33.648, 72.962], 'H-12 (NUST)': [33.643, 72.99], 'G-11': [33.668, 72.998], 'H-9': [33.662, 73.045],
  'I-8': [33.668, 73.075], 'Tarlai': [33.64, 73.155], 'Gulberg': [33.598, 73.145], 'DHA Phase 2': [33.53, 73.162],
  'Bahria Phase 7': [33.527, 73.096], 'Bahria Phase 8': [33.496, 73.1], 'Lalazar': [33.565, 73.056], 'Pirwadhai': [33.612, 72.998],
  'Shamsabad': [33.65, 73.082], 'Rawat': [33.49, 73.195], 'Taxila': [33.746, 72.81], 'Gujar Khan': [33.278, 73.29],
  'Kahuta Road': [33.593, 73.373],
};

/** Areas that lie in Islamabad (everything else in AREAS is Rawalpindi or a Rawalpindi district town). */
export const ISLAMABAD_AREAS = new Set<RwpArea>(['Blue Area', 'F-6', 'F-7', 'F-10', 'G-9', 'Golra', 'G-13', 'H-12 (NUST)', 'G-11', 'H-9', 'I-8', 'Tarlai', 'Gulberg']);
const TOWN_AREAS: Partial<Record<RwpArea, string>> = { 'Taxila': 'Taxila', 'Gujar Khan': 'Gujar Khan', 'Kahuta Road': 'Kahuta' };
export function cityOfArea(a: RwpArea): string {
  return ISLAMABAD_AREAS.has(a) ? 'Islamabad' : TOWN_AREAS[a] || 'Rawalpindi';
}
// "Demo current location": Committee Chowk, Rawalpindi
const HOME: [number, number] = [33.6007, 73.0679];

const IMG_BY_CUISINE: Record<string, string> = {
  Pakistani: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800',
  Desi: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800',
  BBQ: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800',
  Biryani: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?w=800',
  Burgers: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800',
  Pizza: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800',
  'Fast Food': 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=800',
  Chinese: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=800',
  Continental: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=800',
  Cafe: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800',
  Bakery: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800',
  Turkish: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=800',
  Seafood: 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=800',
  Vegetarian: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800',
  Nashta: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=800',
  Healthy: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800',
};

function seededRandom(seed: number) {
  let t = seed + 0x6d2b79f5;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Hand-written catalog (real menus) + every food place in Rawalpindi/Islamabad found on OpenStreetMap.
const HAND_WRITTEN: RestDef[] = [...PART1, ...PART2, ...PART3].map((d) =>
  OSM_POSITIONS[d.n] ? { ...d, lat: OSM_POSITIONS[d.n].lat, lng: OSM_POSITIONS[d.n].lng, street: OSM_POSITIONS[d.n].street } : d);
export const RESTAURANT_DEFS: RestDef[] = [...HAND_WRITTEN, ...OSM_PLACES.map((p) => osmToDef(p, HAND_WRITTEN))];

function generateRestaurants(): Restaurant[] {
  const rand = seededRandom(42);
  return RESTAURANT_DEFS.map((d, i) => {
    const [lat0, lng0] = AREAS[d.a];
    const jLat = (rand() - 0.5) * 0.008, jLng = (rand() - 0.5) * 0.008; // always drawn so older ids keep their numbers
    const lat = d.lat ?? lat0 + jLat;
    const lng = d.lng ?? lng0 + jLng;
    const daysAgo = Math.floor(rand() * 2500) + 200;
    const city = d.city || cityOfArea(d.a);
    return {
      id: `r${i + 1}`,
      name: d.n,
      description: d.d,
      address: [d.street || d.n, d.a, city].filter(Boolean).join(', '),
      area: d.a,
      latitude: lat,
      longitude: lng,
      rating: d.r,
      reviewCount: d.source === 'osm' ? 0 : Math.floor(rand() * 900) + 60,
      priceLevel: d.p,
      cuisines: d.c,
      mealTypes: deriveMealTypes(d.c),
      distance: Math.round(haversineKm(HOME, [lat, lng]) * 10) / 10,
      openingDate: new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10),
      isOpen: true,
      image: IMG_BY_CUISINE[d.c[0]] || IMG_BY_CUISINE[d.c[1]] || IMG_BY_CUISINE['Pakistani'],
      city,
      source: d.source === 'osm' ? 'osm' : 'catalog',
    } as Restaurant;
  });
}

export const restaurants: Restaurant[] = generateRestaurants();
