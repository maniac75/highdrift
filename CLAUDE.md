# Highdrift

Web app for Samsung TVs (Tizen) that plays Apple's aerial videos full screen.

- Everything here is written from scratch. Do not read or copy code, text or design from other aerial apps.
- `app/` is the TV app and `service/` the relay that runs on the TV: it fetches Apple's videos, checks Apple's certificate and serves them on loopback.
- Tizen 5.0's browser and `TZDate.getHours()` get Chile's time an hour wrong; the clock adds the offset from the TV's own time text to UTC (see docs/tv-results.md).
- Build the video list from the catalogue Apple publishes. Do not ship Apple's videos or thumbnails.
- Tizen 5.0 means Node 4 and an old Chromium: ES5 only. Tizen 10 runs Node 20.
- A service can outlive the app and even an update: check its version, never assume it is ours.
- Turn the TV's screen saver off while a video plays, and back on when it stops.
- Write the failing test first.
- This repository may become public: no names, addresses, local paths or network details in it.
