import {
  FoodItem, HistoryItem, Restaurant, Review, UserProfile, FavoriteEntry,
} from '../types';
import { restaurants as seedRestaurants } from '../data/restaurants';
import { menuItems as seedMenuItems } from '../data/menuItems';
import { seedReviews } from '../data/reviews';
import { seedHistory } from '../data/historySeed';
import { defaultUserProfile } from '../data/users';

/**
 * Centralized localStorage access. Nothing else in the app should call
 * localStorage directly -- this keeps persistence logic in one place and
 * makes it trivial to swap for real backend calls (see services/apiClient.ts)
 * when a backend is reachable.
 */
/** Bump when the bundled catalog (restaurants / menus) changes so browsers drop their stale cached copy. */
export const CATALOG_VERSION = '2026-12-12-diet-spice-v2';

const KEYS = {
  catalogVersion: 'foodwise_catalog_version',
  accounts: 'foodwise_local_accounts',
  session: 'foodwise_local_session',
  profile: 'foodwise_user_profile',
  history: 'foodwise_history',
  favorites: 'foodwise_favorites',
  reviews: 'foodwise_reviews',
  restaurants: 'foodwise_restaurants',
  menuItems: 'foodwise_menu_items',
  token: 'foodwise_token',
} as const;

// Reset the cached catalog once when a newer one ships (user accounts, reviews, history are kept)
try {
  if (localStorage.getItem(KEYS.catalogVersion) !== CATALOG_VERSION) {
    localStorage.removeItem(KEYS.restaurants);
    localStorage.removeItem(KEYS.menuItems);
    localStorage.setItem(KEYS.catalogVersion, CATALOG_VERSION);
  }
} catch { /* storage unavailable */ }

// ---------- Browser-only accounts (used when no backend is reachable, e.g. GitHub Pages) ----------
export interface LocalAccount { id: string; name: string; email: string; salt: string; hash: string; createdAt: string }

export function getSessionId(): string | null {
  try { return localStorage.getItem(KEYS.session); } catch { return null; }
}
/** Per-account data (profile, history, favorites) is stored under a key suffixed with the account id. */
const scoped = (key: string) => { const id = getSessionId(); return id ? `${key}:${id}` : key; };

function toHex(buf: ArrayBuffer) { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(''); }
async function derive(password: string, salt: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
    return toHex(bits);
  }
  let h = 5381; const x = salt + password;
  for (let i = 0; i < x.length; i++) h = ((h << 5) + h + x.charCodeAt(i)) >>> 0;
  return String(h);
}
export function getAccounts(): LocalAccount[] { return read<LocalAccount[]>(KEYS.accounts, []); }
export function getLocalAccount(id: string | null): LocalAccount | null {
  return id ? getAccounts().find((a) => a.id === id) ?? null : null;
}
export async function localSignup(name: string, email: string, password: string): Promise<{ ok: true; account: LocalAccount } | { ok: false; error: string }> {
  const mail = email.trim().toLowerCase();
  if (getAccounts().some((a) => a.email === mail)) return { ok: false, error: 'An account with this email already exists on this device. Please log in instead.' };
  const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const account: LocalAccount = {
    id: `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(), email: mail, salt, hash: await derive(password, salt), createdAt: new Date().toISOString(),
  };
  write(KEYS.accounts, [...getAccounts(), account]);
  return { ok: true, account };
}
export async function localLogin(email: string, password: string): Promise<{ ok: true; account: LocalAccount } | { ok: false; error: string }> {
  const acc = getAccounts().find((a) => a.email === email.trim().toLowerCase());
  if (!acc) return { ok: false, error: 'No account with this email was found on this device. Please sign up first.' };
  if ((await derive(password, acc.salt)) !== acc.hash) return { ok: false, error: 'Wrong password. Please try again.' };
  return { ok: true, account: acc };
}
export function setSession(id: string | null) {
  try { if (id) localStorage.setItem(KEYS.session, id); else localStorage.removeItem(KEYS.session); } catch { /* ignore */ }
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- Profile ----------
export function getUserProfile(): UserProfile {
  const acc = getLocalAccount(getSessionId());
  if (!acc) return read(KEYS.profile, defaultUserProfile);
  return read(scoped(KEYS.profile), {
    ...defaultUserProfile, id: acc.id, name: acc.name, email: acc.email,
    favoriteCuisines: [], mealTypePreferences: [],
    diet: { goal: 'General Healthy Eating', dietaryPreference: 'No Preference', restrictions: [], spicePreference: 'No Preference' },
    joinedDate: acc.createdAt.slice(0, 10),
  } as UserProfile);
}
export function saveUserProfile(profile: UserProfile) {
  write(scoped(KEYS.profile), profile);
}

// ---------- History ----------
export function getHistory(): HistoryItem[] {
  return read(scoped(KEYS.history), getSessionId() ? [] : seedHistory);
}
export function addHistoryItem(item: HistoryItem) {
  const current = getHistory();
  write(scoped(KEYS.history), [item, ...current]);
}

// ---------- Favorites ----------
export function getFavorites(): FavoriteEntry[] {
  return read(scoped(KEYS.favorites), []);
}
export function toggleFavorite(entry: FavoriteEntry) {
  const current = getFavorites();
  const exists = current.some((f) => f.restaurantId === entry.restaurantId && f.foodId === entry.foodId);
  const next = exists
    ? current.filter((f) => !(f.restaurantId === entry.restaurantId && f.foodId === entry.foodId))
    : [...current, entry];
  write(scoped(KEYS.favorites), next);
  return !exists;
}

// ---------- Reviews ----------
export function getReviews(): Review[] {
  return read(KEYS.reviews, seedReviews);
}
export function addReview(review: Review) {
  const current = getReviews();
  write(KEYS.reviews, [review, ...current]);
}
export function updateReviewStatus(id: string, status: Review['status']) {
  const current = getReviews();
  write(KEYS.reviews, current.map((r) => (r.id === id ? { ...r, status } : r)));
}
export function deleteReview(id: string) {
  write(KEYS.reviews, getReviews().filter((r) => r.id !== id));
}

// ---------- Restaurants / Menu (admin-editable demo dataset) ----------
export function getRestaurants(): Restaurant[] {
  return read(KEYS.restaurants, seedRestaurants);
}
export function saveRestaurants(list: Restaurant[]) {
  write(KEYS.restaurants, list);
}
export function getMenuItems(): FoodItem[] {
  return read(KEYS.menuItems, seedMenuItems);
}
export function saveMenuItems(list: FoodItem[]) {
  write(KEYS.menuItems, list);
}

// ---------- Auth token (used when a backend is connected) ----------
export function getToken(): string | null {
  return localStorage.getItem(KEYS.token);
}
export function saveToken(token: string) {
  localStorage.setItem(KEYS.token, token);
}
export function clearToken() {
  localStorage.removeItem(KEYS.token);
}

// ---------- Demo data management ----------
export function resetDemoData() {
  write(KEYS.restaurants, seedRestaurants);
  write(KEYS.menuItems, seedMenuItems);
  write(KEYS.reviews, seedReviews);
  write(scoped(KEYS.history), seedHistory);
  write(scoped(KEYS.favorites), []);
  write(scoped(KEYS.profile), defaultUserProfile);
}

export function exportData(): string {
  return JSON.stringify({
    profile: getUserProfile(),
    history: getHistory(),
    favorites: getFavorites(),
    reviews: getReviews(),
    restaurants: getRestaurants(),
    menuItems: getMenuItems(),
    exportedAt: new Date().toISOString(),
  }, null, 2);
}

export function importData(json: string): { success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(json);
    if (parsed.profile) write(scoped(KEYS.profile), parsed.profile);
    if (parsed.history) write(scoped(KEYS.history), parsed.history);
    if (parsed.favorites) write(scoped(KEYS.favorites), parsed.favorites);
    if (parsed.reviews) write(KEYS.reviews, parsed.reviews);
    if (parsed.restaurants) write(KEYS.restaurants, parsed.restaurants);
    if (parsed.menuItems) write(KEYS.menuItems, parsed.menuItems);
    return { success: true };
  } catch (e) {
    return { success: false, error: 'The selected file is not valid FoodWise export data.' };
  }
}
