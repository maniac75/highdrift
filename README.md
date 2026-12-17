# Highdrift

Apple's aerial videos, full screen, on Samsung TVs (Tizen).

The app reads the catalogue Apple publishes and plays the videos from Apple's servers. It ships no videos or thumbnails of its own, so the whole app is only 0.34 MB.

## What it does

- Plays the videos in random order, with no repeats until every one has been seen.
- Changes video with a short fade to black (about 1.5 s), using two players on TVs that have them.
- Shows the place name for a few seconds, and an optional clock, in Spanish or English.
- Side menu on OK: next video, hide this video, categories, quality (auto or HD), clock, place name, sleep timer, language, show hidden videos, about, exit. Left and right arrows change video.
- Keeps the TV's screen saver off while a video plays and turns it back on when it stops.
- Says when it is offline and starts again by itself when the connection is back.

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

## License

[MIT](LICENSE) for the code. The videos belong to Apple and are not part of this project. Highdrift is not affiliated with Apple or Samsung.
