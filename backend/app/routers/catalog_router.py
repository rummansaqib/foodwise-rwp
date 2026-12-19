from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.db_models import Restaurant, MenuItem
from app.schemas.schemas import RestaurantOut, MenuItemOut

router = APIRouter(tags=["catalog"])


@router.get("/catalog")
def catalog(db: Session = Depends(get_db)):
    """Everything the public pages need in one round trip (restaurants and menus). Reviews are loaded per restaurant (GET /reviews/restaurant/{id})."""
    restaurants = db.query(Restaurant).order_by(Restaurant.id).all()
    items = db.query(MenuItem).order_by(MenuItem.id).all()
    return {
        "restaurants": [RestaurantOut.model_validate(r) for r in restaurants],
        "menu_items": [MenuItemOut.model_validate(m) for m in items],
        "reviews": [],  # loaded per restaurant: GET /reviews/restaurant/{id}
    }
