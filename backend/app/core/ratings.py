"""
Restaurant rating maths.

The rating shown on a restaurant is a weighted average of
  * its starting rating (`base_rating`, counted as PRIOR_WEIGHT votes), and
  * every APPROVED user review (1-5 stars).

        rating = (base_rating * PRIOR_WEIGHT + sum(stars)) / (PRIOR_WEIGHT + number_of_reviews)

The prior stops a single review from swinging a restaurant from 4.5 to 1.0, while
each new review still moves the average visibly. It is recalculated whenever a
review is created, edited, hidden, approved or deleted.
"""
from sqlalchemy.orm import Session

from app.models.db_models import Restaurant, Review

PRIOR_WEIGHT = 5


def recompute_rating(db: Session, restaurant: Restaurant) -> None:
    stars = [r.rating for r in db.query(Review).filter(Review.restaurant_id == restaurant.id, Review.status == "approved")]
    base = restaurant.base_rating if restaurant.base_rating is not None else restaurant.rating
    restaurant.rating = round((base * PRIOR_WEIGHT + sum(stars)) / (PRIOR_WEIGHT + len(stars)), 2)
    restaurant.review_count = len(stars)
