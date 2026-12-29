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
