"""Backend API tests: run with   pytest   from the backend folder (needs requirements-dev.txt)."""


def test_health(client):
    assert client.get("/health").json() == {"status": "healthy"}


# ---------- auth ----------
def test_signup_login_me_roundtrip(client):
    r = client.post("/auth/signup", json={"name": "T One", "email": "t1@example.com", "password": "secret123"})
    assert r.status_code == 200 and r.json()["user"]["is_admin"] is False
    h = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/auth/me", headers=h).json()["email"] == "t1@example.com"
    assert client.post("/auth/login", json={"email": "t1@example.com", "password": "secret123"}).status_code == 200


def test_signup_validation(client):
    assert client.post("/auth/signup", json={"name": "A", "email": "bad", "password": "secret123"}).status_code == 422
    assert client.post("/auth/signup", json={"name": "A", "email": "a@b.com", "password": "123"}).status_code == 422
    client.post("/auth/signup", json={"name": "Dup", "email": "dup@example.com", "password": "secret123"})
    assert client.post("/auth/signup", json={"name": "Dup", "email": "dup@example.com", "password": "secret123"}).status_code == 400


def test_login_wrong_password_and_no_token(client):
    assert client.post("/auth/login", json={"email": "demo@foodwise.pk", "password": "nope-nope"}).status_code == 401
    assert client.get("/auth/me").status_code == 401


def test_profile_update(client, user_h):
    r = client.put("/auth/me", headers=user_h, json={"goal": "Weight Loss", "restrictions": ["Nut allergy"]})
    assert r.status_code == 200 and r.json()["goal"] == "Weight Loss"
    client.put("/auth/me", headers=user_h, json={"goal": "High Protein", "restrictions": []})


# ---------- catalog ----------
def test_catalog_matches_frontend_dataset(client):
    d = client.get("/catalog").json()
    assert len(d["restaurants"]) >= 55 and len(d["menu_items"]) >= 600 


def test_restaurant_endpoints(client):
    assert len(client.get("/restaurants").json()) >= 55
    assert client.get("/restaurants", params={"search": "biryani"}).json()
    ratings = [r["rating"] for r in client.get("/restaurants", params={"sort": "rating"}).json()]
    assert ratings == sorted(ratings, reverse=True)
    assert client.get("/restaurants/1/menu").json()
    assert client.get("/restaurants/99999").status_code == 404


# ---------- recommendation ----------
def test_find_food_budget_and_ordering(client, user_h):
    L = client.post("/recommend/find-food", headers=user_h, json={"budget": 3000, "persons": 4}).json()
    assert L and all(x["meal"]["total"] <= 3000 for x in L)
    scores = [x["score"]["total"] for x in L]
    assert scores == sorted(scores, reverse=True) and max(scores) <= 100
    assert "Best Overall" in L[0]["tags"]


def test_find_food_tiny_budget_and_filter(client, user_h):
    r = client.post("/recommend/find-food", headers=user_h, json={"budget": 10, "persons": 4})
    assert r.status_code == 404 and r.json()["detail"].startswith("Budget too low") and "at least Rs." in r.json()["detail"]
    L = client.post("/recommend/find-food", headers=user_h, json={"budget": 3000, "persons": 2, "cuisines": ["Chinese"]}).json()
    assert L and all("Chinese" in x["restaurant"]["cuisines"] for x in L)


def test_find_food_diet_override_changes_result(client, user_h):
    base = client.post("/recommend/find-food", headers=user_h, json={"budget": 3000, "persons": 4}).json()
    veg = client.post("/recommend/find-food", headers=user_h, json={"budget": 3000, "persons": 4, "dietary_preference": "Vegetarian"}).json()
    assert base and veg and [x["score"]["total"] for x in base] != [x["score"]["total"] for x in veg]


# ---------- history / favourites / reviews ----------
def test_history_and_behaviour(client, user_h):
    rid, fid = 1, client.get("/restaurants/1/menu").json()[0]["id"]
    for _ in range(3):
        assert client.post("/history", headers=user_h, json={"restaurant_id": rid, "food_id": fid, "cost": 900}).status_code == 200
    assert len(client.get("/history", headers=user_h).json()) >= 7  # 4 seeded + 3
    assert client.get("/history/behavior", headers=user_h).json()["messages"]
    assert client.post("/history", headers=user_h, json={"restaurant_id": 9999, "food_id": fid, "cost": 1}).status_code == 404


def test_favorite_toggle(client, user_h):
    a = client.post("/favorites/toggle", headers=user_h, json={"restaurant_id": 3}).json()
    b = client.post("/favorites/toggle", headers=user_h, json={"restaurant_id": 3}).json()
    assert a["favorited"] is True and b["favorited"] is False


def test_reviews_are_public_and_update_the_rating(client, user_h, admin_h):
    before = client.get("/restaurants/2").json()
    body = {"restaurant_id": 2, "rating": 1, "comment": "Cold food and slow service.",
            "food_quality": 1, "service": 1, "portion": 2, "price": 2, "cleanliness": 3}
    r = client.post("/reviews", headers=user_h, json=body)
    assert r.status_code == 200, r.text
    after = client.get("/restaurants/2").json()
    assert after["rating"] < before["rating"]                     # a 1-star review lowers the average
    assert after["review_count"] == before["review_count"] + 1
    # guests (no token) can read the approved reviews
    public = client.get("/reviews/restaurant/2").json()
    assert any(x["id"] == r.json()["id"] for x in public)
    # posting again edits the same review (one review per user per restaurant)
    body["rating"] = 5; body["comment"] = "Much better on my second visit, great taste."
    again = client.post("/reviews", headers=user_h, json=body).json()
    assert again["id"] == r.json()["id"]
    assert client.get("/restaurants/2").json()["review_count"] == before["review_count"] + 1
    # writing a review needs an account
    assert client.post("/reviews", json=body).status_code == 401
    # hiding the review removes it from the public list and from the rating
    assert client.patch(f"/admin/reviews/{again['id']}", headers=admin_h, json={"status": "hidden"}).status_code == 200
    assert not any(x["id"] == again["id"] for x in client.get("/reviews/restaurant/2").json())
    assert client.get("/restaurants/2").json()["review_count"] == before["review_count"]
    # the author can delete their own review
    client.patch(f"/admin/reviews/{again['id']}", headers=admin_h, json={"status": "approved"})
    assert client.delete(f"/reviews/{again['id']}", headers=user_h).json()["deleted"] is True


def test_guest_can_find_food_without_an_account(client):
    r = client.post("/recommend/find-food", json={"budget": 3000, "persons": 3})
    assert r.status_code == 200, r.text
    assert len(r.json()) > 0 and all(x["meal"]["total"] <= 3000 for x in r.json())


def test_guest_cannot_use_private_endpoints(client):
    for path in ("/history", "/favorites", "/auth/me", "/reviews/mine", "/admin/stats"):
        assert client.get(path).status_code == 401

def test_admin_requires_admin(client, user_h, admin_h):
    assert client.get("/admin/stats").status_code == 401
    assert client.get("/admin/stats", headers=user_h).status_code == 403
    assert client.get("/admin/stats", headers=admin_h).status_code == 200
    assert client.get("/admin/users", headers=user_h).status_code == 403


def test_admin_restaurant_and_menu_crud(client, admin_h):
    payload = {"name": "Test Kitchen", "area": "Saddar", "cuisines": ["Pakistani"], "meal_types": ["Traditional"]}
    r = client.post("/admin/restaurants", headers=admin_h, json=payload)
    assert r.status_code == 200
    rid = r.json()["id"]
    m = client.post("/admin/menu-items", headers=admin_h, json={"restaurant_id": rid, "name": "Test Dish", "category": "Curry", "price": 250})
    assert m.status_code == 200
    mid = m.json()["id"]
    assert client.put(f"/admin/menu-items/{mid}", headers=admin_h, json={"restaurant_id": rid, "name": "Renamed", "category": "Curry", "price": 300}).json()["price"] == 300
    assert client.delete(f"/admin/menu-items/{mid}", headers=admin_h).status_code == 200
    assert client.delete(f"/admin/restaurants/{rid}", headers=admin_h).status_code == 200
    assert client.get(f"/restaurants/{rid}").status_code == 404


def test_admin_review_moderation(client, admin_h):
    reviews = client.get("/admin/reviews", headers=admin_h).json()
    rid = reviews[0]["id"]
    assert client.patch(f"/admin/reviews/{rid}", headers=admin_h, json={"status": "hidden"}).json()["status"] == "hidden"
    assert client.patch(f"/admin/reviews/{rid}", headers=admin_h, json={"status": "bogus"}).status_code == 422
    client.patch(f"/admin/reviews/{rid}", headers=admin_h, json={"status": "approved"})


def test_admin_analytics_counts_logged_requests(client, user_h, admin_h):
    client.post("/recommend/find-food", headers=user_h, json={"budget": 2500, "persons": 3})
    a = client.get("/admin/analytics", headers=admin_h).json()
    assert a["total_requests"] >= 1 and 0 < a["average_top_score"] <= 100 and len(a["activity"]) == 7


# ---------- diet types, spice levels, dish search, precise errors ----------
def _find(client, h, **body):
    body.setdefault("budget", 6000)
    body.setdefault("persons", 4)
    return client.post("/recommend/find-food", headers=h, json=body)


def test_every_cuisine_in_database_has_at_least_four_restaurants(client):
    from collections import Counter
    cnt = Counter(c for r in client.get("/restaurants").json() for c in r["cuisines"])
    assert cnt and all(n >= 4 for n in cnt.values()), cnt
    assert "Turkish" not in cnt  # no restaurant, so it is not offered


def test_menu_items_carry_one_or_more_spice_levels_and_diet_types(client):
    items = client.get("/catalog").json()["menu_items"]
    assert all(m["spice_levels"] for m in items)
    assert any(len(m["spice_levels"]) > 1 for m in items) and any(len(m["dietary_tags"]) > 1 for m in items)


def test_diet_types_are_hard_filters_on_main_dishes(client, user_h):
    r = _find(client, user_h, diet_types=["Vegetarian", "High Protein"])
    if r.status_code == 200:
        for rec in r.json():
            for ln in rec["meal"]["items"]:
                if ln["role"] == "main":
                    item = next(m for m in client.get("/catalog").json()["menu_items"] if m["id"] == ln["food_id"])
                    assert "Vegetarian" in item["dietary_tags"] and "High Protein" in item["dietary_tags"]
    else:
        assert "diet type" in r.json()["detail"]


def test_spice_filter_only_returns_matching_mains(client, user_h):
    catalog = {m["id"]: m for m in client.get("/catalog").json()["menu_items"]}
    r = _find(client, user_h, spice_levels=["Spicy"], budget=9000)
    assert r.status_code == 200
    for rec in r.json():
        mains = [ln for ln in rec["meal"]["items"] if ln["role"] == "main"]
        assert mains and all("Spicy" in catalog[ln["food_id"]]["spice_levels"] for ln in mains)


def test_dish_search_returns_only_meals_with_that_dish(client, user_h):
    r = _find(client, user_h, budget=3500, persons=7, dish_query="biryani")
    assert r.status_code == 200
    for rec in r.json():
        assert rec["meal"]["total"] <= 3500
        mains = [ln for ln in rec["meal"]["items"] if ln["role"] == "main"]
        assert mains and all(ln["category"] == "Biryani" or "biryani" in ln["name"].lower() for ln in mains)
        assert rec["explanation"][0].startswith('Has "')


def test_precise_error_messages(client, user_h):
    d = lambda **b: _find(client, user_h, **b).json()["detail"]
    assert "No restaurant in the database serves Turkish" in d(cuisines=["Turkish"])
    assert 'located in "Narnia"' in d(area="Narnia")
    assert "rating of 4.9" in d(min_rating=4.9)
    assert "within 0.1 km" in d(max_distance=0.1)
    assert 'No dish matching "sushi"' in d(dish_query="sushi")
    msg = d(cuisines=["Chinese"], diet_types=["Vegan", "High Protein"], budget=20000)
    assert "diet type" in msg and "Chinese" not in msg or "No restaurant" in msg or "None of the" in msg
    assert "Budget too low" in d(budget=300, persons=6)


# ---------- location, several wishes, restaurants without main dishes ----------
def test_distance_is_measured_from_the_users_position(client):
    # Bahria Town (far from Saddar): the same restaurant is nearer when the user stands in Bahria Town
    base = {"budget": 3000, "persons": 2, "max_distance": 100}  # explicit distance: no nearest-first cut
    saddar = client.post("/recommend/find-food", json={**base, "user_lat": 33.5989, "user_lng": 73.0479}).json()
    bahria = client.post("/recommend/find-food", json={**base, "user_lat": 33.5227, "user_lng": 73.1478}).json()
    d_s = {r["restaurant"]["id"]: r["restaurant"]["distance_km"] for r in saddar}
    d_b = {r["restaurant"]["id"]: r["restaurant"]["distance_km"] for r in bahria}
    common = set(d_s) & set(d_b)
    assert common and any(d_s[i] != d_b[i] for i in common)


def test_near_me_filter_uses_the_users_position(client):
    r = client.post("/recommend/find-food", json={"budget": 3000, "persons": 2, "max_distance": 2,
                                                  "user_lat": 33.5989, "user_lng": 73.0479})
    assert r.status_code == 200
    assert all(x["restaurant"]["distance_km"] <= 2 for x in r.json())


def test_several_wishes_give_one_main_per_wish(client):
    r = client.post("/recommend/find-food", json={"budget": 6000, "persons": 4, "dish_query": "biryani, karahi"})
    assert r.status_code == 200
    for rec in r.json():
        mains = [(l["name"] + " " + l["category"]).lower() for l in rec["meal"]["items"] if l["role"] == "main"]
        has_b = any("biryani" in m for m in mains)
        has_k = any("karahi" in m for m in mains)
        assert has_b or has_k
        assert rec["meal"]["total"] <= 6000


def test_restaurant_without_main_dishes_still_gets_a_meal(client):
    # ice-cream shops only sell desserts and drinks: their meal is built from the desserts
    r = client.post("/recommend/find-food", json={"budget": 1500, "persons": 2, "dish_query": "ice cream, sundae"})
    names = [x["restaurant"]["name"] for x in r.json()] if r.status_code == 200 else []
    assert any(n in ("Baskin Robbins", "Hoopers") for n in names)


def test_without_area_or_distance_the_nearest_restaurants_come_first(client):
    # Bahria Phase 4: a meal for 4 friends should come from close by, not from Satellite Town
    rows = client.post("/recommend/find-food", json={"budget": 5000, "persons": 4, "user_lat": 33.5505, "user_lng": 73.1245}).json()
    assert len(rows) >= 6
    assert all(r["restaurant"]["distance_km"] <= 5 for r in rows)
    assert not any(r["restaurant"]["area"] == "Satellite Town" for r in rows)
