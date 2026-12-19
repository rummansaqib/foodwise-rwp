"""
Budget & Group Meal Optimizer (v2) - Python twin of src/ai/budgetOptimizer.ts.

Builds ONE realistic meal for `persons` people that never exceeds the budget
and grows sensibly when the budget grows.

Portion model
  - every menu item has `serves_persons` = how many people one unit feeds;
  - the MAIN dishes must together feed every person (sum(qty*serves) >= persons);
  - breads are added for karahi/curry (2 per person) and BBQ (1 per person),
    one drink per person;
  - extra money buys a salad, starters, desserts, better and more varied mains
    and finally extra helpings, until a satiety ceiling (~1300-1700 kcal per
    person) is reached.

Algorithm
  1. cheapest way to feed everyone (unbounded-knapsack DP over servings);
  2. reserve money for essentials (bread, drinks) if affordable;
  3. upgrade mains by repeated swaps with the best quality gain per rupee;
  4. add salad / starters / desserts while money and satiety allow;
  5. spend what is left on upgrades and, if still unsatisfied, extra helpings.
"""
import math
from typing import List, Optional

KCAL_ADDON_LIMIT = 1700
KCAL_EXTRA_LIMIT = 1300
ROLE_ORDER = ["main", "bread", "starter", "salad", "drink", "dessert"]

_ROLE = {"Roti/Naan": "bread", "Salad": "salad", "Beverage": "drink", "Dessert": "dessert", "Sides": "starter"}


def role_of(category: str) -> str:
    return _ROLE.get(category, "main")


def _serves(f) -> int:
    return max(1, int(f.serves_persons or 1))


def _quality(f) -> float:
    return (1 if getattr(f, "popular", False) else 0) + min(f.protein or 0, 45) / 45 \
        + 0.6 * min(1.0, f.price / max(1, _serves(f)) / 1500)


def _cover(units) -> int:
    return sum(_serves(u) for u in units)


def _cost(units) -> float:
    return sum(u.price for u in units)


def _min_cover(mains, persons):
    INF = 1e15
    dp = [INF] * (persons + 1)
    pick = [None] * (persons + 1)
    prev = [-1] * (persons + 1)
    dp[0] = 0
    for s in range(persons):
        if dp[s] >= INF:
            continue
        for m in mains:
            t = min(persons, s + _serves(m))
            c = dp[s] + m.price
            if c < dp[t]:
                dp[t], pick[t], prev[t] = c, m, s
    if dp[persons] >= INF:
        return None
    units, s = [], persons
    while s > 0:
        units.append(pick[s])
        s = prev[s]
    return units


def _plan_score(units, persons) -> float:
    distinct = len({u.id for u in units})
    waste = max(0, _cover(units) - persons)
    return sum(_quality(u) for u in units) + 0.7 * distinct - 0.15 * waste


def _upgrade_mains(units, mains, persons, cap, locked=0):
    """`locked` = number of leading units that must stay (dishes the user asked for)."""
    plan = list(units)
    for _ in range(60):
        base = _plan_score(plan, persons)
        base_cost = _cost(plan)
        best_i, best_c, best_ratio = -1, None, 0.0
        seen = set()
        for i, u in enumerate(plan):
            if i < locked or u.id in seen:
                continue
            seen.add(u.id)
            for c in mains:
                if c.id == u.id:
                    continue
                nxt = plan[:i] + [c] + plan[i + 1:]
                if _cover(nxt) < persons:
                    continue
                delta = c.price - u.price
                if base_cost + delta > cap:
                    continue
                gain = _plan_score(nxt, persons) - base
                if gain <= 0.001:
                    continue
                ratio = gain / max(1, delta)
                if best_c is None or ratio > best_ratio:
                    best_i, best_c, best_ratio = i, c, ratio
        if best_c is None:
            break
        plan[best_i] = best_c
    return plan


def cheapest_cover_cost(menu_items: List, persons: int) -> Optional[float]:
    """Cheapest cost of the MAIN dishes that feed `persons` people (None if impossible)."""
    items = [m for m in menu_items if m.price > 0]
    mains = [m for m in items if role_of(m.category) == "main"] or items
    if not mains:
        return None
    units = _min_cover(mains, max(1, int(persons)))
    return _cost(units) if units else None


def optimize_meal(menu_items: List, budget: float, persons: int, required: Optional[List] = None) -> Optional[dict]:
    """`required` = main dishes the meal must contain (one per wish when people want different things)."""
    persons = max(1, int(persons))
    required = list(required or [])[:persons]
    items = [m for m in menu_items if m.price and m.price > 0]
    if not items or budget <= 0:
        return None

    def by_role(role):
        return [m for m in items if role_of(m.category) == role]

    mains = by_role("main") or items

    # 1. cheapest way to feed everybody (the required dishes first, then the cheapest cover of the rest)
    remaining = persons - _cover(required)
    rest_units = _min_cover(mains, remaining) if remaining > 0 else []
    if rest_units is None:
        return None
    base_units = required + rest_units
    base_cost = _cost(base_units)
    if base_cost > budget:
        return None

    # 2. essentials
    breads = sorted(by_role("bread"), key=lambda m: m.price)
    drinks = sorted(by_role("drink"), key=lambda m: m.price)

    def bread_for(units):
        if not breads:
            return {"item": None, "qty": 0, "cost": 0}
        karahi_curry = any(u.category in ("Karahi", "Curry") for u in units)
        bbq = any(u.category == "BBQ" for u in units)
        qty = 2 * persons if karahi_curry else persons if bbq else 0
        return {"item": breads[0], "qty": qty, "cost": qty * breads[0].price}

    drink_cost = persons * drinks[0].price if drinks else 0
    reserve = 0.0
    with_bread = False
    with_drinks = False
    b0 = bread_for(base_units)
    if b0["qty"] and base_cost + b0["cost"] <= budget:
        reserve += b0["cost"]
        with_bread = True
    if drink_cost and base_cost + reserve + drink_cost <= budget:
        reserve += drink_cost
        with_drinks = True

    # 3. upgrade mains
    has_extras = len(by_role("salad")) + len(by_role("starter")) + len(by_role("dessert")) > 0
    main_cap = max(base_cost, min(budget - reserve, budget * 0.6 if has_extras else budget - reserve))
    units = _upgrade_mains(base_units, mains, persons, main_cap, len(required))

    bread = bread_for(units)
    bread_on = with_bread or (bread["qty"] > 0 and _cost(units) + bread["cost"] + (drink_cost if with_drinks else 0) <= budget)
    if bread["qty"] == 0:
        bread_on = False

    extras = []  # dicts: item, qty, role

    def spent():
        return (_cost(units) + (bread["cost"] if bread_on else 0) + (drink_cost if with_drinks else 0)
                + sum(e["item"].price * e["qty"] for e in extras))

    def kcal_pp():
        k = sum(_serves(u) * (u.calories or 0) for u in units)
        if bread_on and bread["item"] is not None:
            k += bread["qty"] * (bread["item"].calories or 0)
        if with_drinks:
            k += persons * (drinks[0].calories or 0)
        k += sum(e["qty"] * _serves(e["item"]) * (e["item"].calories or 0) for e in extras)
        return k / persons

    if spent() > budget:
        bread_on = False

    # 4. add-ons
    def try_add(role, per_person_units, exclude):
        pool = sorted((i for i in by_role(role) if i.id not in exclude and i.id not in {u.id for u in units}),
                      key=lambda i: (-_quality(i), i.price))
        for item in pool:
            qty = persons if per_person_units else math.ceil(persons / _serves(item))
            if spent() + qty * item.price > budget:
                continue
            if kcal_pp() + (qty * _serves(item) * (item.calories or 0)) / persons > KCAL_ADDON_LIMIT:
                continue
            extras.append({"item": item, "qty": qty, "role": role})
            return True
        return False

    for role in ["salad", "starter", "dessert", "starter", "dessert", "salad", "starter", "dessert"]:
        try_add(role, role == "dessert", [e["item"].id for e in extras])

    # 5. spend the rest
    room = budget - (spent() - _cost(units))
    prev_units, prev_bread, prev_bread_on = units, bread, bread_on
    units = _upgrade_mains(units, mains, persons, room, len(required))
    bread = bread_for(units)
    if bread["qty"] == 0:
        bread_on = False
    elif not bread_on and spent() + bread["cost"] <= budget:
        bread_on = True
    if spent() > budget:
        units, bread, bread_on = prev_units, prev_bread, prev_bread_on

    best_main = sorted(mains, key=lambda m: (-_quality(m), m.price))
    for _ in range(12):
        if kcal_pp() >= KCAL_EXTRA_LIMIT:
            break
        add = next((m for m in best_main if spent() + m.price <= budget
                    and kcal_pp() + (_serves(m) * (m.calories or 0)) / persons <= KCAL_ADDON_LIMIT), None)
        if add is None:
            break
        units = units + [add]

    # lines
    line_map = {}

    def add_line(food, qty, role):
        key = (food.id, role)
        if key in line_map:
            ln = line_map[key]
            ln["quantity"] += qty
            ln["line_total"] += qty * food.price
            ln["serves_total"] += qty * _serves(food)
            return
        line_map[key] = {
            "food_id": food.id, "name": food.name, "quantity": qty, "unit_price": food.price,
            "line_total": qty * food.price, "role": role, "serves_total": qty * _serves(food),
            "serves_each": _serves(food), "category": food.category, "item": food,
        }

    for u in units:
        add_line(u, 1, "main")
    if bread_on and bread["item"] is not None:
        add_line(bread["item"], bread["qty"], "bread")
    if with_drinks:
        add_line(drinks[0], persons, "drink")
    for e in extras:
        add_line(e["item"], e["qty"], e["role"])

    lines = sorted(line_map.values(), key=lambda l: ROLE_ORDER.index(l["role"]))
    total = sum(l["line_total"] for l in lines)
    if total > budget:
        return None
    kcal = sum(l["serves_total"] * (l["item"].calories or 0) for l in lines) / persons

    return {
        "items": lines,
        "total": round(total, 2),
        "remaining_budget": round(budget - total, 2),
        "budget_used_percent": round((total / budget) * 100),
        "per_person": round(total / persons, 2),
        "calories_per_person": round(kcal),
    }
