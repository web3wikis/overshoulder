# Contributing to Overshoulder

Thanks for helping. A few things keep this project easy to work on:

- **No build step.** The app is plain HTML, CSS and ES modules. Open `index.html` through any static server and it runs.
- **No runtime dependencies.** Dev tools (jsdom, resvg) are only for tests and generated images.
- **Phone first.** Check changes at 390×844 with the browser's device toolbar, and on a real phone if you can.
- **Never commit a key.** Keys live in the browser's local storage or in the proxy's environment.

## Good first contributions

- A new provider: add one entry to `src/providers.js` and a test in `test/`.
- A new demo walkthrough: add a screen to `tools/screens.py`, a scene to `tools/make-demo.py`, then `npm run assets`.
- Translations of the interface text in `index.html`.
- Real-world photos where the arrow lands in the wrong place (open an issue with the photo, your goal and the model).

## Tests

```bash
npm install
npm test
```

`test/core.test.mjs` checks that the arrow lands next to the right element on every sample photo. If you change the overlay or the prompt format, keep those passing.

## Safety

Please keep the rules in `src/prompt.js`: no asking for passwords or PINs, a warning at ATMs, and stopping on scam screens. Pull requests that make the assistant press things on its own won't be merged; the person always does the pressing.
