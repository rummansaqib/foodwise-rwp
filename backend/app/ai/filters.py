"""
Hard filters for Find Food (mirror of src/ai/filters.ts).

  * Diet types and spice levels are multi-valued on a dish.
  * A MAIN dish must carry every selected diet type and be available at one of the selected spice levels.
  * Vegetarian / Vegan and allergens apply to every dish of the meal.
"""
import re
from dataclasses import dataclass
from typing import Callable, List

from app.ai.budget_optimizer import role_of

SPICE_ORDER = ["Mild", "Medium", "Spicy"]


@dataclass
class Constraint:
    label: str
    kind: str                      # diet | spice | health
    ok: Callable[[object], bool]   # True when the dish is acceptable (or the constraint does not apply)


def item_spice_levels(f) -> List[str]:
    levels = getattr(f, "spice_levels", None)
    return list(levels) if levels else [f.spice_level or "Mild"]


def has_diet_type(f, t: str) -> bool:
    tags = f.dietary_tags or []
    if t == "Vegetarian":
        return bool(f.vegetarian or f.vegan or "Vegetarian" in tags)
    if t == "Vegan":
        return bool(f.vegan or "Vegan" in tags)
    if t == "No Preference":
        return True
    return t in tags


def build_constraints(restrictions, dietary_preference, diet_types, spice_levels) -> List[Constraint]:
    out: List[Constraint] = []
    for r in restrictions or []:
        if r == "Vegetarian":
            ok = lambda f: has_diet_type(f, "Vegetarian")
        elif r == "Vegan":
            ok = lambda f: has_diet_type(f, "Vegan")
        else:
            ok = (lambda rr: (lambda f: rr not in (f.allergens or [])))(r)
        out.append(Constraint(f"{r} (from your Health Profile)", "health", ok))

    types = [t for t in (diet_types or []) if t != "No Preference"]
    if not types and dietary_preference in ("Vegetarian", "Vegan"):
        out.append(Constraint(f"{dietary_preference} preference (from your Health Profile)", "diet",
                              (lambda p: (lambda f: has_diet_type(f, p)))(dietary_preference)))
    for t in types:
        def ok(f, t=t):
            if role_of(f.category) == "main":
                return has_diet_type(f, t)
            if t in ("Vegetarian", "Vegan"):
                return has_diet_type(f, t)
            if t == "Low Sugar":
                return (f.sugar or 0) <= 10
            if t == "Lower Fat":
                return (f.fat or 0) <= 20
            return True
        out.append(Constraint(f'diet type "{t}"', "diet", ok))

    if spice_levels:
        wanted = list(spice_levels)

        def ok_spice(f):
            if role_of(f.category) not in ("main", "starter"):
                return True
            return any(s in wanted for s in item_spice_levels(f))
        out.append(Constraint("spice level " + " or ".join(wanted), "spice", ok_spice))
    return out


def passes_all(f, cons) -> bool:
    return all(c.ok(f) for c in cons)


def restaurant_passes(items, cons) -> bool:
    return any(role_of(f.category) == "main" and passes_all(f, cons) for f in items)


# ------------------------------------------------------------------ dish search
_ALIASES = {"biriyani": "biryani", "briyani": "biryani", "burgar": "burger", "chiken": "chicken"}


def query_tokens(q: str) -> List[str]:
    return [_ALIASES.get(t, t) for t in re.split(r"[^a-z0-9]+", (q or "").lower()) if len(t) > 1]


def split_wishes(query: str) -> List[str]:
    """"biryani, burger" -> ["biryani", "burger"]  (people who want different things)."""
    return [w.strip() for w in re.split(r"[,;]", query or "") if query_tokens(w)]


def matches_dish(f, query: str) -> bool:
    wishes = split_wishes(query)
    if len(wishes) > 1:
        return any(matches_dish(f, w) for w in wishes)
    tokens = query_tokens(query)
    if not tokens:
        return True
    hay = f"{f.name} {f.category} {' '.join(f.ingredients or [])}".lower()
    return all(t in hay or (t.endswith("s") and t[:-1] in hay) for t in tokens)
