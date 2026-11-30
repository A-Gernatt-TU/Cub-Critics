# Tiger Meals update

This is an updated copy of your supplied project. It adds menu categories and meal-exchange prices without changing your existing 7720 Café menu or fictional demo data. This package also contains collected campus menus; read CAMPUS_MENUS_SETUP.md first.

## Install

1. Keep a backup of your current project. Extract this ZIP into a separate folder, or copy the changed files listed below into your working repository.
2. Follow Option B in your run tutorial to configure your local PostgreSQL database and server/.env. Keep your existing .env private; it is not included here.
3. From server/, run `npm install` if dependencies are not installed, then `npm run db:migrate`. This applies the new migration without resetting existing data. Do NOT run db:migrate:undo:all.
4. Add a NEW venue and its verified hours to the VENUES array in server/seeders/20261026010400-campus-venues.js, then run `npm run db:seed` from server/.
5. Run `npm run dev`. Temporarily point CUB_CRITICS_API_BASE in index.html at http://localhost:3001/api and serve the frontend from the project root with `python -m http.server 8000`.
6. Open http://localhost:8000 and verify Live database connected. Open your new venue's menu.
7. Before committing, restore the API base to its original value and exclude .env and node_modules.

## Enter menu items

Existing arrays still work as dollar-priced items in the Menu section:

```js
['The 7720 Club', 'Description here', 8.73]
```

Use objects for categories and meal prices. Inside a venue object:

```js
menu: [
  { name: 'Loaded Nachos', category: 'Entrees', price: 9.39 },
  { name: 'Churros', category: 'Sides', price: 2.69 },
  { name: 'Loaded Nachos', priceType: 'meals', price: 1 },
],
```

Descriptions are optional. Dollar prices default to priceType: 'dollars'. A meal price must be a positive whole number. Every meal-priced item is assigned to Tiger Meals automatically and displays as 1M, 2M, etc. The display places Tiger Meals after all other sections, regardless of item order. Ordinary section order follows the API item order; custom ordering of other sections is not implemented.

Do not enter '1M' into price, and do not use a dollar-priced item with category 'Tiger Meals'. Both mismatches are rejected.

The seeder STILL skips venues whose names already exist. Changing an existing venue's seed entries does not update its database menu. Use the authenticated admin menu API for those updates; do not erase the database to refresh menus.

## Admin API examples

As a logged-in admin, POST /api/admin/venues/VENUE_ID/menu-items:

```json
{"name":"Loaded Nachos","category":"Entrees","price":9.39,"priceType":"dollars"}
```

For the meal-exchange version:

```json
{"name":"Loaded Nachos","price":1,"priceType":"meals"}
```

PATCH /api/admin/menu-items/ITEM_ID accepts these fields too. To convert a meal to a dollar item, send priceType: 'dollars', a non-Tiger-Meals category, and the dollar price together. Existing authentication and origin checks still apply.

## Changed files

- server/migrations/20261124000100-menu-categories-and-tiger-meals.js (new)
- server/utils/menuFields.js (new shared validation)
- server/models/menuItem.js
- server/validators/venueSchemas.js
- server/services/menuService.js
- server/utils/serializers.js
- server/seeders/20261026010400-campus-venues.js
- review-experience.js
- review-experience.css
- tests/tiger-meals.test.cjs (new)
- TIGER_MEALS_SETUP.md (this guide)

## Verification

21 dependency-free tests passed with `node --test tests/*.test.cjs`, including six new tests for price formatting, invalid meal values, partial-update validation, grouping/order, repeated names, and HTML escaping. All JavaScript files passed syntax checks.

A live PostgreSQL migration and full backend integration suite have NOT been run in this workspace. After local setup, run `npm run test:unit` and `npm run test:integration` from server/ using the tutorial's separate _test database. Verify creating and editing a Tiger Meal in live mode before deploying.

The database migration preserves existing prices and assigns old items to Menu/dollars. Its rollback refuses to remove meal support while meal-priced records exist, preventing them from silently becoming dollar prices.

Location hierarchy is unchanged. The Tiger Meals feature does not add an admin editing screen or public backend hosting. See CAMPUS_MENUS_SETUP.md for the additional additive menu importer and location reference data in this package. The GitHub Pages browser demo continues to show its original sample menus.
