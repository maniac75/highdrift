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

## Not checked

- The time from a cold start on Tizen 5.0, with the relay not yet running.
- Runs longer than about 15 minutes.
- The sleep timer on a real TV.
