// Converts between the backend's snake_case JSON (numeric ids) and the frontend's camelCase types (string ids).
import { FoodItem, HistoryItem, Recommendation, Restaurant, Review } from '../types';

export const restaurantFromApi = (r: any): Restaurant => ({
  id: String(r.id), name: r.name, description: r.description || '', address: r.address || '', area: r.area,
  latitude: r.latitude, longitude: r.longitude, rating: r.rating, reviewCount: r.review_count ?? 0,
  priceLevel: r.price_level, cuisines: r.cuisines || [], mealTypes: r.meal_types || [], distance: r.distance_km,
  openingDate: r.opening_date, isOpen: r.is_open, image: r.image || '',
});

export const restaurantToApi = (r: Restaurant) => ({
  name: r.name, description: r.description, address: r.address, area: r.area, latitude: r.latitude,
  longitude: r.longitude, rating: r.rating, price_level: r.priceLevel, cuisines: r.cuisines,
  meal_types: r.mealTypes, distance_km: r.distance, opening_date: r.openingDate, is_open: r.isOpen, image: r.image,
});

export const menuFromApi = (m: any): FoodItem => ({
  id: String(m.id), restaurantId: String(m.restaurant_id), name: m.name, description: m.description || '',
  category: m.category, mealType: m.meal_type, price: m.price, ingredients: m.ingredients || [],
  calories: m.calories, protein: m.protein, fat: m.fat, carbs: m.carbs, sugar: m.sugar, sodium: m.sodium,
  spiceLevel: m.spice_level, spiceLevels: (m.spice_levels && m.spice_levels.length ? m.spice_levels : [m.spice_level || 'Mild']), vegetarian: m.vegetarian, vegan: m.vegan, dietaryTags: m.dietary_tags || [],
  allergens: m.allergens || [], servingSize: m.serving_size, servesPersons: m.serves_persons,
  image: m.image || '', popular: !!m.popular,
});

export const menuToApi = (m: FoodItem) => ({
  restaurant_id: Number(m.restaurantId), name: m.name, description: m.description, category: m.category,
  meal_type: m.mealType, price: m.price, ingredients: m.ingredients, calories: m.calories, protein: m.protein,
  fat: m.fat, carbs: m.carbs, sugar: m.sugar, sodium: m.sodium, spice_level: m.spiceLevel, spice_levels: m.spiceLevels,
  vegetarian: m.vegetarian, vegan: m.vegan, dietary_tags: m.dietaryTags, allergens: m.allergens,
  serving_size: m.servingSize, serves_persons: m.servesPersons, image: m.image, popular: !!m.popular,
});

export const reviewFromApi = (r: any): Review => ({
  id: String(r.id), restaurantId: String(r.restaurant_id), userId: String(r.user_id), userName: r.user_name || 'Guest',
  rating: r.rating, comment: r.comment, foodQuality: r.food_quality, service: r.service, portion: r.portion,
  price: r.price, cleanliness: r.cleanliness, date: String(r.created_at).slice(0, 10), status: r.status,
});

export const reviewToApi = (r: Review) => ({
  restaurant_id: Number(r.restaurantId), rating: r.rating, comment: r.comment, food_quality: r.foodQuality,
  service: r.service, portion: r.portion, price: r.price, cleanliness: r.cleanliness,
});

export const historyFromApi = (h: any): HistoryItem => ({
  id: String(h.id), restaurantId: String(h.restaurant_id), restaurantName: h.restaurant_name,
  foodId: String(h.food_id), foodName: h.food_name, cuisine: h.cuisine, date: h.created_at,
  rating: h.rating ?? undefined, cost: h.cost,
});

export const recommendationFromApi = (x: any): Recommendation => ({
  restaurant: restaurantFromApi(x.restaurant),
  food: menuFromApi(x.food),
  meal: x.meal ? {
    items: x.meal.items.map((l: any) => ({
      food: menuFromApi(l.food ?? { id: l.food_id, restaurant_id: x.restaurant.id, name: l.name, price: l.unit_price,
        description: '', category: l.category || 'Curry', meal_type: 'Traditional', ingredients: [], calories: 0, protein: 0, fat: 0,
        carbs: 0, sugar: 0, sodium: 0, spice_level: 'Mild', spice_levels: ['Mild'], vegetarian: false, vegan: false, serving_size: '', serves_persons: l.serves_each || 1 }),
      quantity: l.quantity, lineTotal: l.line_total, role: l.role, servings: l.serves_total,
    })),
    total: x.meal.total, remainingBudget: x.meal.remaining_budget, budgetUsedPercent: x.meal.budget_used_percent,
    perPerson: x.meal.per_person, caloriesPerPerson: x.meal.calories_per_person || undefined,
  } : null,
  score: x.score,
  explanation: x.explanation || [],
  negativeReasons: x.negative_reasons || [],
  tags: x.tags || [],
});
