# Nutrition — food diary & stats

A fast, private nutrition tracker for an animal-based diet (meat, organs, seafood, eggs, dairy, fruit, honey).
Works on iPhone and PC, offline, with no account and no server. Everything is saved on your device.

**Open it:** https://yodiewick.github.io/Nutrition-And-Budget-/

## What it does
- **Diary**: log what you eat at breakfast, lunch, dinner and snacks. Each day shows a protein ring, fat, carbs, calories and 8 vitamins and minerals against your targets. Quick-add buttons show your usual foods. You can save meals and add them in one tap, copy a day, use "Same as yesterday", and undo anything. Log your body weight too. Swipe left or right on your phone to change day.
- **Stats**: switch between week, month, year and all time. It shows:
  - average protein and calories per day, with a comparison to the period before
  - days logged, logging streak, and how often you hit your protein target
  - a day-by-day or month-by-month chart for any nutrient, with your target line
  - where your calories come from, and averages against every target
  - your body weight trend, and protein per kg of body weight
  - your most-eaten foods, protein by food type, and records
- **Foods**: 160+ foods with pictures, in categories. Tap one for full nutrition. Search for anything, and if it's not there you can add it with one tap under that name. You can also correct any food's values.
- **Pantry** (optional): record what you bought, the price on the day, and what's left. Logged foods are taken from it automatically, and a shopping list shows anything you've run short of.
- **Settings**: set your daily targets and upper limits (zinc, vitamin A, copper), export or import a backup file, and erase your data.

## Add it to your home screen
- **iPhone (Safari):** open the link, tap Share, then **Add to Home Screen**.
- **PC (Chrome or Edge):** open the link, then click the install icon in the address bar (or menu → *Install*).

Your data lives in this browser on this device. Use **Settings → Export data** to back it up or move it to another device.

Nutrition values are typical estimates, not medical advice.

## Tech
Plain HTML, CSS and JavaScript with no frameworks and no build step. A service worker makes it work offline. Data is stored in `localStorage`.
