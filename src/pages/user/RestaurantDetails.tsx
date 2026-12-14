import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Heart, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import RatingStars from '../../components/RatingStars';
import Badge from '../../components/Badge';
import FoodCard from '../../components/FoodCard';
import EmptyState from '../../components/EmptyState';
import { FoodItem } from '../../types';

/**
 * RESTAURANT DETAILS - one restaurant: photo, rating, cuisines and its full menu
 * with a category filter. Each dish shows how well it fits the user's diet profile
 * (FoodCard). The rating shown is the restaurant's fixed demo rating.
 */
export default function RestaurantDetails() {
  const { id } = useParams();
  const { restaurants, menuItems, profile, isFavorite, toggleFavorite } = useApp();
  const [category, setCategory] = useState<string>('All');
  const [meal, setMeal] = useState<FoodItem[]>([]);

  const restaurant = restaurants.find((r) => r.id === id);
  const menu = useMemo(() => menuItems.filter((m) => m.restaurantId === id), [menuItems, id]);
  const categories = ['All', ...Array.from(new Set(menu.map((m) => m.category)))];
  const filteredMenu = category === 'All' ? menu : menu.filter((m) => m.category === category);

  if (!restaurant) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <EmptyState icon={<MapPin className="w-6 h-6" />} title="Restaurant not found" message="It may have been removed from the demo dataset." actionLabel="Back to Restaurants" actionTo="/restaurants" />
      </div>
    );
  }

  const fav = isFavorite({ restaurantId: restaurant.id });
  const mealTotal = meal.reduce((sum, f) => sum + f.price, 0);

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 pb-16">
      <div className="rounded-xl2 overflow-hidden h-56 md:h-72 relative">
        <img src={restaurant.image} alt={restaurant.name} className="w-full h-full object-cover" />
        <button
          onClick={() => toggleFavorite({ restaurantId: restaurant.id })}
          className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center"
          aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Heart className={`w-5 h-5 ${fav ? 'fill-red-500 text-red-500' : 'text-charcoal/50'}`} />
        </button>
      </div>

      <div className="mt-5">
        <h1 className="font-display text-2xl font-bold text-charcoal">{restaurant.name}</h1>
        <div className="flex items-center gap-3 text-sm text-charcoal/60 mt-1 flex-wrap">
          <RatingStars value={restaurant.rating} size="md" />
          <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{restaurant.area}, Rawalpindi</span>
          <Badge tone={restaurant.isOpen ? 'emerald' : 'red'}>{restaurant.isOpen ? 'Open Now' : 'Closed'}</Badge>
        </div>
        <div className="flex gap-1.5 mt-2 flex-wrap">
          {restaurant.cuisines.map((c) => <Badge key={c}>{c}</Badge>)}
        </div>
        <p className="text-sm text-charcoal/60 mt-3">{restaurant.description}</p>

        <div className="flex gap-2 mt-4 flex-wrap">
          <Link to="/find-food" className="text-sm font-medium text-white bg-emerald-700 rounded-lg px-4 py-2 hover:bg-emerald-800 transition-colors">Get Recommendation</Link>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="font-display text-lg font-semibold text-charcoal mb-3">Menu</h2>
        <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar pb-1">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`text-xs font-medium px-3 py-1.5 rounded-full border whitespace-nowrap transition-colors ${category === c ? 'bg-emerald-700 text-white border-emerald-700' : 'border-charcoal/15 text-charcoal/70'}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {filteredMenu.map((food) => (
            <FoodCard key={food.id} food={food} profile={profile} onAdd={(f) => setMeal((m) => [...m, f])} />
          ))}
        </div>
        <p className="text-xs text-charcoal/40 mt-4">Nutrition values shown are demonstration data. Actual values should be verified with restaurants/nutrition sources.</p>
      </div>

      {meal.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-charcoal text-white rounded-full px-5 py-3 shadow-lift flex items-center gap-4 z-30">
          <span className="text-sm">{meal.length} item{meal.length > 1 ? 's' : ''} · Rs. {mealTotal.toLocaleString()}</span>
          <button onClick={() => setMeal([])} className="text-xs text-cream/70 underline">Clear</button>
        </div>
      )}
    </div>
  );
}
