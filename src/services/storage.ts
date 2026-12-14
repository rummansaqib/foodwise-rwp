import { FavoriteEntry, FoodItem, HistoryItem, Restaurant, UserProfile } from '../types';
import { restaurants as seedRestaurants } from '../data/restaurants';
import { menuItems as seedMenuItems } from '../data/menuItems';
import { seedHistory } from '../data/historySeed';
import { defaultUserProfile } from '../data/defaultProfile';

/**
 * STORAGE SERVICE
 * ---------------
 * FoodWise has no server and no database. Everything the app remembers is kept
 * in the browser's localStorage, and ALL access to it goes through this file
 * (no other file touches localStorage). The restaurant and menu data start from
 * the fixed dataset in src/data/ and can be edited by the administrator.
 */

/** Bump this text when the bundled restaurants/menus change, so browsers drop their old cached copy. */
export const CATALOG_VERSION = '2026-12-14-demo-v1';

const KEYS = {
  catalogVersion: 'foodwise_catalog_version',
  profile: 'foodwise_profile',
  history: 'foodwise_history',
  favorites: 'foodwise_favorites',
  restaurants: 'foodwise_restaurants',
  menuItems: 'foodwise_menu_items',
  recommendationLog: 'foodwise_recommendation_log',
} as const;

// When a newer bundled catalog ships, forget the cached restaurants/menus once
// (the user's profile, history and favorites are kept).
try {
  if (localStorage.getItem(KEYS.catalogVersion) !== CATALOG_VERSION) {
    localStorage.removeItem(KEYS.restaurants);
    localStorage.removeItem(KEYS.menuItems);
    localStorage.setItem(KEYS.catalogVersion, CATALOG_VERSION);
  }
} catch { /* storage unavailable (private mode) - the app still works, it just forgets on reload */ }

/** Read a JSON value; fall back to `fallback` if it is missing or broken. */
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Write a JSON value. */
function write<T>(key: string, value: T) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or unavailable */ }
}

// ---------- Health & diet profile of the demo user ----------
export const getUserProfile = (): UserProfile => read(KEYS.profile, defaultUserProfile);
export const saveUserProfile = (profile: UserProfile) => write(KEYS.profile, profile);

// ---------- Eating history (meals the user chose) ----------
export const getHistory = (): HistoryItem[] => read(KEYS.history, seedHistory);
export function addHistoryItem(item: HistoryItem) {
  write(KEYS.history, [item, ...getHistory()]); // newest first
}

// ---------- Favorites ----------
export const getFavorites = (): FavoriteEntry[] => read(KEYS.favorites, []);
const sameFavorite = (a: FavoriteEntry, b: FavoriteEntry) => a.restaurantId === b.restaurantId && a.foodId === b.foodId;
/** Adds the favorite if it is not there, removes it otherwise. Returns true when it was added. */
export function toggleFavorite(entry: FavoriteEntry): boolean {
  const current = getFavorites();
  const exists = current.some((f) => sameFavorite(f, entry));
  write(KEYS.favorites, exists ? current.filter((f) => !sameFavorite(f, entry)) : [...current, entry]);
  return !exists;
}

// ---------- Restaurants and menus (editable by the administrator) ----------
export const getRestaurants = (): Restaurant[] => read(KEYS.restaurants, seedRestaurants);
export const saveRestaurants = (list: Restaurant[]) => write(KEYS.restaurants, list);
export const getMenuItems = (): FoodItem[] => read(KEYS.menuItems, seedMenuItems);
export const saveMenuItems = (list: FoodItem[]) => write(KEYS.menuItems, list);

// ---------- Recommendation log (feeds the admin analytics pages) ----------
/** One row per Find Food search. */
export interface RecommendationLogEntry {
  date: string;            // ISO date-time of the search
  budget: number;
  persons: number;
  resultCount: number;     // how many restaurants were recommended (0 = nothing found)
  topScore: number;        // total score of the best result
  withinBudget: boolean;   // every shown meal stays within the budget
  dietCompatible: boolean; // the best result is not marked "incompatible"
}
export const getRecommendationLog = (): RecommendationLogEntry[] => read(KEYS.recommendationLog, []);
export function addRecommendationLog(entry: RecommendationLogEntry) {
  write(KEYS.recommendationLog, [...getRecommendationLog(), entry].slice(-500)); // keep the last 500
}

// ---------- Demo data management (admin > Data Management) ----------
export function resetDemoData() {
  write(KEYS.restaurants, seedRestaurants);
  write(KEYS.menuItems, seedMenuItems);
  write(KEYS.history, seedHistory);
  write(KEYS.favorites, []);
  write(KEYS.profile, defaultUserProfile);
  write(KEYS.recommendationLog, []);
}

/** Everything the app stores, as one JSON text (for the Export button). */
export function exportData(): string {
  return JSON.stringify({
    profile: getUserProfile(),
    history: getHistory(),
    favorites: getFavorites(),
    restaurants: getRestaurants(),
    menuItems: getMenuItems(),
    exportedAt: new Date().toISOString(),
  }, null, 2);
}

/** Loads a file produced by exportData(). */
export function importData(json: string): { success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(json);
    if (parsed.profile) write(KEYS.profile, parsed.profile);
    if (parsed.history) write(KEYS.history, parsed.history);
    if (parsed.favorites) write(KEYS.favorites, parsed.favorites);
    if (parsed.restaurants) write(KEYS.restaurants, parsed.restaurants);
    if (parsed.menuItems) write(KEYS.menuItems, parsed.menuItems);
    return { success: true };
  } catch {
    return { success: false, error: 'The selected file is not valid FoodWise export data.' };
  }
}
