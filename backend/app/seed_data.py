"""
Seeds the database from data/catalog.json -- the SAME dataset the frontend
uses in standalone mode (58 restaurants, 661 menu items, reviews, demo
history). Regenerate the JSON from the frontend data with:

    npx tsx scripts/export_catalog.ts        (run in the project root)

Usage (from the backend folder):
    python -m app.seed_data              # wipe + reseed everything
    python -m app.seed_data --if-empty   # seed only when the database has no restaurants yet

Accounts created:
    demo@foodwise.pk   / password123    (normal user, has a little eating history)
    admin@foodwise.pk  / admin12345     (administrator)
"""
import hashlib
import json
import secrets
import sys
from datetime import datetime, timedelta
from pathlib import Path

from app.core.database import Base, engine, SessionLocal
from app.core.security import hash_password
from app.core.ratings import recompute_rating
from app.models.db_models import Restaurant, MenuItem, User, Review, HistoryItem, CatalogMeta
from app.ai.sentiment_analyzer import analyze_review

CATALOG = Path(__file__).resolve().parents[1] / "data" / "catalog.json"

DEMO_EMAIL, DEMO_PASSWORD = "demo@foodwise.pk", "password123"
ADMIN_EMAIL, ADMIN_PASSWORD = "admin@foodwise.pk", "admin12345"


def _fingerprint() -> str:
    """Hash of catalog.json: any change to restaurants / menus (e.g. spice levels, diet types) re-seeds the database."""
    return hashlib.sha256(CATALOG.read_bytes()).hexdigest()[:32]


def seed(if_empty: bool = False) -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        have = db.query(Restaurant).count()
        want = len(json.loads(CATALOG.read_text())["restaurants"])
        stored = db.query(CatalogMeta).filter(CatalogMeta.key == "catalog_fingerprint").first() if have else None
        same = stored is not None and stored.value == _fingerprint()
        if if_empty and have > 0 and have == want and same:
            print("Database already has data - skipping seed.")
            return
        if if_empty and have > 0:
            print("Catalog changed (restaurants, menus, diet types or spice levels): re-seeding the database.")
    finally:
        db.close()

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    data = json.loads(CATALOG.read_text())

    db = SessionLocal()
    try:
        rid = {}  # 'r1' -> int id
        for r in data["restaurants"]:
            row = Restaurant(
                name=r["name"], description=r["description"], address=r["address"], area=r["area"],
                latitude=r["latitude"], longitude=r["longitude"], rating=r["rating"], base_rating=r["rating"],
                review_count=r["reviewCount"], price_level=r["priceLevel"], cuisines=r["cuisines"],
                meal_types=r["mealTypes"], distance_km=r["distance"], opening_date=r["openingDate"],
                is_open=r["isOpen"], image=r["image"],
            )
            db.add(row)
            db.flush()
            rid[r["id"]] = row.id

        fid = {}
        for m in data["menuItems"]:
            row = MenuItem(
                restaurant_id=rid[m["restaurantId"]], name=m["name"], description=m["description"],
                category=m["category"], meal_type=m["mealType"], price=m["price"], ingredients=m["ingredients"],
                calories=m["calories"], protein=m["protein"], fat=m["fat"], carbs=m["carbs"], sugar=m["sugar"],
                sodium=m["sodium"], spice_level=m["spiceLevel"], spice_levels=m.get("spiceLevels") or [m["spiceLevel"]], vegetarian=m["vegetarian"], vegan=m["vegan"],
                dietary_tags=m["dietaryTags"], allergens=m["allergens"], serving_size=m["servingSize"],
                serves_persons=m["servesPersons"], image=m["image"], popular=bool(m.get("popular")),
            )
            db.add(row)
            db.flush()
            fid[m["id"]] = row.id

        demo = User(
            name="Demo User", email=DEMO_EMAIL, hashed_password=hash_password(DEMO_PASSWORD),
            location="Rawalpindi", goal="High Protein", dietary_preference="Balanced", spice_preference="Medium",
            restrictions=[], favorite_cuisines=["Pakistani", "BBQ"], meal_type_preferences=["Traditional", "BBQ"],
        )
        admin = User(
            name="FoodWise Admin", email=ADMIN_EMAIL, hashed_password=hash_password(ADMIN_PASSWORD),
            location="Rawalpindi", is_admin=True, restrictions=[], favorite_cuisines=[], meal_type_preferences=[],
        )
        db.add_all([demo, admin])
        db.flush()

        # Reviewer accounts for the seeded reviews (random passwords: nobody logs in as them)
        reviewers = {}
        for rv in data["reviews"]:
            if rv["userId"] not in reviewers:
                u = User(
                    name=rv["userName"], email=f"{rv['userId']}@seed.foodwise.pk",
                    hashed_password=hash_password(secrets.token_urlsafe(12)),
                    restrictions=[], favorite_cuisines=[], meal_type_preferences=[],
                )
                db.add(u)
                db.flush()
                reviewers[rv["userId"]] = u.id
        for rv in data["reviews"]:
            s = analyze_review(rv["comment"])
            db.add(Review(
                restaurant_id=rid[rv["restaurantId"]], user_id=reviewers[rv["userId"]], rating=rv["rating"],
                comment=rv["comment"], food_quality=rv["foodQuality"], service=rv["service"], portion=rv["portion"],
                price=rv["price"], cleanliness=rv["cleanliness"], status=rv["status"],
                sentiment_overall=s["overall"], sentiment_aspects={a["label"]: a["sentiment"] for a in s["aspects"]},
                created_at=datetime.fromisoformat(rv["date"]),
            ))

        db.flush()
        for restaurant in db.query(Restaurant).all():
            recompute_rating(db, restaurant)  # shown rating = blend of the base rating and the seeded reviews

        # Small eating history for the demo user (3 visits to the same restaurant -> behaviour insight)
        for h, days_ago in zip(data["history"], [6, 5, 3, 1]):
            db.add(HistoryItem(
                user_id=demo.id, restaurant_id=rid[h["restaurantId"]], food_id=fid[h["foodId"]],
                restaurant_name=h["restaurantName"], food_name=h["foodName"], cuisine=h["cuisine"],
                cost=h.get("cost", 0), created_at=datetime.utcnow() - timedelta(days=days_ago),
            ))

        db.add(CatalogMeta(key="catalog_fingerprint", value=_fingerprint()))
        db.commit()
        print(f"Seeded {len(rid)} restaurants, {len(fid)} menu items, {len(data['reviews'])} reviews.")
        print(f"  user : {DEMO_EMAIL} / {DEMO_PASSWORD}")
        print(f"  admin: {ADMIN_EMAIL} / {ADMIN_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    seed(if_empty="--if-empty" in sys.argv)
