# Hub Feedback

A web app for managers of delivery hubs. It reads the daily KPI cockpit PDF and writes a personal message for everyone who worked. The manager sends the messages from their own Slack.

## Privacy

- PDFs, names and results stay in the browser of the device in use. There is no server and no database.
- The page blocks every connection to other addresses (`Content-Security-Policy` in `index.html`).
- An optional PIN encrypts the saved data. "Delete all my data" in Settings removes it.
- This repository holds only the app. The people in the example are made up.

**Never add PDFs, employee lists or names to this repository.** It is public.

## Install on a phone

- **iPhone:** open the link in Safari, press Share, then "Add to Home Screen".
- **Android:** open the link in Chrome, open the menu, then "Add to Home screen" or "Install app".

## Files

Plain HTML, CSS and JavaScript, no build step. PDF reading by [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0, in `vendor/`). Font: Manrope (SIL Open Font License).
