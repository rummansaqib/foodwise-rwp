import {
  FindFoodParams, FoodItem, HistoryItem, MealCombination, MealItemLine, Recommendation, Restaurant, ScoreBreakdown, UserProfile,
} from '../types';
import { checkDietCompatibility } from './dietEngine';
import { cheapestCoverCost, optimizeMeal, roleOf } from './budgetOptimizer';
import {
  buildConstraints, Constraint, itemSpiceLevels, matchesDish, passesAll, queryTokens, restaurantPasses, splitWishes,
} from './filters';
import { tasteSimilarity } from './tasteModel';

/**
 * FoodWise Recommendation Engine.
 *
 * This is the "brain" of the app. For one request (budget + number of persons +
 * optional filters) it does, for every open restaurant:
 *   1. apply the hard filters (area, cuisine, diet types, spice, allergens ...),
 *   2. build one complete meal for the whole group with the budget optimizer
 *      (budgetOptimizer.ts - dynamic programming), dropping the restaurant if the
 *      group cannot be fed within the budget,
 *   3. give the restaurant eight scores (weights below) and add them up,
 *   4. write plain-language reasons for every score.
 * Finally the restaurants are sorted by total score.
 *
 * The module is intentionally transparent (rules + weights, no black box) so
 * every number can be explained in a viva. Only the Preference score is nudged
 * slightly by the TF-IDF taste model (tasteModel.ts).
 *
 * Weights (out of 100): Preference 20, Diet 20, Budget 15, Health 15,
 * History 10, Rating 10, Distance 5, Variety 5.
 */

export function calculatePreferenceScore(restaurant: Restaurant, profile: UserProfile): number {
  const cuisineOverlap = restaurant.cuisines.filter((c) => profile.favoriteCuisines.includes(c)).length;
  const mealTypeMatch = restaurant.mealTypes.some((mt) => profile.mealTypePreferences.includes(mt));
  const base = 14 + cuisineOverlap * 2 + (mealTypeMatch ? 2 : 0);
  return Math.min(20, cuisineOverlap || mealTypeMatch ? base : 9);
}

export function calculateFoodScore(food: FoodItem, profile: UserProfile) {
  const { status, reasons } = checkDietCompatibility(food, profile.diet);
  const scoreMap = { compatible: 19, warning: 11, incompatible: 2 } as const;
  let score: number = scoreMap[status];
  if (profile.diet.dietaryPreference !== 'No Preference' && food.dietaryTags.includes(profile.diet.dietaryPreference)) {
    score = Math.min(20, score + 1);
  }
  // Spice: a dish that cannot be served at the user's preferred level scores lower (soft preference)
  const sp = profile.diet.spicePreference;
  if (sp && sp !== 'No Preference' && roleOf(food.category) === 'main' && !itemSpiceLevels(food).includes(sp)) {
    score = Math.max(2, score - 4);
  }
  return { score, status, reasons };
}

/** Per-person budget -> expected restaurant price tier (1 = cheap ... 4 = fine dining). */
export function expectedPriceTier(budget: number, persons: number): 1 | 2 | 3 | 4 {
  const pp = budget / Math.max(1, persons);
  return pp < 450 ? 1 : pp < 1000 ? 2 : pp < 2000 ? 3 : 4;
}

/**
 * Budget score (max 15) = how much of the budget the meal sensibly uses (max 7)
 * + how well the restaurant's price tier matches the per-person budget (max 8).
 * This is what makes different restaurants win at different budgets.
 */
export function calculateBudgetScore(
  mealTotal: number | null, budget: number, priceLevel: number = 2, persons: number = 1,
): number {
  if (mealTotal === null || mealTotal > budget) return 0;
  const usage = Math.min(1, mealTotal / budget);
  const diff = Math.abs(priceLevel - expectedPriceTier(budget, persons));
  const tierFit = [8, 5, 2, 0][Math.min(3, diff)];
  return Math.round(usage * 7 + tierFit);
}

export function calculateHealthScore(food: FoodItem, profile: UserProfile): number {
  switch (profile.diet.goal) {
    case 'High Protein':
      return food.protein >= 25 ? 15 : food.protein >= 12 ? 10 : 6;
    case 'Weight Loss':
      return food.calories <= 400 ? 15 : food.calories <= 600 ? 9 : 5;
    case 'Weight Gain':
      return food.calories >= 550 ? 15 : 9;
    default:
      return 12;
  }
}

export function calculateHistoryScore(restaurantName: string, history: HistoryItem[]): number {
  const count = history.filter((h) => h.restaurantName === restaurantName).length;
  if (count === 0) return 10;
  if (count === 1) return 8;
  if (count === 2) return 6;
  return 3;
}

export function calculateRatingScore(rating: number): number {
  return Math.round((rating / 5) * 10);
}

export function calculateDistanceScore(distance: number): number {
  if (distance <= 1.5) return 5;
  if (distance <= 3) return 4;
  if (distance <= 5) return 3;
  if (distance <= 8) return 2;
  return 1;
}

export function calculateVarietyScore(foodName: string, history: HistoryItem[], distinctDishes = 1): number {
  const recentSame = history.filter((h) => h.foodName === foodName).length;
  const historyPart = recentSame >= 2 ? 0 : recentSame === 1 ? 1 : 3; // max 3
  const mealPart = distinctDishes >= 4 ? 2 : distinctDishes >= 2 ? 1 : 0; // max 2
  return historyPart + mealPart;
}

export function generateExplanation(
  restaurant: Restaurant, food: FoodItem, mealTotal: number | null, profile: UserProfile,
  history: HistoryItem[], budget: number, persons: number,
): string[] {
  const notes: string[] = [];
  if (mealTotal !== null && mealTotal <= budget) notes.push(`Within your Rs. ${budget.toLocaleString()} budget`);
  notes.push(`Suitable for ${persons} ${persons === 1 ? 'person' : 'people'}`);

  const cuisineMatch = restaurant.cuisines.find((c) => profile.favoriteCuisines.includes(c));
  if (cuisineMatch) notes.push(`Matches your ${cuisineMatch} preference`);

  const mealTypeMatch = restaurant.mealTypes.find((mt) => profile.mealTypePreferences.includes(mt));
  if (mealTypeMatch) notes.push(`Matches your ${mealTypeMatch} meal type preference`);

  const { status } = checkDietCompatibility(food, profile.diet);
  if (status === 'compatible') notes.push(`Fits your ${profile.diet.goal} goal`);
  if (restaurant.rating >= 4.3) notes.push('Highly rated by customers');

  const visits = history.filter((h) => h.restaurantName === restaurant.name).length;
  if (visits === 0) notes.push("You haven't eaten here recently");
  else if (visits < 3) notes.push('A change from your most recent choices');

  return notes;
}

export function generateNegativeReasons(
  restaurant: Restaurant, food: FoodItem, mealTotal: number | null, profile: UserProfile,
  history: HistoryItem[], budget: number,
): string[] {
  const reasons: string[] = [];
  if (mealTotal === null || mealTotal > budget) reasons.push('Over your current budget');
  const { status, reasons: dietReasons } = checkDietCompatibility(food, profile.diet);
  if (status === 'incompatible') reasons.push(...dietReasons);
  const visits = history.filter((h) => h.restaurantName === restaurant.name).length;
  if (visits >= 3) reasons.push('You visited this restaurant frequently this week');
  if (restaurant.rating < 3.8) reasons.push('Lower preference match due to rating');
  return reasons;
}

interface GenerateParams {
  restaurants: Restaurant[];
  menuItems: FoodItem[];
  profile: UserProfile;
  history: HistoryItem[];
  params: FindFoodParams;
}

export interface FindFoodResult {
  results: Recommendation[];
  /** Precise reason why nothing matched (null when there are results). */
  message: string | null;
}

const ROLE_ORDER = ['main', 'bread', 'starter', 'salad', 'drink', 'dessert'];
const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-US')}`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/**
 * Plans one meal from `pool`. With a dish query ("biryani") the meal is built around that dish:
 *  - if the dish is a main course, every main of the meal is one of the matching dishes;
 *  - if it is something else (raita, kheer, naan, a drink ...) it is added to a normally planned meal.
 */
/**
 * Cafes, bakeries and snack bars have no "main course". Their meal is then built from what they do
 * sell: starters / sides / salads first, desserts if that is all there is. Those dishes are copied
 * with a main-course category so that the normal meal planner can use them. Drinks are never promoted.
 */
export function promoteSidesIfNoMains(items: FoodItem[]): FoodItem[] {
  if (items.some((m) => roleOf(m.category) === 'main')) return items;
  for (const roles of [['starter', 'salad'], ['starter', 'salad', 'dessert']]) {
    const chosen = new Set(items.filter((m) => roles.includes(roleOf(m.category)) && m.price > 0).map((m) => m.id));
    if (chosen.size) return items.map((m) => (chosen.has(m.id) ? { ...m, category: 'Starter / Side' as FoodItem['category'] } : m));
  }
  return items;
}

const bestMatch = (ms: FoodItem[]) => [...ms].sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0) || a.price - b.price)[0];

function extraLine(req: FoodItem, persons: number): MealItemLine {
  const role = roleOf(req.category);
  const per = Math.max(1, req.servesPersons || 1);
  const qty = role === 'drink' || role === 'bread' ? persons : Math.ceil(persons / per);
  return { food: req, quantity: qty, lineTotal: qty * req.price, role, servings: qty * per };
}

function withExtraLines(rest: FoodItem[], budget: number, persons: number, lines: MealItemLine[], first: FoodItem, required: FoodItem[] = []) {
  const cost = lines.reduce((t, l) => t + l.lineTotal, 0);
  const base = optimizeMeal(rest, budget - cost, persons, required);
  if (!base) return null;
  const items = [...base.items, ...lines].sort((a, b) => ROLE_ORDER.indexOf(a.role || 'main') - ROLE_ORDER.indexOf(b.role || 'main'));
  const total = base.total + cost;
  const extraKcal = lines.reduce((t, l) => t + ((l.servings ?? 0) * l.food.calories) / persons, 0);
  return {
    required: first,
    meal: {
      items, total,
      remainingBudget: Math.round(budget - total),
      budgetUsedPercent: Math.round((total / budget) * 100),
      perPerson: Math.round(total / persons),
      caloriesPerPerson: Math.round((base.caloriesPerPerson ?? 0) + extraKcal),
    },
  };
}

function planForWishes(pool: FoodItem[], budget: number, persons: number, query: string, wishes: string[]) {
  const mainIds = new Set(pool.filter((m) => roleOf(m.category) === 'main').map((m) => m.id));
  const reqMains: FoodItem[] = [];
  const reqExtras: FoodItem[] = [];
  for (const w of wishes) {
    const ms = pool.filter((m) => m.price > 0 && matchesDish(m, w));
    const mm = ms.filter((m) => mainIds.has(m.id) && !reqMains.some((r) => r.id === m.id));
    if (mm.length) { reqMains.push(bestMatch(mm)); continue; }
    const ex = ms.filter((m) => !mainIds.has(m.id) && !reqExtras.some((r) => r.id === m.id));
    if (ex.length) reqExtras.push(bestMatch(ex));
  }
  if (!reqMains.length && !reqExtras.length) return null;
  const mains = reqMains.slice(0, persons);
  const extraIds = new Set(reqExtras.map((r) => r.id));
  const extraRoles = new Set<string>(reqExtras.map((r) => roleOf(r.category)).filter((r) => r === 'drink' || r === 'bread'));
  const allowed = new Set(pool.filter((m) => mainIds.has(m.id) && matchesDish(m, query)).map((m) => m.id));
  const rest = pool.filter((m) => !extraIds.has(m.id) && !extraRoles.has(roleOf(m.category))
    && (!mainIds.has(m.id) || !mains.length || allowed.has(m.id)));
  return withExtraLines(rest, budget, persons, reqExtras.map((r) => extraLine(r, persons)), (mains[0] ?? reqExtras[0]), mains);
}

export function planMealForDish(
  pool: FoodItem[], budget: number, persons: number, query?: string,
): { meal: MealCombination; required?: FoodItem } | null {
  if (!query || !queryTokens(query).length) {
    const meal = optimizeMeal(pool, budget, persons);
    return meal ? { meal } : null;
  }
  const wishes = splitWishes(query);
  if (wishes.length > 1) return planForWishes(pool, budget, persons, query, wishes);
  const matches = pool.filter((m) => m.price > 0 && matchesDish(m, query));
  if (!matches.length) return null;
  const matchMains = matches.filter((m) => roleOf(m.category) === 'main');
  if (matchMains.length) {
    const ids = new Set(matchMains.map((m) => m.id));
    const meal = optimizeMeal(pool.filter((m) => roleOf(m.category) !== 'main' || ids.has(m.id)), budget, persons);
    return meal ? { meal } : null;
  }
  const req = bestMatch(matches);
  const role = roleOf(req.category);
  const rest = pool.filter((m) => m.id !== req.id && !((role === 'drink' || role === 'bread') && roleOf(m.category) === role));
  return withExtraLines(rest, budget, persons, [extraLine(req, persons)], req);
}

/** Restaurants that survive the list-level filters (area, cuisine, meal type, rating, distance). */
function listFilters(params: FindFoodParams): { key: string; test: (r: Restaurant) => boolean }[] {
  const f: { key: string; test: (r: Restaurant) => boolean }[] = [];
  if (params.area && params.area !== 'Rawalpindi') f.push({ key: 'area', test: (r) => r.area === params.area });
  if (params.cuisines?.length) f.push({ key: 'cuisine', test: (r) => r.cuisines.some((c) => params.cuisines!.includes(c)) });
  if (params.mealTypes?.length) f.push({ key: 'mealType', test: (r) => r.mealTypes.some((m) => params.mealTypes!.includes(m)) });
  if (params.minRating) f.push({ key: 'rating', test: (r) => r.rating >= params.minRating! });
  if (params.maxDistance && params.maxDistance !== 'Any') f.push({ key: 'distance', test: (r) => r.distance <= (params.maxDistance as number) });
  return f;
}

export function findFood({ restaurants, menuItems, profile, history, params }: GenerateParams): FindFoodResult {
  const results = generateRecommendations({ restaurants, menuItems, profile, history, params });
  return {
    results,
    message: results.length ? null : diagnoseNoMatch({ restaurants, menuItems, profile, history, params }),
  };
}

/** Search circles around the user, smallest first (km). */
export const NEARBY_RADII_KM = [3, 5, 8, 12, 20];
/** How many matches the smallest circle must hold before the search stops widening. */
export const NEARBY_MIN_RESULTS = 6;

/**
 * NEAREST FIRST: when the user picked no area and no maximum distance, keep only the restaurants in
 * the smallest circle around them (3, 5, 8, 12, 20 km) that still holds enough good matches.
 * Inside that circle results stay ranked by their score. If even 20 km is too few (a rare dish),
 * nothing is cut, so a match is never hidden.
 */
export function keepNearby<T extends { restaurant: Restaurant }>(ranked: T[], params: Pick<FindFoodParams, 'area' | 'maxDistance'>): T[] {
  const areaChosen = params.area && params.area !== 'Rawalpindi';
  const distanceChosen = params.maxDistance && params.maxDistance !== 'Any';
  if (areaChosen || distanceChosen) return ranked;
  for (const km of NEARBY_RADII_KM) {
    const inside = ranked.filter((r) => r.restaurant.distance <= km);
    if (inside.length >= NEARBY_MIN_RESULTS) return inside;
  }
  return ranked;
}

/** The search circle that a list of results came from (for "within 5 km of ..."), or null if it is city-wide. */
export function nearbyRadiusOf(results: { restaurant: Restaurant }[]): number | null {
  if (!results.length) return null;
  const far = Math.max(...results.map((r) => r.restaurant.distance));
  return NEARBY_RADII_KM.find((km) => far <= km) ?? null;
}

export function generateRecommendations({ restaurants, menuItems, profile, history, params }: GenerateParams): Recommendation[] {
  const { budget, persons } = params;
  const results: Recommendation[] = [];
  const cons = buildConstraints(profile, params);
  // TF-IDF taste model: how similar is each dish to what the user ate before? (0.5 = no history)
  const similarity = tasteSimilarity(menuItems, history.slice(0, 30));

  let candidateRestaurants = restaurants.filter((r) => r.isOpen);
  for (const f of listFilters(params)) candidateRestaurants = candidateRestaurants.filter(f.test);

  for (const restaurant of candidateRestaurants) {
    const allItems = promoteSidesIfNoMains(menuItems.filter((m) => m.restaurantId === restaurant.id));
    if (!allItems.length) continue;

    // Hard rules: allergens / vegetarian / vegan, the chosen diet types and spice levels
    const items = allItems.filter((m) => passesAll(m, cons));
    if (!items.some((m) => roleOf(m.category) === 'main')) continue;

    const plan = planMealForDish(items, budget, persons, params.dishQuery);
    if (!plan) continue; // cannot feed this group within the budget (or does not serve the searched dish)
    const meal = plan.meal;

    // The recommended "lead dish" is the best main course of the planned meal
    const mealMains = meal.items.filter((l) => l.role === 'main').map((l) => l.food);
    const bestFood = [...(mealMains.length ? mealMains : items)].sort((a, b) => {
      const penalty = { incompatible: 2, warning: 1, compatible: 0 } as const;
      return penalty[checkDietCompatibility(a, profile.diet).status] - penalty[checkDietCompatibility(b, profile.diet).status]
        || (similarity.get(b.id) ?? 0.5) - (similarity.get(a.id) ?? 0.5) || b.protein - a.protein || b.price - a.price;
    })[0];

    // Preference = cuisine / meal-type match, nudged by the taste model (bounded, so rules stay dominant)
    const taste = similarity.get(bestFood.id) ?? 0.5;
    const preference = Math.min(20, calculatePreferenceScore(restaurant, profile) + (taste - 0.5) * 4);
    const { score: dietScore } = calculateFoodScore(bestFood, profile);
    const budgetScore = calculateBudgetScore(meal.total, budget, restaurant.priceLevel, persons);
    const health = calculateHealthScore(bestFood, profile);
    const historyScore = calculateHistoryScore(restaurant.name, history);
    const rating = calculateRatingScore(restaurant.rating);
    const distance = calculateDistanceScore(restaurant.distance);
    const variety = calculateVarietyScore(bestFood.name, history, new Set(meal.items.map((l) => l.food.id)).size);

    const total = preference + dietScore + budgetScore + health + historyScore + rating + distance + variety;

    const score: ScoreBreakdown = {
      preference: Math.round(preference * 10) / 10, diet: dietScore, budget: budgetScore, health, history: historyScore,
      rating, distance, variety, total: Math.round(total),
    };

    const explanation = generateExplanation(restaurant, bestFood, meal.total, profile, history, budget, persons);
    if (params.dishQuery && queryTokens(params.dishQuery).length) {
      const hit = plan.required ?? mealMains.find((m) => matchesDish(m, params.dishQuery!)) ?? bestFood;
      explanation.unshift(`Has "${hit.name}" for your search "${params.dishQuery.trim()}"`);
    }
    if (params.dietTypes?.length) explanation.push(`Main dishes are ${params.dietTypes.join(' + ')}`);
    if (params.spiceLevels?.length) {
      const lv = itemSpiceLevels(bestFood).filter((s) => params.spiceLevels!.includes(s));
      if (lv.length) explanation.push(`Available ${lv.join(' / ')}`);
    }

    results.push({
      restaurant,
      food: bestFood,
      meal,
      score,
      explanation,
      negativeReasons: generateNegativeReasons(restaurant, bestFood, meal.total, profile, history, budget),
      tags: [],
    });
  }

  results.sort((a, b) => b.score.total - a.score.total);
  const nearby = keepNearby([...results], params); // copy: keepNearby may return the same list
  results.splice(0, results.length, ...nearby);

  // Tag a few results for the "Best Matches" sections (Sec. 46)
  if (results.length) {
    results[0].tags.push('Best Overall');
    const cheapest = [...results].sort((a, b) => (a.meal?.total ?? Infinity) - (b.meal?.total ?? Infinity))[0];
    if (cheapest) cheapest.tags.push('Best Budget');
    const highestRated = [...results].sort((a, b) => b.restaurant.rating - a.restaurant.rating)[0];
    if (highestRated) highestRated.tags.push('Highest Rated');
    const nearest = [...results].sort((a, b) => a.restaurant.distance - b.restaurant.distance)[0];
    if (nearest) nearest.tags.push('Nearest');
  }

  return results;
}

/**
 * Explains, in plain words and as precisely as possible, WHY a search returned nothing.
 * The checks follow the same order as the engine, so the first stage that empties the
 * list is the one that is reported.
 */
export function diagnoseNoMatch({ restaurants, menuItems, profile, params }: GenerateParams): string {
  const { budget, persons } = params;
  if (!(budget > 0)) return 'Please enter a total budget greater than 0.';
  if (!(persons > 0)) return 'Please enter the number of persons (at least 1).';

  const open = restaurants.filter((r) => r.isOpen);
  if (!open.length) return 'There are no open restaurants in the database yet. An administrator needs to add restaurants first.';

  const unique = (a: string[]) => Array.from(new Set(a)).sort();
  const cuisinesIn = (rs_: Restaurant[]) => unique(rs_.flatMap((r) => r.cuisines));
  const areasIn = (rs_: Restaurant[]) => unique(rs_.map((r) => r.area));

  let pool = open;
  const step = (keys: string[]) => {
    for (const f of listFilters(params).filter((x) => keys.includes(x.key))) pool = pool.filter(f.test);
  };

  // 1. area
  step(['area']);
  if (!pool.length) {
    return `No restaurant in the database is located in "${params.area}". Areas that have restaurants: ${areasIn(open).join(', ')}.`;
  }
  // 2. cuisine
  const before = pool;
  step(['cuisine']);
  if (!pool.length) {
    const wanted = params.cuisines ?? [];
    const missing = wanted.filter((c) => !open.some((r) => r.cuisines.includes(c)));
    if (missing.length) {
      return `No restaurant in the database serves ${missing.join(' / ')} food, so there is nothing to show for it. Cuisines that have restaurants: ${cuisinesIn(open).join(', ')}.`;
    }
    const where = areasIn(open.filter((r) => r.cuisines.some((c) => wanted.includes(c))));
    return `No ${wanted.join(' / ')} restaurant found in ${params.area}. ${wanted.join(' / ')} restaurants are in: ${where.join(', ')}.`;
  }
  void before;
  // 3. meal type
  step(['mealType']);
  if (!pool.length) return `No restaurant matching your location and cuisine offers the "${(params.mealTypes ?? []).join(' / ')}" meal type. Remove the meal type filter or pick another.`;
  // 4. rating
  step(['rating']);
  if (!pool.length) {
    const best = Math.max(...open.map((r) => r.rating));
    return `No restaurant has a rating of ${params.minRating?.toFixed(1)} or higher with your other filters. The highest rating in the database is ${best.toFixed(1)}. Lower the minimum rating.`;
  }
  // 5. distance
  const poolBeforeDistance = pool;
  step(['distance']);
  if (!pool.length) {
    const nearest = Math.min(...poolBeforeDistance.map((r) => r.distance));
    return `No matching restaurant is within ${params.maxDistance} km. The nearest one (with your other filters) is ${nearest.toFixed(1)} km away. Increase the maximum distance.`;
  }

  const itemsOf = (r: Restaurant) => promoteSidesIfNoMains(menuItems.filter((m) => m.restaurantId === r.id));
  const cons: Constraint[] = buildConstraints(profile, params);

  // 6. diet and spice (hard filters)
  const passing = pool.filter((r) => restaurantPasses(itemsOf(r), cons));
  if (!passing.length && cons.length) {
    const alone = cons.map((c) => ({ c, n: pool.filter((r) => restaurantPasses(itemsOf(r), [c])).length }));
    const dead = alone.filter((a) => a.n === 0);
    const mainsOf = pool.flatMap((r) => itemsOf(r)).filter((m) => roleOf(m.category) === 'main');
    if (dead.length) {
      const d = dead[0].c;
      let hint = '';
      if (d.kind === 'spice') hint = ` Spice levels available at these restaurants: ${unique(mainsOf.flatMap((m) => itemSpiceLevels(m))).join(', ')}.`;
      if (d.kind === 'diet') hint = ` Diet types available: ${unique(mainsOf.flatMap((m) => m.dietaryTags)).join(', ')}.`;
      return `None of the ${plural(pool.length, 'matching restaurant')} serves a main dish with ${dead.map((x) => x.c.label).join(' and ')}.${hint}`;
    }
    const drops = cons.map((c) => ({ c, n: pool.filter((r) => restaurantPasses(itemsOf(r), cons.filter((x) => x !== c))).length }))
      .sort((a, b) => b.n - a.n);
    const top = drops[0];
    return `No restaurant has a main dish that satisfies all of: ${cons.map((c) => c.label).join(', ')}. Each works on its own, but not together. Removing ${top.c.label} would give ${plural(top.n, 'restaurant')}.`;
  }

  // 7. searched dish
  const q = params.dishQuery?.trim();
  let candidates = passing;
  if (q && queryTokens(q).length) {
    const hasDish = (r: Restaurant) => itemsOf(r).some((m) => passesAll(m, cons) && matchesDish(m, q));
    candidates = passing.filter(hasDish);
    if (!candidates.length) {
      const anyInPool = pool.filter((r) => itemsOf(r).some((m) => matchesDish(m, q))).length;
      const anyInDb = open.filter((r) => itemsOf(r).some((m) => matchesDish(m, q))).length;
      if (anyInPool) {
        return `"${q}" is on the menu at ${plural(anyInPool, 'matching restaurant')}, but not in a form that fits your diet / spice choices (${cons.map((c) => c.label).join(', ') || 'filters'}). Relax those filters to see it.`;
      }
      if (anyInDb) {
        return `"${q}" is available at ${plural(anyInDb, 'restaurant')} in the database, but none of them matches your area / cuisine / rating / distance filters. Relax those filters to see it.`;
      }
      return `No dish matching "${q}" exists in the database yet. Try another dish name, for example Biryani, Karahi, Burger, Pizza or BBQ.`;
    }
  }

  // 8. budget and group size
  const feed = (r: Restaurant, p: number): number | null => {
    let pool_ = itemsOf(r).filter((m) => passesAll(m, cons));
    let extra = 0;
    if (q && queryTokens(q).length) {
      const matches = pool_.filter((m) => matchesDish(m, q));
      const mm = matches.filter((m) => roleOf(m.category) === 'main');
      if (mm.length) pool_ = pool_.filter((m) => roleOf(m.category) !== 'main' || mm.includes(m));
      else if (matches.length) {
        const req = [...matches].sort((a, b) => a.price - b.price)[0];
        const role = roleOf(req.category);
        extra = (role === 'drink' || role === 'bread' ? p : Math.ceil(p / Math.max(1, req.servesPersons || 1))) * req.price;
      }
    }
    const c = cheapestCoverCost(pool_, p);
    return c === null ? null : c + extra;
  };
  const costs = candidates.map((r) => ({ r, c: feed(r, persons) })).filter((x): x is { r: Restaurant; c: number } => x.c !== null)
    .sort((a, b) => a.c - b.c);
  if (costs.length && costs[0].c > budget) {
    const cheapest = costs[0];
    let maxP = 0;
    for (let p = persons - 1; p >= 1; p--) {
      if (candidates.some((r) => { const c = feed(r, p); return c !== null && c <= budget; })) { maxP = p; break; }
    }
    const advice = maxP
      ? `Increase the budget to at least ${rs(cheapest.c)} or reduce the group to ${plural(maxP, 'person')}.`
      : `Increase the budget to at least ${rs(cheapest.c)}.`;
    return `Budget too low: the cheapest meal for ${plural(persons, 'person')} among the ${plural(candidates.length, 'matching restaurant')} costs about ${rs(cheapest.c)} (${cheapest.r.name}), but your budget is ${rs(budget)}. ${advice}`;
  }
  return 'No meal could be planned with these settings. Try changing the budget or the number of persons.';
}

/**
 * RECOMMENDATIONS INSIDE ONE RESTAURANT ("Get Recommendation" on a restaurant page).
 * Same rules and scores as Find Food, but only this restaurant's menu: one meal is planned around each
 * of its main dishes (or around the dish the user craves), duplicates are dropped and the best few
 * meals are returned, best first.
 */
export function recommendAtRestaurant({
  restaurant, menuItems, profile, history, budget, persons, dishQuery, limit = 5,
}: {
  restaurant: Restaurant; menuItems: FoodItem[]; profile: UserProfile; history: HistoryItem[];
  budget: number; persons: number; dishQuery?: string; limit?: number;
}): Recommendation[] {
  const menu = menuItems.filter((m) => m.restaurantId === restaurant.id);
  const wish = dishQuery?.trim();
  const run = (q?: string) => generateRecommendations({
    restaurants: [restaurant], menuItems: menu, profile, history,
    params: { budget, persons, dishQuery: q, maxDistance: 'Any' },
  })[0];

  // Lead dishes: the mains that match the craving (all mains when there is none), popular ones first
  const mains = menu
    .filter((m) => roleOf(m.category) === 'main' && (!wish || matchesDish(m, wish)))
    .sort((a, b) => Number(b.popular) - Number(a.popular) || a.price - b.price)
    .slice(0, 15);

  const candidates: Recommendation[] = [];
  const plain = run(wish || undefined);            // the engine's own best meal
  if (plain) candidates.push(plain);
  for (const lead of mains) {
    const rec = run(lead.name);
    if (!rec) continue;
    rec.explanation = rec.explanation.filter((e) => !e.startsWith('Has "'));
    rec.explanation.unshift(wish ? `Has "${lead.name}" for your wish "${wish}"` : `Built around ${lead.name}`);
    candidates.push(rec);
  }

  // Drop meals made of exactly the same dishes and quantities
  const seen = new Set<string>();
  const unique = candidates.filter((r) => {
    const key = (r.meal?.items ?? []).map((l) => `${l.food.id}x${l.quantity}`).sort().join('|') || r.food.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  unique.sort((a, b) => b.score.total - a.score.total);
  const top = unique.slice(0, limit);
  top.forEach((r) => { r.tags = []; });
  if (top.length) {
    top[0].tags.push('Best Match');
    const cheapest = [...top].sort((a, b) => (a.meal?.total ?? Infinity) - (b.meal?.total ?? Infinity))[0];
    if (cheapest !== top[0]) cheapest.tags.push('Best Budget');
  }
  return top;
}
