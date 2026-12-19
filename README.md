# Workout log

A small phone app for logging gym, pilates and yoga sessions by voice, and seeing what you did last time.
Entries are kept on the phone and sent to your own Google Sheet through a small Google Apps Script
(`apps-script/Code.gs`). No workout data is stored in this repository.

- Open the app, tap **Setup** and follow the steps to connect your Sheet.
- On Android Chrome: menu > **Add to Home screen**.

Parser tests: `node --test tests/parser.test.js`
