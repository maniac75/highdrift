# Transition trial: results

The trial app has been removed from the repository; these notes keep what it measured.

Five changes per run. "Prepared" is the time to get the next video ready; "asked" is from asking it to play to its first progress. What the screen showed was judged by eye, by a person in front of the TV.

## Tizen 5.0 (2019, 4K panel), 2026-12-16

`wrt:service` is missing on this TV. The relay started through `launchAppControl` and answered 1.7 s after the app opened.

| Technique | Quality | Prepared | Asked | On screen |
|---|---|---|---|---|
| 1. Two AVPlay players | 4K | 565-1146 ms | 511-545 ms | Old video freezes about 9 s |
| 1. Two AVPlay players | 1080 | 781-1307 ms (changes 2-5) | 508-511 ms | Old video freezes |
| 2. Two `<video>` elements | 1080 | 1672-2180 ms (changes 2-5) | 236 ms | Black between videos |
| 2. Two `<video>` elements | 4K | not run | not run | Skipped: 1080 already failed |
| 3. One AVPlay, last frame held | 4K | does not apply | 3123-4255 ms (changes 2-5) | Frozen, no black. Judged "a couple of seconds" by eye; the log says 3602-4734 ms without progress |
| 3. One AVPlay, last frame held | 1080 | not run | not run | |
| 5. Two AVPlay players, fast change | 4K | 596-865 ms (changes 2-5) | 2010-3516 ms | A short black and a short freeze |
| 7. Two AVPlay players, `PREBUFFER_MODE` 0 on the one prepared behind, old one closed late | 4K | 242-315 ms | 925-945 ms (changes 4-5) | No freeze, a short black |

With techniques 1 and 2 the old video stops advancing at about the moment the next one starts preparing. This TV did not keep two videos going at once, so the next video cannot be prepared minutes ahead. The 9 s come from the trial's own wait before each change.

Technique 3 has the shortest pause measured so far. The long wait does not apply to it.

Technique 5 was added to shorten the pause: two AVPlay players, the next one prepared at the change itself. The estimate was 1.1 to 1.8 s; it measured 2841-4322 ms and showed black. A player that has just been prepared takes 2 to 3.5 s to move, against 0.5 s after waiting 8 s.

Technique 7 came later: the setting removes the 9 s freeze here too. The owner chose it for both TVs, with a short dimming around the change. Technique 3 stays as the fallback. The long wait passed on both.

Chosen for this TV by the owner, before technique 7 was tried: technique 3, the only one without black and with a short pause.

Stopping and restarting the relay works: it answered the stop with 200, was gone 1.5 s later, and was back 641 ms after being launched again.

Not checked yet: the screen saver coming back, removing the trial app.

## Tizen 10

The 4K panel is reported as true. `wrt:service` exists here and exports a `Service` class, not a `startService` function. With trial 0.1.1, which called `startService`, the relay did not start; `launchAppControl` reported "started" but the relay never answered. With 0.1.2, which uses `new Service(id).start()`, the relay is up.

| Technique | Quality | Prepared | Asked | On screen |
|---|---|---|---|---|
| 1. Two AVPlay players | 4K | 410-784 ms | 6-10 ms (changes 2-5) | A quick black and a very frozen picture |
| 2. Two `<video>` elements | 4K | 402-777 ms | 254-263 ms (changes 2-5) | A long black, no freeze |
| 3. One AVPlay, last frame held | 4K | does not apply | 319-2096 ms (changes 2-5) | No black, a short freeze; the log says 817-2591 ms without progress |
| 6. Two AVPlay players, `PREBUFFER_MODE` 0 on the one prepared behind | 4K | 111-174 ms | 274-315 ms (changes 3-5) | No freeze, a black as short as a blink |
| 7. Like 6, old player closed 1 s later | 4K | 120-144 ms | 285-305 ms (changes 4-5) | The same: no freeze, a short blink |

The log of technique 1 looks perfect, 35 to 304 ms since the old video moved, and the screen did not. The playing time this TV reports keeps advancing without a moving picture, so here the log cannot judge a change: only the person watching can. When the freeze starts is not known yet.

Technique 6 is the best so far on this TV: the setting removes the freeze of technique 1. The new video takes about 0.3 s to start after it is asked, which fits the length of the blink. Closing the old player 1 s later (technique 7) does not remove it, so technique 6 is enough. If technique 6 is chosen, the long wait applies again. Technique 3 is the fallback, and prepares nothing ahead.

Not checked yet: the relay restart and the screen saver.

## Long wait, technique 7, 4K

The next video waited prepared for more than 8 min 30 s and then started. The owner saw a short black and no freeze on both TVs.

| TV | Asked | Watched after the change |
|---|---|---|
| Tizen 5.0 | 990 ms | about 12 s |
| Tizen 10 | 264 ms | about 12 s |

On Tizen 10 the TV's screen saver came up after 2 minutes, with the video paused by the test, although the trial had asked for it to be off and no error was logged. Whether it also comes up over a moving video is open, and has to be checked with the app.
