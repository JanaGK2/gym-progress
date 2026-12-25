# Workout log: a voice-first gym, pilates and yoga tracker

**Live app: https://janagk2.github.io/gym-progress/** (open it in Chrome on Android, then menu > *Add to Home screen*)

Say what you just did, for example *"Bench press, 3 sets of 10 at 40 kilos"*, and the app fills in the entry,
shows what you did last time so you know what to beat, and saves it to your own Google Sheet.

![Gym, pilates, yoga and soreness check-in screens](docs/screenshots.png)

## What it does

- **Voice entry for three kinds of training.** Gym: exercise, equipment (barbell, dumbbell, cable, machine, bodyweight), one side or both, sets, reps, weight. Pilates: reps with good form,
  reformer springs (tapped by colour, yellow to green), box, hand and ankle weights. Yoga: asana, a 1 to 5 form
  score, side, hold time, props.
- **Cardio**: aqua exercise, barre, swimming, running, walking, spinning, dancing, boxing, padel, with duration, a 1 to 5
  intensity and date. Each activity counts toward the muscles it works (e.g. barre and spinning load the legs).
- **"Last time" for every exercise**, plus your heaviest weight or best form score, so each session can build on the last.
- **Quick-pick buttons** for your most used exercises in the last 60 days, topped up with common ones.
- **Soreness tab** to log soreness by body part (tap once, twice or three times for mild to hard to move), any day. A **check-in** also pops up on the two days after training. Any pain is flagged next to that
  session's exercises the next time you log them.
- **Focus tab**: a daily recommendation based on the last 7 days and soreness from today and yesterday. It shows
  which muscle groups to avoid, which to go easy on, and which need work, with example exercises. Each
  exercise is mapped to 13 muscle groups (`muscles.js`): under 4 weighted sets a week means needs work, and over
  16 a week, or over 8 since yesterday, means go easy.
- **Optional muscle data file**: Setup > *Update muscle data* loads a private file with more exact muscles per exercise. It stays on the
  phone. With a file, helpers count 0.6 and steadying muscles 0.4, and the limits are 18, 50 and 20. Exercises that aren't in it use the built-in list.
- **History** by day, filterable by exercise.
- **Works with weak gym Wi-Fi.** Entries are saved on the phone first and sent to the Sheet when you're online.
- **Your data stays yours.** Each entry is one row in a Google Sheet in your own Drive (tabs: Log, Check-ins,
  Exercises). You can also download a CSV backup at any time.

**Not there yet:** progress charts and nudges for when to add weight or reps. That's the next step. Today the
app records progress in detail. The trends you can chart from the Sheet.

## How it works (and what is not AI)

The app was written with Claude, but it doesn't use an AI model while it runs:

- **Speech to text** is your browser's built-in speech recognition (Chrome on Android uses Google's speech
  service). Typing, or the microphone on your keyboard, works too.
- **Turning words into fields** is a small rule-based parser (`parser.js`), so the same sentence always gives
  the same result. There are no API costs or accounts, and your training data is never sent to an AI model.
- **Saving** goes to a Google Apps Script (`apps-script/Code.gs`) that runs in your own Google account and adds
  rows to your Sheet. A secret key that lives on your phone protects it.

The app itself is plain HTML, CSS and JavaScript with no build step, served by GitHub Pages and installable as
an app (it has a manifest and an offline service worker).

## Making Focus more precise

**First version.** Focus started with a short list typed into `muscles.js`: main muscles count 1, helpers 0.5. It was quick to build, but
it missed exercises, and guessing from words in a name got some wrong. A fly facing the TRX anchor works the rear shoulders, not the chest.

**Now.** The app can load a separate file made from an exercise dataset built for this purpose:

- It covers 104 gym, reformer, mat pilates and yoga exercises, each with its main, helping and steadying muscles.
- The entries come from published sources and from an experienced practitioner. 62 exercises were reviewed in full. For the other 42, four AI
  models gave a second opinion, and the practitioner answered the unclear questions and spot checks.
- The same name can mean different exercises, so the app also looks at the activity and equipment. A gym shoulder press is not a reformer shoulder press.
- Steadying muscles now count too. As more muscles count, the limits are higher. They are practical settings, not medical advice.

| | Built-in list | With a data file |
|---|---|---|
| Main / helper / steadying | 1 / 0.5 / not counted | 1 / 0.6 / 0.4 |
| Needs work, under (7 days) | 4 sets | 18 sets |
| Go easy, over (7 days) | 16 sets | 50 sets |
| Go easy, over (today and yesterday) | 8 sets | 20 sets |

**The dataset is not in this repository.** The file is loaded by hand and stays on the phone. Without one, the app uses the built-in list.
`tools/make_muscle_file.py` shows how the file is made: it maps detailed muscles to the app's 13 groups. It needs the private dataset to run.

You can also write your own file. This is the whole format, with an invented exercise:

```json
{
  "format": "gym-muscles",
  "version": 1,
  "made": "2026-01-31",
  "exercises": { "lumen-press": { "Chest": "main", "Triceps": "helper", "Core": "steady" } },
  "names": { "gym|lumen press": ["lumen-press"] }
}
```

Roles are `main`, `helper` and `steady`. Names start with `gym`, `yoga`, `reformer` or `mat` and are in lower case, with spaces instead of
hyphens, apostrophes and brackets. A name can point to several exercises, which are then averaged. The muscle groups are listed in `muscles.js`.

**Still missing:** stretches, and muscles the app has no group for, such as the hip flexors and forearms.

## Setting it up

1. Open the live app and tap **Setup**. The steps are shown in the app: create a Google Sheet, paste the script
   (your secret is already filled in), deploy it as a web app, and paste the URL back. It takes about five minutes.
2. Google will warn that it "hasn't verified this app". That's expected, because the script is your own and
   only touches your own spreadsheets. Choose *Go to … (unsafe)* and *Allow*.

This setup is the main hurdle for non-technical users. It works well for personal use at zero cost. A
mainstream version would need a "Sign in with Google" flow instead.

## Development

- No dependencies. Serve the folder (e.g. `python3 -m http.server`) and open it.
- Tests: `node --test tests/parser.test.js tests/muscles.test.js tests/muscledata.test.js`
- When you change app files, bump `VERSION` in `sw.js` so installed copies update.
