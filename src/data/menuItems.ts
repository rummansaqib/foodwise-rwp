import { DietaryPreference, DietaryRestriction, FoodCategory, FoodItem, MealType, SpiceLevel } from '../types';
import { restaurants, RESTAURANT_DEFS } from './restaurants';

// ---------------------------------------------------------------------------
// MENU DATA
// Dish names, categories and serving sizes follow the restaurants' real
// menus. PRICES ARE ESTIMATES (PKR) and NUTRITION VALUES are rough
// demonstration figures derived from the dish category - verify before use.
// Menu strings are "Name|CategoryCode|Price|ServesPersons" (see catalog/restaurantDefinition.ts).
// ---------------------------------------------------------------------------

const CAT: Record<string, FoodCategory> = {
  K: 'Karahi', B: 'BBQ', Bi: 'Biryani', Bu: 'Burger', P: 'Pizza', F: 'Fried Chicken', Ch: 'Chinese',
  S: 'Sandwich', W: 'Wrap', Sa: 'Salad', R: 'Rice', Cu: 'Curry', N: 'Roti/Naan', D: 'Dessert',
  Dr: 'Beverage', Br: 'Breakfast', Si: 'Sides',
};

const CATEGORY_TO_MEAL_TYPE: Record<FoodCategory, MealType> = {
  Biryani: 'Traditional', Karahi: 'Traditional', 'Roti/Naan': 'Traditional', Curry: 'Traditional', BBQ: 'BBQ',
  Chinese: 'Chinese', Burger: 'Fast Food', Pizza: 'Fast Food', 'Fried Chicken': 'Fast Food', Sandwich: 'Fast Food',
  Salad: 'Healthy', Wrap: 'Healthy', Dessert: 'Bakery', Beverage: 'Continental', Rice: 'Traditional',
  Breakfast: 'Continental', Sides: 'Fast Food',
};

interface Profile { cal: number; p: number; f: number; c: number; sugar: number; na: number; spice: SpiceLevel; ing: string[] }
// nutrition per person-portion
const PROFILE: Record<FoodCategory, Profile> = {
  Karahi: { cal: 420, p: 34, f: 28, c: 8, sugar: 3, na: 760, spice: 'Spicy', ing: ['chicken', 'tomato', 'ginger', 'green chili'] },
  BBQ: { cal: 360, p: 32, f: 22, c: 5, sugar: 1, na: 620, spice: 'Medium', ing: ['meat', 'yogurt', 'spices'] },
  Biryani: { cal: 520, p: 24, f: 18, c: 66, sugar: 4, na: 780, spice: 'Medium', ing: ['basmati rice', 'meat', 'spices'] },
  Burger: { cal: 640, p: 28, f: 34, c: 54, sugar: 8, na: 1000, spice: 'Medium', ing: ['bun', 'patty', 'lettuce', 'sauce'] },
  Pizza: { cal: 340, p: 14, f: 13, c: 40, sugar: 5, na: 720, spice: 'Mild', ing: ['dough', 'cheese', 'toppings'] },
  'Fried Chicken': { cal: 520, p: 30, f: 32, c: 24, sugar: 1, na: 900, spice: 'Medium', ing: ['chicken', 'breading'] },
  Chinese: { cal: 520, p: 24, f: 20, c: 56, sugar: 8, na: 980, spice: 'Medium', ing: ['soy sauce', 'vegetables', 'noodles or chicken'] },
  Sandwich: { cal: 430, p: 22, f: 18, c: 44, sugar: 5, na: 780, spice: 'Mild', ing: ['bread', 'filling', 'sauce'] },
  Wrap: { cal: 460, p: 22, f: 20, c: 44, sugar: 4, na: 800, spice: 'Mild', ing: ['flatbread', 'filling', 'sauce'] },
  Salad: { cal: 90, p: 3, f: 4, c: 10, sugar: 4, na: 220, spice: 'Mild', ing: ['cucumber', 'tomato', 'onion'] },
  Rice: { cal: 420, p: 10, f: 10, c: 70, sugar: 3, na: 600, spice: 'Mild', ing: ['rice', 'vegetables'] },
  Curry: { cal: 380, p: 20, f: 22, c: 24, sugar: 6, na: 720, spice: 'Medium', ing: ['gravy', 'spices', 'onion'] },
  'Roti/Naan': { cal: 150, p: 4, f: 3, c: 28, sugar: 1, na: 220, spice: 'Mild', ing: ['wheat flour'] },
  Dessert: { cal: 330, p: 5, f: 15, c: 44, sugar: 30, na: 160, spice: 'Mild', ing: ['sugar', 'milk', 'flour'] },
  Beverage: { cal: 140, p: 0, f: 0, c: 34, sugar: 32, na: 20, spice: 'Mild', ing: ['water', 'sugar'] },
  Breakfast: { cal: 480, p: 14, f: 20, c: 60, sugar: 12, na: 520, spice: 'Mild', ing: ['flour', 'egg', 'butter'] },
  Sides: { cal: 300, p: 10, f: 16, c: 30, sugar: 2, na: 560, spice: 'Mild', ing: ['potato or chicken', 'oil'] },
};

const IMG: Record<FoodCategory, string> = {
  Karahi: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=600',
  Biryani: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?w=600',
  BBQ: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600',
  Burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600',
  Pizza: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600',
  'Fried Chicken': 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=600',
  Chinese: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=600',
  Sandwich: 'https://images.unsplash.com/photo-1509722747041-616f39b57569?w=600',
  Wrap: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=600',
  Salad: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600',
  Rice: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=600',
  Curry: 'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?w=600',
  'Roti/Naan': 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600',
  Dessert: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=600',
  Beverage: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=600',
  Breakfast: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=600',
  Sides: 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=600',
};

const NONVEG = /chicken|beef|mutton|lamb|fish|prawn|shrimp|kabab|kebab|tikka|boti|zinger|wing|pepperoni|sausage|fajita|seekh|nihari|paya|haleem|steak|bacon|keema|kofta|broast|krispo|nugget|patty|pulao kabab|sajji|chops|behari|tenders|strips|bhallay? no|shashlik|manchurian|szechuan|teriyaki|dynamite|roast|handi|qorma|rosh|nihari|big mac|mcchicken|mcarabia|tenderloin|ribeye|bolognese|lasagna|subway club|crispy chicken|loaded baked potato \(chicken\)/i;
const VEG_OVERRIDE = /veg|paneer|margherita|cheese pizza|cheese burst|cheese lover|daal|dal\b|chana|aloo|palak|saag|fries|hummus|garlic bread|garlic knots|cheese sticks|onion rings|cheesy|baked potato \(cheesy|spring rolls|miso/i;
const DAIRY = /cheese|cream|milk|butter|lassi|kheer|ice cream|raita|ghee|paneer|malai|yogurt|dahi|naan|shake|sundae|scoop|cake|pastry|brownie|donut|waffle|falooda|cappuccino|latte|mocha|hot chocolate|croissant|pizza|alfredo|lasagna|kulfi|gulab|rasmalai|halwa|zarda|barfi|panini|flurry|tiramisu|burger|mac|cinnamon|paratha|chocolate|makhani|pulao|carbonara|mayo|krusher|margarita/i;
const GLUTEN = /roll|pasta|penne|fettuccine|lasagna|donut|cake|pastry|naan|roti|bread|chowmein|nugget|patty|burger|wrap|waffle|brownie|croissant|paratha|puri|samosa|sandwich|sub|pizza|bun|tart|muffin|pancake|bagel|panini|cookie|kulcha|calzone|zinger|crust|noodle|broast|strips|tenders|krispo|pad thai|dumpling/i;
const EGG = /egg|anda|omelette|mayo|cake|brownie|pastry|donut|waffle|pancake|caesar|tiramisu|bagel|muffin|benedict|burger|nugget/i;
const NUT = /pistachio|almond|nut|halwa|kheer|barfi|zarda|gulab|baklava|kulfi|falooda|rasmalai|gajar/i;
const SEAFOOD = /fish|prawn|shrimp/i;
const MEAT_BY_DEFAULT = new Set<FoodCategory>(['Karahi', 'BBQ', 'Fried Chicken', 'Biryani', 'Burger', 'Pizza', 'Chinese', 'Sandwich', 'Wrap', 'Curry']);
const VEG_MAIN = /veg|paneer|margherita|cheese pizza|cheese burst|cheese lover|daal|dal\b|chana|aloo|palak|saag|miso/i;
const VEG_DISH = /pasta|penne|fettuccine|alfredo|arrabbiata|daal|dal\b|palak|chana|aloo|paneer/i;

// Dishes that a kitchen normally cooks mild / medium / hot on request
const CUSTOMIZABLE = new Set<FoodCategory>(['Karahi', 'BBQ', 'Biryani', 'Burger', 'Pizza', 'Fried Chicken', 'Chinese', 'Sandwich', 'Wrap', 'Curry', 'Sides']);

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function build(restaurantId: string, restaurantName: string, raw: string, index: number): FoodItem {
  const [name, code, priceStr, servesStr, spiceStr, dietStr] = raw.split('|');
  const category = CAT[code];
  if (!category) throw new Error(`Unknown category ${code} in ${restaurantName}: ${raw}`);
  const pr = PROFILE[category];
  const k = 0.9 + (hash(name) % 21) / 100;
  let { cal, p, f, c, sugar } = { cal: pr.cal, p: pr.p, f: pr.f, c: pr.c, sugar: pr.sugar };
  if (/mutton|lamb|beef|chops/i.test(name)) { p += 2; f += 4; cal += 40; }
  if (category === 'Beverage') {
    if (/water|green tea|kahwa|jasmine|tea\b(?!.*chai)/i.test(name) && !/milk/i.test(name)) { cal = 5; c = 1; sugar = 0; }
    else if (/chai|coffee|cappuccino|latte|mocha|hot chocolate/i.test(name)) { cal = 140; c = 16; sugar = 14; p = 5; f = 5; }
    else if (/shake|krusher|falooda|lassi|juice|mint margarita|lemon|lime|margarita/i.test(name)) { cal = 220; c = 46; sugar = 40; p = 3; }
  }
  // Meat-based by default: a dish in these categories is NOT vegetarian unless its name clearly says so
  // (Veggie, Paneer, Margherita, Daal, Pasta ...). Being strict here keeps vegetarian filters trustworthy.
  const noMeatCategory = category === 'Beverage' || category === 'Dessert' || category === 'Salad' || category === 'Roti/Naan';
  const explicitMeat = NONVEG.test(name) && !VEG_MAIN.test(name);
  const impliedMeat = MEAT_BY_DEFAULT.has(category) && !VEG_MAIN.test(name) && !VEG_DISH.test(name);
  const nonVeg = noMeatCategory ? false : explicitMeat || impliedMeat;
  const vegetarian = !nonVeg;
  const dairy = DAIRY.test(name) && category !== 'Beverage' || /lassi|shake|latte|cappuccino|mocha|hot chocolate|krusher|milk/i.test(name);
  const vegan = vegetarian && !dairy && !(category === 'Breakfast' && /egg|anda|paratha|puri/i.test(name)) && !EGG.test(name) || (vegetarian && category === 'Roti/Naan' && /^roti|tandoori roti|makai|khameeri/i.test(name));
  const allergens: DietaryRestriction[] = [];
  if (dairy) allergens.push('Lactose intolerance');
  if (GLUTEN.test(name) || ['Burger', 'Pizza', 'Sandwich', 'Wrap', 'Roti/Naan'].includes(category)) allergens.push('Gluten avoidance');
  if (EGG.test(name) && category !== 'Beverage') allergens.push('Egg allergy');
  if (NUT.test(name)) allergens.push('Nut allergy');
  if (SEAFOOD.test(name)) allergens.push('Seafood allergy');
  const sodium = Math.round(pr.na * k);
  const calories = Math.round(cal * k);
  const protein = Math.round(p * k);
  const fat = Math.round(f * k);
  let tags: DietaryPreference[] = [];
  if (vegetarian) tags.push('Vegetarian');
  if (vegan) tags.push('Vegan');
  if (protein >= 25) tags.push('High Protein');
  if (fat <= 12) tags.push('Lower Fat');
  if (sugar <= 6) tags.push('Low Sugar');
  if (calories >= 280 && calories <= 650 && protein >= 15) tags.push('Balanced');
  const serves = Math.max(1, parseInt(servesStr, 10) || 1);
  // Optional explicit diet types written beside the dish: "...|Vegetarian/High Protein"
  if (dietStr && dietStr.trim()) {
    const listed = dietStr.split('/').map((x) => x.trim()).filter(Boolean) as DietaryPreference[];
    tags = Array.from(new Set(listed.includes('Vegan') && !listed.includes('Vegetarian') ? [...listed, 'Vegetarian' as DietaryPreference] : listed));
  }
  const spice: SpiceLevel = /spicy|hot|zinger|chilli|chili|peri|masala|karahi|tikka|arrabbiata|szechuan|kung pao|dynamite|jalapeno|namkeen/i.test(name) ? (/karahi|hot|chilli|chili|dynamite|szechuan/i.test(name) ? 'Spicy' : 'Medium') : pr.spice === 'Spicy' && category !== 'Karahi' ? 'Medium' : pr.spice;
  // Spice levels the dish can be served at (one or more). Explicit list beside the dish wins:
  //   "Name|Cat|Price|Serves|Medium/Spicy|Vegetarian/High Protein"
  let spiceLevels: SpiceLevel[];
  if (spiceStr && spiceStr.trim()) {
    spiceLevels = spiceStr.split('/').map((x) => x.trim()).filter((x): x is SpiceLevel => ['Mild', 'Medium', 'Spicy'].includes(x));
  } else if (CUSTOMIZABLE.has(category)) {
    spiceLevels = spice === 'Spicy' ? ['Medium', 'Spicy'] : spice === 'Medium' ? ['Mild', 'Medium'] : ['Mild'];
  } else {
    spiceLevels = [spice];
  }
  if (!spiceLevels.length) spiceLevels = [spice];
  return {
    id: `${restaurantId}-f${index + 1}`,
    restaurantId,
    name,
    description: `${name} from ${restaurantName}${serves > 1 ? ` (serves about ${serves})` : ''}.`,
    category,
    mealType: CATEGORY_TO_MEAL_TYPE[category],
    price: Math.round(parseFloat(priceStr)),
    ingredients: pr.ing,
    calories,
    protein,
    fat,
    carbs: Math.round(c * k),
    sugar: Math.round(sugar * k),
    sodium,
    spiceLevel: spiceLevels.includes(spice) ? spice : spiceLevels[0],
    spiceLevels,
    vegetarian: tags.includes('Vegetarian'),
    vegan: tags.includes('Vegan'),
    dietaryTags: tags,
    allergens,
    servingSize: serves > 1 ? `Serves ${serves}` : '1 person',
    servesPersons: serves,
    image: IMG[category],
    popular: false,
  };
}

function generateAllMenuItems(): FoodItem[] {
  const all: FoodItem[] = [];
  RESTAURANT_DEFS.forEach((def, ri) => {
    const r = restaurants[ri];
    const raws = [...def.i];
    // Every restaurant sells drinks; desi places sell bread. Add typical items if missing.
    const hasCode = (code: string) => raws.some((x) => x.split('|')[1] === code);
    if (!hasCode('Dr')) raws.push(`Soft Drink (345ml)|Dr|${100 + def.p * 25}|1`);
    if ((hasCode('K') || hasCode('Cu')) && !hasCode('N')) raws.push('Roti|N|45|1', 'Naan|N|80|1');
    const items = raws.map((raw, i) => build(r.id, r.name, raw, i));
    // mark the first 3 main dishes as popular
    let n = 0;
    for (const it of items) {
      if (!['Roti/Naan', 'Beverage', 'Salad', 'Dessert', 'Sides'].includes(it.category) && n < 3) { it.popular = true; n++; }
    }
    all.push(...items);
  });
  return all;
}

export const menuItems: FoodItem[] = generateAllMenuItems();

export function getMenuForRestaurant(restaurantId: string, items: FoodItem[] = menuItems): FoodItem[] {
  return items.filter((f) => f.restaurantId === restaurantId);
}
