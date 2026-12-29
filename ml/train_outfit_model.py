#!/usr/bin/env python3
"""Train a reproducible synthetic-interaction outfit preference model."""

from __future__ import annotations

import csv
import json
import math
import random
from pathlib import Path

import numpy as np
import sklearn
from joblib import dump
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


ROOT = Path(__file__).resolve().parents[1]
SEED = 20261229
USER_COUNT = 100
OUTFIT_COUNT = 800
INTERACTIONS_PER_USER = 48
TEST_FRACTION = 0.2
FEATURES = [
    "aesthetic",
    "occasion",
    "color",
    "season",
    "weather",
    "formality",
    "item_compatibility",
]
SYNTHETIC_LABEL_WEIGHTS = {
    "aesthetic": 0.17,
    "occasion": 0.19,
    "color": 0.15,
    "season": 0.14,
    "weather": 0.14,
    "formality": 0.10,
    "item_compatibility": 0.11,
}
LABEL_THRESHOLD = 0.64
LABEL_NOISE_STD = 0.08

AESTHETIC_SIGNALS = {
    "Minimal & considered": (
        ["minimal", "clean", "straight", "tailored", "classic", "crewneck", "black", "white", "ivory", "grey", "gray", "neutral"],
        ["floral", "fringe", "graphic", "embellished"],
    ),
    "Relaxed & easy": (
        ["relaxed", "easy", "oversized", "wide leg", "hoodie", "jogger", "tee", "sweatshirt", "soft", "sneaker"],
        ["stiletto", "corset", "structured"],
    ),
    "Soft & romantic": (
        ["lace", "drape", "soft", "blouse", "dress", "satin", "ivory", "pink", "burgundy", "floral"],
        ["military", "cargo", "graphic"],
    ),
    "Playful & expressive": (
        ["pink", "print", "floral", "embroidered", "fringe", "gold", "bright", "pattern", "contrast", "colorful"],
        [],
    ),
    "Classic & timeless": (
        ["classic", "straight", "tailored", "blazer", "coat", "wool", "shirt", "black", "navy", "knit", "boot"],
        ["neon", "graphic"],
    ),
}
OCCASION_SIGNALS = {
    "Everyday": (
        ["tee", "t-shirt", "sweatshirt", "hoodie", "jogger", "jeans", "relaxed", "sneaker", "sweater", "knit", "casual"],
        ["stiletto", "corset", "gown", "evening"],
    ),
    "Work or study": (
        ["blazer", "coat", "jacket", "trouser", "straight", "shirt", "cardigan", "knit", "boot", "tailored", "dress"],
        ["corset", "stiletto", "mini", "beach", "jogger"],
    ),
    "Dinner": (
        ["dress", "blazer", "tailored", "heel", "satin", "lace", "draped", "blouse", "corset", "pump"],
        ["jogger", "hoodie", "sweatshirt", "sneaker"],
    ),
    "A special event": (
        ["dress", "blazer", "satin", "lace", "heel", "gold", "structured", "corset", "draped", "pump"],
        ["jogger", "hoodie", "sweatshirt", "tee"],
    ),
    "A day outside": (
        ["coat", "jacket", "boot", "sneaker", "hoodie", "jogger", "knit", "sweatshirt", "relaxed", "jeans"],
        ["stiletto", "satin", "corset"],
    ),
}
SEASON_SIGNALS = {
    "Spring": (
        ["light", "blouse", "dress", "shirt", "cardigan", "jacket", "sneaker"],
        ["heavy", "wool", "puffer", "thick"],
    ),
    "Summer": (
        ["sleeveless", "short sleeve", "dress", "halter", "sandals", "sandal", "tee", "light"],
        ["wool", "coat", "hoodie", "sweatshirt", "knitwear"],
    ),
    "Autumn": (
        ["coat", "jacket", "knit", "sweater", "boot", "long sleeve", "layer"],
        ["sandals", "sandal"],
    ),
    "Winter": (
        ["coat", "jacket", "knit", "sweater", "boot", "wool", "hoodie", "long sleeve"],
        ["sandals", "sandal", "sleeveless", "halter"],
    ),
}
WEATHER_SIGNALS = {
    "Cool": (
        ["coat", "jacket", "knit", "sweater", "hoodie", "boot", "long sleeve"],
        ["sandals", "sandal", "sleeveless", "halter"],
    ),
    "Mild": ([], []),
    "Warm": (
        ["sleeveless", "short sleeve", "dress", "halter", "sandal", "tee", "light"],
        ["wool", "coat", "hoodie", "sweatshirt", "knitwear"],
    ),
    "Rainy": (["coat", "jacket", "boot"], ["sandals", "sandal", "stiletto"]),
    "Windy": (
        ["coat", "jacket", "knit", "sweater", "hoodie", "boot", "long sleeve"],
        ["sandals", "sandal", "sleeveless", "halter"],
    ),
}
NEUTRAL_COLORS = {"black", "white", "ivory", "cream", "grey", "gray", "beige", "taupe", "charcoal", "navy"}
COLOR_GROUPS = [
    NEUTRAL_COLORS,
    {"brown", "camel", "tan", "olive", "khaki", "rust", "ochre"},
    {"red", "burgundy", "pink", "orange", "yellow", "gold"},
    {"blue", "navy", "teal", "green", "olive", "purple"},
    {"silver", "grey", "gray", "charcoal"},
]
FORMALITY_TARGETS = {
    "Everyday": 0.28,
    "Work or study": 0.68,
    "Dinner": 0.80,
    "A special event": 0.94,
    "A day outside": 0.25,
}
FORMAL_TERMS = ["tailored", "blazer", "dress", "satin", "lace", "heel", "pump", "formal", "silk", "wool"]
CASUAL_TERMS = ["hoodie", "jogger", "sweatshirt", "tee", "sneaker", "casual", "denim", "jeans", "relaxed"]


def normalize(value: str) -> str:
    return " ".join("".join(char.lower() if char.isalnum() or char.isspace() or char == "-" else " " for char in value).split())


def load_catalog() -> tuple[list[dict[str, str]], int]:
    catalog: list[dict[str, str]] = []
    ids: set[str] = set()
    rows_seen = 0
    for relative_path in ("public/clothing/products.csv", "public/clothing/products2.csv"):
        with (ROOT / relative_path).open(newline="", encoding="utf-8") as source:
            for item in csv.DictReader(source):
                rows_seen += 1
                if item["id"] in ids:
                    raise ValueError(f"Duplicate catalog ID: {item['id']}")
                ids.add(item["id"])
                image_file = ROOT / "public" / item["image"].lstrip("/")
                if not image_file.is_file() or item.get("reviewStatus", "").startswith("needs source"):
                    continue
                catalog.append(item)
    return catalog, rows_seen


def generate_outfits(items: list[dict[str, str]], rng: random.Random) -> list[dict]:
    by_category: dict[str, list[dict[str, str]]] = {}
    for item in items:
        by_category.setdefault(item["category"], []).append(item)
    tops = by_category.get("Tops", []) + by_category.get("Knitwear", [])
    bottoms = by_category.get("Bottoms", [])
    dresses = by_category.get("Dresses", [])
    shoes = by_category.get("Shoes", [])
    outerwear = by_category.get("Outerwear", [])
    accessories = by_category.get("Accessories", [])
    if not tops or not bottoms or not dresses or not shoes:
        raise ValueError("Catalog needs tops, bottoms, dresses, and shoes to build complete outfit examples.")

    outfits: dict[str, dict] = {}
    attempts = 0
    while len(outfits) < OUTFIT_COUNT and attempts < OUTFIT_COUNT * 100:
        attempts += 1
        if rng.random() < 0.72:
            chosen = [rng.choice(tops), rng.choice(bottoms), rng.choice(shoes)]
        else:
            chosen = [rng.choice(dresses), rng.choice(shoes)]
        if outerwear and rng.random() < 0.55:
            chosen.append(rng.choice(outerwear))
        if accessories and rng.random() < 0.18:
            chosen.append(rng.choice(accessories))
        key = "|".join(sorted(item["id"] for item in chosen))
        outfits.setdefault(key, {"outfit_id": key, "items": chosen})
    if len(outfits) < OUTFIT_COUNT:
        raise ValueError(f"Could only generate {len(outfits)} unique outfits, expected {OUTFIT_COUNT}.")
    return list(outfits.values())


def signal_score(items: list[dict[str, str]], signals: tuple[list[str], list[str]]) -> float:
    if not items:
        return 0.0
    positive_terms, negative_terms = signals
    scores = []
    for item in items:
        text = normalize(" ".join(item.get(key, "") for key in ("name", "category", "subcategory", "color", "description")))
        positive = sum(term in text for term in positive_terms)
        negative = sum(term in text for term in negative_terms)
        scores.append(max(30, min(100, 66 + min(3, positive) * 10 - min(3, negative) * 12)))
    return math.floor(sum(scores) / len(scores) + 0.5) / 100


def color_parts(item: dict[str, str]) -> set[str]:
    return set(normalize(item.get("color", "")).replace("-", " ").split())


def shares_color_group(first: set[str], second: set[str]) -> bool:
    return any(first.intersection(group) and second.intersection(group) for group in COLOR_GROUPS)


def palette_harmony(items: list[dict[str, str]]) -> float:
    colors = [color_parts(item) for item in items if item.get("color")]
    if len(colors) < 2:
        return 0.78
    compatible = 0
    pair_count = 0
    for index, first in enumerate(colors):
        for second in colors[index + 1 :]:
            pair_count += 1
            if first.intersection(second) or first.intersection(NEUTRAL_COLORS) or second.intersection(NEUTRAL_COLORS) or shares_color_group(first, second):
                compatible += 1
    return math.floor(58 + compatible / pair_count * 42 + 0.5) / 100


def color_compatibility(items: list[dict[str, str]], preference: str) -> float:
    preferred = normalize(preference).split()
    if not preferred:
        return palette_harmony(items)
    values = []
    for item in items:
        colors = color_parts(item)
        if any(preference_part in color or color in preference_part for preference_part in preferred for color in colors):
            values.append(1.0)
        elif shares_color_group(colors, set(preferred)):
            values.append(0.62)
        else:
            values.append(0.24)
    return sum(values) / len(values) if values else 0.0


def formality_fit(items: list[dict[str, str]], occasion: str, preference: float | None = None) -> float:
    item_values = []
    for item in items:
        text = normalize(" ".join(item.get(key, "") for key in ("name", "category", "subcategory", "description")))
        positive = sum(term in text for term in FORMAL_TERMS)
        negative = sum(term in text for term in CASUAL_TERMS)
        value = 0.52 + min(3, positive) * 0.08 - min(3, negative) * 0.09
        if item["category"] == "Dresses":
            value += 0.08
        item_values.append(max(0.05, min(0.98, value)))
    outfit_formality = sum(item_values) / len(item_values)
    target = preference if preference is not None else FORMALITY_TARGETS[occasion]
    return max(0.0, min(1.0, 1.0 - abs(outfit_formality - target) / 0.8))


def item_compatibility(items: list[dict[str, str]]) -> float:
    categories = {item["category"] for item in items}
    complete_separates = bool(categories.intersection({"Tops", "Knitwear"}) and "Bottoms" in categories and "Shoes" in categories)
    complete_dress = "Dresses" in categories and "Shoes" in categories
    structure = 1.0 if complete_separates else 0.92 if complete_dress else 0.45
    return 0.65 * structure + 0.35 * palette_harmony(items)


def make_features(outfit: dict, user: dict) -> dict[str, float]:
    items = outfit["items"]
    return {
        "aesthetic": signal_score(items, AESTHETIC_SIGNALS[user["aesthetic"]]),
        "occasion": signal_score(items, OCCASION_SIGNALS[user["occasion"]]),
        "color": color_compatibility(items, user["color"]),
        "season": signal_score(items, SEASON_SIGNALS[user["season"]]),
        "weather": signal_score(items, WEATHER_SIGNALS[user["weather"]]),
        "formality": formality_fit(items, user["occasion"], user["formality_preference"]),
        "item_compatibility": item_compatibility(items),
    }


def make_users(rng: np.random.Generator, color_options: list[str]) -> list[dict]:
    aesthetics = list(AESTHETIC_SIGNALS)
    occasions = list(OCCASION_SIGNALS)
    seasons = list(SEASON_SIGNALS)
    weather = list(WEATHER_SIGNALS)
    users = []
    for index in range(USER_COUNT):
        occasion = str(rng.choice(occasions))
        users.append(
            {
                "user_id": f"synthetic-user-{index:03d}",
                "aesthetic": str(rng.choice(aesthetics)),
                "occasion": occasion,
                "color": str(rng.choice(color_options)),
                "season": str(rng.choice(seasons)),
                "weather": str(rng.choice(weather)),
                "formality_preference": FORMALITY_TARGETS[occasion],
            }
        )
    return users


def synthetic_label(features: dict[str, float], rng: np.random.Generator) -> int:
    utility = sum(SYNTHETIC_LABEL_WEIGHTS[name] * features[name] for name in FEATURES)
    noisy_utility = utility + float(rng.normal(0.0, LABEL_NOISE_STD))
    return int(noisy_utility >= LABEL_THRESHOLD)


def make_interactions(users: list[dict], outfits: list[dict], rng: np.random.Generator, split: str) -> list[dict]:
    rows = []
    for user in users:
        selected_indices = rng.choice(len(outfits), size=INTERACTIONS_PER_USER, replace=False)
        for index in selected_indices:
            outfit = outfits[int(index)]
            features = make_features(outfit, user)
            rows.append(
                {
                    **features,
                    "synthetic_user_id": user["user_id"],
                    "outfit_id": outfit["outfit_id"],
                    "item_ids": "|".join(item["id"] for item in outfit["items"]),
                    "aesthetic_preference": user["aesthetic"],
                    "occasion_preference": user["occasion"],
                    "color_preference": user["color"],
                    "season_preference": user["season"],
                    "weather_preference": user["weather"],
                    "synthetic_like": synthetic_label(features, rng),
                    "split": split,
                }
            )
    return rows


def write_csv(path: Path, rows: list[dict], columns: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as target:
        writer = csv.DictWriter(target, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def main() -> None:
    metadata, catalog_rows = load_catalog()
    python_rng = random.Random(SEED)
    numpy_rng = np.random.default_rng(SEED)
    outfits = generate_outfits(metadata, python_rng)
    color_options = sorted({item["color"] for item in metadata if item.get("color")})
    users = make_users(numpy_rng, color_options)

    train_users, test_users = train_test_split(users, test_size=TEST_FRACTION, random_state=SEED, shuffle=True)
    train_outfits, test_outfits = train_test_split(outfits, test_size=TEST_FRACTION, random_state=SEED + 1, shuffle=True)
    train_user_ids = {user["user_id"] for user in train_users}
    test_user_ids = {user["user_id"] for user in test_users}
    train_outfit_ids = {outfit["outfit_id"] for outfit in train_outfits}
    test_outfit_ids = {outfit["outfit_id"] for outfit in test_outfits}
    if train_user_ids & test_user_ids or train_outfit_ids & test_outfit_ids:
        raise AssertionError("The grouped train/test split leaked user or outfit IDs.")

    train_rows = make_interactions(train_users, train_outfits, np.random.default_rng(SEED + 2), "train")
    test_rows = make_interactions(test_users, test_outfits, np.random.default_rng(SEED + 3), "test")
    train_labels = np.asarray([row["synthetic_like"] for row in train_rows], dtype=np.int64)
    test_labels = np.asarray([row["synthetic_like"] for row in test_rows], dtype=np.int64)
    if np.unique(train_labels).size != 2 or np.unique(test_labels).size != 2:
        raise ValueError("Synthetic labels must contain both classes in the train and held-out test sets.")

    train_features = np.asarray([[row[name] for name in FEATURES] for row in train_rows], dtype=np.float64)
    test_features = np.asarray([[row[name] for name in FEATURES] for row in test_rows], dtype=np.float64)
    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("logistic_regression", LogisticRegression(max_iter=2000, random_state=SEED)),
        ]
    )
    pipeline.fit(train_features, train_labels)
    predictions = pipeline.predict(test_features)
    probabilities = pipeline.predict_proba(test_features)[:, 1]
    portable_probabilities = pipeline.named_steps["logistic_regression"].predict_proba(
        pipeline.named_steps["scaler"].transform(test_features)
    )[:, 1]
    if not np.allclose(probabilities, portable_probabilities, rtol=0.0, atol=1e-12):
        raise AssertionError("Portable model export does not match the trained sklearn pipeline.")
    scores = {
        "accuracy": float(accuracy_score(test_labels, predictions)),
        "precision": float(precision_score(test_labels, predictions, zero_division=0)),
        "recall": float(recall_score(test_labels, predictions, zero_division=0)),
        "f1": float(f1_score(test_labels, predictions, zero_division=0)),
        "roc_auc": float(roc_auc_score(test_labels, probabilities)) if np.unique(test_labels).size == 2 else None,
    }

    artifact_dir = ROOT / "ml" / "artifacts"
    public_dir = ROOT / "public" / "ml"
    artifact_dir.mkdir(parents=True, exist_ok=True)
    public_dir.mkdir(parents=True, exist_ok=True)
    dump(pipeline, artifact_dir / "outfit_logistic_regression.joblib")

    scaler = pipeline.named_steps["scaler"]
    classifier = pipeline.named_steps["logistic_regression"]
    model_export = {
        "schema_version": 1,
        "model_type": "scikit-learn LogisticRegression",
        "synthetic_data": True,
        "seed": SEED,
        "features": FEATURES,
        "scaler_mean": scaler.mean_.tolist(),
        "scaler_scale": scaler.scale_.tolist(),
        "coefficients": classifier.coef_[0].tolist(),
        "intercept": float(classifier.intercept_[0]),
        "probability_threshold": 0.5,
    }
    (public_dir / "outfit-model.json").write_text(
        json.dumps(model_export, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    metric_report = {
        "model_type": "scikit-learn Pipeline(StandardScaler, LogisticRegression)",
        "synthetic_data": True,
        "seed": SEED,
        "scikit_learn_version": sklearn.__version__,
        "catalog": {
            "rows_read": catalog_rows,
            "eligible_photographed_items": len(metadata),
            "unique_outfits": len(outfits),
        },
        "data_generation": {
            "synthetic_users": USER_COUNT,
            "interactions_per_user": INTERACTIONS_PER_USER,
            "train_interactions": len(train_rows),
            "test_interactions": len(test_rows),
            "label_rule": "weighted synthetic compatibility utility plus seeded Gaussian noise",
            "positive_label": f"noisy utility >= {LABEL_THRESHOLD}",
            "label_weights": SYNTHETIC_LABEL_WEIGHTS,
            "noise_standard_deviation": LABEL_NOISE_STD,
        },
        "split": {
            "method": "independent 80/20 holdouts of synthetic users and outfit IDs",
            "random_states": {"users": SEED, "outfits": SEED + 1},
            "train_users": len(train_user_ids),
            "test_users": len(test_user_ids),
            "train_outfits": len(train_outfit_ids),
            "test_outfits": len(test_outfit_ids),
            "user_id_overlap": len(train_user_ids & test_user_ids),
            "outfit_id_overlap": len(train_outfit_ids & test_outfit_ids),
        },
        "features": FEATURES,
        "test_label_counts": {
            "not_liked": int(np.sum(test_labels == 0)),
            "liked": int(np.sum(test_labels == 1)),
        },
        "test_metrics": scores,
        "limitations": [
            "Every interaction and label is synthetic; there are no real users or observed preferences.",
            "Synthetic labels are generated from the documented compatibility formula, so scores measure recovery of that simulator, not real-world recommendation quality.",
            "Features use catalog metadata and hand-authored semantic signals; they do not infer visual style from images.",
        ],
    }
    (artifact_dir / "metrics.json").write_text(
        json.dumps(metric_report, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    interaction_columns = [
        "synthetic_user_id",
        "outfit_id",
        "item_ids",
        "aesthetic_preference",
        "occasion_preference",
        "color_preference",
        "season_preference",
        "weather_preference",
        *FEATURES,
        "synthetic_like",
        "split",
    ]
    all_rows = train_rows + test_rows
    write_csv(artifact_dir / "synthetic_interactions.csv", all_rows, interaction_columns)
    score_rows = []
    for row, probability in zip(test_rows, probabilities):
        score_rows.append(
            {
                **{key: row[key] for key in interaction_columns},
                "predicted_like_probability": f"{probability:.8f}",
            }
        )
    score_rows.sort(key=lambda row: (row["synthetic_user_id"], -float(row["predicted_like_probability"])))
    write_csv(
        artifact_dir / "held_out_recommendation_scores.csv",
        score_rows,
        [*interaction_columns, "predicted_like_probability"],
    )

    print(json.dumps(metric_report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
