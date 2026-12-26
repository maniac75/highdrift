# Highdrift

Apple's aerial videos, full screen, on Samsung TVs (Tizen).

The app reads the catalogue Apple publishes and plays the videos from Apple's servers. It ships no videos or thumbnails of its own, so the whole app is only 0.41 MB.

![The menu of Highdrift over the picture, with the name of the place and the clock](docs/img/menu.jpg)

![The music menu: search, favorites, near me and the genres](docs/img/music.jpg)

The landscape in these pictures is a drawing. On the TV, Apple's video plays there.

## What it does

- Plays the videos in random order, with no repeats until every one has been seen, and never two of the same place in a row while another place is left.
- Changes video with a short fade to black (about 1 s on the TVs tested; some videos take longer to start), using two players on TVs that have them.
- Shows the name of the place and, under it, Apple's description, for a few seconds, always or never, and an optional clock. In about half of the videos the description changes along the way, as new places come into view. Up shows it at any time, with the station if there is music.
- Pauses with the play/pause key; the music stops and comes back with the video. A station chosen during a pause is named and starts with the video too.
- Plays music if you want it, off by default: twenty-six genres with up to thirty internet radios each from the open directory Radio Browser, a search by name or tag with the TV's own keyboard, the stations of your own country, the stations in the language you choose, your own favourites, and the ten stations version 1.0 came with (see below). When a station says what it is playing, the song shows after its name.
- Lets you choose how long each video plays: in full, or 1, 2, 3, 5 or 10 minutes.
- Speaks the 39 languages Apple writes its descriptions in, from Arabic to Vietnamese. The descriptions are Apple's. The menu and the short names of the places were translated by machine: only English and Spanish were read by a person, so if you see a mistake in yours, please open an issue.
- Offers three qualities: 4K, 1080p, and a lighter 1080p (Apple's HEVC file, about a third smaller) for slow connections.
- Shows the categories with the picture Apple gives for each, loaded from Apple's servers.
- Lets you repeat the video on screen: it plays again when it ends. Off every time the app opens.
- Side menu on OK: next video, categories, quality, clock, place name, video length, repeat video, sleep timer, music, language, about (versions, the TV's Tizen version, maker, website and a Ko-fi QR code), exit. Left and right arrows change video. CH+ and CH− change station, as they change channel on the TV: to the one after or before the station playing, in the list it was chosen from (a genre, Near me, a language, the favourites, what a search found), going round at its ends; with the music off they do nothing.
- Keeps the TV's screen saver off while a video plays and turns it back on when it stops.
- Says when it is offline and starts again by itself when the connection is back.

## The radios

By genre: Ambient, Chillout, Lounge, Meditation, Jazz, Blues, Soul, Classical, Pop, Hits, K-Pop, Rock, Classic Rock, Indie, Electronic, Dance, Hip Hop, Reggae, Latin, Reggaeton, Country, 80s, 90s, 2000s, 2010s and Christmas. The genres are a choice of this app; the stations of each come from [Radio Browser](https://www.radio-browser.info), an open directory kept by its community, whose data is public domain. This is how a list is made:

1. The app asks the directory for the stations whose tags hold the word of the genre, the most listened to in the last day first, that are working and send MP3 or AAC at 192 kbps or less.
2. The tags are written by whoever lists a station, so the app reads all of them and lists a station under one genre only: the one most of its tags speak of ("hard rock, metal" is rock; "pop, rock" is pop). Some genres are a part of another: a rock station with a tag that says classic rock is in Classic Rock, one with a tag that says indie or alternative is in Indie, and neither is in Rock; in the same way Dance is a part of Electronic (the tags dance, EDM, club) and Reggaeton of Latin (reggaeton, urbano). A station that says the part in its name is of it too ("Rock FM Classic Rock" tagged "hard rock, metal, rock"), but a name never moves a station out of its genre. Hits is for the stations of the hits of the day (top 40, charts, hits): a station tagged "pop, top 40" is there, and one of "classic hits" stays in Pop, as does one that is tagged with a decade or calls itself classic, gold, retro or oldies. K-Pop also takes the stations that say K-pop in their name. Hip Hop is asked for as rap too. A station tagged with one decade is of that decade; one tagged with several is not. Stations whose tags are mostly of the genre, or that say the genre in their name, go first, and the others only fill a list that would be short. A station that names the genre in fewer than one of five of its tags (a news station with a long list of tags, one of them "rock") is left out, unless its name says the genre. A station listed twice under names that differ in a space, a sign or "HQ" is listed once.
3. Christmas stations, by name or by tag, are in Christmas and in no other genre: in December they would lead every list.
4. The app asks each station what it is playing, for a few seconds and as the player of a TV would ask: among stations of the same language (see 5) those that say their song go before those that say nothing, and one that does not answer in four seconds, answers with a page instead of sound, or answers as the oldest servers do ("ICY 200 OK" where the web says HTTP, which the TV tried does not play), is left out. A station listed at the bare address of an old server is asked again at the address those servers give their sound at. A station that has answered when its four seconds are up, with sound or by sending the app on to another address, and has only not said its song yet, is not left out: it is listed with those that say nothing. Some stations sit behind three or four addresses, and a slow TV needs longer than that to reach the last.

5. The stations in the language of the menu, or in English, go first; those there is no telling of come next, and those in another language go last and only fill a list that would be short. A station is in a language when that is the only one it names. One that names none, or names two ("english, hindi"), is taken to speak the language of its country, when the country has one main language the app knows; a country of several, or one the app cannot tell, leaves it among those there is no telling of. A name written in the letters of a language the viewer did not ask for (Cyrillic, Greek, Hebrew, Arabic, Devanagari, Thai, Japanese, Chinese, Korean) is of another language whatever the station says. This order goes before that of the song: a station in another language that says its song does not pass one in the viewer's that says nothing. Latin and Reggaeton take Spanish and Portuguese for their own too, and K-Pop takes Korean. The language and the country of a station are what whoever listed it wrote, so a list can still hold one that is not what it says.

Thirty at most are listed, and a list may be shorter: once twenty stations have answered, those there was no time to hear from are left out, since they may be dead. A station whose address is longer than 500 letters is left out too: the TV does not keep one that long, and such addresses carry a ticket that runs out. A name longer than forty letters is cut, between two words where it can be. Making a list takes some seconds, so the TV keeps the list of each genre, that of Near me and that of each language of By language, and shows it at once the next time, also after the TV was off: one older than six hours is made again behind it and shown the time after, and one older than a week is not shown but made anew. A list kept by another version of the app is not shown either: after an update every list is made anew, by the rules of the new version. Until then a kept list can hold a station that has stopped since: Reload list, the last row of each genre, of Near me and of each language (one step up from the first station), makes the list again there and then. The lists are kept on the TV and go nowhere else; what a search finds is not kept. A list can still hold a station that does not belong there, and the directory sometimes lists one station twice. As the directory asks, the app says who it is (`Highdrift/` and its version) and tells it when a station from it is chosen.

Search, in the Music page, offers two ways: By name, for the stations whose name holds the letters you type, and By tag, for those the directory lists under a tag such as "metal" or "salsa". Either opens the TV's own keyboard: type a few letters and choose Done. The app asks the directory for that way alone and lists what it finds heard as in step 4, the most listened to first; the ones with the letters as a word of their own go before those that only have them inside another word. Under the two ways are the searches that found something, the last first, up to ten: choosing one makes it again without typing, and Clear history forgets them. They are kept on the TV and go nowhere else. Back or Cancel leaves the search.

Down, with the menu closed, opens the Music page straight away, on the row of the list last used: the way to another station is three or four presses.

Near me, in the Music page, lists up to thirty of the most listened stations of the country the TV is in, of any genre and in any language, the most listened first whether they say their song or not. The country is the one the TV itself gives for its services, or the one in its regional setting; nothing is asked of a location service and nothing is sent anywhere but the two letters of the country, to the directory. A TV that gives no country has no Near me.

By language, in the Music page, opens the languages the app speaks, each once whatever its regions and written in its own name, with the language of the menu first. Choosing one lists up to thirty of the most listened stations the directory has in that language, in any country and of any genre, the most listened first whether they say their song or not. The directory is asked by the language's name, so a station is there when whoever listed it wrote that language; one that names another language too and is in a country of that other goes last. A language with few stations in the directory gives a short list.

Not every station says what it plays: some send nothing, and some send their own name where the song goes. Some send a row of fields where the title goes (`Artist - text="Song" song_spot="M" ...`): the app shows the artist and the song, and nothing while the station says it is not playing a song (an advert, a jingle, a talk show).

Meditation is a genre of its own, apart from Ambient: the stations tagged meditation, relaxation, sleep, new age, healing, yoga, zen or spa, and those that say meditation or reiki in their name (no station of the directory is tagged reiki). A tag that names ambient ("ambient and relaxation music") counts for Ambient alone.

The genre has a line of its own over the name of the station: the genre of the list the station was chosen from or, for a station of Near me, of By language or of a search, the one most of its tags in the directory are of. A station of many genres, or of none the app has, shows none.

From version 1.0: Ambient Sleeping Pill, a.m. ambient, Ambient Modern, ChillTrax, Radio Swiss Pop, Radio Swiss Jazz, Radio Swiss Classic, KEXP, Choice Classic Rock and Rock & Soul Ichiban (WFMU). They are the ten stations the first version came with, kept at the end of the list for whoever had chosen one.

Favourites: in any list of stations the right arrow of the remote keeps the station it is on, or takes it out; a star marks the kept ones, beside the tick of the one that plays, and the foot of the list says which key it is. Favourites has its own row in Music, always in the same place after Off and Search. Its page lists them, offers the station that plays when it is not one of them, and leaves one just taken out in sight until the page is left, so that a slip can be undone. Fifty are kept at most: with the list full, the foot of the list says 50/50 until one is taken out.

The app connects straight to each station's own stream. The stations are not part of this project and are not affiliated with it. If you like one, visit its site: several live on donations. If you run one and want it out, open an issue.

## Why it exists

I sent a fix to another TV app. The answer was: "I will not review slop."

Fair point on one thing: I had put four changes into one. So I went home and made a whole app instead.

Yes, it was built with AI. It was also tested on two real TVs, by a real person, on a real couch.

## How it is built

- `app/`: the TV app (ES5, no libraries).
- `service/`: a small relay that runs on the TV, fetches Apple's videos over HTTPS, checks Apple's certificate and serves them on loopback, with the index moved to the front so playback starts sooner. It also asks the radio station heard what it is playing, every ten seconds, reading only up to the first title, and fetches the stations of a genre from Radio Browser.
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
