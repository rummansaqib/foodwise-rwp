import { UserProfile } from '../types';

/**
 * The single demo user of the prototype (there is no login).
 * Its health & diet settings are the starting values of the Health & Diet page
 * and are used by the recommendation engine until the user changes them.
 */
export const defaultUserProfile: UserProfile = {
  id: 'u-demo',
  name: 'Demo User',
  location: 'Rawalpindi',
  favoriteCuisines: ['Pakistani', 'BBQ'],
  mealTypePreferences: ['Traditional', 'BBQ'],
  diet: {
    goal: 'High Protein',
    dietaryPreference: 'Balanced',
    restrictions: [],
    spicePreference: 'Medium',
  },
  joinedDate: '2025-11-02',
};
