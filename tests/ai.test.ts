import { describe, expect, it } from 'vitest';
import { restaurants } from '../src/data/restaurants';
import { menuItems } from '../src/data/menuItems';
import { defaultUserProfile } from '../src/data/demoUsers';
import { optimizeMeal, cheapestCoverCost } from '../src/ai/budgetOptimizer';
import { findFood, planMealForDish, promoteSidesIfNoMains } from '../src/ai/recommendationEngine';
import { tasteSimilarity } from '../src/ai/tasteModel';
import { FindFoodParams, HistoryItem } from '../src/types';

const menuOf = (restaurantId: string) => menuItems.filter((m) => m.restaurantId === restaurantId);
const params = (over: Partial<FindFoodParams> = {}): FindFoodParams => ({ budget: 3000, persons: 4, ...over } as FindFoodParams);

describe('budget optimizer (dynamic programming)', () => {
  // the first restaurant that can feed 4 people
  const rest = restaurants.find((r) => cheapestCoverCost(menuOf(r.id), 4) !== null)!;
  const menu = menuOf(rest.id);

  it('never spends more than the budget and feeds the whole group a main dish', () => {
    const meal = optimizeMeal(menu, 4000, 4)!;
    expect(meal).not.toBeNull();
    expect(meal.total).toBeLessThanOrEqual(4000);
    const served = meal.items.filter((l) => l.role === 'main').reduce((s, l) => s + l.quantity * Math.max(1, l.food.servesPersons), 0);
    expect(served).toBeGreaterThanOrEqual(4);
  });

  it('returns nothing when the budget is too small', () => {
    expect(optimizeMeal(menu, 10, 4)).toBeNull();
  });

  it('a bigger budget buys at least as much food', () => {
    const small = optimizeMeal(menu, cheapestCoverCost(menu, 4)! + 50, 4)!;
    const big = optimizeMeal(menu, 20000, 4)!;
    expect(big.total).toBeGreaterThanOrEqual(small.total);
  });
});

describe('TF-IDF taste model', () => {
  it('gives every dish a neutral 0.5 when there is no history', () => {
    const sim = tasteSimilarity(menuItems.slice(0, 5), []);
    expect(Array.from(sim.values()).every((v) => v === 0.5)).toBe(true);
  });

  it('scores dishes similar to past meals higher', () => {
    const karahi = menuItems.find((m) => m.category === 'Karahi')!;
    const dessert = menuItems.find((m) => m.category === 'Dessert')!;
    const history: HistoryItem[] = [
      { id: 'h1', restaurantId: karahi.restaurantId, restaurantName: 'x', foodId: karahi.id, foodName: karahi.name, cuisine: 'Pakistani', date: '2026-01-01', cost: 1000 },
    ];
    const sim = tasteSimilarity([karahi, dessert], history);
    expect(sim.get(karahi.id)!).toBeGreaterThan(sim.get(dessert.id)!);
  });
});

describe('Find Food', () => {
  const run = (p: FindFoodParams) => findFood({ restaurants, menuItems, profile: defaultUserProfile, history: [], params: p });

  it('returns ranked restaurants whose meal fits the budget', () => {
    const out = run(params());
    expect(out.results.length).toBeGreaterThan(0);
    for (const r of out.results) expect(r.meal!.total).toBeLessThanOrEqual(3000);
    const scores = out.results.map((r) => r.score.total);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it('explains why nothing was found for an impossible budget', () => {
    const out = run(params({ budget: 20 }));
    expect(out.results).toHaveLength(0);
    expect(out.message).toBeTruthy();
  });
});

describe('several wishes and restaurants without main dishes', () => {
  const mk = (id: string, name: string, category: string, price: number, serves = 1) => ({
    id, restaurantId: 'r', name, category, price, servesPersons: serves, calories: 400, protein: 20, carbs: 40, fat: 10,
    ingredients: [], dietaryTags: [], mealType: 'Dinner', popular: false,
  } as unknown as import('../src/types').FoodItem);
  const menu = [mk('1', 'Chicken Biryani', 'Biryani', 450), mk('2', 'Zinger Burger', 'Burger', 500), mk('3', 'Roti', 'Roti/Naan', 40), mk('4', 'Cola', 'Beverage', 100)];

  it('puts one main for each wish into the meal', () => {
    const plan = planMealForDish(menu, 3000, 2, 'biryani, burger');
    const mains = plan!.meal.items.filter((l) => l.role === 'main').map((l) => l.food.name);
    expect(mains).toContain('Chicken Biryani');
    expect(mains).toContain('Zinger Burger');
    expect(plan!.meal.total).toBeLessThanOrEqual(3000);
  });

  it('builds a meal from sides when the restaurant has no main course', () => {
    const cafe = [mk('a', 'Samosa Chaat', 'Sides', 200), mk('b', 'Fries', 'Sides', 250), mk('c', 'Tea', 'Beverage', 120)];
    const items = promoteSidesIfNoMains(cafe);
    const meal = optimizeMeal(items, 1500, 2);
    expect(meal).not.toBeNull();
    expect(meal!.items.some((l) => l.role === 'main')).toBe(true);
    expect(meal!.total).toBeLessThanOrEqual(1500);
  });
});

// ---------- franchises: branches of the same chain, nearest first ----------
import { brandOf, branchesOf } from '../src/utils/branches';
import { withDistanceFrom, DEFAULT_LOCATION, mapsUrl } from '../src/utils/geo';
describe('franchise branches', () => {
  const near = withDistanceFrom(restaurants, DEFAULT_LOCATION);
  it('groups chain outlets and sorts Rawalpindi branches by distance from the user', () => {
    const kfc = near.find((r) => brandOf(r.name) === 'KFC')!;
    const g = branchesOf(kfc, near)!;
    expect(g.rawalpindi.length).toBeGreaterThan(1);
    expect(g.rawalpindi.every((b) => b.city !== 'Islamabad')).toBe(true);
    const d = g.rawalpindi.map((b) => b.distance);
    expect(d).toEqual([...d].sort((a, b) => a - b));
  });
  it('never groups unrelated shops that share a common name', () => {
    expect(brandOf('Al-Madina Restaurant')).toBeNull();
    expect(brandOf('Italian Pizza')).toBeNull();
    expect(brandOf('Monal Islamabad')).toBeNull();
    const single = near.find((r) => r.name === 'Bundu Khan')!;
    expect(branchesOf(single, near)).toBeNull();
  });
  it('opens OpenStreetMap places at their exact position', () => {
    const osm = near.find((r) => r.source === 'osm')!;
    expect(mapsUrl(osm)).toContain(encodeURIComponent(`${osm.latitude},${osm.longitude}`));
  });
});

describe('one card per franchise in results', () => {
  it('keeps the best-ranked branch of each chain and every single restaurant', async () => {
    const { onePerFranchise } = await import('../src/utils/branches');
    const recs = findFood({ restaurants, menuItems, profile: defaultUserProfile, history: [], params: { budget: 2500, persons: 4, dishQuery: 'burger' } }).results;
    const shown = onePerFranchise(recs);
    const brands = shown.map((r) => brandOf(r.restaurant.name)).filter(Boolean);
    expect(new Set(brands).size).toBe(brands.length);
    expect(shown[0]).toBe(recs[0]);
  });
});

describe('nearest restaurants first', () => {
  it('from Bahria Phase 4 a meal for friends comes from nearby, not Satellite Town', async () => {
    const { AREAS } = await import('../src/data/restaurants');
    const [lat, lng] = AREAS['Bahria Phase 4'];
    const near = withDistanceFrom(restaurants, { name: 'Bahria Phase 4', lat, lng, source: 'preset' });
    const recs = findFood({ restaurants: near, menuItems, profile: defaultUserProfile, history: [], params: { budget: 5000, persons: 4 } }).results;
    expect(recs.length).toBeGreaterThanOrEqual(6);
    expect(recs.every((r) => r.restaurant.distance <= 5)).toBe(true);
    expect(recs.some((r) => r.restaurant.area === 'Satellite Town')).toBe(false);
  });
  it('an explicit area or distance filter is left exactly as the user chose it', () => {
    const recs = findFood({ restaurants, menuItems, profile: defaultUserProfile, history: [], params: { budget: 5000, persons: 4, maxDistance: 'Any', area: 'Satellite Town' } }).results;
    expect(recs.every((r) => r.restaurant.area === 'Satellite Town')).toBe(true);
  });
  it('widens to the whole city when a rare dish is not found nearby', () => {
    const all = findFood({ restaurants, menuItems, profile: defaultUserProfile, history: [], params: { budget: 3000, persons: 1, dishQuery: 'nihari', maxDistance: 'Any' } }).results;
    const auto = findFood({ restaurants, menuItems, profile: defaultUserProfile, history: [], params: { budget: 3000, persons: 1, dishQuery: 'nihari' } }).results;
    if (all.length < 6) expect(auto.length).toBe(all.length);
  });
  it('never loses results when fewer than 6 restaurants match anywhere', () => {
    const kfc = restaurants.find((r) => r.name === 'KFC')!;
    const one = findFood({ restaurants: [kfc], menuItems, profile: defaultUserProfile, history: [], params: { budget: 3000, persons: 2 } }).results;
    expect(one.length).toBe(1);
  });
});

describe('recommendations inside one restaurant', () => {
  it('only uses that restaurant\'s menu and gives several different meals, best first', async () => {
    const { recommendAtRestaurant } = await import('../src/ai/recommendationEngine');
    const kfc = restaurants.find((r) => r.name === 'KFC')!;
    const recs = recommendAtRestaurant({ restaurant: kfc, menuItems, profile: defaultUserProfile, history: [], budget: 3000, persons: 2 });
    expect(recs.length).toBeGreaterThan(1);
    expect(recs.every((r) => r.restaurant.id === kfc.id && r.meal!.items.every((l) => l.food.restaurantId === kfc.id))).toBe(true);
    expect(recs.every((r) => r.meal!.total <= 3000)).toBe(true);
    const keys = recs.map((r) => r.meal!.items.map((l) => `${l.food.id}x${l.quantity}`).sort().join());
    expect(new Set(keys).size).toBe(keys.length);
    const scores = recs.map((r) => r.score.total);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
  it('a craving keeps only meals with that dish', async () => {
    const { recommendAtRestaurant } = await import('../src/ai/recommendationEngine');
    const kfc = restaurants.find((r) => r.name === 'KFC')!;
    const recs = recommendAtRestaurant({ restaurant: kfc, menuItems, profile: defaultUserProfile, history: [], budget: 3000, persons: 2, dishQuery: 'zinger' });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.meal!.items.some((l) => /zinger/i.test(l.food.name)))).toBe(true);
  });
});
