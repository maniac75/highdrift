# Highdrift on real TVs: results

Version 0.1.0, tested on 2026-12-16 on two TVs. Times were measured from phone videos, frame by frame, or by eye where noted. These are the only Tizen versions tested; others may work but are not promised.

| | Tizen 5.0 (2019, 4K panel) | Tizen 10 (OLED, 4K) |
|---|---|---|
| Start, from opening to first frame | about 4.5 s (not the first open) | 1 s or less (by eye, first open) |
| Change of video with the right arrow | about 1.5 s, about 0.7 s fully black | about 1.5 s, about 0.7 s fully black |
| Place name | leaves as the change begins | leaves as the change begins |
| Screen saver while a video plays | this TV has none | does not appear (checked after about 4 minutes) |
| Menu | works, language switch included | works |
| Exit, open again, power off and on | not tested | works |
| Internet cut and back | says "offline", then plays again by itself within a minute | not tested |
| Clock | right, after the fix below | right |
| Icon with the app's name | shown | shown |

## The clock on Tizen 5.0

The clock was an hour behind on Tizen 5.0. A diagnostic build showed, at 21:43 local time (UTC−3):

- UTC was right.
- The browser used UTC−4.
- `tizen.time.getCurrentDateTime().getHours()` also said 20, with the TV's zone set to America/Santiago and `isDST()` true.
- The same TZDate's `toString()` said `GMT-0300`, which is right.

Both the browser and `getHours()` apply an old rule for Chile. The clock now adds the offset written in that text to UTC, and falls back to the browser's time when there is no such text.

## Version 0.1.1

Checked by eye on both TVs on 2026-12-16: the left arrow on the first video leaves it playing, a video plays normally after holding the right arrow, and the About page shows 0.1.1 for both the app and the service.

## The radios

Tried on Tizen 5.0 on 2026-12-16 with a separate test app, over 4K video, 30 s each. Seconds until the sound, with no cuts in any of them:

| Station | Seconds |
|---|---|
| Ambient Sleeping Pill | 1.6 |
| Ambient Modern | 1.7 |
| ChillTrax | 1.8 |
| a.m. ambient | 2.3 |
| KEXP (64 kbps) | 9.2 |
| Radio Swiss Classic (96 kbps) | 10.9 |
| Radio Swiss Jazz (96 kbps) | 11.0 |
| Rock & Soul Ichiban | 13.5 |

Radio Swiss Pop was only tried at 192 kbps (13.2 s); the app uses its 96 kbps stream. A higher rate did not start sooner. Four Radio Paradise channels were left out: too slow from this network.

## Version 0.2.0

Used by its owner on both TVs on 2026-12-17, by eye and ear, with no problems found. Seconds until the sound were not measured on Tizen 10. On Tizen 5.0 the place name that stays on, and up or down to show it, were checked too.

## Version 0.3.0

Checked on both TVs on 2026-12-23. The pause, the descriptions that change along the way and the play/pause key were tried by the owner, by eye, on a build of 0.3.0 from before the work on the change of video below; the pause was not tried again on the final build.

The change of video was measured from phone videos, frame by frame (24 to 29 frames a second), on the centre of the screen:

| | Tizen 5.0 | Tizen 10 |
|---|---|---|
| Change with the right arrow, whole | 1.0 to 1.2 s (6 changes) | 0.8 to 1.9 s (7 changes) |
| Of that, fully black | 0.7 to 0.8 s | 0.5 to 1.6 s |
| New video | fades in | fades in |
| Change at the end of a video | about 1.0 s, 0.6 s black (1 change, on an earlier build of the day) | not measured |
| About | shows Tizen 5.0 | shows Tizen 10.0 |

What the measurements showed:

- Both TVs blank the old picture the moment the new player starts, so the new video starts only when the shade is down. The black that is left is the time the TV takes to show the new video.
- On Tizen 5.0 the first time report comes about half a second after the picture. Looking at the player's clock every 50 ms instead brings the black down from about 1.2 s to about 0.7 s.
- On Tizen 10 that clock runs before the picture shows: with it the shade lifted over a black screen and the video appeared at once, with no fade. There the app waits for the report.
- So the app looks at the clock only on Tizen 5 and older. Versions in between were not tested and wait for the report, as every version before did.
- On Tizen 10 the black changes from one video to the next, from 0.5 to 1.6 s with the same build. Why is not known.

## Version 1.0.0

Built on 2026-12-23 on top of 0.3.0: no two videos of the same place in a row, the short name of the place over the description, the 39 languages of Apple's texts, a picture for each category and a lighter 1080p.

Checked on a computer:

- The relay, run on a computer against Apple's servers, gave the catalogue in Spanish and in Japanese (about 110 KB each, from one download), a category picture and the start of a lighter 1080p video.
- Apple's real catalogue has its texts in all 39 languages, and the app has a name for each of its 52 places in every one of them.
- The menu, the page of languages, the category pictures and the names were looked at in a desktop browser, with the computer's fonts, in Spanish, Arabic, Japanese and Hindi.

On Tizen 5.0 the owner tried it on 2026-12-23 and found it working, the new first screen included. The short name, then in bold, showed in another typeface than the rest: it is now drawn like the description, a little larger.

On Tizen 10 the owner tried the same build the same day and found no problems.

Not measured on either TV: how long the category pictures take to appear. Which languages the owner looked at on each TV was not written down.

## Not checked

- The menu and the place names in every language but English and Spanish, by a native speaker.
- The time from a cold start on Tizen 5.0, with the relay not yet running.
- Runs longer than about 15 minutes.
- The sleep timer on a real TV.
