"""Admin API. Every route requires a signed-in user with users.is_admin = true."""
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import require_admin
from app.models.db_models import Restaurant, MenuItem, User, Review, HistoryItem, RecommendationLog, Favorite
from app.schemas.schemas import RestaurantOut, MenuItemOut, ReviewOut
from app.core.ratings import recompute_rating
from app.routers.reviews_router import _to_out

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])


# ---------------- dashboard / analytics ----------------
@router.get("/stats")
def dashboard_stats(db: Session = Depends(get_db)):
    return {
        "total_restaurants": db.query(Restaurant).count(),
        "total_menu_items": db.query(MenuItem).count(),
        "registered_users": db.query(User).count(),
        "total_reviews": db.query(Review).count(),
        "recommendations_generated": db.query(RecommendationLog).count(),
        "meals_chosen": db.query(HistoryItem).count(),
    }


@router.get("/analytics")
def analytics(db: Session = Depends(get_db)):
    logs = db.query(RecommendationLog).all()
    n = len(logs)
    with_results = [l for l in logs if l.result_count > 0]
    chosen = db.query(HistoryItem).count()
    pct = lambda a, b: round(100 * a / b) if b else 0  # noqa: E731

    since = datetime.utcnow() - timedelta(days=6)
    per_day = {}
    for l in logs:
        if l.created_at and l.created_at >= since.replace(hour=0, minute=0, second=0, microsecond=0):
            per_day.setdefault(l.created_at.date(), set()).add(l.user_id)
    activity = []
    for i in range(7):
        d = (since + timedelta(days=i)).date()
        activity.append({"day": d.strftime("%a"), "users": len(per_day.get(d, set()))})

    return {
        "total_requests": n,
        "average_top_score": round(sum(l.top_score for l in with_results) / len(with_results), 1) if with_results else 0,
        "accepted_percent": min(100, pct(chosen, n)),
        "budget_safe_percent": pct(sum(1 for l in with_results if l.within_budget), len(with_results)),
        "diet_compatible_percent": pct(sum(1 for l in with_results if l.diet_compatible), len(with_results)),
        "activity": activity,
    }


# ---------------- users ----------------
@router.get("/users")
def list_users(db: Session = Depends(get_db)):
    week = datetime.utcnow() - timedelta(days=7)
    rows = []
    for u in db.query(User).order_by(User.id).all():
        meals = db.query(HistoryItem).filter(HistoryItem.user_id == u.id, HistoryItem.created_at >= week).count()
        last = db.query(func.max(HistoryItem.created_at)).filter(HistoryItem.user_id == u.id).scalar()
        rows.append({
            "id": u.id, "name": u.name, "email": u.email, "is_admin": bool(u.is_admin), "goal": u.goal,
            "favorite_cuisine": (u.favorite_cuisines or ["-"])[0], "meals_this_week": meals,
            "last_active": last.date().isoformat() if last else (u.created_at.date().isoformat() if u.created_at else "-"),
        })
    return rows


# ---------------- reviews moderation ----------------
@router.get("/reviews", response_model=List[ReviewOut])
def all_reviews(db: Session = Depends(get_db)):
    rows = db.query(Review).options(joinedload(Review.user)).order_by(Review.created_at.desc()).all()
    return [_to_out(r) for r in rows]


class ReviewStatus(BaseModel):
    status: str  # approved | hidden


@router.patch("/reviews/{review_id}", response_model=ReviewOut)
def set_review_status(review_id: int, payload: ReviewStatus, db: Session = Depends(get_db)):
    if payload.status not in ("approved", "hidden"):
        raise HTTPException(status_code=422, detail="status must be 'approved' or 'hidden'.")
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found.")
    r.status = payload.status
    db.flush()
    recompute_rating(db, r.restaurant)
    db.commit()
    db.refresh(r)
    return _to_out(r)


@router.delete("/reviews/{review_id}")
def delete_review(review_id: int, db: Session = Depends(get_db)):
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found.")
    restaurant = r.restaurant
    db.delete(r)
    db.flush()
    recompute_rating(db, restaurant)
    db.commit()
    return {"deleted": True}


# ---------------- restaurants ----------------
class RestaurantCreate(BaseModel):
    name: str
    description: str = ""
    address: str = ""
    area: str
    latitude: float = 33.6
    longitude: float = 73.05
    rating: float = 4.0
    price_level: int = 2
    cuisines: List[str] = []
    meal_types: List[str] = []
    distance_km: float = 1.0
    opening_date: str = "2024-01-01"
    is_open: bool = True
    image: str = ""


@router.post("/restaurants", response_model=RestaurantOut)
def create_restaurant(payload: RestaurantCreate, db: Session = Depends(get_db)):
    r = Restaurant(**payload.model_dump())
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


@router.put("/restaurants/{restaurant_id}", response_model=RestaurantOut)
def update_restaurant(restaurant_id: int, payload: RestaurantCreate, db: Session = Depends(get_db)):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    for field, value in payload.model_dump().items():
        setattr(r, field, value)
    db.commit()
    db.refresh(r)
    return r


@router.delete("/restaurants/{restaurant_id}")
def delete_restaurant(restaurant_id: int, db: Session = Depends(get_db)):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    item_ids = [i for (i,) in db.query(MenuItem.id).filter(MenuItem.restaurant_id == restaurant_id)]
    db.query(HistoryItem).filter(HistoryItem.restaurant_id == restaurant_id).delete(synchronize_session=False)
    db.query(Favorite).filter((Favorite.restaurant_id == restaurant_id) | (Favorite.food_id.in_(item_ids))).delete(synchronize_session=False)
    db.delete(r)
    db.commit()
    return {"deleted": True}


# ---------------- menu items ----------------
class MenuItemCreate(BaseModel):
    restaurant_id: int
    name: str
    description: str = ""
    category: str
    meal_type: str = "Traditional"
    price: float
    ingredients: List[str] = []
    calories: int = 0
    protein: float = 0
    fat: float = 0
    carbs: float = 0
    sugar: float = 0
    sodium: float = 0
    spice_level: str = "Mild"
    spice_levels: List[str] = []
    vegetarian: bool = False
    vegan: bool = False
    dietary_tags: List[str] = []
    allergens: List[str] = []
    serving_size: str = "1 serving"
    serves_persons: int = 1
    image: str = ""
    popular: bool = False


@router.post("/menu-items", response_model=MenuItemOut)
def create_menu_item(payload: MenuItemCreate, db: Session = Depends(get_db)):
    if not db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id).first():
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    item = MenuItem(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.put("/menu-items/{item_id}", response_model=MenuItemOut)
def update_menu_item(item_id: int, payload: MenuItemCreate, db: Session = Depends(get_db)):
    item = db.query(MenuItem).filter(MenuItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found.")
    for field, value in payload.model_dump().items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/menu-items/{item_id}")
def delete_menu_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(MenuItem).filter(MenuItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found.")
    db.query(HistoryItem).filter(HistoryItem.food_id == item_id).delete(synchronize_session=False)
    db.query(Favorite).filter(Favorite.food_id == item_id).delete(synchronize_session=False)
    db.delete(item)
    db.commit()
    return {"deleted": True}
