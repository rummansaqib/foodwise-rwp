import { AREAS } from '../data/restaurants';
import { Restaurant } from '../types';

/** A place the user chose as "where I am". Either an area of the city or the phone's GPS position. */
export interface UserLocation {
  name: string;
  lat: number;
  lng: number;
  source: 'preset' | 'gps';
}

export const DEFAULT_LOCATION: UserLocation = { name: 'Committee Chowk', lat: 33.6007, lng: 73.0679, source: 'preset' };

/** Areas the user can pick from when they do not want to share GPS. */
export const AREA_PRESETS: UserLocation[] = Object.entries(AREAS).map(([name, [lat, lng]]) => ({
  name, lat, lng, source: 'preset' as const,
}));

/** Straight-line distance between two points on the earth, in km (haversine formula). */
export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Same restaurants, with `distance` measured from where the user is now (rounded to 0.1 km). */
export function withDistanceFrom(list: Restaurant[], loc: UserLocation): Restaurant[] {
  return list.map((r) => ({ ...r, distance: Math.round(haversineKm(loc.lat, loc.lng, r.latitude, r.longitude) * 10) / 10 }));
}

type MapTarget = Pick<Restaurant, 'name' | 'area' | 'latitude' | 'longitude'> & Partial<Pick<Restaurant, 'city' | 'source'>>;

/** What Google Maps should look for: the exact spot for places with a real position (OpenStreetMap), else name + area. */
function mapQuery(r: MapTarget): string {
  if (r.source === 'osm') return `${r.latitude},${r.longitude}`;
  return `${r.name}, ${r.area}, ${r.city || 'Rawalpindi'}`;
}

/** Google Maps page for a restaurant (search by name and area, so the real listing shows up). */
export function mapsUrl(r: MapTarget): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery(r))}`;
}

/** Google Maps directions from the user's chosen place to the restaurant. */
export function directionsUrl(r: MapTarget, from?: UserLocation): string {
  const origin = from ? `&origin=${from.lat},${from.lng}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery(r))}${origin}`;
}
