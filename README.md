# Meal Planner — food budget & nutrition tracker

A fast, offline web app for planning an animal-based way of eating (meat, eggs, seafood, organ meats, dairy, fruit, honey) across the week. It tracks what each meal costs in AUD, how much of each purchase is left, and how much protein, fat, carbs and key nutrients you've planned.

No login, no server, no frameworks. Everything is saved on your device.

## Features
- **Planner**: Monday to Sunday, with breakfast, lunch, dinner and snacks. Shows the cost and nutrition of each meal, each day and the whole week. You can copy or clear a day.
- **Food library**: 160+ foods with pictures, grouped by category (beef cuts, lamb, pork, poultry, seafood, organ meats, eggs, dairy, fruit, sweeteners), searchable. Add your own custom items with any name and picture. Tap a food to see its nutrition and everything you've paid for it.
- **Foods**: purchases with price, quantity, unit and the day you bought them. Cost per unit is worked out for you. Each purchase shows how much you've planned and how much is left, in red if you've planned more than you bought. Items can only be planned from the day they were bought. Nutrition values can be edited for each food, and about 40 animal-based foods come with estimates already filled in.
- **Nutrition**: daily or whole-week bars for protein, fat, carbs (with sugar) and iron, zinc, copper, B12, vitamin A, choline, selenium and omega-3, each against a target you can edit. Gentle notices appear when zinc, vitamin A or copper go above a daily upper limit you can edit. Calories are shown only as a small number.
- **Budget**: a weekly budget bar that turns orange near the limit and red when you go over. Also shows planned food cost, cost per 100 g of protein, and spending by category and by day.
- **Shopping**: anything you've planned beyond what you've bought. Tap **Bought** to record the new purchase, and the extra planned items move onto it.
- **Faster planning**: one-tap ＋ buttons with your usual amount, recently used foods first, saved meals (tap ••• on a meal), copy a meal, day or whole week, and swipe between days on your phone.
- **Undo** instead of "are you sure?" pop-ups for removing, clearing, deleting and erasing.
- **Insights**: tap a nutrient to see which foods it comes from, a "below target" line on each day, price history for each food, 8-week spending history and best protein for your money.
- **Settings** (gear icon): budget, targets, limits, **export/import a backup file**, load examples, erase all.

## Running it
It's plain HTML, CSS and JavaScript, so any static host works. To get offline use and home-screen install, it must be served over HTTPS, for example with GitHub Pages (repo **Settings → Pages → Deploy from a branch**).

To try it locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

## Files
```
index.html            app shell
css/styles.css        mobile-first dark theme
js/util.js            dates, money, formatting
js/data.js            nutrients, categories, food library, example data
js/store.js           localStorage, export/import
js/calc.js            costs, nutrition, leftovers, warnings, shopping list
js/ui.js              sheets, toasts, bars, amount picker
js/views/*.js         Planner, Foods, Nutrition, Budget, Shopping, Settings
js/app.js             navigation and rendering
sw.js                 offline cache
manifest.webmanifest  install info
```

Nutrition numbers are estimates, not medical advice.
