# Highdrift

Apple's aerial videos, full screen, on Samsung TVs (Tizen).

The app reads the catalogue Apple publishes and plays the videos from Apple's servers. It ships no videos or thumbnails of its own, so the whole app is only 0.34 MB.

## What it does

- Plays the videos in random order, with no repeats until every one has been seen.
- Changes video with a short fade to black (about 1.5 s), using two players on TVs that have them.
- Shows the place name for a few seconds, always or never, and an optional clock. Up or down shows the name at any time, with the station if there is music.
- Plays music if you want it: ten free internet radios, off by default (see below).
- Lets you choose how long each video plays: in full, or 1, 2, 3, 5 or 10 minutes.
- Speaks English, Spanish, Brazilian Portuguese, French, German and Italian. The place names are Apple's; native speakers have not checked the menu in the last four.
- Lets you repeat the video on screen: it plays again when it ends. Off every time the app opens.
- Side menu on OK: next video, categories, quality (4K or 1080p), clock, place name, video length, repeat video, sleep timer, music, language, about (versions, maker, website and a Ko-fi QR code), exit. Left and right arrows change video.
- Keeps the TV's screen saver off while a video plays and turns it back on when it stops.
- Says when it is offline and starts again by itself when the connection is back.

## The radios

Ambient Sleeping Pill, a.m. ambient, Ambient Modern, ChillTrax, Radio Swiss Pop, Radio Swiss Jazz, Radio Swiss Classic, KEXP, Choice Classic Rock and Rock & Soul Ichiban (WFMU).

The app connects straight to each station's own stream. The stations are not part of this project and are not affiliated with it. If you like one, visit its site: several live on donations. If you run one and want it out, open an issue.

## Why it exists

I sent a fix to another TV app. The answer was: "I will not review slop."

Fair point on one thing: I had put four changes into one. So I went home and made a whole app instead.

Yes, it was built with AI. It was also tested on two real TVs, by a real person, on a real couch.

## How it is built

- `app/`: the TV app (ES5, no libraries).
- `service/`: a small relay that runs on the TV, fetches Apple's videos over HTTPS, checks Apple's certificate and serves them on loopback, with the index moved to the front so playback starts sooner.
- `test/`: tests that run on Node; `npm test` runs them and checks that the TV code is ES5. `npm run test:node4` runs the service's tests on Node 4, as on Tizen 5.0.
- `tools/build.sh app build/highdrift.wgt` builds the package.

## Tested on

Tizen 5.0 and Tizen 10. See [docs/tv-results.md](docs/tv-results.md). Other versions may work but are not promised.

## Support

Highdrift is free. If you enjoy it, you can buy me a coffee:

- ☕ [Buy me a coffee on Ko-fi](https://ko-fi.com/maniac75) (card or PayPal, no account needed)
- ♥ [Sponsor on GitHub](https://github.com/sponsors/maniac75)

## License

[MIT](LICENSE) for the code. The videos belong to Apple and are not part of this project. Highdrift is not affiliated with Apple or Samsung.
