import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { DemoRole, FavoriteEntry, FoodItem, HistoryItem, Restaurant, ToastMessage, UserProfile } from '../types';
import * as storage from '../services/storage';
import { RecommendationLogEntry } from '../services/storage';

/**
 * APP CONTEXT  (the shared "memory" of the whole app)
 * ---------------------------------------------------
 * React Context makes data available to every page without passing props
 * down by hand. Pages read it with the `useApp()` hook at the bottom of this file.
 *
 * What it holds:
 *   - role            : 'user' or 'admin'. There is NO login - the Navbar has a
 *                       button that simply switches this value (demo mode).
 *   - profile         : the demo user's health & diet settings
 *   - restaurants / menuItems : the fixed catalog (admin can edit it)
 *   - favorites, history      : what the user saved / ate
 *   - recommendationLog       : one row per Find Food search (admin analytics)
 *   - toasts          : the small pop-up messages ("Added to favorites")
 *
 * Every change is saved through services/storage.ts (browser localStorage).
 */

export type { FavoriteEntry };

interface AppContextValue {
  // ----- Demo mode switch (replaces login) -----
  role: DemoRole;
  isAdmin: boolean;                       // shortcut for role === 'admin'
  setRole: (r: DemoRole) => void;

  // ----- Health & diet profile -----
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile['diet']> & Partial<Pick<UserProfile, 'favoriteCuisines' | 'mealTypePreferences'>>) => void;

  // ----- Catalog (restaurants and their menus) -----
  restaurants: Restaurant[];
  menuItems: FoodItem[];
  refreshCatalog: () => void;             // re-read the catalog from storage
  saveRestaurant: (r: Restaurant) => void;        // add or update (admin)
  deleteRestaurantById: (id: string) => void;     // also deletes its menu (admin)
  saveMenuItem: (item: FoodItem) => void;         // add or update (admin)
  deleteMenuItemById: (id: string) => void;       // (admin)

  // ----- Favorites and history -----
  favorites: FavoriteEntry[];
  toggleFavorite: (entry: FavoriteEntry) => void;
  isFavorite: (entry: FavoriteEntry) => boolean;
  history: HistoryItem[];
  addHistoryItem: (item: HistoryItem) => void;    // called when the user chooses a meal

  // ----- Admin analytics -----
  recommendationLog: RecommendationLogEntry[];
  logRecommendation: (entry: RecommendationLogEntry) => void;

  // ----- Toast messages -----
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // ----- Demo data tools -----
  resetDemoData: () => void;
  exportData: () => string;
  importData: (json: string) => { success: boolean; error?: string };
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<DemoRole>('user');
  const [profile, setProfile] = useState<UserProfile>(storage.getUserProfile());
  const [restaurants, setRestaurants] = useState<Restaurant[]>(storage.getRestaurants());
  const [menuItems, setMenuItems] = useState<FoodItem[]>(storage.getMenuItems());
  const [favorites, setFavorites] = useState<FavoriteEntry[]>(storage.getFavorites());
  const [history, setHistory] = useState<HistoryItem[]>(storage.getHistory());
  const [recommendationLog, setRecommendationLog] = useState<RecommendationLogEntry[]>(storage.getRecommendationLog());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // ---------- Toasts ----------
  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `t${Date.now()}${Math.random()}`;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200); // disappear after 3.2 s
  }, []);
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  // ---------- Demo mode switch ----------
  const setRole = (r: DemoRole) => setRoleState(r);

  // ---------- Profile ----------
  const updateProfile: AppContextValue['updateProfile'] = (patch) => {
    const next: UserProfile = {
      ...profile,
      favoriteCuisines: patch.favoriteCuisines ?? profile.favoriteCuisines,
      mealTypePreferences: patch.mealTypePreferences ?? profile.mealTypePreferences,
      diet: {
        goal: (patch as any).goal ?? profile.diet.goal,
        dietaryPreference: (patch as any).dietaryPreference ?? profile.diet.dietaryPreference,
        restrictions: (patch as any).restrictions ?? profile.diet.restrictions,
        spicePreference: (patch as any).spicePreference ?? profile.diet.spicePreference,
      },
    };
    storage.saveUserProfile(next);
    setProfile(next);
    showToast('Profile updated.');
  };

  // ---------- Catalog (admin) ----------
  const refreshCatalog = () => {
    setRestaurants(storage.getRestaurants());
    setMenuItems(storage.getMenuItems());
  };

  const saveRestaurant = (r: Restaurant) => {
    const list = storage.getRestaurants();
    const exists = list.some((x) => x.id === r.id);
    const next = exists ? list.map((x) => (x.id === r.id ? r : x)) : [...list, r];
    storage.saveRestaurants(next);
    setRestaurants(next);
    showToast(exists ? 'Restaurant updated.' : 'Restaurant added.');
  };

  const deleteRestaurantById = (id: string) => {
    const next = storage.getRestaurants().filter((r) => r.id !== id);
    storage.saveRestaurants(next);
    setRestaurants(next);
    const nextMenu = storage.getMenuItems().filter((m) => m.restaurantId !== id); // its dishes go too
    storage.saveMenuItems(nextMenu);
    setMenuItems(nextMenu);
    showToast('Restaurant deleted.');
  };

  const saveMenuItem = (item: FoodItem) => {
    const list = storage.getMenuItems();
    const exists = list.some((x) => x.id === item.id);
    const next = exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
    storage.saveMenuItems(next);
    setMenuItems(next);
    showToast(exists ? 'Food item updated.' : 'Food item added.');
  };

  const deleteMenuItemById = (id: string) => {
    const next = storage.getMenuItems().filter((m) => m.id !== id);
    storage.saveMenuItems(next);
    setMenuItems(next);
    showToast('Food item deleted.');
  };

  // ---------- Favorites and history ----------
  const isFavorite = (entry: FavoriteEntry) =>
    favorites.some((f) => f.restaurantId === entry.restaurantId && f.foodId === entry.foodId);

  const toggleFavorite = (entry: FavoriteEntry) => {
    const added = storage.toggleFavorite(entry);
    setFavorites(storage.getFavorites());
    showToast(added ? 'Added to favorites' : 'Removed from favorites');
  };

  const addHistoryItem = (item: HistoryItem) => {
    storage.addHistoryItem(item);
    setHistory(storage.getHistory());
  };

  // ---------- Analytics log ----------
  const logRecommendation = (entry: RecommendationLogEntry) => {
    storage.addRecommendationLog(entry);
    setRecommendationLog(storage.getRecommendationLog());
  };

  // ---------- Demo data tools ----------
  const resetDemoData = () => {
    storage.resetDemoData();
    setRestaurants(storage.getRestaurants());
    setMenuItems(storage.getMenuItems());
    setHistory(storage.getHistory());
    setFavorites(storage.getFavorites());
    setProfile(storage.getUserProfile());
    setRecommendationLog(storage.getRecommendationLog());
    showToast('Demo data reset.');
  };

  const value = useMemo<AppContextValue>(() => ({
    role, isAdmin: role === 'admin', setRole,
    profile, updateProfile,
    restaurants, menuItems, refreshCatalog, saveRestaurant, deleteRestaurantById, saveMenuItem, deleteMenuItemById,
    favorites, toggleFavorite, isFavorite,
    history, addHistoryItem,
    recommendationLog, logRecommendation,
    toasts, showToast, dismissToast,
    resetDemoData,
    exportData: storage.exportData,
    importData: storage.importData,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [role, profile, restaurants, menuItems, favorites, history, recommendationLog, toasts]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** Hook used by every page: `const { restaurants, profile } = useApp();` */
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
