# closetea — The Closet Social Club

Run locally with `npm install` and `npm run dev`.

`public/clothing/products.csv` and `public/clothing/products2.csv` seed the demo wardrobe. Available images are served from their collection folders and displayed with `object-fit: contain` on white. Catalog migration preserves existing user data and avoids importing the same item twice.

The primary collection has 126 items. The second has 64 available images; 35 rows with missing source images are excluded and reported in My Wardrobe. Five incomplete garment crops are flagged in item details because the original source images were unavailable. The primary CSV has no wearer labels, so its items are marked Unisex rather than assigning unsupported labels.

Style Me can fetch current conditions from Open-Meteo using browser location permission or a manual city search, with manual weather selection as a fallback. Live temperature and precipitation affect the weather score; the selected season is scored separately. City lookup uses OpenStreetMap for reverse geocoding when location permission is used; location data is not saved.

Style Me ranks up to three complete, unique outfits from photographed wardrobe items, excluding flagged incomplete crops. It loads a portable scikit-learn LogisticRegression model to rank outfits and falls back to a rule-based weighted score if that artifact is unavailable. The trained model uses synthetic interaction data only; its score is not evidence of a real user's preference. Saved looks and feedback are local to this browser.

### Synthetic outfit model

Install the separate ML dependency and reproduce the training run with:

```sh
python3 -m pip install -r requirements-ml.txt
python3 ml/train_outfit_model.py
```

The script uses seed `20261229`, existing photographed wardrobe metadata, 100 synthetic users, 800 unique outfits, and 48 interactions per user. Users and outfit IDs are held out independently (80/20) so neither group overlaps between train and test. The feature set is aesthetic, occasion, color, season, weather, formality, and item compatibility. Labels are generated from a documented compatibility utility with seeded noise; there are no observed user interactions.

The current held-out test metrics are Accuracy **0.665**, Precision **0.659**, Recall **0.921**, F1 **0.768**, and ROC-AUC **0.671**. Exact values, split checks, and label counts are saved in `ml/artifacts/metrics.json`. The joblib model, synthetic interactions, and held-out predicted recommendation scores are saved under `ml/artifacts/`; the browser loads the generated coefficients from `public/ml/outfit-model.json`.

These metrics measure how well the model recovers this simulator, not real-world outfit preference or recommendation quality. The model uses catalog text metadata and hand-authored signals, not image understanding; real interaction data and user evaluation would be needed before making quality claims.

### Synthetic social demo

The browser demo loads `public/synthetic/demo-data.json`, a separate seeded dataset of exactly 105 fictional profiles, including `chaniwk`, `sophiaathanasiou_`, `antonis_thomais`, `mariaminakokkinou`, and `ted_lappas`. Each profile has a populated wardrobe and outfit posts; the seven creator profiles have 20–50 posts and synthetic audiences, while the other profiles have 8–15 posts. The generated dataset currently contains 5,372 clothing records, 1,141 posts, 150,430 follow relationships, 37,997 likes, 1,954 comments, and 5,367 saves. The separate `data/synthetic/analytics-events.json` contains timestamped follows, engagement, profile visits, wardrobe views/clicks, impressions, and reach. Public profile metrics use generated relationships; private Insights are rendered only on the current browser owner's own Profile.

Regenerate the data from the existing product CSVs and image files with:

```sh
python3 scripts/generate_synthetic_demo.py
```

Validate the checked-in data independently with:

```sh
python3 scripts/validate_synthetic_demo.py
```

The generator uses seed `20261230` and the fixed reference time stored in its output, so the complete dataset is reproducible. Clothing records have unique IDs and reuse valid local product photos with the source product's original color/category; no clothing images are generated or presented as newly generated (5,372 records reuse 185 distinct source images). Profile pictures are locally generated SVG illustrations. The supplied CSVs do not identify fabrics, so materials are only inferred when the item name makes that explicit and otherwise remain unspecified. Synthetic content stays outside the user's local-storage records. Browser actions append timestamped local events for likes, comments, follows, saves, profile visits, and wardrobe views/clicks; those actions remain local to that browser.

The app does not load the larger analytics event file during normal startup. It has no server-side authentication or storage. Owner-only Insights are gated in the UI, but local-browser analytics cannot be secured from a determined browser user; this demo must not be treated as a private production analytics system. `public/synthetic/validation-report.json` records the generated counts and data-quality checks.

The app derives a subtle `NEW` wardrobe label from an item's `uploadDate` or `createdAt` timestamp. It is visible only while the item is less than seven days old and is not stored as a permanent status.
