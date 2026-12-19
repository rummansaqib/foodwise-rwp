import { FoodCategory, FoodItem, MealCombination, MealItemLine } from '../types';

/**
 * Budget & Group Meal Optimizer (v2).
 *
 * Goal: build ONE realistic meal for `persons` people that never exceeds the
 * budget and grows sensibly when the budget grows.
 *
 * Portion model
 *   - every menu item has `servesPersons` = how many people one unit feeds;
 *   - the MAIN dishes must together feed every person (sum of qty*serves >= persons);
 *   - breads (roti/naan) are added for curry/karahi/BBQ mains (2 per person for
 *     karahi/curry, 1 per person for BBQ), one drink per person;
 *   - with more money the meal gets a salad, starters, desserts, better/more
 *     varied mains and finally extra helpings, until a satiety ceiling
 *     (about 1,300-1,700 kcal per person) is reached. Beyond that the meal is only
 *     upgraded to better dishes, never padded with absurd quantities.
 *
 * Algorithm
 *   1. cheapest way to feed everyone (unbounded-knapsack DP over servings);
 *   2. reserve money for essentials (bread, drinks) if affordable;
 *   3. upgrade mains by repeated swaps with the best quality gain per rupee;
 *   4. add salad / starters / desserts while money and satiety allow;
 *   5. spend what is left on upgrades and, if still unsatisfied, extra helpings.
 */

type Role = 'main' | 'bread' | 'salad' | 'drink' | 'dessert' | 'starter';

export function roleOf(category: FoodCategory | string): Role {
  switch (category) {
    case 'Roti/Naan': return 'bread';
    case 'Salad': return 'salad';
    case 'Beverage': return 'drink';
    case 'Dessert': return 'dessert';
    case 'Sides': return 'starter';
    default: return 'main';
  }
}

const KCAL_ADDON_LIMIT = 1700; // do not add extras beyond this per person (feast ceiling)
const KCAL_EXTRA_LIMIT = 1300; // extra helpings only below this per person
const ROLE_ORDER: Role[] = ['main', 'bread', 'starter', 'salad', 'drink', 'dessert'];

// popularity + protein + a small 'premium' bonus so bigger budgets buy better dishes
const quality = (f: FoodItem) =>
  (f.popular ? 1 : 0) + Math.min(f.protein, 45) / 45 + 0.6 * Math.min(1, f.price / Math.max(1, f.servesPersons) / 1500);
const serves = (f: FoodItem) => Math.max(1, f.servesPersons || 1);

/**
 * DYNAMIC PROGRAMMING (unbounded knapsack / "minimum-cost cover").
 *
 * Question: what is the CHEAPEST set of main dishes that feeds `persons` people,
 * when one dish can be ordered more than once?
 *
 *   dp[k] = minimum price needed to feed k people      (dp[0] = 0)
 *   For every k, for every dish m:   dp[min(persons, k + serves(m))] = min( itself, dp[k] + price(m) )
 *
 * Each sub-answer dp[k] is solved once and re-used by all larger groups - that
 * re-use of smaller sub-problems is what makes it dynamic programming. `pick` and
 * `prev` remember which dish was used so the cheapest basket can be rebuilt.
 * Complexity: O(persons x number of mains).
 * Returns the list of dishes (one entry per unit ordered) or null if impossible.
 */
function minCover(mains: FoodItem[], persons: number): FoodItem[] | null {
  const INF = 1e15;
  const dp = new Array(persons + 1).fill(INF);
  const pick: (FoodItem | null)[] = new Array(persons + 1).fill(null);
  const prev: number[] = new Array(persons + 1).fill(-1);
  dp[0] = 0;
  for (let s = 0; s < persons; s++) {
    if (dp[s] >= INF) continue;
    for (const m of mains) {
      const t = Math.min(persons, s + serves(m));
      const c = dp[s] + m.price;
      if (c < dp[t]) { dp[t] = c; pick[t] = m; prev[t] = s; }
    }
  }
  if (dp[persons] >= INF) return null;
  const units: FoodItem[] = [];
  for (let s = persons; s > 0; s = prev[s]) units.push(pick[s]!);
  return units;
}

const cover = (units: FoodItem[]) => units.reduce((a, u) => a + serves(u), 0);
const cost = (units: FoodItem[]) => units.reduce((a, u) => a + u.price, 0);

/** Score of a plan: total dish quality + a bonus for variety - a penalty for wasted servings. */
function planScore(units: FoodItem[], persons: number): number {
  const distinct = new Set(units.map((u) => u.id)).size;
  const waste = Math.max(0, cover(units) - persons);
  return units.reduce((a, u) => a + quality(u), 0) + 0.7 * distinct - 0.15 * waste;
}

/** Repeatedly swap one unit for a better one while the cap allows. */
/** `locked` = number of leading units that must stay (dishes the user asked for). */
function upgradeMains(units: FoodItem[], mains: FoodItem[], persons: number, cap: number, locked = 0): FoodItem[] {
  let plan = [...units];
  for (let iter = 0; iter < 60; iter++) {
    const base = planScore(plan, persons);
    const baseCost = cost(plan);
    let bestI = -1;
    let bestC: FoodItem | null = null;
    let bestRatio = 0;
    const seen = new Set<string>();
    for (let i = 0; i < plan.length; i++) {
      const u = plan[i];
      if (i < locked || seen.has(u.id)) continue;
      seen.add(u.id);
      for (const c of mains) {
        if (c.id === u.id) continue;
        const next = plan.slice(); next[i] = c;
        if (cover(next) < persons) continue;
        const delta = c.price - u.price;
        if (baseCost + delta > cap) continue;
        const gain = planScore(next, persons) - base;
        if (gain <= 0.001) continue;
        const ratio = gain / Math.max(1, delta);
        if (bestC === null || ratio > bestRatio) { bestI = i; bestC = c; bestRatio = ratio; }
      }
    }
    if (bestC === null) break;
    plan[bestI] = bestC;
  }
  return plan;
}

/** Cheapest possible cost of the MAIN dishes that feed `persons` people (null if impossible). */
export function cheapestCoverCost(menuItems: FoodItem[], persons: number): number | null {
  const items = menuItems.filter((m) => m.price > 0);
  let mains = items.filter((m) => roleOf(m.category) === 'main');
  if (!mains.length) mains = items;
  if (!mains.length) return null;
  const units = minCover(mains, Math.max(1, Math.floor(persons)));
  return units ? cost(units) : null;
}

/** `required` = main dishes the meal must contain (one per wish when people want different things). */
export function optimizeMeal(menuItems: FoodItem[], budget: number, persons: number, required: FoodItem[] = []): MealCombination | null {
  persons = Math.max(1, Math.floor(persons));
  required = required.slice(0, persons);
  const items = menuItems.filter((m) => m.price > 0);
  if (!items.length || budget <= 0) return null;

  const byRole = (r: Role) => items.filter((m) => roleOf(m.category) === r);
  let mains = byRole('main');
  if (!mains.length) mains = items;

  // 1. cheapest way to feed everybody (the required dishes first, then the cheapest cover of the rest)
  const remaining = persons - cover(required);
  const restUnits = remaining > 0 ? minCover(mains, remaining) : [];
  if (!restUnits) return null;
  const baseUnits = [...required, ...restUnits];
  const baseCost = cost(baseUnits);
  if (baseCost > budget) return null;

  // 2. essentials: bread for shared dishes, one drink each
  const breads = byRole('bread').sort((a, b) => a.price - b.price);
  const drinks = byRole('drink').sort((a, b) => a.price - b.price);
  const needsBread = (units: FoodItem[]) => {
    const hasKarahiCurry = units.some((u) => u.category === 'Karahi' || u.category === 'Curry');
    const hasBbq = units.some((u) => u.category === 'BBQ');
    return hasKarahiCurry ? 2 * persons : hasBbq ? persons : 0;
  };
  const breadFor = (units: FoodItem[]) => {
    const qty = breads.length ? needsBread(units) : 0;
    return { item: breads[0], qty, cost: qty * (breads[0]?.price ?? 0) };
  };
  const drinkCost = drinks.length ? persons * drinks[0].price : 0;

  let reserve = 0;
  let withBread = false;
  let withDrinks = false;
  const b0 = breadFor(baseUnits);
  if (b0.qty && baseCost + b0.cost <= budget) { reserve += b0.cost; withBread = true; }
  if (drinkCost && baseCost + reserve + drinkCost <= budget) { reserve += drinkCost; withDrinks = true; }

  // 3. upgrade mains (use up to ~60% of the money when extras exist, else all)
  const hasExtras = byRole('salad').length + byRole('starter').length + byRole('dessert').length > 0;
  const mainCap = Math.max(baseCost, Math.min(budget - reserve, hasExtras ? budget * 0.6 : budget - reserve));
  let units = upgradeMains(baseUnits, mains, persons, mainCap, required.length);

  // bread must follow the final choice of mains
  let bread = breadFor(units);
  let breadOn = withBread || (bread.qty > 0 && cost(units) + bread.cost + (withDrinks ? drinkCost : 0) <= budget);
  if (bread.qty === 0) breadOn = false;

  const extras: { item: FoodItem; qty: number; role: Role }[] = [];
  const spent = () =>
    cost(units) + (breadOn ? bread.cost : 0) + (withDrinks ? drinkCost : 0) +
    extras.reduce((a, e) => a + e.item.price * e.qty, 0);
  const kcalPP = () => {
    let k = units.reduce((a, u) => a + serves(u) * u.calories, 0);
    if (breadOn) k += bread.qty * (bread.item?.calories ?? 0);
    if (withDrinks) k += persons * drinks[0].calories;
    k += extras.reduce((a, e) => a + e.qty * serves(e.item) * e.item.calories, 0);
    return k / persons;
  };

  // safety: if bread pushed us over (should not happen), drop it
  if (spent() > budget) breadOn = false;

  // 4. add-ons by priority while money and satiety allow
  const tryAdd = (role: Role, perPersonUnits: boolean, exclude: string[] = []): boolean => {
    const pool = byRole(role).filter((i) => !exclude.includes(i.id) && !units.some((u) => u.id === i.id))
      .sort((a, b) => quality(b) - quality(a) || a.price - b.price);
    for (const item of pool) {
      const qty = perPersonUnits ? persons : Math.ceil(persons / serves(item));
      const c = qty * item.price;
      if (spent() + c > budget) continue;
      if (kcalPP() + (qty * serves(item) * item.calories) / persons > KCAL_ADDON_LIMIT) continue;
      extras.push({ item, qty, role });
      return true;
    }
    return false;
  };
  for (const role of ['salad', 'starter', 'dessert', 'starter', 'dessert', 'salad', 'starter', 'dessert'] as Role[]) {
    tryAdd(role, role === 'dessert', extras.map((e) => e.item.id));
  }

  // 5. spend the rest: upgrade mains again, then extra helpings
  const room = budget - (spent() - cost(units));
  const prevUnits = units;
  const prevBread = bread;
  const prevBreadOn = breadOn;
  units = upgradeMains(units, mains, persons, room, required.length);
  bread = breadFor(units);
  if (bread.qty === 0) breadOn = false;
  else if (!breadOn && spent() + bread.cost <= budget) breadOn = true;
  if (spent() > budget) { units = prevUnits; bread = prevBread; breadOn = prevBreadOn; }

  const bestMain = [...mains].sort((a, b) => quality(b) - quality(a) || a.price - b.price);
  for (let guard = 0; guard < 12; guard++) {
    if (kcalPP() >= KCAL_EXTRA_LIMIT) break;
    const add = bestMain.find((m) => spent() + m.price <= budget &&
      kcalPP() + (serves(m) * m.calories) / persons <= KCAL_ADDON_LIMIT);
    if (!add) break;
    units.push(add);
  }

  // build lines
  const lineMap = new Map<string, MealItemLine & { _order: number }>();
  const addLine = (food: FoodItem, qty: number, role: Role) => {
    const key = food.id + role;
    const ex = lineMap.get(key);
    if (ex) { ex.quantity += qty; ex.lineTotal += qty * food.price; ex.servings = (ex.servings || 0) + qty * serves(food); return; }
    lineMap.set(key, { food, quantity: qty, lineTotal: qty * food.price, role, servings: qty * serves(food), _order: ROLE_ORDER.indexOf(role) });
  };
  units.forEach((u) => addLine(u, 1, 'main'));
  if (breadOn && bread.item) addLine(bread.item, bread.qty, 'bread');
  if (withDrinks) addLine(drinks[0], persons, 'drink');
  extras.forEach((e) => addLine(e.item, e.qty, e.role));

  const lines = [...lineMap.values()].sort((a, b) => a._order - b._order).map(({ _order, ...l }) => l);
  const total = lines.reduce((a, l) => a + l.lineTotal, 0);
  if (total > budget) return null;

  return {
    items: lines,
    total: Math.round(total),
    remainingBudget: Math.round(budget - total),
    budgetUsedPercent: Math.round((total / budget) * 100),
    perPerson: Math.round(total / persons),
    caloriesPerPerson: Math.round(
      lines.reduce((a, l) => a + (l.servings || l.quantity) * l.food.calories, 0) / persons,
    ),
  };
}
