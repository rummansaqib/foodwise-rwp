"""
FoodWise Recommendation Engine (Python / backend)

This mirrors src/ai/recommendationEngine.ts on the frontend so both the
offline demo mode and the connected backend produce consistent, explainable
results. It combines:

    Rules              -> diet_engine.check_diet_compatibility (hard filters)
    Optimization       -> budget_optimizer.optimize_meal (group budget fit)
    Personalization    -> weighted score below + a scikit-learn content-based
                           similarity signal built from the user's own
                           eating history (TF-IDF over ingredients/category,
                           cosine similarity) -- this is the "remembers your
                           taste" component named in the requirements.
    Context            -> distance / rating / recency signals

Score weights (out of 100), matching the project proposal:
    Preference 20, Diet 20, Budget 15, Health 15,
    History 10, Rating 10, Distance 5, Variety 5

ARCHITECTURE NOTE: this module is intentionally transparent/rule-based so
it can be explained and evaluated in an FYP defense. It is structured so
the scoring step (score_candidate) can later be replaced or augmented with
a trained ranking model (e.g. LightGBM / learning-to-rank) without changing
any of the API routes that call generate_recommendations().
"""
from types import SimpleNamespace
from typing import List, Optional
from collections import defaultdict

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.ai.diet_engine import check_diet_compatibility
from app.ai.budget_optimizer import optimize_meal, role_of, cheapest_cover_cost, ROLE_ORDER
from app.ai.filters import (
    build_constraints, passes_all, restaurant_passes, item_spice_levels, matches_dish, query_tokens, split_wishes,
)


def _food_text(food) -> str:
    return " ".join([food.category, food.meal_type] + (food.ingredients or []) + (food.dietary_tags or []))


def build_taste_profile_similarity(candidate_foods: List, history_rows: List) -> dict:
    """
    Content-based personalization signal using TF-IDF + cosine similarity.

    Builds a "taste profile" vector by averaging the TF-IDF vectors of the
    foods a user has previously chosen (from history_items), then scores
    each candidate food by its cosine similarity to that profile. Returns
    {food_id: similarity_0_to_1}. With no history, everything scores 0.5
    (neutral) so cold-start users aren't penalised -- see calc_history-
    /cold-start handling in generate_recommendations.
    """
    if not history_rows or not candidate_foods:
        return {f.id: 0.5 for f in candidate_foods}

    corpus_texts = [_food_text(f) for f in candidate_foods]
    history_texts = [h.food_name + " " + (h.cuisine or "") for h in history_rows]

    vectorizer = TfidfVectorizer()
    try:
        all_vectors = vectorizer.fit_transform(corpus_texts + history_texts)
    except ValueError:
        return {f.id: 0.5 for f in candidate_foods}

    n_candidates = len(corpus_texts)
    candidate_vectors = all_vectors[:n_candidates]
    history_vectors = all_vectors[n_candidates:]

    profile_vector = history_vectors.mean(axis=0)
    profile_vector = profile_vector.A if hasattr(profile_vector, "A") else profile_vector

    sims = cosine_similarity(candidate_vectors, profile_vector).flatten()
    return {f.id: float(sims[i]) for i, f in enumerate(candidate_foods)}


def calc_preference_score(restaurant, user) -> float:
    favs = set(user.favorite_cuisines or [])
    overlap = len(favs.intersection(set(restaurant.cuisines or [])))
    meal_type_match = bool(set(user.meal_type_preferences or []).intersection(set(restaurant.meal_types or [])))
    base = 14 + overlap * 2 + (2 if meal_type_match else 0)
    return min(20, base if overlap or meal_type_match else 9)


def calc_diet_score(food, user):
    status, reasons = check_diet_compatibility(food, user.restrictions or [], user.dietary_preference)
    score = {"compatible": 19, "warning": 11, "incompatible": 2}[status]
    if user.dietary_preference in (food.dietary_tags or []):
        score = min(20, score + 1)
    # Spice: a dish that cannot be served at the user's preferred level scores lower (soft preference)
    sp = getattr(user, "spice_preference", None)
    if sp and sp != "No Preference" and role_of(food.category) == "main" and sp not in item_spice_levels(food):
        score = max(2, score - 4)
    return score, status, reasons


def expected_price_tier(budget: float, persons: int) -> int:
    """Per-person budget -> expected restaurant price tier (1 cheap ... 4 fine dining)."""
    pp = budget / max(1, persons)
    return 1 if pp < 450 else 2 if pp < 1000 else 3 if pp < 2000 else 4


def calc_budget_score(meal_total: Optional[float], budget: float, price_level: int = 2, persons: int = 1) -> float:
    """Max 15 = budget usage (max 7) + price-tier fit with the per-person budget (max 8)."""
    if meal_total is None or meal_total > budget:
        return 0
    usage = min(1.0, meal_total / budget)
    diff = abs(price_level - expected_price_tier(budget, persons))
    tier_fit = [8, 5, 2, 0][min(3, diff)]
    return round(usage * 7 + tier_fit)


def calc_health_score(food, user) -> float:
    goal = user.goal
    if goal == "High Protein":
        return 15 if food.protein >= 25 else 10 if food.protein >= 12 else 6
    if goal == "Weight Loss":
        return 15 if food.calories <= 400 else 9 if food.calories <= 600 else 5
    if goal == "Weight Gain":
        return 15 if food.calories >= 550 else 9
    return 12


def calc_history_score(restaurant_name: str, history_rows: List) -> float:
    count = sum(1 for h in history_rows if h.restaurant_name == restaurant_name)
    return {0: 10, 1: 8}.get(count, 6 if count == 2 else 3)


def calc_rating_score(rating: float) -> float:
    return round((rating / 5) * 10, 1)


def calc_distance_score(distance_km: float) -> float:
    if distance_km <= 1.5:
        return 5
    if distance_km <= 3:
        return 4
    if distance_km <= 5:
        return 3
    if distance_km <= 8:
        return 2
    return 1


def calc_variety_score(food_name: str, history_rows: List, distinct_dishes: int = 1) -> float:
    recent_same = sum(1 for h in history_rows if h.food_name == food_name)
    history_part = 0 if recent_same >= 2 else 1 if recent_same == 1 else 3
    meal_part = 2 if distinct_dishes >= 4 else 1 if distinct_dishes >= 2 else 0
    return history_part + meal_part


def generate_explanation(restaurant, food, meal, user, history_rows, budget, persons) -> List[str]:
    notes = []
    if meal and meal["total"] <= budget:
        notes.append(f"Within your Rs. {budget:,.0f} budget")
    notes.append(f"Suitable for {persons} {'person' if persons == 1 else 'people'}")
    overlap = set(user.favorite_cuisines or []).intersection(set(restaurant.cuisines or []))
    if overlap:
        notes.append(f"Matches your {next(iter(overlap))} preference")
    if set(user.meal_type_preferences or []).intersection(set(restaurant.meal_types or [])):
        notes.append("Matches your preferred meal type")
    status, _ = check_diet_compatibility(food, user.restrictions or [], user.dietary_preference)
    if status == "compatible":
        notes.append(f"Fits your {user.goal} goal")
    if restaurant.rating >= 4.3:
        notes.append("Highly rated by customers")
    visits = sum(1 for h in history_rows if h.restaurant_name == restaurant.name)
    if visits == 0:
        notes.append("You haven't eaten here recently")
    elif visits < 3:
        notes.append("A change from your most recent choices")
    return notes


def _list_filters(filters: dict):
    """(key, test) pairs for the list-level filters: area, cuisine, meal type, rating, distance."""
    f = []
    if filters.get("area"):
        f.append(("area", lambda r: r.area == filters["area"]))
    if filters.get("cuisines"):
        f.append(("cuisine", lambda r: bool(set(filters["cuisines"]) & set(r.cuisines or []))))
    if filters.get("meal_types"):
        f.append(("mealType", lambda r: bool(set(filters["meal_types"]) & set(r.meal_types or []))))
    if filters.get("min_rating"):
        f.append(("rating", lambda r: r.rating >= filters["min_rating"]))
    if filters.get("max_distance"):
        f.append(("distance", lambda r: r.distance_km <= filters["max_distance"]))
    return f


def promote_sides_if_no_mains(items: List) -> List:
    """
    Cafes, bakeries and snack bars have no "main course". Their meal is then built from what they do
    sell: starters / sides / salads first, desserts if that is all there is. Those dishes are copied
    with a main-course category so that the normal meal planner can use them. Drinks are never promoted.
    """
    if any(role_of(m.category) == "main" for m in items):
        return items
    for roles in (("starter", "salad"), ("starter", "salad", "dessert")):
        chosen = [m for m in items if role_of(m.category) in roles and (m.price or 0) > 0]
        if chosen:
            out = []
            for m in items:
                if m in chosen:
                    d = {k: v for k, v in vars(m).items() if not k.startswith("_")}
                    d["category"] = "Starter / Side"
                    out.append(SimpleNamespace(**d))
                else:
                    out.append(m)
            return out
    return items


def _best_match(matches):
    return sorted(matches, key=lambda m: (0 if m.popular else 1, m.price))[0]


def _extra_line(req, persons):
    role = role_of(req.category)
    per = max(1, int(req.serves_persons or 1))
    qty = persons if role in ("drink", "bread") else -(-persons // per)
    return {
        "food_id": req.id, "name": req.name, "quantity": qty, "unit_price": req.price, "line_total": qty * req.price,
        "role": role, "serves_total": qty * per, "serves_each": per, "category": req.category, "item": req,
    }


def plan_meal_for_dish(pool: List, budget: float, persons: int, query: Optional[str] = None):
    """
    Plans one meal from `pool`. With a dish query ("biryani") the meal is built around that dish:
      - a main course  -> every main of the meal is one of the matching dishes;
      - anything else  -> (raita, kheer, naan, a drink ...) it is added to a normally planned meal.
    With several wishes ("biryani, burger, pizza": everybody wants something different) the meal contains
    one main for each wish that the restaurant serves, the rest of the group is fed from the matching mains.
    Returns (meal, required_item) or None.
    """
    if not query or not query_tokens(query):
        meal = optimize_meal(pool, budget, persons)
        return (meal, None) if meal else None
    wishes = split_wishes(query)
    if len(wishes) > 1:
        return _plan_for_wishes(pool, budget, persons, query, wishes)
    matches = [m for m in pool if m.price > 0 and matches_dish(m, query)]
    if not matches:
        return None
    match_mains = [m for m in matches if role_of(m.category) == "main"]
    if match_mains:
        ids = {m.id for m in match_mains}
        meal = optimize_meal([m for m in pool if role_of(m.category) != "main" or m.id in ids], budget, persons)
        return (meal, None) if meal else None
    req = _best_match(matches)
    role = role_of(req.category)
    line = _extra_line(req, persons)
    rest = [m for m in pool if m.id != req.id and not (role in ("drink", "bread") and role_of(m.category) == role)]
    return _with_extra_lines(rest, budget, persons, [line], req)


def _with_extra_lines(rest, budget, persons, lines, first, required=None):
    cost = sum(l["line_total"] for l in lines)
    base = optimize_meal(rest, budget - cost, persons, required)
    if not base:
        return None
    items = sorted(base["items"] + lines, key=lambda l: ROLE_ORDER.index(l["role"]))
    total = base["total"] + cost
    extra_kcal = sum(l["serves_total"] * (l["item"].calories or 0) for l in lines) / persons
    meal = {
        "items": items, "total": round(total, 2), "remaining_budget": round(budget - total, 2),
        "budget_used_percent": round((total / budget) * 100), "per_person": round(total / persons, 2),
        "calories_per_person": round(base.get("calories_per_person", 0) + extra_kcal),
    }
    return meal, first


def _plan_for_wishes(pool, budget, persons, query, wishes):
    main_ids = {m.id for m in pool if role_of(m.category) == "main"}
    req_mains, req_extras = [], []
    for w in wishes:
        ms = [m for m in pool if m.price > 0 and matches_dish(m, w)]
        mm = [m for m in ms if m.id in main_ids and m.id not in {r.id for r in req_mains}]
        if mm:
            req_mains.append(_best_match(mm))
            continue
        ex = [m for m in ms if m.id not in main_ids and m.id not in {r.id for r in req_extras}]
        if ex:
            req_extras.append(_best_match(ex))
    if not req_mains and not req_extras:
        return None
    req_mains = req_mains[:persons]
    extra_ids = {r.id for r in req_extras}
    extra_roles = {role_of(r.category) for r in req_extras if role_of(r.category) in ("drink", "bread")}
    allowed_mains = {m.id for m in pool if m.id in main_ids and matches_dish(m, query)}
    rest = [m for m in pool if m.id not in extra_ids and role_of(m.category) not in extra_roles
            and (m.id not in main_ids or not req_mains or m.id in allowed_mains)]
    lines = [_extra_line(r, persons) for r in req_extras]
    return _with_extra_lines(rest, budget, persons, lines, (req_mains or req_extras)[0], req_mains)


def generate_recommendations(
    restaurants: List,
    menu_by_restaurant: dict,
    user,
    history_rows: List,
    budget: float,
    persons: int,
    filters: Optional[dict] = None,
) -> List[dict]:
    filters = filters or {}
    results = []
    cons = build_constraints(user.restrictions, user.dietary_preference, filters.get("diet_types"), filters.get("spice_levels"))
    dish_query = (filters.get("dish_query") or "").strip()

    all_candidate_foods = [f for foods in menu_by_restaurant.values() for f in foods]
    similarity_map = build_taste_profile_similarity(all_candidate_foods, history_rows)

    for r in restaurants:
        if not all(test(r) for _, test in _list_filters(filters)):
            continue

        all_items = promote_sides_if_no_mains(menu_by_restaurant.get(r.id, []))
        if not all_items:
            continue

        # Hard rules: allergens / vegetarian / vegan, the chosen diet types and spice levels
        items = [m for m in all_items if passes_all(m, cons)]
        if not any(role_of(m.category) == "main" for m in items):
            continue

        plan = plan_meal_for_dish(items, budget, persons, dish_query)
        if not plan:
            continue  # cannot feed this group within the budget (or does not serve the searched dish)
        meal, required = plan

        # Lead dish = best main of the planned meal (consistent with what is shown)
        meal_mains = [l["item"] for l in meal["items"] if l["role"] == "main"] or items

        def food_sort_key(f):
            status, _ = check_diet_compatibility(f, user.restrictions or [], user.dietary_preference)
            penalty = {"incompatible": 2, "warning": 1, "compatible": 0}[status]
            return (penalty, -similarity_map.get(f.id, 0.5), -f.protein, -f.price)

        best_food = sorted(meal_mains, key=food_sort_key)[0]
        diet_status, diet_reasons = check_diet_compatibility(best_food, user.restrictions or [], user.dietary_preference)

        preference = calc_preference_score(r, user)
        diet_score, _, _ = calc_diet_score(best_food, user)
        budget_score = calc_budget_score(meal["total"], budget, r.price_level, persons)
        health = calc_health_score(best_food, user)
        history = calc_history_score(r.name, history_rows)
        rating = calc_rating_score(r.rating)
        distance = calc_distance_score(r.distance_km)
        variety = calc_variety_score(best_food.name, history_rows, len({l['food_id'] for l in meal['items']}))

        # Personalization nudge: the TF-IDF taste-similarity score gently
        # re-weights preference (bounded so rule-based scoring stays dominant
        # and explainable).
        sim = similarity_map.get(best_food.id, 0.5)
        preference = min(20, preference + (sim - 0.5) * 4)

        total = preference + diet_score + budget_score + health + history + rating + distance + variety

        explanation = generate_explanation(r, best_food, meal, user, history_rows, budget, persons)
        if dish_query and query_tokens(dish_query):
            hit = required or next((m for m in meal_mains if matches_dish(m, dish_query)), best_food)
            explanation.insert(0, f'Has "{hit.name}" for your search "{dish_query}"')
        if filters.get("diet_types"):
            explanation.append("Main dishes are " + " + ".join(filters["diet_types"]))
        if filters.get("spice_levels"):
            lv = [s for s in item_spice_levels(best_food) if s in filters["spice_levels"]]
            if lv:
                explanation.append("Available " + " / ".join(lv))

        results.append({
            "restaurant": r,
            "food": best_food,
            "meal": meal,
            "score": {
                "preference": round(preference, 1), "diet": diet_score, "budget": budget_score,
                "health": health, "history": history, "rating": rating,
                "distance": distance, "variety": variety, "total": round(total, 1),
            },
            "diet_status": diet_status,
            "explanation": explanation,
        })

    results.sort(key=lambda x: x["score"]["total"], reverse=True)
    return keep_nearby(results, filters)


# Search circles around the user, smallest first (km) -- same rule as the offline engine (keepNearby).
NEARBY_RADII_KM = (3, 5, 8, 12, 20)
NEARBY_MIN_RESULTS = 6


def keep_nearby(ranked: List, filters: dict) -> List:
    """Nearest first: with no area and no maximum distance chosen, keep the smallest circle around the user
    (3, 5, 8, 12, 20 km) that still holds enough matches; inside it the score order stays. Never cuts to zero."""
    if (filters or {}).get("area") or (filters or {}).get("max_distance"):
        return ranked
    for km in NEARBY_RADII_KM:
        inside = [r for r in ranked if r["restaurant"].distance_km <= km]
        if len(inside) >= NEARBY_MIN_RESULTS:
            return inside
    return ranked


def _rs(n: float) -> str:
    return f"Rs. {round(n):,}"


def _plural(n: int, w: str) -> str:
    return f"{n} {w}{'' if n == 1 else 's'}"


def diagnose_no_match(restaurants: List, menu_by_restaurant: dict, user, budget: float, persons: int, filters: dict) -> str:
    """Plain-words reason why a search returned nothing; checks run in the same order as the engine."""
    if not budget or budget <= 0:
        return "Please enter a total budget greater than 0."
    if not persons or persons <= 0:
        return "Please enter the number of persons (at least 1)."
    open_r = [r for r in restaurants if r.is_open]
    if not open_r:
        return "There are no open restaurants in the database yet. An administrator needs to add restaurants first."

    uniq = lambda a: sorted(set(a))
    pool = open_r
    lf = _list_filters(filters)

    def step(keys):
        nonlocal pool
        for k, t in lf:
            if k in keys:
                pool = [r for r in pool if t(r)]

    step(["area"])
    if not pool:
        areas = ", ".join(uniq(r.area for r in open_r))
        return f'No restaurant in the database is located in "{filters.get("area")}". Areas that have restaurants: {areas}.'
    step(["cuisine"])
    if not pool:
        wanted = filters.get("cuisines") or []
        missing = [c for c in wanted if not any(c in (r.cuisines or []) for r in open_r)]
        if missing:
            avail = ", ".join(uniq(c for r in open_r for c in (r.cuisines or [])))
            return (f"No restaurant in the database serves {' / '.join(missing)} food, so there is nothing to show for it. "
                    f"Cuisines that have restaurants: {avail}.")
        where = ", ".join(uniq(r.area for r in open_r if set(wanted) & set(r.cuisines or [])))
        return f"No {' / '.join(wanted)} restaurant found in {filters.get('area') or 'this area'}. {' / '.join(wanted)} restaurants are in: {where}."
    step(["mealType"])
    if not pool:
        return (f'No restaurant matching your location and cuisine offers the "{" / ".join(filters.get("meal_types") or [])}" '
                "meal type. Remove the meal type filter or pick another.")
    step(["rating"])
    if not pool:
        best = max(r.rating for r in open_r)
        return (f"No restaurant has a rating of {filters.get('min_rating'):.1f} or higher with your other filters. "
                f"The highest rating in the database is {best:.1f}. Lower the minimum rating.")
    before = pool
    step(["distance"])
    if not pool:
        nearest = min(r.distance_km for r in before)
        return (f"No matching restaurant is within {filters.get('max_distance'):g} km. The nearest one (with your other filters) "
                f"is {nearest:.1f} km away. Increase the maximum distance.")

    items_of = lambda r: promote_sides_if_no_mains(menu_by_restaurant.get(r.id, []))
    cons = build_constraints(user.restrictions, user.dietary_preference, filters.get("diet_types"), filters.get("spice_levels"))
    passing = [r for r in pool if restaurant_passes(items_of(r), cons)]
    if not passing and cons:
        dead = [c for c in cons if not any(restaurant_passes(items_of(r), [c]) for r in pool)]
        mains = [m for r in pool for m in items_of(r) if role_of(m.category) == "main"]
        if dead:
            d = dead[0]
            hint = ""
            if d.kind == "spice":
                hint = " Spice levels available at these restaurants: " + ", ".join(uniq(s for m in mains for s in item_spice_levels(m))) + "."
            if d.kind == "diet":
                hint = " Diet types available: " + ", ".join(uniq(t for m in mains for t in (m.dietary_tags or []))) + "."
            return (f"None of the {_plural(len(pool), 'matching restaurant')} serves a main dish with "
                    f"{' and '.join(c.label for c in dead)}.{hint}")
        drops = sorted(
            ((c, sum(1 for r in pool if restaurant_passes(items_of(r), [x for x in cons if x is not c]))) for c in cons),
            key=lambda t: -t[1])
        top = drops[0]
        return (f"No restaurant has a main dish that satisfies all of: {', '.join(c.label for c in cons)}. "
                f"Each works on its own, but not together. Removing {top[0].label} would give {_plural(top[1], 'restaurant')}.")

    q = (filters.get("dish_query") or "").strip()
    candidates = passing
    if q and query_tokens(q):
        candidates = [r for r in passing if any(passes_all(m, cons) and matches_dish(m, q) for m in items_of(r))]
        if not candidates:
            in_pool = sum(1 for r in pool if any(matches_dish(m, q) for m in items_of(r)))
            in_db = sum(1 for r in open_r if any(matches_dish(m, q) for m in items_of(r)))
            if in_pool:
                lbl = ", ".join(c.label for c in cons) or "filters"
                return (f'"{q}" is on the menu at {_plural(in_pool, "matching restaurant")}, but not in a form that fits your '
                        f"diet / spice choices ({lbl}). Relax those filters to see it.")
            if in_db:
                return (f'"{q}" is available at {_plural(in_db, "restaurant")} in the database, but none of them matches your '
                        "area / cuisine / rating / distance filters. Relax those filters to see it.")
            return (f'No dish matching "{q}" exists in the database yet. Try another dish name, for example '
                    "Biryani, Karahi, Burger, Pizza or BBQ.")

    def feed(r, p):
        pool_ = [m for m in items_of(r) if passes_all(m, cons)]
        extra = 0
        if q and query_tokens(q):
            matches = [m for m in pool_ if matches_dish(m, q)]
            mm = [m for m in matches if role_of(m.category) == "main"]
            if mm:
                pool_ = [m for m in pool_ if role_of(m.category) != "main" or m in mm]
            elif matches:
                req = sorted(matches, key=lambda m: m.price)[0]
                role = role_of(req.category)
                n = p if role in ("drink", "bread") else -(-p // max(1, int(req.serves_persons or 1)))
                extra = n * req.price
        c = cheapest_cover_cost(pool_, p)
        return None if c is None else c + extra

    costs = sorted(((feed(r, persons), r) for r in candidates if feed(r, persons) is not None), key=lambda t: t[0])
    if costs and costs[0][0] > budget:
        cost, cheapest = costs[0]
        max_p = 0
        for p in range(persons - 1, 0, -1):
            if any((feed(r, p) is not None and feed(r, p) <= budget) for r in candidates):
                max_p = p
                break
        advice = (f"Increase the budget to at least {_rs(cost)} or reduce the group to {_plural(max_p, 'person')}."
                  if max_p else f"Increase the budget to at least {_rs(cost)}.")
        return (f"Budget too low: the cheapest meal for {_plural(persons, 'person')} among the "
                f"{_plural(len(candidates), 'matching restaurant')} costs about {_rs(cost)} ({cheapest.name}), "
                f"but your budget is {_rs(budget)}. {advice}")
    return "No meal could be planned with these settings. Try changing the budget or the number of persons."
