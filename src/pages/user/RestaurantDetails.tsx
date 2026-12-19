import { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { Heart, MapPin, Star, MessageSquare, Sparkles, ShoppingBag, ChevronUp, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import RatingStars from '../../components/RatingStars';
import Badge from '../../components/Badge';
import FoodCard from '../../components/FoodCard';
import Modal from '../../components/Modal';
import ReviewCard from '../../components/ReviewCard';
import EmptyState from '../../components/EmptyState';
import { FoodItem, Recommendation, Review } from '../../types';

/** Router state for opening a menu with a meal already filled in ("Edit this meal" on a suggestion). */
export interface MealPrefill { meal: { foodId: string; quantity: number }[]; persons: number }
import { mapsUrl, directionsUrl } from '../../utils/geo';
import { branchesOf, branchHeadline } from '../../utils/branches';
import BranchList from '../../components/BranchList';
import MealBuilder, { MealPick, mealSummary } from '../../components/MealBuilder';
import RestaurantRecommender from '../../components/RestaurantRecommender';
import ScoreBreakdown from '../../components/ScoreBreakdown';

/**
 * RESTAURANT DETAILS - photo, star rating, menu, and the PUBLIC reviews of this restaurant.
 * Everyone (guests too) can read reviews; a signed-in user can write, edit or delete their own
 * review. Each change recalculates the restaurant's star rating on the server.
 */
export default function RestaurantDetails() {
  const { id } = useParams();
  const {
    restaurants, menuItems, profile, authUser, isGuest, isConnected, backendAvailable, isFavorite, toggleFavorite,
    loadRestaurantReviews, submitReview, deleteOwnReview, userLocation, addHistoryItem, showToast,
  } = useApp();
  const routeLocation = useLocation();
  const prefill = (routeLocation.state as MealPrefill | null) ?? null;
  const [restaurantReviews, setRestaurantReviews] = useState<Review[]>([]);
  const refreshReviews = () => { if (id) loadRestaurantReviews(id).then(setRestaurantReviews); };
  useEffect(refreshReviews, [id, backendAvailable]); // eslint-disable-line react-hooks/exhaustive-deps
  const myReview = authUser ? restaurantReviews.find((r) => r.userId === String(authUser.id)) : undefined;
  const [category, setCategory] = useState<string>('All');
  const [showReviewForm, setShowReviewForm] = useState(false);
  // The user's own meal: food id -> quantity (filled in when coming from "Edit this meal")
  const [qty, setQty] = useState<Record<string, number>>({});
  const [persons, setPersons] = useState(2);
  const [mealOpen, setMealOpen] = useState(false);
  useEffect(() => {
    if (prefill?.meal?.length) {
      setQty(Object.fromEntries(prefill.meal.map((m) => [m.foodId, m.quantity])));
      setPersons(prefill.persons || 2);
      setMealOpen(true);
    } else {
      setQty({});
    }
  }, [id, routeLocation.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [recOpen, setRecOpen] = useState(false);
  const [checkRec, setCheckRec] = useState<Recommendation | null>(null);
  const addOne = (f: FoodItem) => setQty((q) => ({ ...q, [f.id]: (q[f.id] || 0) + 1 }));
  // From the menu: add and confirm, so the user sees the dish went into the bucket
  const addFromMenu = (f: FoodItem) => {
    const had = qty[f.id] || 0;
    addOne(f);
    showToast(had ? `${f.name}: ${had + 1} in your meal bucket` : `Added ${f.name} to your meal bucket`);
  };
  const removeOne = (f: FoodItem) => setQty((q) => {
    const n = (q[f.id] || 0) - 1;
    const next = { ...q };
    if (n > 0) next[f.id] = n; else delete next[f.id];
    return next;
  });
  const deleteItem = (f: FoodItem) => setQty((q) => { const next = { ...q }; delete next[f.id]; return next; });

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
  const branches = branchesOf(restaurant, restaurants);
  const nearest = branches?.rawalpindi[0];
  const picks: MealPick[] = menu.filter((f) => qty[f.id]).map((food) => ({ food, quantity: qty[food.id] }));
  const summary = mealSummary(picks, persons);
  // "Edit this meal" from a recommendation of this restaurant: put it in My meal
  const editRecommended = (rec: Recommendation, people: number) => {
    setQty(Object.fromEntries((rec.meal?.items ?? []).map((l) => [l.food.id, l.quantity])));
    setPersons(people);
    setRecOpen(false);
    setMealOpen(true);
  };
  const chooseRecommended = (rec: Recommendation) => {
    addHistoryItem({
      id: `h${Date.now()}`, restaurantId: restaurant.id, restaurantName: restaurant.name, foodId: rec.food.id,
      foodName: rec.food.name, cuisine: restaurant.cuisines[0], date: new Date().toISOString(), cost: rec.meal?.total ?? rec.food.price,
    });
    showToast(`Added "${rec.food.name}" at ${restaurant.name} to your history.`);
  };
  const chooseMyMeal = () => {
    const lead = [...picks].sort((a, b) => b.food.price * b.quantity - a.food.price * a.quantity)[0];
    addHistoryItem({
      id: `h${Date.now()}`,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      foodId: lead.food.id,
      foodName: picks.length > 1 ? `${lead.food.name} + ${summary.items - lead.quantity} more` : lead.food.name,
      cuisine: restaurant.cuisines[0],
      date: new Date().toISOString(),
      cost: summary.total,
    });
    showToast(`Your meal at ${restaurant.name} (Rs. ${summary.total.toLocaleString()}) was added to your history.`);
    setQty({});
    setMealOpen(false);
  };

  const insight = restaurantReviews.length
    ? {
        taste: avg(restaurantReviews.map((r) => r.foodQuality)),
        portion: avg(restaurantReviews.map((r) => r.portion)),
        price: avg(restaurantReviews.map((r) => r.price)),
        service: avg(restaurantReviews.map((r) => r.service)),
        cleanliness: avg(restaurantReviews.map((r) => r.cleanliness)),
      }
    : null;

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
          <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{restaurant.area}, {restaurant.city || 'Rawalpindi'} · {restaurant.distance} km from {userLocation.name}</span>
          <Badge tone={restaurant.isOpen ? 'emerald' : 'red'}>{restaurant.isOpen ? 'Open Now' : 'Closed'}</Badge>
        </div>
        <div className="flex gap-1.5 mt-2 flex-wrap">
          {restaurant.cuisines.map((c) => <Badge key={c}>{c}</Badge>)}
        </div>
        <p className="text-sm text-charcoal/60 mt-3">{restaurant.description}</p>

        <div className="flex gap-2 mt-4 flex-wrap">
          <button onClick={() => setRecOpen(true)} className="text-sm font-medium text-white bg-emerald-700 rounded-lg px-4 py-2 hover:bg-emerald-800 transition-colors flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Get Recommendation
          </button>
          <a href={mapsUrl(restaurant)} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg px-4 py-2 hover:bg-emerald-50 transition-colors flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" /> Show on map
          </a>
          <a href={directionsUrl(restaurant, userLocation)} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg px-4 py-2 hover:bg-emerald-50 transition-colors">
            Directions
          </a>
          {isGuest ? (
            <Link to="/account" className="text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg px-4 py-2 hover:bg-emerald-50 transition-colors flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" /> Log in to write a review
            </Link>
          ) : (
            <button onClick={() => setShowReviewForm(true)} disabled={!isConnected} className="text-sm font-medium text-emerald-700 border border-emerald-200 rounded-lg px-4 py-2 hover:bg-emerald-50 disabled:opacity-40 transition-colors flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" /> {myReview ? 'Edit your review' : 'Write review'}
            </button>
          )}
        </div>
      </div>

      {branches && (
        <div className="mt-6 bg-white rounded-xl border border-charcoal/5 shadow-soft p-4">
          <p className="text-sm font-semibold text-charcoal">
            {branchHeadline(branches)}
          </p>
          <p className="text-xs text-charcoal/50 mb-2">
            Nearest to {userLocation.name} first. Pick a branch to see it or open its location.
            {nearest && nearest.id !== restaurant.id && ` The nearest Rawalpindi branch is ${nearest.area} (${nearest.distance} km).`}
          </p>
          <BranchList group={branches} current={restaurant} from={userLocation} />
        </div>
      )}

      {insight && (
        <div className="mt-6 bg-white rounded-xl border border-charcoal/5 shadow-soft p-4">
          <p className="text-xs font-medium text-emerald-700 mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> AI insights from customer reviews</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            {(['taste', 'portion', 'price', 'service', 'cleanliness'] as const).map((k) => (
              <div key={k}>
                <p className="text-xs text-charcoal/50 capitalize">{k}</p>
                <div className="flex justify-center mt-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`w-3.5 h-3.5 ${i < Math.round(insight[k]) ? 'fill-gold-500 text-gold-500' : 'text-charcoal/15'}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-display text-lg font-semibold text-charcoal">Menu</h2>
          <button onClick={() => setRecOpen(true)} className="text-xs font-medium text-emerald-700 border border-emerald-200 rounded-lg px-3 py-1.5 hover:bg-emerald-50 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Get Recommendation from this menu
          </button>
        </div>

        {/* THE MEAL BUCKET: what the user added from this menu (stays in view while scrolling the menu) */}
        <div className="sticky top-16 z-20 mb-4">
          {picks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/70 backdrop-blur px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 shrink-0" />
              Your meal bucket is empty. Tap <span className="font-semibold">Add to Meal</span> on dishes to build your own meal.
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-300 bg-white/95 backdrop-blur shadow-lift px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-charcoal flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-emerald-700" /> Your meal bucket · {summary.items} item{summary.items > 1 ? 's' : ''}
                </p>
                <span className="text-sm font-bold text-emerald-800">Rs. {summary.total.toLocaleString()}</span>
              </div>
              <div className="flex gap-1.5 flex-wrap mt-2">
                {picks.map(({ food, quantity }) => (
                  <span key={food.id} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 pl-2.5 pr-1 py-0.5 text-xs text-emerald-900">
                    <span className="font-semibold">{quantity}×</span> {food.name}
                    <button onClick={() => removeOne(food)} aria-label={`One less ${food.name}`} className="p-0.5 rounded-full hover:bg-emerald-100"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 mt-2">
                <span className="text-xs text-charcoal/60">For {persons} {persons === 1 ? 'person' : 'people'} · Rs. {summary.perPerson.toLocaleString()} each</span>
                <div className="flex gap-2">
                  <button onClick={() => setMealOpen(true)} className="text-xs font-medium text-emerald-700 border border-emerald-200 rounded-lg px-3 py-1.5 hover:bg-emerald-50">Open bucket</button>
                  <button onClick={chooseMyMeal} className="text-xs font-medium text-white bg-emerald-700 rounded-lg px-3 py-1.5 hover:bg-emerald-800">Choose this meal</button>
                </div>
              </div>
            </div>
          )}
        </div>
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
            <FoodCard key={food.id} food={food} profile={profile} quantity={qty[food.id] || 0} onAdd={addFromMenu} onRemove={removeOne} />
          ))}
        </div>
        <p className="text-xs text-charcoal/40 mt-4">Nutrition values shown are demonstration data. Actual values should be verified with restaurants/nutrition sources.</p>
      </div>

      {picks.length > 0 && (
        <button
          onClick={() => setMealOpen(true)}
          className="fixed bottom-20 md:bottom-4 left-1/2 -translate-x-1/2 bg-charcoal text-white rounded-full pl-4 pr-5 py-3 shadow-lift flex items-center gap-3 z-30 hover:bg-charcoal/90"
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="text-sm">{summary.items} item{summary.items > 1 ? 's' : ''} · Rs. {summary.total.toLocaleString()}</span>
          <span className="text-sm font-semibold text-gold-400 flex items-center gap-0.5">View bucket <ChevronUp className="w-4 h-4" /></span>
        </button>
      )}
      <RestaurantRecommender
        open={recOpen}
        onClose={() => setRecOpen(false)}
        restaurant={restaurant}
        onCheck={(rec) => { setRecOpen(false); setCheckRec(rec); }}
        onEdit={editRecommended}
      />
      <ScoreBreakdown rec={checkRec} onClose={() => setCheckRec(null)} onChoose={chooseRecommended} />
      <MealBuilder
        open={mealOpen}
        onClose={() => setMealOpen(false)}
        restaurant={restaurant}
        picks={picks}
        persons={persons}
        setPersons={setPersons}
        onAdd={addOne}
        onRemove={removeOne}
        onDelete={deleteItem}
        onClear={() => { setQty({}); setMealOpen(false); }}
        onChoose={chooseMyMeal}
      />

      <div className="mt-10">
        <h2 className="font-display text-lg font-semibold text-charcoal">Customer reviews ({restaurantReviews.length})</h2>
        <p className="text-xs text-charcoal/50 mb-3">
          Rating {restaurant.rating.toFixed(1)} / 5 from {restaurant.reviewCount} review{restaurant.reviewCount === 1 ? '' : 's'}. Every new review updates this rating.
        </p>
        {restaurantReviews.length === 0 ? (
          <EmptyState icon={<MessageSquare className="w-6 h-6" />} title="No reviews yet" message={backendAvailable ? 'Be the first to review this restaurant.' : 'Reviews are available when the FoodWise server is running.'} />
        ) : (
          <div className="space-y-3">
            {restaurantReviews.map((r) => (
              <div key={r.id}>
                <ReviewCard review={r} />
                {myReview?.id === r.id && (
                  <button onClick={() => deleteOwnReview(r.id).then(refreshReviews)} className="text-xs text-red-600 underline mt-1 ml-1">Delete my review</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ReviewFormModal
        open={showReviewForm}
        initial={myReview}
        onClose={() => setShowReviewForm(false)}
        onSubmit={async (data) => {
          const review: Review = {
            id: myReview?.id ?? 'new',
            restaurantId: restaurant.id,
            userId: String(authUser?.id ?? ''),
            userName: authUser?.name ?? '',
            date: new Date().toISOString().slice(0, 10),
            status: 'approved',
            ...data,
          };
          if (await submitReview(review)) { setShowReviewForm(false); refreshReviews(); }
        }}
      />
    </div>
  );
}

function avg(nums: number[]) { return nums.reduce((a, b) => a + b, 0) / nums.length; }

/** Pop-up form: clickable 1-5 stars for the overall rating, a comment, and five aspect sliders. */
function ReviewFormModal({
  open, onClose, onSubmit, initial,
}: { open: boolean; onClose: () => void; initial?: Review; onSubmit: (data: Omit<Review, 'id' | 'restaurantId' | 'userId' | 'userName' | 'date' | 'status'>) => void }) {
  const [rating, setRating] = useState(initial?.rating ?? 4);
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [foodQuality, setFoodQuality] = useState(initial?.foodQuality ?? 4);
  const [service, setService] = useState(initial?.service ?? 4);
  const [portion, setPortion] = useState(initial?.portion ?? 4);
  const [price, setPrice] = useState(initial?.price ?? 4);
  const [cleanliness, setCleanliness] = useState(initial?.cleanliness ?? 4);
  // when the form is re-opened for a different review, start from that review's values
  useEffect(() => {
    if (!open) return;
    setRating(initial?.rating ?? 4); setComment(initial?.comment ?? '');
    setFoodQuality(initial?.foodQuality ?? 4); setService(initial?.service ?? 4); setPortion(initial?.portion ?? 4);
    setPrice(initial?.price ?? 4); setCleanliness(initial?.cleanliness ?? 4);
  }, [open, initial]);

  const field = (label: string, value: number, setValue: (n: number) => void) => (
    <div>
      <label className="text-xs font-medium text-charcoal/60 block mb-1">{label}: {value}</label>
      <input type="range" min={1} max={5} value={value} onChange={(e) => setValue(Number(e.target.value))} className="w-full accent-emerald-700" />
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title="Write a Review">
      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-charcoal/60 block mb-1">Overall rating: {rating} / 5</label>
          <div className="flex gap-1" role="radiogroup" aria-label="Overall rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)}>
                <Star className={`w-7 h-7 ${n <= rating ? 'fill-gold-500 text-gold-500' : 'text-charcoal/20'}`} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-charcoal/60 block mb-1">Comment</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Food was amazing but service was slow..."
            className="w-full border border-charcoal/15 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field('Food Quality', foodQuality, setFoodQuality)}
          {field('Service', service, setService)}
          {field('Portion', portion, setPortion)}
          {field('Price', price, setPrice)}
        </div>
        {field('Cleanliness', cleanliness, setCleanliness)}
        <button
          disabled={!comment.trim()}
          onClick={() => onSubmit({ rating, comment, foodQuality, service, portion, price, cleanliness })}
          className="w-full bg-emerald-700 disabled:opacity-40 text-white font-medium py-2.5 rounded-lg hover:bg-emerald-800 transition-colors"
        >
          {initial ? 'Update Review' : 'Submit Review'}
        </button>
      </div>
    </Modal>
  );
}
