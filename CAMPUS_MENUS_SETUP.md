# Collected campus venues and menus

This ZIP includes the Tiger Meals update and the collected menu data. Read this file first.

## Included

All ten restaurants in your updated standardized directory now have menus. 7720 Café retains its 26 regular items and now also has seven Tiger Meals (33 items total).

| Location | Restaurant | Menu entries |
|---|---|---:|
| Administration Building | 7720 Café | 33 |
| West Village Commons | Einstein Bros Bagels | 70 |
| West Village Commons | Panda Express | 34 |
| West Village Commons | Village Bites | 16 |
| The Union | Dunkin' Donuts | 142 |
| The Union | Chick-fil-A | 80 |
| The Union | SNAP Custom Pizza | 31 |
| The Union | Halal Shack | 25 |
| The Union | Bento Sushi | 53 |
| The Union | Den by Denny's | 75 |
| The Union — Community Kitchen | Fun-O-Kake | 28 |

The duplicate Dunkin Wake-Up Wrap - Egg & Cheese entry was resolved to $3.11 as you requested.

There are 561 collected menu entries, including 56 Tiger Meals (587 total items when including the original 26 Café entries). Ordinary dollar-priced combo meals (such as Chick-fil-A's Meals section) remain dollar-priced; meal exchanges are in Tiger Meals at the bottom. Prices are transcribed from your document, not checked against live menus.

Restaurant Row has been removed from the location reference. Community Kitchen and Fun-O-Kake remain. The app still uses location text rather than nested location navigation.

The importer recognizes the old names Dunkin, Chick-Fil-A, Snap Pizza, and The Den: by Denny’s. It updates their names to the directory's spelling while preserving their database IDs and associated reviews. If both old and new records already exist at the same location, the import stops for review instead of merging them automatically.

## Load into your local database

1. Back up your project. Extract this ZIP into its own folder, or copy its changed files into your working copy. Keep your private server/.env and installed dependencies out of Git.
2. Complete Option B of your run tutorial (PostgreSQL databases, server dependency installation, and server/.env).
3. From server/, run:

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

The migration adds menu categories and meal pricing. The seed command loads 7720 Café through its existing seeder, then the new collected venues and menus. Do not reset your database.

4. Temporarily set window.CUB_CRITICS_API_BASE in index.html to http://localhost:3001/api. In a second terminal at the project root run:

```powershell
python -m http.server 8000
```

5. Visit http://localhost:8000 and confirm Live database connected. On a fresh database you should see 11 real venues. Open each WVC menu and confirm the Tiger Meals section appears last.
6. Revert only the temporary localhost API setting before committing. The public GitHub Pages browser demo still shows sample data unless configured with a deployed backend.

## Missing data and future edits

Venues without supplied schedules have no operating-hour rows; cards and details say Hours not added rather than claiming known opening hours. They are excluded from Open now filtering until hours are supplied. The original 7720 Café hours remain intact. Empty menus display the existing no-items message.

Edit server/data/campus-menus.json to add future collected items or restaurants. A dollar item looks like:

```json
{"name":"Loaded Nachos","category":"Entrees","price":9.39,"priceType":"dollars"}
```

A Tiger Meal looks like:

```json
{"name":"Loaded Nachos","category":"Tiger Meals","price":1,"priceType":"meals"}
```

Run `npm run db:seed` again to add missing records. The importer matches venues by current name or recorded old name AND location, and items by name, category, and price type. Repeated runs do not duplicate matching records. Existing prices, descriptions, hours, and reviews are preserved. Only explicitly recognized old restaurant names are renamed. Renaming a source entry without an alias creates a new entry; use the admin API for renames, price corrections, deletions, and hours. An existing item in a different category is treated as a different entry and requires manual review if it was meant to be the same item.

The collected-data importer is transactional. Its automatic undo is intentionally disabled because records might have existed before importing or subsequently received user content; remove specific records through the admin API if necessary.

## Changes since the Tiger Meals ZIP

- server/data/campus-menus.json: 11 restaurants and 561 items, supplementing the original Café seeder.
- server/data/campus-locations.json: reference hierarchy with Community Kitchen.
- server/seeders/20261124010200-collected-campus-menus.js: repeatable additive import.
- server/services/venueService.js: reports whether weekly hours are known.
- review-experience.js and app.js: display unknown hours honestly.
- tests/campus-import.test.cjs: data counts, repeated-import behavior, and unknown hours.
- This setup guide; Tiger Meals guide updated to refer here.

## Verification

All 26 dependency-free tests passed, including a simulated repeat import that checks counts, duplicate prevention, preservation of edited prices, and separate dollar/meal entries with the same name. All JavaScript syntax checks passed.

A live PostgreSQL migration/import and full backend integration tests were not run here. After local setup, run the tutorial's backend tests against the separate _test database and verify the live menus before publishing.

## Adding the seven 7720 Café Tiger Meals to an existing database

Run `npm run db:migrate` and then `npm run db:seed` from server/. The collected-menu importer adds the seven meal entries to the existing 7720 Café record at Administration Building, preserving its regular menu, hours, and reviews. Repeat runs do not duplicate matching items. All seven cost 1M and appear under Tiger Meals at the bottom.

If your database was configured to track already-run seed files, explicitly rerun this importer after migration:

```powershell
npx sequelize-cli db:seed --seed 20261124010200-collected-campus-menus.js
```
