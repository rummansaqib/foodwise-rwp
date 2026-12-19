// Writes the catalog spreadsheets (open in Excel) from the SAME data the app uses:
//   docs/menu_catalog.csv         one row per dish   (every restaurant, incl. the OpenStreetMap import)
//   docs/restaurants_catalog.csv  one row per restaurant, with position, city and data source
// Run:  npx vite-node scripts/export_catalog_csv.ts
import { writeFileSync } from 'fs';
import { restaurants } from '../src/data/restaurants';
import { menuItems } from '../src/data/menuItems';

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: (string | number)[][]) => '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
const byId = new Map(restaurants.map((r) => [r.id, r]));

const menuRows: (string | number)[][] = [['Restaurant', 'Cuisines', 'Area', 'Dish', 'Category', 'Price (Rs)', 'Serves', 'Spice levels', 'Diet types', 'Vegetarian', 'Vegan']];
for (const m of menuItems) {
  const r = byId.get(m.restaurantId)!;
  menuRows.push([r.name, r.cuisines.join(' / '), r.area, m.name, m.category, m.price, m.servesPersons ?? 1,
    m.spiceLevels.join(' / '), m.dietaryTags.join(' / '), m.vegetarian ? 'Yes' : 'No', m.vegan ? 'Yes' : 'No']);
}
writeFileSync('docs/menu_catalog.csv', csv(menuRows));

const restRows: (string | number)[][] = [['ID', 'Restaurant', 'Area', 'City', 'Address', 'Cuisines', 'Meal types', 'Price level (1-4)',
  'Rating', 'Rating source', 'Latitude', 'Longitude', 'Dishes', 'Source']];
for (const r of restaurants) {
  const osm = r.source === 'osm';
  restRows.push([r.id, r.name, r.area, r.city || '', r.address, r.cuisines.join(' / '), r.mealTypes.join(' / '), r.priceLevel,
    r.rating, osm ? 'Placeholder (no reviews yet)' : 'Catalog estimate', r.latitude.toFixed(5), r.longitude.toFixed(5),
    menuItems.filter((m) => m.restaurantId === r.id).length,
    osm ? 'OpenStreetMap (menu = typical items, estimated prices)' : 'Hand-written catalog (real menu, estimated prices)']);
}
writeFileSync('docs/restaurants_catalog.csv', csv(restRows));

const count = (f: (r: (typeof restaurants)[number]) => boolean) => restaurants.filter(f).length;
console.log(`restaurants=${restaurants.length} (osm=${count((r) => r.source === 'osm')}) dishes=${menuItems.length}`);
console.log(`Rawalpindi=${count((r) => r.city === 'Rawalpindi')} Islamabad=${count((r) => r.city === 'Islamabad')} towns=${count((r) => !['Rawalpindi', 'Islamabad'].includes(r.city || ''))}`);
console.log(`bakeries=${count((r) => r.cuisines.includes('Bakery'))} nashta=${count((r) => r.cuisines.includes('Nashta'))}`);
