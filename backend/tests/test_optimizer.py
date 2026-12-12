from types import SimpleNamespace as NS

from app.ai.budget_optimizer import optimize_meal


def item(i, name, cat, price, serves, cal=400, protein=20, popular=False):
    return NS(id=i, name=name, category=cat, price=price, serves_persons=serves, calories=cal,
              protein=protein, popular=popular)


MENU = [
    item(1, "Chicken Karahi (Half)", "Karahi", 1800, 2, 420, 34, True),
    item(2, "Chicken Karahi (Full)", "Karahi", 3400, 4, 420, 34),
    item(3, "Mutton Karahi (Half)", "Karahi", 3100, 2, 480, 38),
    item(4, "Seekh Kebab", "BBQ", 900, 2, 360, 30),
    item(5, "Roti", "Roti/Naan", 35, 1, 150, 4),
    item(6, "Raita", "Salad", 150, 2, 90, 3),
    item(7, "Soft Drink", "Beverage", 130, 1, 140, 0),
    item(8, "Kheer", "Dessert", 300, 1, 330, 5),
]


def feeds(meal):
    return sum(l["serves_total"] for l in meal["items"] if l["role"] == "main")


def test_every_person_gets_a_main_portion_and_budget_is_respected():
    for persons in (1, 2, 5, 8, 13):
        for budget in (1000, 3000, 8000, 20000):
            m = optimize_meal(MENU, budget, persons)
            if m is None:
                continue
            assert m["total"] <= budget
            assert feeds(m) >= persons, (persons, budget, m["items"])


def test_one_dish_never_feeds_a_big_group():
    m = optimize_meal(MENU, 12000, 5)
    mains = [l for l in m["items"] if l["role"] == "main"]
    assert feeds(m) >= 5 and sum(l["quantity"] for l in mains) >= 2


def test_bread_and_drinks_scale_with_people():
    m = optimize_meal(MENU, 8000, 5)
    roles = {l["role"]: l for l in m["items"]}
    assert roles["bread"]["quantity"] == 10      # 2 rotis per person with karahi
    assert roles["drink"]["quantity"] == 5


def test_more_budget_means_more_or_better_food():
    totals = [optimize_meal(MENU, b, 4)["total"] for b in (2500, 5000, 9000, 15000)]
    assert totals == sorted(totals) and totals[-1] > totals[0]


def test_too_small_budget_returns_none():
    assert optimize_meal(MENU, 500, 5) is None
