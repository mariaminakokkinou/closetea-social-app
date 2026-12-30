#!/usr/bin/env python3
"""Generate a reproducible, isolated synthetic CLOSetea social network."""

from __future__ import annotations

import csv
import json
import random
import re
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
OUTPUT = PUBLIC / "synthetic" / "demo-data.json"
ANALYTICS_OUTPUT = ROOT / "data" / "synthetic" / "analytics-events.json"
AVATARS = PUBLIC / "synthetic" / "avatars"
SEED = 20261230
REFERENCE_TIME = datetime(2026, 12, 30, 12, 0, tzinfo=timezone.utc)
VALID_CATEGORIES = {"Tops", "Knitwear", "Bottoms", "Outerwear", "Dresses", "Shoes", "Accessories"}
AESTHETICS = [
    "Scandinavian minimal", "Streetwear", "Contemporary chic", "Vintage", "Old money",
    "Sporty", "Casual", "Y2K", "Business casual", "Modern luxury", "Alternative",
    "Gender-neutral fashion",
]
INFLUENCERS = {
    0: "mara.in.motion", 1: "theo.afterhours", 2: "imani.edit", 3: "juleswearswell",
    4: "noah.inlayers", 5: "sundaywithines", 6: "cleo.archive",
}
REQUESTED_PROFILES = [
    {
        "username": "chaniwk", "name": "Chani Wren", "initials": "CW",
        "aesthetic": "Chic, office style, minimal",
        "bio": "A considered workweek wardrobe, with a softer layer for the walk home.",
        "tags": ["Chic", "Office style", "Minimal"],
        "preferredColors": ["black", "beige", "white", "brown", "burgundy"],
        "favoriteCategories": ["Outerwear", "Bottoms", "Tops", "Shoes", "Knitwear"],
        "preferredOccasions": ["Office", "Work", "Dinner", "Everyday"],
        "keywords": ["blazer", "tailored", "shirt", "loaf", "trouser", "knit"],
        "isPublic": True, "wardrobePublic": True,
    },
    {
        "username": "sophiaathanasiou_", "name": "Sophie Vale", "initials": "SV",
        "aesthetic": "Minimal, simplicity, gym",
        "bio": "Simple layers for a studio class, a long walk, and everything after.",
        "tags": ["Minimal", "Activewear", "Gym"],
        "preferredColors": ["black", "grey", "white", "cream", "sage"],
        "favoriteCategories": ["Tops", "Knitwear", "Bottoms", "Shoes"],
        "preferredOccasions": ["Gym", "Pilates", "Everyday", "Campus"],
        "keywords": ["jogger", "hoodie", "sweatshirt", "sneaker", "cropped", "tank"],
        "isPublic": True, "wardrobePublic": False,
    },
    {
        "username": "antonis_thomais", "name": "Antonis North", "initials": "AN",
        "aesthetic": "Old money, luxury menswear",
        "bio": "Quiet classics, well-worn knits, and a shirt for the longer lunch.",
        "tags": ["Old money", "Menswear", "Classic"],
        "preferredColors": ["navy", "cream", "beige", "brown", "olive"],
        "favoriteCategories": ["Tops", "Knitwear", "Bottoms", "Shoes", "Outerwear"],
        "preferredOccasions": ["Work", "Dinner", "Travel", "Everyday"],
        "keywords": ["polo", "linen", "shirt", "knit", "loaf", "jacket"],
        "isPublic": True, "wardrobePublic": True,
    },
    {
        "username": "mariaminakokkinou", "name": "Mia Rose", "initials": "MR",
        "aesthetic": "Pink Pilates aesthetic and chic",
        "bio": "A blush-toned class kit and something polished for the rest of the day.",
        "tags": ["Pink Pilates", "Chic", "Activewear"],
        "preferredColors": ["baby pink", "blush", "cream", "white", "burgundy"],
        "favoriteCategories": ["Tops", "Knitwear", "Bottoms", "Dresses"],
        "preferredOccasions": ["Pilates", "Gym", "Coffee run", "Everyday"],
        "keywords": ["pink", "leggings", "active", "cropped", "cardigan", "fitted"],
        "isPublic": False, "wardrobePublic": False,
    },
    {
        "username": "ted_lappas", "name": "Ted West", "initials": "TW",
        "aesthetic": "Men's casual, university",
        "bio": "Campus days, comfortable shoes, and the hoodie that is always in rotation.",
        "tags": ["Men's casual", "University", "Everyday"],
        "preferredColors": ["navy", "grey", "black", "white", "denim"],
        "favoriteCategories": ["Knitwear", "Tops", "Bottoms", "Shoes", "Outerwear"],
        "preferredOccasions": ["Campus", "Everyday", "Study", "Weekend"],
        "keywords": ["hoodie", "jean", "sneaker", "tee", "jacket", "sweatshirt"],
        "isPublic": True, "wardrobePublic": True,
    },
]
CREATOR_FOLLOWER_TARGETS = {
    "demo-001": 32500, "demo-002": 27100, "demo-003": 22750,
    "demo-004": 19600, "demo-005": 16250, "demo-006": 15800, "demo-007": 15000,
}
FIRST_NAMES = [
    "Mara", "Theo", "Imani", "Jules", "Noah", "Cleo", "Asha", "Rory", "Sofia", "Kai",
    "Nina", "Elliot", "Amara", "Felix", "Leila", "Micah", "Zara", "Rowan", "Elena", "Ari",
    "Talia", "Miles", "Priya", "August", "Nico", "Simone", "Jamie", "Lena", "Drew", "Sana",
    "Eden", "Rafael", "Mina", "Quinn", "Anika", "Ellis", "Camila", "Remy", "Dalia", "Owen",
    "Freya", "Malik", "Tess", "Avery", "Nadia", "Kit", "Yara", "Leo", "Maya", "Sam",
    "Iris", "Dev", "Gia", "Emery", "Lila", "Andre", "Nell", "Arlo", "Amina", "Cameron",
    "Zoe", "Idris", "Esme", "Parker", "Mariam", "Jude", "Suki", "Robin", "Celeste", "Finn",
    "Rhea", "Milan", "Luca", "Aya", "Shiloh", "Demi", "Kiran", "Mabel", "Tariq", "Sloane",
    "Alma", "Rio", "Etta", "Basil", "Noor", "Indie", "Tomas", "Miko", "Brielle", "Cruz",
    "Ayla", "Ezra", "Lior", "Wren", "Sage", "Valentina", "Zain", "Maren", "Omar", "Elodie",
]
LAST_NAMES = [
    "Bennett", "Okafor", "Sato", "Reed", "Mensah", "Moreau", "Kim", "Alvarez", "Shah", "Morgan",
    "Brooks", "Nakamura", "James", "Costa", "Singh", "Ellis", "Laurent", "Chen", "Rivera", "Hayes",
    "Patel", "Clarke", "Wells", "Tanaka", "Davis", "Kaur", "Romano", "Bailey", "Nguyen", "Price",
    "Adams", "Foster", "Haddad", "Park", "Walker", "Diaz", "Lewis", "Bishop", "Yamamoto", "Green",
    "Martin", "Stone", "Adeyemi", "Miller", "Turner", "Ali", "Fox", "Gray", "Perry", "Evans",
    "Bell", "Klein", "Sullivan", "White", "Ito", "Murphy", "Shaw", "Baker", "Ross", "Carter",
    "Young", "Flores", "Ward", "Liu", "Collins", "King", "Campbell", "Hill", "Scott", "Wong",
    "Baumann", "Ahmed", "Diaz", "Price", "Larsen", "Dunn", "Santos", "Brown", "Gordon", "Mori",
    "Rossi", "Ford", "Yusuf", "Parker", "Mendez", "Reyes", "Grant", "Cho", "Howard", "Wood",
    "Khan", "Tate", "Fischer", "Jameson", "Lowe", "Ali", "West", "Bowie", "Lane", "Doyle",
]
BIO_DETAILS = [
    "a very good coat", "denim that gets better with time", "quiet mornings and loud earrings",
    "pieces with a little history", "easy layers and a long walk home", "getting dressed without overthinking it",
    "good tailoring, bad coffee", "colour when the week needs it", "a small closet with big plans",
    "soft knits and city air", "finding the fun in getting dressed", "clothes that feel like me",
    "a proper trouser and a free afternoon", "the one bag I take everywhere", "repeating the things I love",
    "vintage shops and sensible shoes", "a clean line with one odd detail", "weekend markets and worn-in jeans",
    "taking the long way to dinner", "making my own uniform",
]
BIO_ROUTINES = [
    "the train platform", "slow Saturdays", "life between studio and supper", "whatever the weather brings",
    "a walk before the inbox", "the school-run coffee stop", "late trains and early plans", "a city with good corners",
    "workdays that turn into dinner", "my next little adventure", "the days that need no occasion",
    "the first cold morning", "the last table at the café", "the walk home after a long week",
    "a calendar full of small things", "whatever feels comfortable today", "the gap between meetings",
    "an afternoon with nowhere to be", "my current neighbourhood", "the good light on the way home",
]
PREFERRED_COLORS = [
    ["black", "cream", "stone"], ["navy", "white", "camel"], ["burgundy", "charcoal", "ivory"],
    ["olive", "denim blue", "cream"], ["brown", "ecru", "soft grey"], ["red", "black", "silver"],
    ["chocolate", "oat", "forest green"], ["grey", "blue", "white"], ["butter yellow", "denim", "brown"],
    ["plum", "black", "cream"], ["khaki", "white", "rust"], ["pink", "red", "washed denim"],
]
OCCASIONS = [
    ["Everyday", "Coffee run", "Weekend plans"], ["Work", "Gallery visit", "Dinner"],
    ["Campus", "Everyday", "A day outside"], ["Dinner", "Celebration", "Date night"],
    ["Travel", "Work", "Weekend plans"], ["Everyday", "Studio day", "Walk"],
    ["Work", "Dinner", "City errands"], ["Party", "Weekend plans", "Concert"],
    ["Work", "Presentation", "Dinner"], ["Dinner", "Celebration", "Gallery visit"],
    ["Concert", "Everyday", "Night out"], ["Everyday", "Work", "Travel"],
]
CAPTIONS = [
    "Sunday uniform.", "Coffee run fit.", "Keeping it simple today.", "Little dinner look.",
    "Currently living in this jacket.", "Wore this on the long way home.", "A good day for layers.",
    "The easy one I keep coming back to.", "Nothing new, just a favourite.", "A little colour for the week.",
    "Out the door before I could change my mind.", "The trousers are doing the work.", "Soft layers, clear plans.",
    "For a table by the window.", "This knit has plans of its own.", "A borrowed bit of sunshine.",
    "One more reason to leave the house.", "An old favourite, styled differently.", "The weather made the call.",
    "A small love note to good denim.", "Same shoes, new story.", "Today called for the comfortable option.",
    "A little sharper than my usual.", "Taking this one into the weekend.", "Dressed for the walk, stayed for dinner.",
    "Nothing complicated; that was the point.", "A good coat fixes the forecast.", "The first thing I reached for.",
    "Somewhere between errands and an occasion.", "Repeating a look is the whole idea.",
]
COMMENT_TEXTS = [
    "That colour is so good on you.", "The layers are perfect.", "Saving this for later.",
    "A very good Sunday look.", "Love the shape of this.", "This feels so you.",
    "Where is this going? I want to come too.", "The shoes make it.", "Such a lovely palette.",
    "I would wear this all week.", "That jacket has main-character energy.", "A yes from me.",
    "The details are doing everything.", "Need a day like this.", "Simple and so considered.",
    "This is making me rethink my closet.", "Perfect for this weather.", "Such a good repeat outfit.",
]
SYNTHETIC_BRANDS = ["Morrow & Thread", "Soft Hours Studio", "Common Ground Goods", "Sunday Form"]
TAG_WORDS = {
    "Scandinavian minimal": ["clean lines", "considered layers", "quiet palette"],
    "Streetwear": ["relaxed fit", "city layers", "utility detail"],
    "Contemporary chic": ["modern tailoring", "polished ease", "clean silhouette"],
    "Vintage": ["pre-loved feel", "heritage shape", "archive mood"],
    "Old money": ["classic layers", "timeless polish", "quiet luxury"],
    "Sporty": ["off-duty", "easy movement", "athletic detail"],
    "Casual": ["everyday ease", "soft layers", "weekend uniform"],
    "Y2K": ["playful shape", "throwback mood", "colour pop"],
    "Business casual": ["workday polish", "relaxed tailoring", "desk to dinner"],
    "Modern luxury": ["refined texture", "quiet statement", "evening ease"],
    "Alternative": ["dark layers", "unexpected detail", "independent spirit"],
    "Gender-neutral fashion": ["shared wardrobe", "fluid layers", "easy structure"],
}
NEUTRAL = {"black", "white", "ivory", "cream", "grey", "gray", "beige", "taupe", "charcoal", "navy", "stone"}


def iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def load_catalog() -> list[dict]:
    products = []
    for filename in ("products.csv", "products2.csv"):
        with (PUBLIC / "clothing" / filename).open(newline="", encoding="utf-8-sig") as source:
            for product in csv.DictReader(source):
                image = product.get("image", "")
                file_path = PUBLIC / image.lstrip("/") if image.startswith("/") else None
                if (
                    product.get("category") in VALID_CATEGORIES
                    and image
                    and file_path
                    and file_path.is_file()
                    and not product.get("reviewStatus", "").startswith("needs source")
                ):
                    products.append(product)
    return products


def material_for(product: dict) -> str:
    name = product["name"].lower()
    for token, material in (
        ("denim", "Denim (inferred)"), ("satin", "Satin (inferred)"),
        ("leather", "Leather-look (inferred)"), ("knit", "Knit blend (inferred)"),
        ("wool", "Wool blend (inferred)"), ("linen", "Linen blend (inferred)"),
    ):
        if token in name:
            return material
    return "Not specified in source collection"


def season_for(product: dict) -> str:
    text = f'{product["name"]} {product.get("subcategory", "")}'.lower()
    if product["category"] in {"Outerwear", "Knitwear"} or any(term in text for term in ("coat", "puffer", "wool", "turtleneck")):
        return "Autumn/Winter"
    if product["category"] in {"Dresses", "Shoes"} or any(term in text for term in ("sleeveless", "short sleeve", "sandal")):
        return "Spring/Summer"
    return "All season"


def svg_avatar(initials: str, index: int) -> str:
    palette = [
        ("#e9d9ce", "#765956", "#f7eee8"), ("#d9dfd3", "#586754", "#f1f0e8"),
        ("#e3d9e7", "#715c77", "#f4edf3"), ("#e8dfc8", "#8a6c42", "#f8f3e5"),
        ("#d6e0e4", "#526c76", "#edf4f5"), ("#e4d4d6", "#85585e", "#f8eeee"),
    ]
    background, hair, shirt = palette[index % len(palette)]
    face_x = 44 + (index % 5 - 2)
    hair_style = index % 3
    hair_shape = (
        f'<path d="M{face_x-18} 43c0-21 11-30 19-30 15 0 21 12 19 31l-5 9H{face_x-14}z" fill="{hair}"/>'
        if hair_style == 0 else
        f'<path d="M{face_x-20} 46c0-24 12-34 21-34 16 0 22 13 20 35l-8 13H{face_x-16}z" fill="{hair}"/>'
        if hair_style == 1 else
        f'<path d="M{face_x-19} 42c2-20 12-29 20-29 15 0 20 12 18 31l-7 9H{face_x-15}z" fill="{hair}"/>'
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88">'
        f'<rect width="88" height="88" rx="44" fill="{background}"/>'
        f'<path d="M13 88c2-19 13-29 31-29s29 10 31 29" fill="{shirt}"/>'
        f'{hair_shape}<ellipse cx="{face_x}" cy="43" rx="15" ry="19" fill="#bd8e72"/>'
        f'<path d="M{face_x-14} 38c2-15 10-23 20-22 9 1 13 8 14 17-8-1-17-5-22-12-1 7-6 13-12 17" fill="{hair}"/>'
        f'<circle cx="{face_x-5}" cy="44" r="1.2" fill="#4f403a"/>'
        f'<circle cx="{face_x+5}" cy="44" r="1.2" fill="#4f403a"/>'
        f'<path d="M{face_x-3} 52q3 2 6 0" fill="none" stroke="#815d55" stroke-width="1.2"/>'
        f'<text x="44" y="82" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" '
        f'font-weight="700" fill="#5f514b">{initials}</text></svg>'
    )


def item_counts(rng: random.Random, wardrobe_size: int) -> dict[str, int]:
    counts = {"Tops": 12, "Knitwear": 3, "Bottoms": 4, "Outerwear": 7, "Dresses": 3, "Shoes": 2, "Accessories": 1}
    for _ in range(wardrobe_size - sum(counts.values())):
        category = rng.choices(
            ["Tops", "Knitwear", "Bottoms", "Outerwear", "Dresses", "Shoes", "Accessories"],
            weights=[30, 12, 17, 18, 9, 9, 5], k=1,
        )[0]
        counts[category] += 1
    return counts


def compatible(first: dict, second: dict) -> bool:
    first_colors = {part.lower() for part in re.split(r"[\s/-]+", first["color"]) if part}
    second_colors = {part.lower() for part in re.split(r"[\s/-]+", second["color"]) if part}
    return bool(first_colors & second_colors) or bool(first_colors & NEUTRAL) or bool(second_colors & NEUTRAL)


def pick_outfit(rng: random.Random, wardrobe: list[dict], aesthetic: str, season: str, occasion: str) -> list[dict]:
    by_category = {category: [item for item in wardrobe if item["category"] == category] for category in VALID_CATEGORIES}
    shoes = by_category["Shoes"]
    if rng.random() < 0.31 and by_category["Dresses"]:
        dress = rng.choice(by_category["Dresses"])
        shoe = rng.choice([item for item in shoes if compatible(dress, item)] or shoes)
        outfit = [dress, shoe]
    else:
        tops = by_category["Tops"] + by_category["Knitwear"]
        top = rng.choice(tops)
        bottom = rng.choice([item for item in by_category["Bottoms"] if compatible(top, item)] or by_category["Bottoms"])
        shoe = rng.choice([item for item in shoes if compatible(bottom, item)] or shoes)
        outfit = [top, bottom, shoe]
    if season in {"Autumn", "Winter"} or rng.random() < 0.34:
        layers = [item for item in by_category["Outerwear"] if all(compatible(item, current) for current in outfit[:2])]
        if layers:
            outfit.append(rng.choice(layers))
    if by_category["Accessories"] and rng.random() < 0.21:
        outfit.append(rng.choice(by_category["Accessories"]))
    return outfit


def make_item(profile: dict, product: dict, item_id: str, rng: random.Random) -> dict:
    uploaded = REFERENCE_TIME - timedelta(days=rng.randint(0, 90), hours=rng.randint(0, 23))
    return {
        "id": item_id,
        "ownerId": profile["id"],
        "name": product["name"],
        "category": product["category"],
        "subcategory": product.get("subcategory", ""),
        "color": product["color"],
        "material": material_for(product),
        "season": season_for(product),
        "styleTags": [profile["aesthetic"], *profile.get("styleTags", TAG_WORDS.get(profile["aesthetic"], [])[:2])],
        "occasions": profile["preferredOccasions"][:3],
        "image": product["image"],
        "uploadDate": iso(uploaded),
        "createdAt": iso(uploaded),
        "sourceType": "reused",
        "sourceProductId": product["id"],
        "visibility": "public" if profile["wardrobePublic"] else "private",
        "gender": product.get("gender") or "Unisex",
        "description": product.get("description", ""),
    }


def make_post(profile: dict, wardrobe: list[dict], post_index: int, rng: random.Random, sponsored: bool = False) -> dict:
    occasion = rng.choice(profile["preferredOccasions"])
    season = rng.choice(["Spring", "Summer", "Autumn", "Winter"])
    outfit_items = pick_outfit(rng, wardrobe, profile["aesthetic"], season, occasion)
    created_at = REFERENCE_TIME - timedelta(days=rng.randint(0, 110), hours=rng.randint(0, 23))
    post_id = f"{profile['id']}-post-{post_index + 1:02d}"
    style_tags = profile.get("styleTags", TAG_WORDS.get(profile["aesthetic"], [])[:1])
    return {
        "id": post_id,
        "author": profile["id"],
        "createdAt": iso(created_at),
        "date": "Today" if (REFERENCE_TIME - created_at).days == 0 else f"{(REFERENCE_TIME - created_at).days}d",
        "caption": rng.choice(CAPTIONS),
        "mood": occasion,
        "itemIds": [item["id"] for item in outfit_items],
        "likes": [],
        "comments": [],
        "saves": [],
        "occasion": occasion,
        "season": season,
        "styleTags": [profile["aesthetic"], occasion, season, *style_tags[:1]],
        "visibility": "public" if profile["isPublic"] else "private",
        "imageType": "outfit-composition",
        "sponsored": sponsored,
        "brandName": rng.choice(SYNTHETIC_BRANDS) if sponsored else None,
    }


def add_interaction_event(
    events: list[dict], event_id: int, event_type: str, actor_id: str, target_id: str,
    created_at: str, post_id: str | None = None, **values: int,
) -> int:
    event = {
        "id": f"event-{event_id:07d}",
        "type": event_type,
        "actorId": actor_id,
        "targetId": target_id,
        "createdAt": created_at,
    }
    if post_id:
        event["postId"] = post_id
    event.update(values)
    events.append(event)
    return event_id + 1


def main() -> None:
    rng = random.Random(SEED)
    extra_rng = random.Random(SEED + 1)
    catalog = load_catalog()
    by_category = {category: [item for item in catalog if item["category"] == category] for category in VALID_CATEGORIES}
    profiles = []
    profile_items: dict[str, list[dict]] = {}
    used_usernames: set[str] = set()
    for index in range(100):
        user_id = f"demo-{index + 1:03d}"
        first = FIRST_NAMES[index]
        last = LAST_NAMES[(index * 17 + index // len(FIRST_NAMES)) % len(LAST_NAMES)]
        username = INFLUENCERS.get(index, f"{first}.{last}".lower())
        if username in used_usernames:
            username = f"{username}.{index + 1}"
        used_usernames.add(username)
        aesthetic = AESTHETICS[index % len(AESTHETICS)]
        details = BIO_DETAILS[index % len(BIO_DETAILS)]
        routine = BIO_ROUTINES[(index * 7 + (index // len(BIO_DETAILS)) * 3) % len(BIO_ROUTINES)]
        bio = f"A soft spot for {details}; usually dressing for {routine}."
        initials = f"{first[0]}{last[0]}"
        is_influencer = index in INFLUENCERS
        created_at = REFERENCE_TIME - timedelta(days=rng.randint(35, 730), hours=rng.randint(0, 23))
        wardrobe_size = rng.randint(42, 52)
        profile = {
            "id": user_id,
            "username": username,
            "name": f"{first} {last}",
            "handle": f"@{username}",
            "initials": initials,
            "avatar": f"/synthetic/avatars/{user_id}.svg",
            "bio": bio,
            "aesthetic": aesthetic,
            "tags": [aesthetic, *TAG_WORDS[aesthetic][:2]],
            "preferredColors": PREFERRED_COLORS[index % len(PREFERRED_COLORS)],
            "favoriteCategories": rng.sample(["Tops", "Knitwear", "Bottoms", "Outerwear", "Dresses", "Shoes", "Accessories"], k=3),
            "preferredOccasions": OCCASIONS[index % len(OCCASIONS)],
            "isPublic": True if is_influencer else rng.random() < 0.84,
            "wardrobePublic": is_influencer or rng.random() < 0.62,
            "isSynthetic": True,
            "influencer": is_influencer,
            "createdAt": iso(created_at),
            "followerIds": [],
            "followingIds": [],
            "wardrobeItemIds": [],
            "postIds": [],
            "savedOutfits": [],
        }
        profiles.append(profile)

    base_profiles = profiles[:]
    for index, spec in enumerate(REQUESTED_PROFILES, start=101):
        profile = {
            "id": f"demo-{index:03d}",
            "username": spec["username"],
            "name": spec["name"],
            "handle": f"@{spec['username']}",
            "initials": spec["initials"],
            "avatar": f"/synthetic/avatars/demo-{index:03d}.svg",
            "bio": spec["bio"],
            "aesthetic": spec["aesthetic"],
            "tags": spec["tags"],
            "styleTags": spec["tags"][1:],
            "preferredColors": spec["preferredColors"],
            "favoriteCategories": spec["favoriteCategories"],
            "preferredOccasions": spec["preferredOccasions"],
            "isPublic": spec["isPublic"],
            "wardrobePublic": spec["wardrobePublic"],
            "isSynthetic": True,
            "influencer": False,
            "createdAt": iso(REFERENCE_TIME - timedelta(days=extra_rng.randint(80, 520))),
            "followerIds": [],
            "followingIds": [],
            "wardrobeItemIds": [],
            "postIds": [],
            "likedPostIds": [],
            "savedOutfits": [],
        }
        profiles.append(profile)

    # Seed accepted relationships as real edges; influencer accounts are more likely to be followed.
    follow_records = []
    weights = [8 if profile["influencer"] else 1 for profile in base_profiles]
    for source in base_profiles:
        possible = [profile for profile in base_profiles if profile["id"] != source["id"]]
        count = rng.randint(8, 18)
        chosen = rng.choices(possible, weights=[weights[base_profiles.index(person)] for person in possible], k=count * 3)
        unique_targets = []
        for person in chosen:
            if person["id"] != source["id"] and person["id"] not in {target["id"] for target in unique_targets}:
                unique_targets.append(person)
            if len(unique_targets) == count:
                break
        for target in unique_targets:
            source["followingIds"].append(target["id"])
            target["followerIds"].append(source["id"])
            follow_records.append({
                "id": f"follow-{len(follow_records) + 1:05d}",
                "fromUserId": source["id"],
                "toUserId": target["id"],
                "createdAt": iso(REFERENCE_TIME - timedelta(days=rng.randint(5, 650))),
            })
    for profile in profiles[100:]:
        targets = extra_rng.sample([person for person in profiles if person["id"] != profile["id"]], k=extra_rng.randint(10, 18))
        for target in targets:
            profile["followingIds"].append(target["id"])
            target["followerIds"].append(profile["id"])
            follow_records.append({
                "id": f"follow-{len(follow_records) + 1:05d}",
                "fromUserId": profile["id"],
                "toUserId": target["id"],
                "createdAt": iso(REFERENCE_TIME - timedelta(days=extra_rng.randint(2, 500))),
            })
    for profile in profiles[100:]:
        selected_existing = extra_rng.sample(base_profiles, k=extra_rng.randint(7, 16))
        for source in selected_existing:
            if profile["id"] in source["followingIds"]:
                continue
            source["followingIds"].append(profile["id"])
            profile["followerIds"].append(source["id"])
            follow_records.append({
                "id": f"follow-{len(follow_records) + 1:05d}",
                "fromUserId": source["id"],
                "toUserId": profile["id"],
                "createdAt": iso(REFERENCE_TIME - timedelta(days=extra_rng.randint(2, 500))),
            })

    item_records = []
    next_item = 1
    for index, profile in enumerate(base_profiles):
        selections = []
        for category, count in item_counts(rng, rng.randint(42, 52)).items():
            candidates = by_category[category]
            chosen = rng.sample(candidates, min(count, len(candidates)))
            selections.extend(chosen)
        # Fill any category shortfall from other distinct source products.
        target_size = rng.randint(42, 52)
        selected_ids = {item["id"] for item in selections}
        while len(selections) < target_size:
            candidate = rng.choice([product for product in catalog if product["id"] not in selected_ids])
            selections.append(candidate)
            selected_ids.add(candidate["id"])
        wardrobe = []
        for product in selections:
            item_id = f"{profile['id']}-item-{next_item:05d}"
            next_item += 1
            uploaded = REFERENCE_TIME - timedelta(days=rng.randint(0, 90), hours=rng.randint(0, 23))
            item = {
                "id": item_id,
                "ownerId": profile["id"],
                "name": product["name"],
                "category": product["category"],
                "subcategory": product.get("subcategory", ""),
                "color": product["color"],
                "material": material_for(product),
                "season": season_for(product),
                "styleTags": [profile["aesthetic"], *TAG_WORDS[profile["aesthetic"]][:2]],
                "occasions": profile["preferredOccasions"][:3],
                "image": product["image"],
                "uploadDate": iso(uploaded),
                "createdAt": iso(uploaded),
                "sourceType": "reused",
                "sourceProductId": product["id"],
                "visibility": "public" if profile["wardrobePublic"] else "private",
                "gender": product.get("gender") or "Unisex",
                "description": product.get("description", ""),
            }
            wardrobe.append(item)
            item_records.append(item)
            profile["wardrobeItemIds"].append(item_id)
        profile_items[profile["id"]] = wardrobe

    for profile in base_profiles:
        wardrobe = profile_items[profile["id"]]
        missing_count = max(0, 50 - len(wardrobe))
        if missing_count:
            existing_source_ids = {item["sourceProductId"] for item in wardrobe}
            candidates = [product for product in catalog if product["id"] not in existing_source_ids]
            additions = extra_rng.sample(candidates, k=missing_count)
            for product in additions:
                item = make_item(profile, product, f"{profile['id']}-item-{next_item:05d}", extra_rng)
                next_item += 1
                wardrobe.append(item)
                item_records.append(item)
                profile["wardrobeItemIds"].append(item["id"])

    category_minimums = {
        "Tops": 12, "Knitwear": 6, "Bottoms": 8, "Outerwear": 10,
        "Dresses": 4, "Shoes": 4, "Accessories": 2,
    }
    specs_by_username = {spec["username"]: spec for spec in REQUESTED_PROFILES}
    for profile in profiles[100:]:
        spec = specs_by_username[profile["username"]]
        wardrobe_size = extra_rng.randint(58, 72)
        selected: list[dict] = []
        selected_ids: set[str] = set()

        def rank_products(products: list[dict]) -> list[dict]:
            def score(product: dict) -> tuple[float, str]:
                text = f'{product["name"]} {product.get("description", "")}'.lower()
                color = product["color"].lower()
                keyword_score = sum(2.4 for word in spec["keywords"] if word in text)
                color_score = sum(1.5 for color_preference in spec["preferredColors"] if color_preference in color)
                category_score = 1.2 if product["category"] in profile["favoriteCategories"] else 0
                return (keyword_score + color_score + category_score + extra_rng.random(), product["id"])
            return sorted(products, key=score, reverse=True)

        for category, minimum in category_minimums.items():
            choices = [product for product in by_category[category] if product["id"] not in selected_ids]
            chosen = rank_products(choices)[:minimum]
            selected.extend(chosen)
            selected_ids.update(product["id"] for product in chosen)
        remaining = [product for product in catalog if product["id"] not in selected_ids]
        selected.extend(rank_products(remaining)[:max(0, wardrobe_size - len(selected))])
        for product in selected:
            item = make_item(profile, product, f"{profile['id']}-item-{next_item:05d}", extra_rng)
            next_item += 1
            profile_items.setdefault(profile["id"], []).append(item)
            item_records.append(item)
            profile["wardrobeItemIds"].append(item["id"])

    posts = []
    public_post_ids = []
    for index, profile in enumerate(base_profiles):
        wardrobe = profile_items[profile["id"]]
        post_count = rng.randint(7, 11)
        aesthetic_tag = profile["aesthetic"]
        for post_index in range(post_count):
            occasion = rng.choice(profile["preferredOccasions"])
            season = rng.choice(["Spring", "Summer", "Autumn", "Winter"])
            outfit_items = pick_outfit(rng, wardrobe, aesthetic_tag, season, occasion)
            created_at = REFERENCE_TIME - timedelta(days=rng.randint(0, 110), hours=rng.randint(0, 23))
            is_sponsored = post_index == 0 and profile["influencer"] and index in {0, 2, 4, 6}
            post_id = f"{profile['id']}-post-{post_index + 1:02d}"
            post = {
                "id": post_id,
                "author": profile["id"],
                "createdAt": iso(created_at),
                "date": "Today" if (REFERENCE_TIME - created_at).days == 0 else f"{(REFERENCE_TIME - created_at).days}d",
                "caption": rng.choice(CAPTIONS),
                "mood": occasion,
                "itemIds": [item["id"] for item in outfit_items],
                "likes": [],
                "comments": [],
                "occasion": occasion,
                "season": season,
                "styleTags": [aesthetic_tag, occasion, season, *TAG_WORDS[aesthetic_tag][:1]],
                "visibility": "public" if profile["isPublic"] else "private",
                "imageType": "outfit-composition",
                "sponsored": bool(is_sponsored),
                "brandName": rng.choice(SYNTHETIC_BRANDS) if is_sponsored else None,
            }
            posts.append(post)
            profile["postIds"].append(post_id)
            if profile["isPublic"]:
                public_post_ids.append(post_id)

    base_posts = posts[:]
    base_public_post_ids = public_post_ids[:]
    posts_by_id = {post["id"]: post for post in base_posts}
    for post in base_posts:
        author = next(profile for profile in profiles if profile["id"] == post["author"])
        engagement_scale = 2.7 if author["influencer"] else 1.0
        post_time = datetime.fromisoformat(post["createdAt"].replace("Z", "+00:00"))
        post_age = max(0, (REFERENCE_TIME - post_time).days)
        engagement_scale *= max(0.35, 1 - post_age / 180)
        candidates = [profile for profile in base_profiles if profile["id"] != post["author"]]
        like_count = min(len(candidates), int(rng.expovariate(1 / (6 * engagement_scale))))
        likers = rng.sample(candidates, k=like_count)
        post["likes"] = [person["id"] for person in likers]
        for liker in likers:
            liker.setdefault("likedPostIds", []).append(post["id"])
        comment_count = min(len(candidates), rng.randint(0, max(1, int(4 * engagement_scale))))
        commenters = rng.sample(candidates, k=comment_count)
        for commenter in commenters:
            post["comments"].append({
                "id": f"{post['id']}-comment-{len(post['comments']) + 1:02d}",
                "userId": commenter["id"],
                "text": rng.choice(COMMENT_TEXTS),
                "createdAt": iso(post_time + timedelta(hours=rng.randint(0, 72))),
            })
        # Normalize edge order in each user's saved and liked records below.
    for profile in base_profiles:
        profile.setdefault("likedPostIds", [])
        eligible_saved = [
            post_id for post_id in base_public_post_ids
            if posts_by_id[post_id]["author"] != profile["id"]
        ]
        profile["savedOutfits"] = rng.sample(eligible_saved, k=min(rng.randint(2, 6), len(eligible_saved)))

    # Keep the original 100-user records stable; add required wardrobe depth and creator activity with a separate RNG.
    audience_ids = [f"aud-{index:05d}" for index in range(1, max(CREATOR_FOLLOWER_TARGETS.values()) + 1)]
    audience_follows = []
    audience_followers_by_creator: dict[str, list[str]] = {}
    for creator_id, target_count in CREATOR_FOLLOWER_TARGETS.items():
        creator_followers = extra_rng.sample(audience_ids, k=target_count)
        audience_followers_by_creator[creator_id] = creator_followers
        for actor_id in creator_followers:
            audience_follows.append([
                actor_id,
                creator_id,
                iso(REFERENCE_TIME - timedelta(days=extra_rng.randint(0, 730), hours=extra_rng.randint(0, 23))),
            ])

    for profile in base_profiles:
        existing_count = len(profile["postIds"])
        target_count = extra_rng.randint(20, 50) if profile["influencer"] else max(8, existing_count)
        for post_index in range(existing_count, target_count):
            is_sponsored = profile["influencer"] and post_index > 0 and post_index % 9 == 0
            post = make_post(profile, profile_items[profile["id"]], post_index, extra_rng, is_sponsored)
            posts.append(post)
            posts_by_id[post["id"]] = post
            profile["postIds"].append(post["id"])
            if profile["isPublic"]:
                public_post_ids.append(post["id"])

    for profile in profiles[100:]:
        post_count = extra_rng.randint(8, 15)
        for post_index in range(post_count):
            post = make_post(profile, profile_items[profile["id"]], post_index, extra_rng)
            posts.append(post)
            posts_by_id[post["id"]] = post
            profile["postIds"].append(post["id"])
            if profile["isPublic"]:
                public_post_ids.append(post["id"])

    profile_by_id = {profile["id"]: profile for profile in profiles}
    extra_posts = posts[len(base_posts):]
    for post in extra_posts:
        author = next(profile for profile in profiles if profile["id"] == post["author"])
        post_time = datetime.fromisoformat(post["createdAt"].replace("Z", "+00:00"))
        candidate_users = [profile for profile in profiles if profile["id"] != post["author"]]
        if author["influencer"]:
            fan_pool = audience_followers_by_creator[author["id"]]
            likes_target = max(1, int(len(fan_pool) * extra_rng.uniform(0.003, 0.012)))
            post["likes"] = extra_rng.sample(fan_pool, k=min(likes_target, len(fan_pool)))
            comment_target = max(1, min(30, int(likes_target * extra_rng.uniform(0.008, 0.025))))
            commenters = extra_rng.sample(candidate_users, k=min(comment_target, len(candidate_users)))
            for commenter in commenters:
                post["comments"].append({
                    "id": f"{post['id']}-comment-{len(post['comments']) + 1:02d}",
                    "userId": commenter["id"],
                    "text": extra_rng.choice(COMMENT_TEXTS),
                    "createdAt": iso(post_time + timedelta(hours=extra_rng.randint(0, 72))),
                })
            save_target = max(1, min(1000, int(likes_target * extra_rng.uniform(0.025, 0.08))))
            post["saves"] = extra_rng.sample(fan_pool, k=min(save_target, len(fan_pool)))
        else:
            like_target = min(len(candidate_users), int(extra_rng.expovariate(1 / 7)))
            likers = extra_rng.sample(candidate_users, k=like_target)
            post["likes"] = [person["id"] for person in likers]
            comment_target = min(len(candidate_users), extra_rng.randint(0, 5))
            commenters = extra_rng.sample(candidate_users, k=comment_target)
            for commenter in commenters:
                post["comments"].append({
                    "id": f"{post['id']}-comment-{len(post['comments']) + 1:02d}",
                    "userId": commenter["id"],
                    "text": extra_rng.choice(COMMENT_TEXTS),
                    "createdAt": iso(post_time + timedelta(hours=extra_rng.randint(0, 72))),
                })
        for liker_id in post["likes"]:
            if liker_id in profile_by_id:
                profile_by_id[liker_id].setdefault("likedPostIds", []).append(post["id"])

    for post in base_posts:
        author = next(profile for profile in base_profiles if profile["id"] == post["author"])
        if not author["influencer"]:
            continue
        fan_pool = audience_followers_by_creator[author["id"]]
        extra_like_target = max(1, int(len(fan_pool) * extra_rng.uniform(0.002, 0.008)))
        post["likes"].extend(extra_rng.sample(fan_pool, k=min(extra_like_target, len(fan_pool))))
        post_time = datetime.fromisoformat(post["createdAt"].replace("Z", "+00:00"))
        commenter_ids = {comment["userId"] for comment in post["comments"]}
        candidate_users = [profile for profile in profiles if profile["id"] != author["id"] and profile["id"] not in commenter_ids]
        extra_commenters = extra_rng.sample(candidate_users, k=min(extra_rng.randint(1, 5), len(candidate_users)))
        for commenter in extra_commenters:
            post["comments"].append({
                "id": f"{post['id']}-comment-{len(post['comments']) + 1:02d}",
                "userId": commenter["id"],
                "text": extra_rng.choice(COMMENT_TEXTS),
                "createdAt": iso(post_time + timedelta(hours=extra_rng.randint(0, 72))),
            })
        extra_save_target = max(1, int(len(fan_pool) * extra_rng.uniform(0.001, 0.004)))
        post["saves"] = extra_rng.sample(fan_pool, k=min(extra_save_target, len(fan_pool)))

    eligible_public_posts = [
        post["id"] for post in posts
        if post["visibility"] == "public"
    ]
    for profile in profiles[100:]:
        available_saves = [post_id for post_id in eligible_public_posts if posts_by_id[post_id]["author"] != profile["id"]]
        profile["savedOutfits"] = extra_rng.sample(available_saves, k=min(extra_rng.randint(3, 8), len(available_saves)))
    for post in posts:
        post.setdefault("saves", [])
        profile_savers = [
            profile["id"] for profile in profiles
            if post["id"] in profile["savedOutfits"]
        ]
        post["saves"] = list(dict.fromkeys([*post["saves"], *profile_savers]))

    audience_follower_counts = Counter(target_id for _, target_id, _ in audience_follows)
    relationship_counts = {
        profile["id"]: {
            "followers": len(profile["followerIds"]) + audience_follower_counts[profile["id"]],
            "following": len(profile["followingIds"]),
        }
        for profile in profiles
    }
    events = []
    event_id = 1
    for edge in follow_records:
        event_id = add_interaction_event(
            events, event_id, "follow", edge["fromUserId"], edge["toUserId"], edge["createdAt"],
        )
    for actor_id, target_id, created_at in audience_follows:
        event_id = add_interaction_event(events, event_id, "follow", actor_id, target_id, created_at)
    post_impressions = {}
    for post in posts:
        author = profile_by_id[post["author"]]
        followers = relationship_counts[author["id"]]["followers"]
        if author["influencer"]:
            reach_count = max(50, int(followers * extra_rng.uniform(0.22, 0.74)))
            impressions = int(reach_count * extra_rng.uniform(1.25, 3.2))
        else:
            reach_count = max(8, int(followers * extra_rng.uniform(0.2, 0.8)) + extra_rng.randint(8, 70))
            impressions = int(reach_count * extra_rng.uniform(1.1, 2.5))
        post_impressions[post["id"]] = {"impressions": impressions, "reach": reach_count}
        event_id = add_interaction_event(
            events, event_id, "impression", author["id"], author["id"], post["createdAt"],
            post["id"], impressions=impressions, reach=reach_count,
        )
        post_time = datetime.fromisoformat(post["createdAt"].replace("Z", "+00:00"))
        for actor_id in post["likes"]:
            happened_at = min(REFERENCE_TIME, post_time + timedelta(hours=extra_rng.randint(0, 72)))
            event_id = add_interaction_event(events, event_id, "like", actor_id, author["id"], iso(happened_at), post["id"])
        for comment in post["comments"]:
            event_id = add_interaction_event(
                events, event_id, "comment", comment["userId"], author["id"],
                comment["createdAt"], post["id"],
            )
        for actor_id in post["saves"]:
            happened_at = min(REFERENCE_TIME, post_time + timedelta(hours=extra_rng.randint(0, 72)))
            event_id = add_interaction_event(events, event_id, "save", actor_id, author["id"], iso(happened_at), post["id"])

    audience_ids_by_creator = audience_followers_by_creator
    for profile in profiles:
        if profile["influencer"]:
            viewers = audience_ids_by_creator[profile["id"]]
            visit_count = extra_rng.randint(650, 1800)
        elif profile["isPublic"]:
            viewers = [person["id"] for person in profiles if person["id"] != profile["id"]]
            visit_count = extra_rng.randint(35, 260)
        else:
            viewers = profile["followerIds"]
            visit_count = extra_rng.randint(10, 65)
        for _ in range(visit_count):
            happened_at = REFERENCE_TIME - timedelta(days=extra_rng.randint(0, 90), hours=extra_rng.randint(0, 23))
            actor_id = extra_rng.choice(viewers) if viewers else profile["id"]
            event_id = add_interaction_event(events, event_id, "profile_view", actor_id, profile["id"], iso(happened_at))

        if profile["wardrobePublic"]:
            wardrobe_viewers = viewers
            wardrobe_view_count = extra_rng.randint(160, 520) if profile["influencer"] else extra_rng.randint(12, 110)
        else:
            wardrobe_viewers = profile["followerIds"]
            wardrobe_view_count = extra_rng.randint(5, 35)
        for _ in range(wardrobe_view_count):
            happened_at = REFERENCE_TIME - timedelta(days=extra_rng.randint(0, 90), hours=extra_rng.randint(0, 23))
            actor_id = extra_rng.choice(wardrobe_viewers) if wardrobe_viewers else profile["id"]
            event_id = add_interaction_event(events, event_id, "wardrobe_view", actor_id, profile["id"], iso(happened_at))
        public_items = profile_items[profile["id"]]
        click_count = max(1, int(wardrobe_view_count * extra_rng.uniform(0.12, 0.36)))
        for _ in range(click_count):
            happened_at = REFERENCE_TIME - timedelta(days=extra_rng.randint(0, 90), hours=extra_rng.randint(0, 23))
            actor_id = extra_rng.choice(wardrobe_viewers) if wardrobe_viewers else profile["id"]
            clicked_item = extra_rng.choice(public_items)
            event_id = add_interaction_event(
                events, event_id, "wardrobe_click", actor_id, profile["id"],
                iso(happened_at), itemId=clicked_item["id"],
            )

    AVATARS.mkdir(parents=True, exist_ok=True)
    for index, profile in enumerate(profiles):
        (AVATARS / f"{profile['id']}.svg").write_text(
            svg_avatar(profile["initials"], index), encoding="utf-8",
        )

    data = {
        "schemaVersion": 2,
        "seed": SEED,
        "referenceTime": iso(REFERENCE_TIME),
        "syntheticOnly": True,
        "profiles": profiles,
        "items": item_records,
        "posts": posts,
        "follows": follow_records,
        "audienceAccounts": audience_ids,
        "relationshipCounts": relationship_counts,
        "events": events,
        "influencerFollowerTargets": CREATOR_FOLLOWER_TARGETS,
        "fictionalBrands": SYNTHETIC_BRANDS,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    ANALYTICS_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    runtime_data = {key: value for key, value in data.items() if key not in {"audienceAccounts", "events"}}
    analytics_data = {"audienceAccounts": audience_ids, "events": events}
    OUTPUT.write_text(json.dumps(runtime_data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    ANALYTICS_OUTPUT.write_text(json.dumps(analytics_data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    from validate_synthetic_demo import validate

    report = validate(data)
    report["generation"] = {
        "seed": SEED,
        "referenceTime": iso(REFERENCE_TIME),
        "clothingImagesGenerated": 0,
        "clothingImagesReused": len(item_records),
        "uniqueExistingClothingImagesReused": len({item["image"] for item in item_records}),
        "profileAvatarsGeneratedAsLocalSvgIllustrations": len(profiles),
        "materialMetadata": "inferred only where the product name is explicit; otherwise not specified",
    }
    report_path = OUTPUT.parent / "validation-report.json"
    report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    if not report["valid"]:
        raise SystemExit(f"Synthetic dataset validation failed: {report_path}")
    print(json.dumps({
        "profiles": len(profiles),
        "clothingItems": len(item_records),
        "posts": len(posts),
        "follows": len(follow_records) + len(audience_follows),
        "likes": sum(len(post["likes"]) for post in posts),
        "comments": sum(len(post["comments"]) for post in posts),
        "savedOutfits": sum(len(post["saves"]) for post in posts),
        "socialInteractions": sum(
            1 for event in events
            if event["type"] in {"follow", "like", "comment", "save", "profile_view", "wardrobe_view", "wardrobe_click"}
        ),
        "events": len(events),
        "clothingImagesGenerated": 0,
        "uniqueClothingImagesReused": len({item["image"] for item in item_records}),
        "validationReport": str(report_path.relative_to(ROOT)),
        "valid": report["valid"],
    }, indent=2))


if __name__ == "__main__":
    main()
