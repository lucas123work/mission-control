# Infall

One next step, five small habits and a black hole that grows with you. It works with no signal, has no account, and keeps everything on the phone.

Infall is a working name. It hasn't been checked for trademarks.

## Try it on a computer

```
npm install
npm start          # then open http://localhost:4173
npm test           # every test, in a real browser
```

## Put it on an iPhone

Needs a Mac with Xcode, or a build service with one.

```
npm install
npm run ios        # builds www/ and copies it into the iPhone project
npx cap open ios
```

In Xcode, pick your team for both targets (App and InfallWidgets), then change `com.example.infall` and `group.com.example.infall` to your own. They are in `capacitor.config.json`, both `.entitlements` files, `ios/App/Shared/HQStore.swift` and the two targets.

## What is where

| Folder | What it holds |
|---|---|
| `web/` | The app itself. Plain JavaScript and CSS, no bundler |
| `web/native.js` | Reminders, weather, saving files, touch feedback, the link to the widgets |
| `web/local.js` | Storage on the device |
| `ios/App/Widgets` | Four native widgets: Right now, Today, Countdown, Water |
| `store/` | Privacy policy, App Store text and the checklist |
| `tests/` | Rules, every screen, five screen sizes, reduced motion, keyboard, offline |

GitHub builds the iPhone app on a Mac and opens it in a simulator at each push (`.github/workflows/infall.yml`). It never signs or submits anything.

## Credits

Font: Anybody, SIL Open Font License (`web/fonts/OFL.txt`). Country shapes: Natural Earth, public domain. Towns: the city-timezones package, MIT. Weather, if switched on: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0.
