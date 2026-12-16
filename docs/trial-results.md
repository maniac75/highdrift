# Transition trial: results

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

With techniques 1 and 2 the old video stops advancing at about the moment the next one starts preparing. This TV did not keep two videos going at once, so the next video cannot be prepared minutes ahead. The 9 s come from the trial's own wait before each change.

Technique 3 has the shortest pause measured so far. The long wait does not apply to it.

Not tried: technique 1 changing as soon as the next video is prepared. Adding its own times (prepare plus ask) suggests 1.1 to 1.8 s of frozen picture, shorter than technique 3.

Not checked yet: stopping and restarting the relay, the screen saver coming back, removing the trial app.

## Tizen 10

Not run.
