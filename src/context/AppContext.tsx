import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ViewMode, FavoriteEntry as FavEntry, FoodItem, HistoryItem, Restaurant, Review, ToastMessage, UserProfile,
} from '../types';
import * as storage from '../services/storageService';
import { UserLocation, DEFAULT_LOCATION, withDistanceFrom } from '../utils/geo';
import { checkBackend, api } from '../services/apiClient';
import {
  restaurantFromApi, restaurantToApi, menuFromApi, menuToApi, reviewFromApi, reviewToApi, historyFromApi,
} from '../services/mappers';

export type FavoriteEntry = FavEntry;

/** The signed-in account. `null` in the context means the visitor is a GUEST. */
interface AuthUser {
  id: number | string;
  name: string;
  email: string;
  isAdmin: boolean;
}

interface AppContextValue {
  // ----- Who is using the app: Guest, User or Admin -----
  /** 'user' = the normal pages, 'admin' = the administrator panel (only an admin account can enter it). */
  role: ViewMode;
  setRole: (r: ViewMode) => void;
  backendAvailable: boolean;          // is the FastAPI server reachable?
  authUser: AuthUser | null;          // null = guest
  isGuest: boolean;                   // not signed in
  ready: boolean;                     // startup check (server + saved login) has finished
  isConnected: boolean;               // signed in AND the server is reachable
  isAdmin: boolean;                   // signed in with an administrator account
  reloadFromServer: () => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; isAdmin?: boolean }>;
  logout: () => void;

  // Data (backed by backend when connected, else localStorage)
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile['diet']> & Partial<Pick<UserProfile, 'favoriteCuisines' | 'mealTypePreferences'>>) => void;

  restaurants: Restaurant[];          // `distance` is measured from userLocation
  userLocation: UserLocation;         // where the user says they are (area or GPS)
  setUserLocation: (l: UserLocation) => void;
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

  /** Reviews: public per restaurant (loaded on demand); `reviews` below is the admin moderation list. */
  loadRestaurantReviews: (restaurantId: string) => Promise<Review[]>;
  submitReview: (review: Review) => Promise<boolean>;
  deleteOwnReview: (id: string) => Promise<void>;
  reviews: Review[];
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
  const [role, setRoleState] = useState<ViewMode>('user');
  const [backendAvailable, setBackendAvailable] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null); // null = guest

  const [profile, setProfile] = useState<UserProfile>(storage.getUserProfile());
  const [rawRestaurants, setRestaurants] = useState<Restaurant[]>(storage.getRestaurants());
  const [userLocation, setUserLocationState] = useState<UserLocation>(() => {
    try { const s = localStorage.getItem('foodwise.location'); if (s) return JSON.parse(s) as UserLocation; } catch { /* ignore */ }
    return DEFAULT_LOCATION;
  });
  const setUserLocation = useCallback((l: UserLocation) => {
    setUserLocationState(l);
    try { localStorage.setItem('foodwise.location', JSON.stringify(l)); } catch { /* ignore */ }
  }, []);
  const restaurants = useMemo(() => withDistanceFrom(rawRestaurants, userLocation), [rawRestaurants, userLocation]);
  const [menuItems, setMenuItems] = useState<FoodItem[]>(storage.getMenuItems());
  const [favorites, setFavorites] = useState<FavoriteEntry[]>(storage.getFavorites());
  const [history, setHistory] = useState<HistoryItem[]>(storage.getHistory());
  const [reviews, setReviews] = useState<Review[]>([]); // admin moderation list
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [ready, setReady] = useState(!storage.getToken()); // no saved login = nothing to wait for

  useEffect(() => {
    checkBackend().then(async (available) => {
      setBackendAvailable(available);
      if (!available) { setReady(true); return; }           // no server: stay a guest with the bundled demo data
      loadPublicCatalog();               // restaurants + current ratings are public (guests too)
      if (storage.getToken()) {          // a saved token = restore the signed-in session
        try {
          const me = await api.me();
          setAuthUser({ id: me.id, name: me.name, email: me.email, isAdmin: !!me.is_admin });
          applyBackendProfile(me);
          if (me.is_admin) setRoleState('admin');
        } catch {
          storage.clearToken();
        }
      }
      setReady(true);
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

  const isGuest = authUser === null;
  const isConnected = backendAvailable && authUser !== null;
  const isAdmin = isConnected && !!authUser?.isAdmin;

  /** Restaurants and menus come from the database for everybody, so ratings are always current. */
  const loadPublicCatalog = useCallback(async () => {
    try {
      const cat = await api.catalog();
      setRestaurants(cat.restaurants.map(restaurantFromApi));
      setMenuItems(cat.menu_items.map(menuFromApi));
    } catch { /* keep the bundled data */ }
  }, []);

  // Connected mode: the database is the source of truth. Load catalog, history and favorites from the API.
  const reloadFromServer = useCallback(async () => {
    try {
      const [cat, hist, favs] = await Promise.all([api.catalog(), api.getHistory(), api.getFavorites()]);
      setRestaurants(cat.restaurants.map(restaurantFromApi));
      setMenuItems(cat.menu_items.map(menuFromApi));
      // An administrator also loads every review for moderation.
      if (authRef.current?.isAdmin) setReviews((await api.adminReviews().catch(() => [])).map(reviewFromApi));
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
  const authRef = React.useRef<AuthUser | null>(null);
  authRef.current = authUser;
  const showToastRef = React.useRef<typeof showToast>();
  showToastRef.current = showToast;
  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  /** Only an administrator account may open the admin panel; everybody can return to the normal pages. */
  const setRole = (r: ViewMode) => {
    if (r === 'admin' && !authUser?.isAdmin) {
      showToast('Administrator login required.', 'error');
      return;
    }
    setRoleState(r);
  };

  const enterSession = (res: { access_token: string; user: any }, welcome: string) => {
    storage.saveToken(res.access_token);
    setAuthUser({ id: res.user.id, name: res.user.name, email: res.user.email, isAdmin: !!res.user.is_admin });
    applyBackendProfile(res.user);
    setRoleState(res.user.is_admin ? 'admin' : 'user'); // an admin lands on the admin panel
    showToast(welcome);
  };

  const signup = async (name: string, email: string, password: string) => {
    if (!backendAvailable) return { ok: false, error: 'The FoodWise server is not running, so accounts are unavailable. You can continue as a guest.' };
    try {
      const res = await api.signup(name, email, password);
      enterSession(res, `Welcome, ${res.user.name}! Your account is ready.`);
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e.message || 'Signup failed.' };
    }
  };

  const login = async (email: string, password: string) => {
    if (!backendAvailable) return { ok: false, error: 'The FoodWise server is not running, so login is unavailable. You can continue as a guest.' };
    try {
      const res = await api.login(email, password);
      enterSession(res, `Welcome back, ${res.user.name}!`);
      return { ok: true, isAdmin: !!res.user.is_admin };
    } catch (e: any) {
      return { ok: false, error: e.message || 'Login failed.' };
    }
  };

  const logout = () => {
    storage.clearToken();
    setAuthUser(null);
    setRoleState('user');
    setReviews([]);
    setProfile(storage.getUserProfile());
    if (backendAvailable) loadPublicCatalog(); else { setRestaurants(storage.getRestaurants()); setMenuItems(storage.getMenuItems()); }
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
    if (backendAvailable) { loadPublicCatalog(); return; }
    setRestaurants(storage.getRestaurants());
    setMenuItems(storage.getMenuItems());
  }, [isConnected, backendAvailable, reloadFromServer, loadPublicCatalog]);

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

  /** Public reviews of one restaurant (guests can read them). Without a server there are none. */
  const loadRestaurantReviews = async (restaurantId: string): Promise<Review[]> => {
    if (!backendAvailable) return [];
    try { return (await api.getReviews(restaurantId)).map(reviewFromApi); } catch { return []; }
  };

  /** Create or edit my review, then reload the catalog so the restaurant's star rating updates. */
  const submitReview = async (review: Review): Promise<boolean> => {
    try {
      await api.createReview(reviewToApi(review));
      await loadPublicCatalog();
      showToast('Review saved. The restaurant rating was updated.');
      return true;
    } catch (e: any) {
      showToast(e.message || 'Could not save the review.', 'error');
      return false;
    }
  };

  const deleteOwnReview = async (id: string) => {
    try {
      await api.deleteOwnReview(id);
      await loadPublicCatalog();
      showToast('Review deleted.');
    } catch (e: any) { showToast(e.message || 'Could not delete the review.', 'error'); }
  };

  const updateReviewStatusFn = (id: string, status: Review['status']) => {
    if (isAdmin) {
      return void api.setReviewStatus(id, status)
        .then(() => { setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r))); loadPublicCatalog(); })
        .catch((e: Error) => showToast(e.message, 'error'));
    }
  };
  const deleteReviewFn = (id: string) => {
    if (isAdmin) return void api.deleteReviewAdmin(id)
      .then(() => { setReviews((prev) => prev.filter((r) => r.id !== id)); loadPublicCatalog(); showToast('Review deleted.'); })
      .catch((e: Error) => showToast(e.message, 'error'));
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
    setHistory(storage.getHistory());
    setFavorites(storage.getFavorites());
    setProfile(storage.getUserProfile());
    showToast('Demo data reset.');
  };

  const value = useMemo<AppContextValue>(() => ({
    role, setRole,
    backendAvailable, authUser, isGuest, ready, isConnected, isAdmin, reloadFromServer, signup, login, logout,
    profile, updateProfile,
    restaurants, userLocation, setUserLocation, menuItems, refreshCatalog, saveRestaurant, deleteRestaurantById, saveMenuItem, deleteMenuItemById,
    favorites, toggleFavorite: toggleFavoriteFn, isFavorite,
    history, addHistoryItem: addHistoryItemFn,
    loadRestaurantReviews, submitReview, deleteOwnReview,
    reviews, updateReviewStatus: updateReviewStatusFn, deleteReview: deleteReviewFn,
    toasts, showToast, dismissToast,
    resetDemoData: resetDemoDataFn,
    exportData: storage.exportData,
    importData: storage.importData,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [role, backendAvailable, authUser, ready, isConnected, isAdmin, profile, restaurants, userLocation, menuItems, favorites, history, reviews, toasts]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
