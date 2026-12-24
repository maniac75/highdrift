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

## Version 1.1.6 (in the making)

The song on the radio:

- On a computer, 2026-12-23: nine of the ten recommended stations gave a title, in 1 to 2.5 s each, through the relay and also with the reader alone on Node 4. KEXP sends the field empty.
- On the Tizen 5.0 TV, 2026-12-23: the owner saw the song after the name of the station. The app asked every ten seconds.
- The reader takes the title from the sound itself, so it downloads up to the first title (16 KB on most of these stations) and hangs up.
- A station whose certificate comes from an authority the TV's Node does not know is read without that check. A title is only shown as text.
- Not settled: the owner heard irregular glitches on Choice Classic Rock on the Tizen 5.0 TV. On a computer, listening to that station for two minutes while its song was asked every ten seconds from the same address showed no stall and no cut (longest wait between two pieces of sound: 0.46 s, the same as without asking). Whether the asking disturbs the sound on the TV itself was not measured.

Stations by genre and favourites, checked on a computer on 2026-12-24, not on a TV yet:

- The relay asked Radio Browser for the fifteen genres: thirty stations each, about 2 s a genre, also on Node 4, whose own list of authorities accepted the directory's certificate. The Node of the TV may not: then the same server is asked without the lock.
- Between half and most of the stations of a genre are served over https. Whether the 2019 TV plays each of them was not tried.

## Not checked

- The menu and the place names in every language but English and Spanish, by a native speaker.
- The time from a cold start on Tizen 5.0, with the relay not yet running.
- Runs longer than about 15 minutes.
- The sleep timer on a real TV.
- On the Tizen 5.0 TV, 2026-12-24 (1.1.1): the list of a genre came from the directory and a station of it played. The name of a station from the directory was long enough to push the word Music out of its row in the main menu; a value is now cut at six tenths of its row. Not seen again on the TV yet.
- On a computer, 2026-12-24: of ninety stations of three genres, eighty-one said their song. Of the other nine, some send an empty title, some no metadata at all, and one its own name.
- On a computer, 2026-12-24 (1.1.2): the fifteen genres of then gave thirty stations each, 449 different names in 450 places, none of Christmas (which got a genre of its own after this), in 6 to 8.5 s a genre the first time and at once for the next six hours. Before, with the stations taken as the directory gave them, 69 filled 143 places and Christmas stations led several lists. How long the 2019 TV takes to ask the stations is not measured.
- On the Tizen 10 TV, 2026-12-24 (1.1.2): the lists came better sorted, and some stations stayed loading and never sounded. Asked from a computer as a player asks, 17 of the 480 listed gave no sound: nine gave a page (old servers that keep the sound at "/;" for a browser), six a 404 and two nothing. The relay now asks as a TV's player does, takes a page for a failure, tries "/;" at a bare address, and leaves out those it had no time to ask once twenty have answered. Asked again from a computer (1.1.3), 458 of the 459 then listed gave sound, and one did not answer; the lists hold 25 to 30 stations. Not seen on a TV yet.
- Classic Rock and Search, 2026-12-24 (1.1.3), asked from a computer through the real relay: Classic Rock gave 21 stations and Rock 24, about 8 s each the first time; a search for "choice" gave 11 stations in 4 s, "metal" 25, "rock fm" 24 and "salsa" 27 in about 7.5 s each, and one with no match an empty list in under a second. The field and its page were tried in a desktop browser only. Not seen on a TV yet: whether the TV's keyboard comes up when the field takes the cursor, and which keys it sends for Done, Cancel and Back.
- On the Tizen 10 TV, 2026-12-24 (1.1.3): the field of Search and Classic Rock not reported yet. A station on an old SHOUTcast server (1.9.8), listed at "/;", stayed loading, chosen again from its list too. At that address the server answers "ICY 200 OK" where the web says HTTP; a desktop Chromium plays it, the TV does not. Seven of the 459 stations listed answered so; the ten of version 1.0, which play on the TV, all answer HTTP. The relay now leaves such stations out. That the answer is the cause is inferred from this one station, not proven.
- On the Tizen 10 TV, 2026-12-24 (1.1.4): choosing Search brings the TV's keyboard up, and the search gives its stations. Not tried on the Tizen 5.0 TV.
- On the Tizen 10 TV, 2026-12-24 (1.1.4): many stations in Hindi and other languages. Of the 464 then listed, about 165 named a language other than English or Spanish (German 44, French 28, Russian 11, Polish 10, Hindi 5...) and 102 named none. With the language of the menu passed to the relay (1.1.5), asked from a computer in Spanish: 487 listed, 383 in Spanish or English, 87 that name no language and 17 in another, all of them in Lounge from the 14th place on. Not seen on a TV yet.
- Near me (1.1.5), asked from a computer through the real relay, 2026-12-24: Chile, the United States, Germany and Japan gave 28 to 30 stations each in 5 to 8 s the first time; a country that does not exist gave an empty list. Listed with those that say their song first, the big stations of Chile came after small ones, so this list goes by listeners alone. Not seen on a TV: whether either TV gives its country, and in which form, is not known yet.
- On the Tizen 5.0 TV, 2026-12-24 (1.1.5), from the owner's photos: Near me is in the Music page and lists stations of the TV's own country, so that TV gives its country (which of the two sources gave it was not looked at). Choosing Search brings the TV's keyboard up over the lower half of the screen, with the field in sight above it, and a search by a word lists its stations under that word. Not reported from that TV: the genres with the language order, Classic Rock, and whether any station stays loading.
- On the Tizen 5.0 TV, 2026-12-24 (1.1.5): to change station the owner had to open the menu and walk down to Music each time. From 1.1.6, Down with the menu closed opens the Music page on the row of the list last used, and Up alone shows the name of the place. Not seen on a TV yet.
- The genre over the station (1.1.6), 2026-12-24: asked for by the owner, to know what kind of music is on; of the same line and a line of its own, he chose the line of its own. Looked at in a desktop browser only, as "Rock" over "ESKA ROCK · Soda Stereo - De Música Ligera". For the stations of a country the genre is as good as their tags in the directory: of the sixteen most listened of Chile, nine said one, and a news station said Classical. Not seen on a TV. A station chosen before 1.1.6 has no genre kept and shows none until it is chosen again.
- On the Tizen 5.0 TV, 2026-12-24 (1.1.6), by its owner: works well. His photo shows "Classic Rock" on a line of its own over "Panamericana Retro Rock · Michael Jackson - Remember the time", with the name of the place and its text under them. Not tried on the Tizen 10 TV, which still has 1.1.4.
- Meditation (1.1.7), 2026-12-24: asked for by the owner, who looked for a genre of meditation or reiki and found none. The directory then had 61 working stations tagged meditation, about 50 each for relaxation, sleep and new age, and none tagged reiki. Asked in Spanish through the real relay from a computer: 30 stations in 7.4 s, none of them also in Ambient, which kept 30 of its own. Not seen on a TV. The owner then searched for reiki on the Tizen 5.0 TV (1.1.6) and found three stations with the word in their name, and two free churches (Freikirche) the directory matched by the same letters: the three are of Meditation now, and are asked for by name.
- Search by name or by tag, and its history (1.1.7), 2026-12-24: the owner did not understand what a search listed; for "rock" on the Tizen 5.0 TV (1.1.6) the first rows were stations with rock as one tag among many. Two groups under headings in one list were tried first and he asked for two ways apart, each its own search, and for the searches made to be kept. Asked through the real relay from a computer: "rock" by name gave 21 stations in 7.6 s and by tag 26 in 7.5 s; "reiki" by name 5 in 4.4 s (the three of reiki, then the two free churches) and by tag none; "chile" 30 either way in 7.4 s. On the Tizen 5.0 TV with 1.1.7 the same day: the two ways, the history under them and Clear history showed, and "rock" listed stations both by name and by tag. The owner found the two lists much alike: of the 26 by tag, 14 were also among the 21 by name, since a station named for rock is tagged rock too; for "chile" 8 of 30.
- Lists kept on the TV (1.1.8), 2026-12-24: the owner asked whether every list could be loaded at the start, so that opening a genre does not wait. Not done that way: eighteen genres are some thousand short connections to stations and about two minutes of work at each start, beside a 4K video, for viewers who may never open the music. The app keeps each list it was given and shows it at once the next time. The owner tried 1.1.8 on the Tizen 10 TV the same day and said it works. He then asked for a way to reload a genre: Reload list, the last row of a genre and of Near me (1.1.9). Through the real relay from a computer: jazz in Spanish 30 stations in 7.9 s, the same again in 3 ms, and anew in 7.7 s. Not yet seen on the Tizen 5.0 TV.
- Lists from the top, and CH+ and CH− (1.1.10), 2026-12-24: with 1.1.9 on the Tizen 10 TV the owner saw Reload list work as far as the lists go and asked why a list opened on the station playing, half way down; he preferred it from its first station. He also asked for CH+ and CH− to go to the next and the previous station of the list. Until 1.1.9 those two keys, like any key the app did not use, left the app. The key codes 427 and 428 are the ones Samsung documents. With 1.1.10 the owner tried it on the Tizen 10 TV and then on the Tizen 5.0 TV the same day, and said both work: the lists from the top, the lists kept, Reload list and the two keys.
