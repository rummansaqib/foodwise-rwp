// Exports the frontend demo dataset to backend/data/catalog.json so that the
// standalone (localStorage) mode and the connected (database) mode use the
// SAME restaurants, menu items, reviews and history seeds.
// Run:  npx tsx scripts/export_catalog.ts
import { writeFileSync } from 'fs';
import { restaurants } from '../src/data/restaurants';
import { menuItems } from '../src/data/menuItems';
import { seedReviews } from '../src/data/reviews';
import { buildSeedHistory } from '../src/data/historySeed';

const out = {
  restaurants,
  menuItems,
  reviews: seedReviews,
  history: buildSeedHistory().map(({ date, ...h }) => h),
};
writeFileSync('backend/data/catalog.json', JSON.stringify(out, null, 1));
console.log(`restaurants=${restaurants.length} menu=${menuItems.length} reviews=${seedReviews.length}`);
