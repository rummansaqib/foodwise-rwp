"""
Reviews and star ratings.

  GET    /reviews/restaurant/{id}   public (guests too): approved reviews of one restaurant
  GET    /reviews/mine              the signed-in user's own reviews
  POST   /reviews                   create OR update the signed-in user's review of a restaurant
  DELETE /reviews/{id}              delete your own review

Every change recalculates the restaurant's rating (see app/core/ratings.py), so the
star rating shown to everyone follows the reviews.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.ai.sentiment_analyzer import analyze_review
from app.core.database import get_db
from app.core.ratings import recompute_rating
from app.core.security import get_current_user
from app.models.db_models import Restaurant, Review, User
from app.schemas.schemas import ReviewCreate, ReviewOut

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("/mine", response_model=list[ReviewOut])
def my_reviews(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Review).filter(Review.user_id == current_user.id).order_by(Review.created_at.desc()).all()
    return [_to_out(r) for r in rows]


@router.get("/restaurant/{restaurant_id}", response_model=list[ReviewOut])
def get_reviews(restaurant_id: int, db: Session = Depends(get_db)):
    """Public: anyone (including guests) can read the approved reviews of a restaurant."""
    rows = (
        db.query(Review).options(joinedload(Review.user))
        .filter(Review.restaurant_id == restaurant_id, Review.status == "approved")
        .order_by(Review.created_at.desc()).all()
    )
    return [_to_out(r) for r in rows]


@router.post("", response_model=ReviewOut)
def create_or_update_review(payload: ReviewCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    restaurant = db.query(Restaurant).filter(Restaurant.id == payload.restaurant_id).first()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found.")
    if not 1 <= payload.rating <= 5:
        raise HTTPException(status_code=422, detail="Rating must be between 1 and 5 stars.")
    if not payload.comment.strip():
        raise HTTPException(status_code=422, detail="Please write a short comment.")

    sentiment = analyze_review(payload.comment)
    fields = dict(
        rating=payload.rating, comment=payload.comment.strip(),
        food_quality=payload.food_quality, service=payload.service, portion=payload.portion,
        price=payload.price, cleanliness=payload.cleanliness,
        sentiment_overall=sentiment["overall"],
        sentiment_aspects={a["label"]: a["sentiment"] for a in sentiment["aspects"]},
    )
    review = db.query(Review).filter(Review.user_id == current_user.id, Review.restaurant_id == restaurant.id).first()
    if review:                       # one review per user per restaurant: editing replaces it
        for k, v in fields.items():
            setattr(review, k, v)
        review.status = "approved"
    else:
        review = Review(restaurant_id=restaurant.id, user_id=current_user.id, **fields)
        db.add(review)
    db.flush()
    recompute_rating(db, restaurant)
    db.commit()
    db.refresh(review)
    return _to_out(review)


@router.delete("/{review_id}")
def delete_own_review(review_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review or (review.user_id != current_user.id and not current_user.is_admin):
        raise HTTPException(status_code=404, detail="Review not found.")
    restaurant = review.restaurant
    db.delete(review)
    db.flush()
    recompute_rating(db, restaurant)
    db.commit()
    return {"deleted": True}


def _to_out(r: Review) -> ReviewOut:
    return ReviewOut(
        id=r.id, restaurant_id=r.restaurant_id, user_id=r.user_id,
        user_name=(r.user.name if r.user else ""), rating=r.rating,
        comment=r.comment, food_quality=r.food_quality, service=r.service, portion=r.portion,
        price=r.price, cleanliness=r.cleanliness, status=r.status,
        sentiment_overall=r.sentiment_overall or "", sentiment_aspects=r.sentiment_aspects or {},
        created_at=r.created_at.isoformat(),
    )
