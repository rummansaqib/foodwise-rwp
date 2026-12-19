from collections import defaultdict
from typing import Optional
from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.geo import haversine_km
from app.core.security import get_optional_user
from app.models.db_models import User, Restaurant, MenuItem, HistoryItem, RecommendationLog
from app.schemas.schemas import FindFoodRequest, RecommendationOut
from app.ai.recommendation_engine import generate_recommendations, diagnose_no_match
from app.ai.diet_engine import check_diet_compatibility

router = APIRouter(prefix="/recommend", tags=["recommendation"])


# A guest has no saved profile, so the engine uses neutral defaults (plus whatever the form selects).
GUEST_PROFILE = SimpleNamespace(
    restrictions=[], favorite_cuisines=[], meal_type_preferences=[],
    dietary_preference="No Preference", spice_preference="No Preference", goal="General Healthy Eating",
)


def _effective_user(user, payload: FindFoodRequest):
    """Profile + optional per-request overrides (filters on the Find Food page). `user` is None for a guest."""
    user = user or GUEST_PROFILE
    def pick(override, stored):
        return override if override and override != "No Preference" else stored

    # Diet types / spice levels chosen on the form are hard filters; one choice also steers the score.
    types = [t for t in (payload.diet_types or []) if t != "No Preference"]
    spices = payload.spice_levels or []
    diet_override = payload.dietary_preference or (types[0] if len(types) == 1 else ("No Preference" if types else None))
    spice_override = payload.spice_preference or (spices[0] if len(spices) == 1 else ("No Preference" if spices else None))
    return SimpleNamespace(
        restrictions=user.restrictions or [],
        favorite_cuisines=user.favorite_cuisines or [],
        meal_type_preferences=payload.meal_types or user.meal_type_preferences or [],
        dietary_preference=diet_override if diet_override else user.dietary_preference,
        spice_preference=spice_override if spice_override else user.spice_preference,
        goal=pick(payload.goal, user.goal),
    )


def _with_distance_from_user(restaurants, payload):
    """If the user sent a position, return copies of the restaurants whose distance is measured from it."""
    if payload.user_lat is None or payload.user_lng is None:
        return restaurants
    out = []
    for r in restaurants:
        d = {c.name: getattr(r, c.name) for c in r.__table__.columns}
        d["distance_km"] = round(haversine_km(payload.user_lat, payload.user_lng, r.latitude, r.longitude), 1)
        out.append(SimpleNamespace(**d))
    return out


@router.post("/find-food", response_model=list[RecommendationOut])
def find_food(payload: FindFoodRequest, current_user: Optional[User] = Depends(get_optional_user), db: Session = Depends(get_db)):
    restaurants = db.query(Restaurant).filter(Restaurant.is_open == True).all()  # noqa: E712
    menu_by_restaurant = defaultdict(list)
    for item in db.query(MenuItem).all():
        menu_by_restaurant[item.restaurant_id].append(item)

    # Guests have no history; signed-in users get personalised history / variety scores.
    history_rows = (
        db.query(HistoryItem).filter(HistoryItem.user_id == current_user.id).order_by(HistoryItem.created_at.desc()).limit(30).all()
        if current_user else []
    )
    uid = current_user.id if current_user else None

    filters = {
        "area": payload.area if payload.area and payload.area != "Rawalpindi" else None,
        "cuisines": payload.cuisines,
        "meal_types": payload.meal_types,
        "min_rating": payload.min_rating,
        "max_distance": payload.max_distance,
        "diet_types": [t for t in (payload.diet_types or []) if t != "No Preference"] or None,
        "spice_levels": payload.spice_levels or None,
        "dish_query": (payload.dish_query or "").strip() or None,
    }
    user = _effective_user(current_user, payload)

    restaurants = _with_distance_from_user(restaurants, payload)
    recs = generate_recommendations(
        restaurants=restaurants,
        menu_by_restaurant=menu_by_restaurant,
        user=user,
        history_rows=history_rows,
        budget=payload.budget,
        persons=payload.persons,
        filters=filters,
    )

    if not recs:
        # Precise reason (which filter emptied the list) for the user, as a 404 with a readable message.
        db.add(RecommendationLog(user_id=uid, budget=payload.budget, persons=payload.persons,
                                 result_count=0, top_score=0, within_budget=True, diet_compatible=False))
        db.commit()
        raise HTTPException(status_code=404, detail=diagnose_no_match(
            restaurants, menu_by_restaurant, user, payload.budget, payload.persons, filters))
    recs = recs[:12]

    # "Best ..." tags, same rules as the offline engine
    if recs:
        recs[0].setdefault("tags", []).append("Best Overall")
        cheapest = min(recs, key=lambda x: x["meal"]["total"] if x["meal"] else 1e12)
        cheapest.setdefault("tags", []).append("Best Budget")
        top_rated = max(recs, key=lambda x: x["restaurant"].rating)
        top_rated.setdefault("tags", []).append("Highest Rated")
        nearest = min(recs, key=lambda x: x["restaurant"].distance_km)
        nearest.setdefault("tags", []).append("Nearest")

    output = []
    for rec in recs:
        status, reasons = check_diet_compatibility(rec["food"], user.restrictions, user.dietary_preference)
        output.append({
            "restaurant": rec["restaurant"],
            "food": rec["food"],
            "meal": {
                "items": rec["meal"]["items"],
                "total": rec["meal"]["total"],
                "remaining_budget": rec["meal"]["remaining_budget"],
                "budget_used_percent": rec["meal"]["budget_used_percent"],
                "per_person": rec["meal"]["per_person"],
                "calories_per_person": rec["meal"].get("calories_per_person", 0),
            } if rec["meal"] else None,
            "score": rec["score"],
            "diet_status": rec["diet_status"],
            "explanation": rec["explanation"],
            "negative_reasons": reasons if status != "compatible" else [],
            "tags": rec.get("tags", []),
        })

    db.add(RecommendationLog(
        user_id=uid, budget=payload.budget, persons=payload.persons,
        result_count=len(output),
        top_score=output[0]["score"]["total"] if output else 0,
        within_budget=all(o["meal"] is None or o["meal"]["total"] <= payload.budget for o in output),
        diet_compatible=bool(output) and output[0]["diet_status"] != "incompatible",
    ))
    db.commit()
    return output
