# Make a Wish

A birthday cake you blow out through your webcam, with your real breath. Built on the [Presage SmartSpectra SDK](https://smartspectra.presagetech.com/docs).

1. The candles light while the app gets to know your breathing. The flames flicker, and "Happy Birthday" plays, at your pulse.
2. Close your eyes and make a wish. A chime tells you when to open them.
3. Take a big breath in and blow. The deeper the breath, the more candles go out.
4. Keep a straight face. If you laugh, the trick candle relights.

## Run it

You need an Apple Silicon Mac, Windows (x64) or Linux (glibc 2.35 or newer), [Node.js](https://nodejs.org) 20 or newer, a webcam, and a free [SmartSpectra API key](https://physiology.presagetech.com/auth/register).

```bash
npm install
npm start
```

Paste your key into the start screen. For the best reading, sit still with your face and chest in the picture and a light in front of you.

No camera or key? Choose **Try it with the keyboard**: hold C to close your eyes, hold Space to breathe in and let go to blow, and hold L to laugh.

## How each signal is used

| SmartSpectra signal | What it does |
| --- | --- |
| Chest breathing trace | Decides when you blow and how many candles go out |
| Pulse rate | Sets the flicker of the flames and the speed of the song |
| Face landmarks | Measure how open your eyes are, so the app knows when they're closed for the wish |
| Talking and happy expression | Relight the trick candle |
| Validation status | Pauses the lighting and says how to fix the picture |

The breathing trace has no units, so the app compares each breath with your own quiet breathing. See `src/breath.js`. Closed eyes are measured the same way, against your own open eyes, because the SDK's blink flag only marks the moment of a blink. See `src/eyes.js`.

## Camera and privacy

- The camera starts only when you press the button, and turns off when the cake is finished or you press Stop. The microphone is never used.
- The app doesn't record or save video or readings. The card you can save shows only the cake.
- The SDK processes video on your computer. It contacts Presage to check your API key. SDK telemetry is turned off (`enableTelemetry: false`).
- Your key is encrypted by your operating system and stays on your computer. You can remove it on the start screen.
- No AI service is used while the app runs.

This is a toy. It isn't a medical device and doesn't measure your health.

## Tests

`npm test` checks the breath detector and the rules of the cake, including that quiet breathing never puts out a candle.

Made with Claude Code.
