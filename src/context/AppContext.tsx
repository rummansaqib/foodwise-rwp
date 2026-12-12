import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DemoRole, FavoriteEntry as FavEntry, FoodItem, HistoryItem, Restaurant, Review, ToastMessage, UserProfile,
} from '../types';
import * as storage from '../services/storageService';
import { checkBackend, api } from '../services/apiClient';
import {
  restaurantFromApi, restaurantToApi, menuFromApi, menuToApi, reviewFromApi, reviewToApi, historyFromApi,
} from '../services/mappers';

export type FavoriteEntry = FavEntry;

interface AuthUser {
  id: number | string;
  local?: boolean; // browser-only account (no backend)
  name: string;
  email: string;
  isAdmin: boolean;
}

interface AppContextValue {
  // Prototype Demo Mode (User / Admin) — no login required, per project scope
  role: DemoRole;
  setRole: (r: DemoRole) => void;

  // Real account (only meaningful when a backend is connected)
  backendAvailable: boolean;
  authUser: AuthUser | null;
  /** id used to tag the current person's reviews */
  currentUserId: string;
  /** Reviews written by the current person: the only reviews users can see. */
  myReviews: Review[];
  isConnected: boolean; // backendAvailable && authUser !== null
  isAdmin: boolean; // connected AND the account has the admin flag
  reloadFromServer: () => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;

  // Data (backed by backend when connected, else localStorage)
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile['diet']> & Partial<Pick<UserProfile, 'favoriteCuisines' | 'mealTypePreferences'>>) => void;

  restaurants: Restaurant[];
  menuItems: FoodItem[];
  refreshCatalog: () => void;
  saveRestaurant: (r: Restaurant) => void;
  deleteRestaurantById: (id: string) => void;
  saveMenuItem: (item: FoodItem) => void;
  deleteMenuItemById: (id: string) => void;

  favorites: FavoriteEntry[];
  toggleFavorite: (entry: FavoriteEntry) => void;
  isFavorite: (entry: FavoriteEntry) => boolean;

  history: HistoryItem[];
  addHistoryItem: (item: HistoryItem) => void;

  reviews: Review[];
  addReview: (review: Review) => void;
  updateReviewStatus: (id: string, status: Review['status']) => void;
  deleteReview: (id: string) => void;

  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  resetDemoData: () => void;
  exportData: () => string;
  importData: (json: string) => { success: boolean; error?: string };
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<DemoRole>('user');
  const [backendAvailable, setBackendAvailable] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const acc = storage.getLocalAccount(storage.getSessionId());
    return acc ? { id: acc.id, name: acc.name, email: acc.email, isAdmin: false, local: true } : null;
  });

  const [profile, setProfile] = useState<UserProfile>(storage.getUserProfile());
  const [restaurants, setRestaurants] = useState<Restaurant[]>(storage.getRestaurants());
  const [menuItems, setMenuItems] = useState<FoodItem[]>(storage.getMenuItems());
  const [favorites, setFavorites] = useState<FavoriteEntry[]>(storage.getFavorites());
  const [history, setHistory] = useState<HistoryItem[]>(storage.getHistory());
  const [reviews, setReviews] = useState<Review[]>(storage.getReviews());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    checkBackend().then(async (available) => {
      setBackendAvailable(available);
      if (available && storage.getToken()) {
        try {
          const me = await api.me();
          setAuthUser({ id: me.id, name: me.name, email: me.email, isAdmin: !!me.is_admin });
          applyBackendProfile(me);
        } catch {
          storage.clearToken();
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyBackendProfile(me: any) {
    setProfile((prev) => ({
      ...prev,
      id: String(me.id),
      name: me.name,
      email: me.email,
      location: me.location,
      favoriteCuisines: me.favorite_cuisines || [],
      mealTypePreferences: me.meal_type_preferences || [],
      diet: {
        goal: me.goal,
        dietaryPreference: me.dietary_preference,
        restrictions: me.restrictions || [],
        spicePreference: me.spice_preference,
      },
    }));
  }

  const isConnected = backendAvailable && authUser !== null && !authUser.local;
  const isAdmin = isConnected && !!authUser?.isAdmin;

  // Connected mode: the database is the source of truth. Load catalog, history and favorites from the API.
  const reloadFromServer = useCallback(async () => {
    try {
      const [cat, hist, favs] = await Promise.all([api.catalog(), api.getHistory(), api.getFavorites()]);
      setRestaurants(cat.restaurants.map(restaurantFromApi));
      setMenuItems(cat.menu_items.map(menuFromApi));
      // Reviews are private: normal users receive only their own; an administrator may moderate all.
      const [mine, all] = await Promise.all([api.myReviews().catch(() => []), api.adminReviews().catch(() => [])]);
      setReviews((all.length ? all : mine).map(reviewFromApi));
      setHistory(hist.map(historyFromApi));
      setFavorites(favs.map((f: any) => ({
        restaurantId: f.restaurant_id ? String(f.restaurant_id) : undefined,
        foodId: f.food_id ? String(f.food_id) : undefined,
      })));
    } catch {
      showToastRef.current?.('Could not load data from the server.', 'error');
    }
  }, []);

  useEffect(() => {
    if (isConnected) reloadFromServer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected]);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `t${Date.now()}${Math.random()}`;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const showToastRef = React.useRef<typeof showToast>();
  showToastRef.current = showToast;
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const setRole = (r: DemoRole) => {
    if (r === 'admin' && isConnected && !authUser?.isAdmin) {
      showToast('This account is not an administrator. Log in as admin@foodwise.pk for the real admin panel.', 'error');
      return;
    }
    setRoleState(r);
  };

  const enterLocalAccount = (account: storage.LocalAccount, message: string) => {
    storage.setSession(account.id);
    setAuthUser({ id: account.id, name: account.name, email: account.email, isAdmin: false, local: true });
    setProfile(storage.getUserProfile());
    setHistory(storage.getHistory());
    setFavorites(storage.getFavorites());
    setRoleState('user');
    showToast(message);
  };

  const signup = async (name: string, email: string, password: string) => {
    if (!backendAvailable) {
      // No server (e.g. the shared GitHub Pages link): keep a private account in this browser.
      const res = await storage.localSignup(name, email, password);
      if (!res.ok) return { ok: false, error: res.error };
      enterLocalAccount(res.account, `Welcome, ${res.account.name}! Your account is ready.`);
      return { ok: true };
    }
    try {
      const res = await api.signup(name, email, password);
      storage.setSession(null);
      storage.saveToken(res.access_token);
      setAuthUser({ id: res.user.id, name: res.user.name, email: res.user.email, isAdmin: !!res.user.is_admin });
      applyBackendProfile(res.user);
      showToast(`Welcome, ${res.user.name}!`);
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e.message || 'Signup failed.' };
    }
  };

  const login = async (email: string, password: string) => {
    if (!backendAvailable) {
      const res = await storage.localLogin(email, password);
      if (!res.ok) return { ok: false, error: res.error };
      enterLocalAccount(res.account, `Welcome back, ${res.account.name}!`);
      return { ok: true };
    }
    try {
      const res = await api.login(email, password);
      storage.setSession(null);
      storage.saveToken(res.access_token);
      setAuthUser({ id: res.user.id, name: res.user.name, email: res.user.email, isAdmin: !!res.user.is_admin });
      applyBackendProfile(res.user);
      showToast(`Welcome back, ${res.user.name}!`);
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e.message || 'Login failed.' };
    }
  };

  const logout = () => {
    storage.clearToken();
    storage.setSession(null);
    setAuthUser(null);
    setRoleState('user');
    setProfile(storage.getUserProfile());
    setRestaurants(storage.getRestaurants());
    setMenuItems(storage.getMenuItems());
    setReviews(storage.getReviews());
    setHistory(storage.getHistory());
    setFavorites(storage.getFavorites());
    showToast('Logged out.', 'info');
  };

  const updateProfile: AppContextValue['updateProfile'] = (patch) => {
    setProfile((prev) => {
      const next: UserProfile = {
        ...prev,
        favoriteCuisines: patch.favoriteCuisines ?? prev.favoriteCuisines,
        mealTypePreferences: patch.mealTypePreferences ?? prev.mealTypePreferences,
        diet: {
          goal: (patch as any).goal ?? prev.diet.goal,
          dietaryPreference: (patch as any).dietaryPreference ?? prev.diet.dietaryPreference,
          restrictions: (patch as any).restrictions ?? prev.diet.restrictions,
          spicePreference: (patch as any).spicePreference ?? prev.diet.spicePreference,
        },
      };
      if (!isConnected) storage.saveUserProfile(next);
      else {
        api.updateProfile({
          goal: next.diet.goal,
          dietary_preference: next.diet.dietaryPreference,
          spice_preference: next.diet.spicePreference,
          restrictions: next.diet.restrictions,
          favorite_cuisines: next.favoriteCuisines,
          meal_type_preferences: next.mealTypePreferences,
        }).catch(() => showToast('Could not sync profile to server.', 'error'));
      }
      return next;
    });
    showToast('Profile updated.');
  };

  const refreshCatalog = useCallback(() => {
    if (isConnected) { reloadFromServer(); return; }
    setRestaurants(storage.getRestaurants());
    setMenuItems(storage.getMenuItems());
  }, [isConnected, reloadFromServer]);

  const serverCall = (p: Promise<unknown>, okMsg: string) =>
    p.then(() => { showToast(okMsg); return reloadFromServer(); })
      .catch((e: Error) => showToast(e.message || 'Server request failed.', 'error'));

  const saveRestaurant = (r: Restaurant) => {
    if (isAdmin) {
      const exists = restaurants.some((x) => x.id === r.id);
      return void serverCall(exists ? api.updateRestaurant(r.id, restaurantToApi(r)) : api.createRestaurant(restaurantToApi(r)),
        exists ? 'Restaurant updated.' : 'Restaurant added.');
    }
    const list = storage.getRestaurants();
    const exists = list.some((x) => x.id === r.id);
    const next = exists ? list.map((x) => (x.id === r.id ? r : x)) : [...list, r];
    storage.saveRestaurants(next);
    setRestaurants(next);
    showToast(exists ? 'Restaurant updated.' : 'Restaurant added.');
  };

  const deleteRestaurantById = (id: string) => {
    if (isAdmin) return void serverCall(api.deleteRestaurant(id), 'Restaurant deleted.');
    const next = storage.getRestaurants().filter((r) => r.id !== id);
    storage.saveRestaurants(next);
    setRestaurants(next);
    const nextMenu = storage.getMenuItems().filter((m) => m.restaurantId !== id);
    storage.saveMenuItems(nextMenu);
    setMenuItems(nextMenu);
    showToast('Restaurant deleted.');
  };

  const saveMenuItem = (item: FoodItem) => {
    if (isAdmin) {
      const exists = menuItems.some((x) => x.id === item.id);
      return void serverCall(exists ? api.updateMenuItem(item.id, menuToApi(item)) : api.createMenuItem(menuToApi(item)),
        exists ? 'Food item updated.' : 'Food item added.');
    }
    const list = storage.getMenuItems();
    const exists = list.some((x) => x.id === item.id);
    const next = exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
    storage.saveMenuItems(next);
    setMenuItems(next);
    showToast(exists ? 'Food item updated.' : 'Food item added.');
  };

  const deleteMenuItemById = (id: string) => {
    if (isAdmin) return void serverCall(api.deleteMenuItem(id), 'Food item deleted.');
    const next = storage.getMenuItems().filter((m) => m.id !== id);
    storage.saveMenuItems(next);
    setMenuItems(next);
    showToast('Food item deleted.');
  };

  const isFavorite = (entry: FavoriteEntry) =>
    favorites.some((f) => f.restaurantId === entry.restaurantId && f.foodId === entry.foodId);

  const toggleFavoriteFn = (entry: FavoriteEntry) => {
    if (isConnected) {
      api.toggleFavorite({ restaurant_id: entry.restaurantId ? Number(entry.restaurantId) : null, food_id: entry.foodId ? Number(entry.foodId) : null })
        .then((res) => {
          setFavorites((prev) => (res.favorited ? [...prev, entry] : prev.filter((f) => !(f.restaurantId === entry.restaurantId && f.foodId === entry.foodId))));
          showToast(res.favorited ? 'Added to favorites' : 'Removed from favorites');
        })
        .catch(() => showToast('Could not update favorites on server.', 'error'));
      return;
    }
    const added = storage.toggleFavorite(entry);
    setFavorites(storage.getFavorites());
    showToast(added ? 'Added to favorites' : 'Removed from favorites');
  };

  const addHistoryItemFn = (item: HistoryItem) => {
    if (isConnected) {
      api.addHistory({ restaurant_id: Number(item.restaurantId), food_id: Number(item.foodId), cost: item.cost, rating: item.rating })
        .then((row) => setHistory((prev) => [historyFromApi(row), ...prev]))
        .catch(() => showToast('Could not sync history to server.', 'error'));
      return;
    }
    storage.addHistoryItem(item);
    setHistory(storage.getHistory());
  };

  const addReviewFn = (review: Review) => {
    if (isConnected) {
      return void serverCall(api.createReview(reviewToApi(review)), 'Review submitted.');
    }
    storage.addReview(review);
    setReviews(storage.getReviews());
    showToast('Review submitted.');
  };
  const updateReviewStatusFn = (id: string, status: Review['status']) => {
    if (isAdmin) {
      return void api.setReviewStatus(id, status)
        .then(() => setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r))))
        .catch((e: Error) => showToast(e.message, 'error'));
    }
    storage.updateReviewStatus(id, status);
    setReviews(storage.getReviews());
  };
  const deleteReviewFn = (id: string) => {
    if (isAdmin) return void api.deleteReviewAdmin(id)
      .then(() => { setReviews((prev) => prev.filter((r) => r.id !== id)); showToast('Review deleted.'); })
      .catch((e: Error) => showToast(e.message, 'error'));
    storage.deleteReview(id);
    setReviews(storage.getReviews());
    showToast('Review deleted.');
  };

  const resetDemoDataFn = () => {
    storage.resetDemoData();
    if (isConnected) {
      reloadFromServer();
      showToast('Local demo copy reset. The database was not changed.', 'info');
      return;
    }
    setRestaurants(storage.getRestaurants());
    setMenuItems(storage.getMenuItems());
    setReviews(storage.getReviews());
    setHistory(storage.getHistory());
    setFavorites(storage.getFavorites());
    setProfile(storage.getUserProfile());
    showToast('Demo data reset.');
  };

  const currentUserId = authUser ? String(authUser.id) : profile.id;
  const myReviews = useMemo(() => reviews.filter((r) => r.userId === currentUserId), [reviews, currentUserId]);

  const value = useMemo<AppContextValue>(() => ({
    role, setRole, currentUserId, myReviews,
    backendAvailable, authUser, isConnected, isAdmin, reloadFromServer, signup, login, logout,
    profile, updateProfile,
    restaurants, menuItems, refreshCatalog, saveRestaurant, deleteRestaurantById, saveMenuItem, deleteMenuItemById,
    favorites, toggleFavorite: toggleFavoriteFn, isFavorite,
    history, addHistoryItem: addHistoryItemFn,
    reviews, addReview: addReviewFn, updateReviewStatus: updateReviewStatusFn, deleteReview: deleteReviewFn,
    toasts, showToast, dismissToast,
    resetDemoData: resetDemoDataFn,
    exportData: storage.exportData,
    importData: storage.importData,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [role, currentUserId, myReviews, backendAvailable, authUser, isConnected, isAdmin, profile, restaurants, menuItems, favorites, history, reviews, toasts]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
