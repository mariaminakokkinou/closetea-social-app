# closetea — The Closet Social Club

Run locally with `npm install` and `npm run dev`.

`public/clothing/products.csv` and `public/clothing/products2.csv` seed the demo wardrobe. Available images are served from their collection folders and displayed with `object-fit: contain` on white. Catalog migration preserves existing user data and avoids importing the same item twice.

The primary collection has 126 items. The second has 64 available images; 35 rows with missing source images are excluded and reported in My Wardrobe. Five incomplete garment crops are flagged in item details because the original source images were unavailable. The primary CSV has no wearer labels, so its items are marked Unisex rather than assigning unsupported labels.

Style Me can fetch current conditions from Open-Meteo using browser location permission or a manual city search, with manual weather selection as a fallback. Live temperature and precipitation affect the weather score; the selected season is scored separately. City lookup uses OpenStreetMap for reverse geocoding when location permission is used; location data is not saved.

Style Me ranks up to three complete, unique outfits from photographed wardrobe items, excluding flagged incomplete crops. Its visible heuristic score weights occasion (25%), aesthetic (20%), season (15%), weather (15%), color harmony (15%), and outfit balance (10%). Saved looks and feedback are local to this browser; this is not a trained ML model.
