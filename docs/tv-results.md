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

## Version 2.0.0

The song on the radio:

- On a computer, 2026-12-23: nine of the ten recommended stations gave a title, in 1 to 2.5 s each, through the relay and also with the reader alone on Node 4. KEXP sends the field empty.
- On the Tizen 5.0 TV, 2026-12-23: the owner saw the song after the name of the station. The app asked every ten seconds.
- The reader takes the title from the sound itself, so it downloads up to the first title (16 KB on most of these stations) and hangs up.
- A station whose certificate comes from an authority the TV's Node does not know is read without that check. A title is only shown as text.
- Not settled: the owner heard irregular glitches on Choice Classic Rock on the Tizen 5.0 TV. On a computer, listening to that station for two minutes while its song was asked every ten seconds from the same address showed no stall and no cut (longest wait between two pieces of sound: 0.46 s, the same as without asking). Whether the asking disturbs the sound on the TV itself was not measured.

Stations by genre and favourites, checked on a computer on 2026-12-24, not on a TV yet:

- The relay asked Radio Browser for the fifteen genres: thirty stations each, about 2 s a genre, also on Node 4, whose own list of authorities accepted the directory's certificate. The Node of the TV may not: then the same server is asked without the lock.
- Between half and most of the stations of a genre are served over https. Whether the 2019 TV plays each of them was not tried.

The builds that led to 2.0.0, one note for each, in the order they were made:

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
- Genres of today (1.1.11), 2026-12-24: the owner found the genres old-fashioned and asked for the hits the young listen to. Eight were added: Hits, K-Pop, Indie, Dance, Hip Hop, Reggaeton, 2000s and 2010s. Asked of the real directory from a computer, with the menu in Spanish, each gave 20 to 30 stations in about 8 seconds (2010s 20, Dance 22, Hip Hop 25, K-Pop 29, the others 30), and the genres they came out of still fill: Pop 30, Rock 25, Latin 24, Electronic 23. Until then a station tagged reggaeton alone was listed under Reggae, whose letters it has. A TV that kept the list of Pop, Rock, Latin or Electronic from before shows it until it is renewed or reloaded. Seen by the owner on the Tizen 5.0 TV the same day: the genres and their lists are there, and he found the three faults of the next entry. Not installed on the Tizen 10 TV.
- Lists reviewed against the real directory (1.1.12), 2026-12-24: on the Tizen 5.0 TV with 1.1.11 and the menu in Spanish the owner saw a station of India first in Hits, a station of Asian pop first in Electronic (a Japanese one, whose only tag in the directory is "electronic": its own stream gives that as its genre and describes itself as "city pop, jpop, ambient, indie, jazz"), and under a station of Hits a row of fields where the song goes (`text="..." song_spot="T" ...`). All 26 lists were then printed from the real directory with the tags, language, country and listeners of every station. What was found: (1) a station that names two languages ("english, hindi"; "english, japanese") counted as English; (2) a station that says its song went before one that does not whatever their languages, so a foreign station that says nothing of its language passed those in English that send no song; (3) many stations say no language at all, and the country they are listed in was not looked at; (4) names in other letters (Cyrillic, Japanese) stood among the first; (5) a news station with fifty tags, one of them "rock", was in Rock; (6) "Rock FM Classic Rock" was in Rock and "Los 40 Dance" in Electronic, for their tags do not say the part their names do; (7) stations of the seventies and of "gold" were in Hits; (8) the same station was listed twice under names that differ in a space or in "HQ". All eight are in the README now. After the change, same directory and menu: Hits starts with stations of the United States, Spain and Chile, and the one of India is not among the thirty; the Japanese station is 19th of Electronic, behind every station in English, in Spanish or of no telling; Rock starts with a station of rock in Spanish and has no news station. The lists are a little shorter where they were filled with what did not belong (Rock 24, Indie 25, Hip Hop 24, Chillout 24, 2010s 21; the others 27 to 30). The row of fields: read from the stations themselves, it is how one network sends its titles; `song_spot="M"` is a song and anything else is not. Installed on the Tizen 5.0 TV the same day: the owner opened Hits and the station of India was still first, for the TV showed the list it had kept with 1.1.11.
- Lists of another version (1.1.13), 2026-12-24: a kept list was shown for six hours, and renewed behind after that, whatever version of the app had made it, so an update that changed how lists are made went on showing the old ones. Each kept list now says which version made it, and one of another version, or of none, is asked for anew. Seen on the Tizen 5.0 TV the same day: Hits was made anew by itself and the station of India is gone; the list starts with stations of the United States and Spain, and the line of the song shows artist and song under the genre.
- A station behind several addresses (1.1.14), 2026-12-24: in that list the owner missed "Top Hits", the most listened of the genre, which is first when the list is made on a computer. Its address sends the asker on three times (four secure connections one after another) before any sound comes: 3.6 seconds on a computer with the Node of Tizen 5.0, of the four each station is given, so the TV, which is slower, most likely ran out of time and left it out as one that does not answer. This is an inference: what the service did on the TV cannot be read from outside. Asked with a limit of two seconds on the computer, the station was left out before the change and is kept after it. A station that has answered when its time is up, with sound or by sending the asker on, is now listed with those that say nothing. The same station was seen to put a mark before its titles ("ADWTAG_200000 - artist - song"), which is not shown now. Seen on the Tizen 5.0 TV the same day: the station is in Hits, it plays, and its song shows as artist and song, with no mark before it. Where in the list it stands was not noted. Installed on the Tizen 10 TV the same day, from 1.1.10: it opens and says its version; its lists and songs were not looked at there yet.
- By language (1.1.15), 2026-12-24: the owner asked for a menu by language, after seeing that another program that reads the same directory offers one. Music has By language after Near me: the thirty-two languages of the app, that of the menu first, and the most listened stations of the one chosen, kept and reloaded as the other lists and followed by CH+ and CH−. Asked of the real directory from a computer, thirteen languages gave a list in about eight seconds: thirty stations in Spanish (those of Spain first), English, Japanese and Chinese, twenty to twenty-nine in Portuguese, Hebrew, Greek, Czech, Indonesian, Malay, Thai and Catalan, and seven in Vietnamese, which has few in the directory. Through the relay run on the computer the Spanish list had twenty-two: the big stations of Spain send the asker on before any sound comes and some do not answer in time. A second asking came from what the relay keeps, and a language the app does not have was refused. Installed on the Tizen 10 TV the same day, from 1.1.14: it opens and says its version, and there the owner saw By language work. Installed on the Tizen 5.0 TV after that, from 1.1.14: it opens and says its version, and the owner saw By language work there too.
- The package of 2.0.0, 2026-12-24: the same as 1.1.15 but for the number. Installed on the Tizen 10 TV and then on the Tizen 5.0 TV, each said 2.0.0 and the app on screen half a minute later, and the owner saw it work on both. What he looked at on each was not written down.

After the review of the code, 2026-12-25 (build 2.0.1), checked on a computer with the tests on Node 26 and Node 4; on the TVs only as the last two notes say:

- The relay no longer asks a station of the TV itself or of the home network for its song, by its number or by a name that leads to it, and a web page that says where it comes from in Referer is refused as one that says it in Origin. Before, a page with no Origin could make the relay open an address of the home network.
- An address that cannot be read, of a station or of where a station sends the asker on, gives no title. Before, it stopped the relay: seen with a made-up address on Node 4 and on Node 26. None of the 25,000 most listened stations of the directory had such an address that day.
- A station with an address longer than 500 letters is left out of the lists, and choosing one that a kept list still holds leaves the music as it was. Before, choosing it turned the music off: 26 of the 20,402 stations the app could list among those 25,000 had one, the longest of 827 letters.
- The lookup of the directory's servers is waited for four seconds. Before, with a name server that did not answer, Node 4 gave up after 54 s and Node 26 after 22 s.
- A station chosen during a pause waits for the video; the fifty-first favourite is refused in sight, with 50/50 on its row; hidden, the app neither asks for the catalogue again nor draws the clock; a long name is cut between two words.
- On the Tizen 10 TV, 2026-12-25 (2.0.1): installed over the 2.0.0 that was there, and the owner reported that it works. Which of the changes of the review he tried was not written down.
- On the Tizen 5.0 TV, 2026-12-25 (2.0.1): installed over the 2.0.0 that was there. The owner paused the video and still heard music: it came from the soundbar, which was playing on its own and not what the TV sent. With the soundbar connected to the TV, the music stopped with the pause and he reported that it works. Which other changes of the review he tried was not written down.

The Music page in order and favourites with the right arrow (2.0.2), 2026-12-25: asked for by the owner, who found the way to keep a favourite hard to guess (choose the station, go back to Music and find a row there) and wanted Search right under Off. Seen on a computer only, in a browser at the size of the TV, in Spanish and in Arabic: the star, the tick and the line at the foot of the list do not run into the rows or the clock.

- On the Tizen 5.0 TV and the Tizen 10 TV, 2026-12-25 (2.0.2): installed on both over 2.0.1, and the owner reported that it works. What he looked at on each was not written down; he was asked to check the order of Music, the star with the right arrow, the line at the foot of a list and the page of favourites, and whether the star and the arrow are drawn.

The package of 2.0.0, 2026-12-25: the code of build 2.0.2 with the number changed and nothing else, compared file by file with the package that was on both TVs. The tests pass on Node 26 and Node 4. The Tizen 5.0 TV took it over build 2.0.2, a higher number, without the app being removed first, and reports version 2.0.0 with the app open. The owner looked at it and reported that it was fine, and that the favourites were still there. The Tizen 10 TV took it the same way, over build 2.0.2 and without the app being removed, and reports version 2.0.0 with the app open. The owner looked at it and reported that it worked, favourites and all.

## Not checked

- The menu and the place names in every language but English and Spanish, by a native speaker.
- The time from a cold start on Tizen 5.0, with the relay not yet running.
- Runs longer than about 15 minutes.
- The sleep timer on a real TV.
- On either TV, one by one: the changes of the review of 2026-12-25 other than the pause (see Version 2.0.0).
