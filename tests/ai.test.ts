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
