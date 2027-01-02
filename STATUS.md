# Status log

Newest entries first. See `BUILD_BRIEF.md` for the full specification.

## 2027-01-01: The original's remaining figures, the eleventh kind of round, set-up questions, Help, U.S. spelling (version 0.6.0)

### Current stage and state

Frank asked for everything that was still missing from version 0.5.0 to be built, for the eleventh kind of round to be settled and built, for the app to be as finished as possible, and for U.S. spelling throughout. All of it is built and published as version 0.6.0. It waits for his one iPad test, which also covers 0.5.0 (not yet tested by him).

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 193 pass, 0 fail (`node --test`).

### What was built

**The eleventh kind of round, and what settled its order.** The question was whether the original showed three pictures (patch with neighbors, then neighbors alone, then the crowd) or two (patch with neighbors, then neighbors and crowd together). A closer reading of the original's program settled it: a trial there never has a third picture. After the patch comes one following picture and no more. What that picture holds depends on the kind:

- patch alone, then the crowd with a late pair of neighbors drawn in the same picture;
- patch between neighbors, then the crowd with the late pair in the same picture;
- patch between neighbors, then **the crowd alone**. This third one is the eleventh kind.

So neither of the two orders was right as written, and the two crowd kinds already in the app were each missing something: the late pair inside the crowd. Now:

- "Patch, then a crowd" and "Neighbors, then neighbors in a crowd" show the crowd and the two late neighbors in one picture (`after: 'crowd-pair'`).
- New: "Neighbors, then the crowd alone" (`flanked-then-crowd-only`), answered by First or Second or by Yes or No. Eleven kinds, 21 exercises.
- The Crowding and Consolidation levels use all three crowd kinds.
- A round's carry-over from earlier sessions keeps the two sorts of crowd apart.

**Set-up: four questions** instead of one, all in our own words: glasses (as before); year of birth (or "Rather not say"); what you would like to work on (four aims, any number); an eye or health condition that affects sight (No, Yes, Not sure; Yes and Not sure show a line about checking with an eye doctor first). The answers can be changed at any time. What they are used for: the glasses line in the checklists; the year of birth sets where the letters start in the very first evaluation and shows the user's own age beside the age estimate; the aims are shown on the Progress screen and change nothing else; the condition answer only shows the note.

**Evaluations inside the sessions.** The first session of the program starts with a vision evaluation (the baseline), and after every 6 sessions the next session starts with one. Today's session shows a panel, "First today: a vision evaluation", with "Start the evaluation" and "Skip it today". After the evaluation, one button leads on to the session. Skipping holds for that day only. An evaluation can still be started at any time from the home screen.

**Progress: the measures.** A table of five measures with First, Latest and Change in percent:

- Processing speed (from the sessions: how brief and how faint a flash was enough; the average of the first 3 sessions is 100);
- Comfortable reading and Smallest font size, in points;
- Contrast sensitivity as an index from 0 to 100;
- Reaction time.

Under it: a **reading bar** from 0 to 120 in five color bands with a marker for the first and the latest evaluation, and a **vision age**, labeled as an estimate, with the age at the first evaluation and the user's own age beside it. Each has a "what this means" note, and the screen says more than once that these are a personal trend, not a clinical measure.

**Progress: regularity and kinds of round.** A bar chart of sessions in each of the last 12 weeks against the advised 3, with a line saying how many this week and how many weeks in a row reached 3. A chart of processing speed session by session. A small chart for each kind of round over time (eleven of them once each kind has been met). The home screen shows "This week: n of 3 sessions" as well.

**Help** (new screen, from Home, Set-up and Progress): getting started, good habits, how a session works, all eleven kinds of round in one line each, the evaluations, what each figure means, after the program, and where the data is kept.

**U.S. spelling everywhere**: on screen, in the code, the tests and this log (neighbors, center, gray, color, practice, labeled, canceled and so on; "check mark" and "X" for the two answer marks). `BUILD_BRIEF.md` is Frank's document and was left as written. Two saved settings had British names (`practised`, the answer layout `centre`); they are read and carried over, so nothing already saved on the iPad is lost. Distances are given as "40 cm (16 inches)". The reminder days start with Sunday.

**Smaller things:** the small charts are drawn for their size, so their lettering is readable; the first evaluation's letters start larger for users of 40 and over; the evaluation record keeps the size it started at.

### Assumptions added (with the config key in `js/config.js`)

From the original's program or published, not assumptions: one picture after the patch, and which kinds hold the late pair; the reading bar's range and band limits (0 to 20, 21 to 60, 61 to 82, 83 to 105, 106 to 120) (`measures.reading.bands`); the five measures of the overview; points as 8 x distance in meters x 10^logMAR (`measures.pointsPerM`), which gives the original's smallest size of 2.1 point at its test floor; about 0.02 logMAR (one chart letter) lost a year from the age of 30 (Journal of Vision 2015, 15(8):23).

Assumptions, each labeled in the file:

- `crowding.pairClearanceWavelengths` 3: a crowd patch closer than this to one of the late pair is left out, so that two patches never run into one streak. (2 was tried first and smeared.) The pair sits at the session's neighbor distance and is not shifted from trial to trial.
- `training.types` and the level round lists (`program.levels[].rounds`): where the eleventh kind appears (Crowding and Consolidation).
- `setup.goals`: the four aims and their wording. `setup.youngestAge` 12, `setup.oldestAge` 100.
- `setup.firstSizeByAge`: the first evaluation starts at logMAR 0.5 under 40, 0.7 under 50, and at the usual start from 50 or with no year given.
- `measures.comfortReserve` 2: comfortable reading is twice the smallest size.
- `measures.contrastIndexTopLog` 2: index 100 stands for a letter told at 1% contrast.
- `measures.speed.sessions` 3 and the formula: minus (log contrast level + log flash length), against the average of the first 3 sessions as 100.
- `measures.reading.atLogMarZero` 100 and `perLogMar` 125: how the smallest size becomes a place on the bar (newsprint just readable at 60, newsprint comfortable at 82). The band names are ours.
- `measures.visionAge`: age = 30 + logMAR / 0.02, held between 30 and 80. **The brief said not to invent an age formula; Frank asked for it.** It rests on one published average and says so on screen. The published curve is S-shaped, not a straight line, so the ends are rough.
- `measures.weeksShown` 12, `measures.weekStartsOn` Sunday.
- The evaluation-first panel can be skipped for the day (`evaluationSkipped` in the preferences). Whether the original allowed skipping is not known.

### Checks run

- `node --test`: 193 pass, 0 fail (179 before). New tests cover: the set-up answers and ages; settings saved under the earlier spellings; points, the contrast index, the reading figure and its bands, the vision age and its limits; processing speed; the overview rows; the series for each kind of round; weeks and runs of weeks; the crowd picture with the late pair (pair steady, clearance kept, crowd alone unchanged); 21 exercises and 11 kinds, each with its words and its place in a level.
- **A fast run through the whole app** in a hidden desktop browser at the iPad's screen size, signed out, fresh profile (run twice; the second after the fixes below):
  - Settings saved by version 0.5.0 under the earlier spellings were read correctly and rewritten under the new names at the next save.
  - Set-up: saving with nothing chosen asked for the glasses line; the eye-doctor note showed for Yes and went away for No; all four answers were saved, shown again on reopening, and the year could be set back to "Rather not say".
  - Today's session with no baseline showed the evaluation panel and no Start button. "Skip it today" brought the Start button back and held for that day only. "Start the evaluation" led to the evaluation with the note that the session follows; a **real evaluation was played through** (139 letters, about 3 minutes for the simulated viewer), started at logMAR 0.5 for a viewer of 36, was saved as the baseline, and "Continue to today's session" led to the session's Start button. Opened from the home screen, the evaluation ended the usual way.
  - After 7 played sessions the panel came back ("7 sessions since your last vision evaluation") and went away once an evaluation was added.
  - Progress was read with no sessions, after 3, and after 26 sessions with three evaluations (Frank's figures of 1 January as the first: 0.22, 616 ms, 3.2%): the table read 11 to 8.4 point, 5.3 to 4.2 point, 75 to 83 of 100, 616 to 560 ms, processing speed 100 to 126; the reading bar showed First 73 and Now 85; the vision age read about 36, first about 41, own age 37; the weekly chart showed 12 weeks with the longest run of 7; all eleven kinds had a chart. With no year of birth, the age block asks for it in place of the own age.
  - Help: every section read; the jump buttons scroll to their section.
  - No sideways scrolling on any screen. No page errors, no dialogs.
- **In real time, flash by flash:**
  - Each crowd kind as a single exercise in Free practice ("Neighbors, then the crowd alone" both ways, "Neighbors, then neighbors in a crowd", "Patch, then a crowd"): the right card and pictures, 4 practice trials, 25 trials, all flashes as requested, nothing saved.
  - **One whole session of the Crowding level** (session 13, First or Second, Fast pace, after 12 sessions played quickly): 210 trials in 8 min 59 s, 169 right; rounds in the planned order with all three crowd kinds; practice before each kind met for the first time; all 210 flashes as requested; saved as version 0.6.0; the three crowd kinds then appeared among the charts.
- **Found by looking at the pictures and fixed:** the late pair ran into the crowd patch behind it as one streak at the closer distances (clearance raised from 2 to 3 stripe-widths); the lettering of the small charts was too small to read (they are now drawn for their size); the table said "After your first evaluation" when an evaluation existed but its contrast test had no result.
- Scans of the app files: none of the original's name or wording; no words that promise a change in eyesight; no British spellings left apart from the two old setting names that are read on purpose; no network calls besides the service worker's own fetch of the app's files.
- Not checked on a desktop, and so Frank's to check on the iPad: how the crowd pictures look at flash speed; whether the color bands of the reading bar are easy to tell apart on the iPad; and, as for 0.5.0, the calendar file, the backup to Files and the flash timing line.

### What Frank should test (one sitting, on a fresh day)

1. Update to 0.6.0 (Home, "Check for update"). Open Help once and read what you like.
2. Program set-up: answer the four questions.
3. Today's session: it starts with the vision evaluation, then the session itself (about 20 minutes in all). Try Pause once.
4. Progress: look at the measures, the reading bar and the vision age; make the calendar file; save a backup file to Files.
5. Photos: the end-of-session screen, and the top of the Progress screen.

### Open questions

For Frank:

- Do the vision age and the reading bar read the way he remembers, or do they say too much for what one test on a screen can show?
- Are the four aims the right ones?
- Still open from 0.5.0: a session of patches only; 210 trials in about 12 minutes; the score target. And from before: the Surface Book model; the Letter E bench tab; the home-screen refresh reading.

For the research chat:

- The spacing of the original's crowd grid and the place of the late pair in it (both came from its server).
- How the original turned its test results into the processing-speed figure and the 0 to 120 reading figure.
- The original's age curve, if it was ever published as numbers.

### Known issues and limits

- The vision age moves by about 5 years for each line of the size test, and the size test itself varies by about a line from day to day. It is a rough guide and is labeled so.
- Processing speed compares sessions whose settings differ; it is a trend figure, not a measurement.
- With a crowd of 4, the crowd-with-pair picture holds the pair and two patches beside it, since the pair takes the place of the two crowd patches in line with the stripes.
- As before: a backup replaces everything; the reminder is a calendar entry; the strict criterion for a step harder (`program.advanceAtContrast`).

## 2027-01-01: Everything that was left, built in one go: the full program (version 0.5.0)

### Current stage and state

Frank asked for the rest to be built in one go with a single test at the end, instead of a test after each step. Plan C (more kinds of exercise), Plan D (the program: levels, sessions that adapt, pace, score) and Stage 5 (progress, backup, reminders) are built and published together as version 0.5.0. It waits for **one** iPad test, on a fresh day. Open choices were settled as labeled assumptions (listed below) instead of being asked one by one.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 179 pass, 0 fail (`node --test`).

### What was built

**The home screen** now leads with the program: which session is next and at which level, one large button, the score against the target as a bar, and a line when a vision evaluation is due. Below it: Vision evaluation, Progress, Results; then Free practice, Flashed letter test, Program set-up, Recalibrate, Display test bench.

**Program set-up** (asked once, before the first session): which glasses the user wears (none, reading only, distance only, two pairs, bifocals or multifocals), in our own words. The answer is used for one thing: the line about glasses in the checklist before each session. The screen also says how the program runs and to see an eye doctor about any eye condition. Year of birth and goals, which the original also asked, are left out because nothing here would use them (no age formula).

**Today's session** (the Training screen):

- One session a day at most. After a session the screen says so and offers Free practice and Progress instead. A paused session can be continued the same day or later.
- A session is 8 rounds and 210 trials of striped patches (about 12 minutes). Every round of a session is answered the same way; the way alternates from session to session (First or Second, then Yes or No).
- Five levels: Speed, Sequence, Crowding, Contrast (6 sessions each), then Consolidation until the end. Each level has its own mix of rounds and its own setting that gets harder: flash length (116, 68, 34 ms); delay of what follows the patch (150, 116, 83, 68 ms); crowd size (4, 6, 8, 11) and neighbor distance (4, 3, 2 stripe-widths); stripe width (2, 3, 4, 6, 8 cycles per degree). Consolidation uses all of them.
- The stripe direction changes every 2 sessions (upright, level, 45 degrees, 135 degrees), and is then the only change in that session. In the other sessions one setting moves one step harder when the level of the last sessions at the present settings is at or below 4% contrast, one step back at or above 15%, and otherwise stays. The screen says what changed ("One step harder this session: a flash of 68 ms").
- A round starts near the level last reached in the same kind of round, not from the top, so more of each round is spent near the limit.
- Pace: five steps (Slower to Faster) that change only how long the ring shows before each trial; one step of change between sessions.
- Pause button during a session, and the session pauses by itself after 30 seconds without an answer; the trial is shown again afterward.
- After each round a card with its stars (1 to 3, from how far the level moved in the round) and points. At the end: points, a 10% bonus when the session came within two days of the last one, the score bar, and the table of rounds.
- The program ends, after at least 25 sessions, when the score reaches the target (150,000), or at 65 sessions. When results have leveled off over six sessions the screen offers to finish. After the end: a short session (4 rounds, 104 trials) no sooner than every two weeks.
- A hidden switch at the foot of the Display test bench ("For testing") turns the one-a-day rule off.

**More kinds of exercise** (Plan C). Ten kinds of patch exercise, each with First or Second and (except one) Yes or No, 19 in all, each with its own instruction card, example pictures and practice:

- patch alone; patch between two neighbors; **patch among four neighbors** (a cross: two in line with the stripes, two beside them);
- patch, then two neighbors; **patch, then four neighbors**; neighbors twice; **four neighbors twice**; patch, then a crowd; neighbors, then a crowd;
- **which flash was stronger**: both flashes show a patch, one a little stronger (First or Second only).
- Neighbor distances of 1.5 stripe-widths added to the choices.

**Free practice** (new screen): the earlier nine-exercise session with its hand-set settings, and "Try one exercise" (any kind, either way of answering, 25 trials, not saved). Nothing here counts toward the program or is limited to once a day.

**Progress** (new screen): where the program stands; a chart of the level of each session and one of its points; each of the three evaluation measures against the baseline, in words and as a chart from the second evaluation on; the history by month (day, session, minutes, right answers, stars, points); reminders; backup. No "vision age": change from baseline only.

**Reminders:** choose days and a time; the app makes a calendar file (`.ics`) with a weekly entry and an alert, handed to the iPad's share sheet (or downloaded on a computer). Nothing is sent from the app and there is no push server.

**Backup:** "Save a backup file" writes everything (calibration, settings, evaluations, flashed letter tests, sessions) to one file; "Put a backup back" checks the file, asks, and replaces everything, all or nothing.

**Flashed letter test:** each flash now comes by itself after the answer (a ring for 0.7 s, then the flash). Frank found tap-then-answer cumbersome. The tap, which is the published method, is still there as a choice on the test's screen, and each saved test records which was used.

**Results screen:** a session of the program shows its number, level, points, bonus, what changed and the stars of each round. Sessions are labeled Session n, Short session n or Free practice.

### Assumptions added (with the config key in `js/config.js`)

Published or from the original, not assumptions: 25 sessions at least (`program.minSessions`), about 3 a week, one a day; direction changes every 2 sessions (`program.orientationEverySessions`); a setting advances on a contrast criterion; 210 trials a session; five pace steps changing only the pause; pause after 30 s (`program.idlePauseMs`); stars from the movement of the level; bonus of 10% within two days (`program.score.bonusShare`, `bonusWithinDays`); about two short sessions a month afterward; five levels with these names in this order.

Assumptions, each labeled in the file:

- `program.maxSessions` 65; `program.rounds` 8.
- `program.responses`: the way of answering alternates by session.
- `program.orientationOrder`: 0, 90, 45, 135 degrees.
- `program.start`: the settings of session 1 (2 cycles per degree, 116 ms, delay 150 ms, distance 4, crowd 4).
- `program.levels`: 6 sessions per level, which rounds each level holds, and which setting each level makes harder, with the steps.
- `program.advanceAtContrast` 0.04 and `program.easeAtContrast` 0.15, judged on the mean level of the sessions at the present settings (at most the last two, so both ways of answering count).
- `program.kindCarryOverEasierLog` 0.1: where a round starts when the same settings have not been met before.
- `program.pace.steps`: ring for 1000, 700, 400, 250, 150 ms; start at Medium.
- `program.score`: 10 points for a right answer plus 2 for every 0.1 log unit of contrast below 100% (`basePoints`, `pointsPerStep`); stars at 0.1 and 0.3 log units of movement (`starsTwoLog`, `starsThreeLog`); target 6,000 a session times 25 (`targetPerSession`). The original's formula is not known.
- `program.plateau`: 6 sessions, less than 0.05 log units of gain, no step harder among them.
- `program.evaluationEverySessions` 6.
- `program.maintenance`: 14 days apart at least, 4 rounds, 104 trials.
- `reminders`: Monday, Wednesday, Friday at 19:00 to begin with; a 15-minute entry.
- `training.types`: the ten kinds; `training.stronger` (weaker patch at 20% contrast, starting difference 20%); `training.singleTrials` 25; `flankers.distancesWavelengths` now 1.5, 2, 3, 4; the cross uses the same distance for all four neighbors.
- `evaluation.crowded.startDefault` 'auto' and `autoRingMs` 700.

Not built, on purpose: the eleventh combination found in the original (not identified well enough to rebuild); letter exercises inside program sessions (the program's sessions are patches only, as in the 2014 paper; letters stay in Free practice and the evaluations); moving or game-style targets (Frank's rule); a vision age.

Sessions done before this version were free practice and do not count toward the program; they stay on the Results screen and in the history.

### Checks run

- `node --test`: 179 pass, 0 fail. New tests cover: every kind of exercise and its name; the cross layout; the stronger-flash exercise; timelines and settings signatures; pace changing only the ring; days and the one-a-day rule with the testing switch; levels and the alternating way of answering; 8 rounds and 210 trials; the direction change as the only change of its session; a step harder, a step back, the end of a ladder, and both ways of answering counting toward a step; delays that cannot follow the flash never chosen; whole programs for strong to weak viewers staying within what the app can show; points, stars, bonus; the end at the target, at 65 sessions and by choice; the leveling-off rule; when an evaluation is due; upkeep sessions; where a round starts; backup files (round trip and every refusal); the calendar file (days, local time, folded lines); the progress figures and chart arithmetic.
- **A whole program played quickly** in a hidden desktop browser at the iPad's screen size, signed out, fresh profile. The sessions were worked out by the app's own logic for a simulated viewer and saved; the screens were read after each stage:
  - A strong viewer: 25 sessions, every one 210 trials, through all five levels; flash 116 to 34 ms by session 4, delay 150 to 83 ms, crowd 4 to 8, distance 4 to 3, stripes 2 to 6 cycles per degree; direction changed every 2 sessions and was the only change then; ended at session 25 with 179,000 points against the target of 150,000; then two upkeep sessions of 104 trials.
  - A weak viewer (about 10% contrast, no gain): no step harder in 27 sessions, 130,000 points; the leveling-off offer appeared; declining left the program running; accepting finished it and the next short session was offered from 14 days later.
  - Home, Today's session, Progress, Results and Set-up read correctly at each stage: before set-up, first session, evaluation due after 7 sessions, after 24 sessions, finished, upkeep due and not due. The five charts drew with the right number of points. No sideways scrolling.
  - Reminders: "Choose at least one day" with none ticked; with Tuesday, Thursday, Saturday at 07:30 the file held a weekly entry on those days starting the next such day at 07:30 local time, with an alert. The choice was remembered.
  - Backup: the file held all 33 sessions and 3 evaluations (about 900 KB). After deleting 20 sessions and the preferences: a file that is not a backup was refused; declining the question changed nothing; accepting put everything back exactly (same records, same ids, same settings) and a session saved afterward got a new id.
- **Two real sessions, flash by flash**, in the same kind of browser with a simulated viewer:
  - Session 1 (First or Second, Fast pace): the Pause button paused and repeated the trial; not answering paused it after 30.0 s; Stop after round 2 kept the session; Home and the session screen offered Continue; after reloading, it continued at round 3 and finished. 210 trials, 169 right, 9 min 47 s, practice before each new kind of round only, a card with stars and points after each round, 6,486 points.
  - The same day: Home said the session was done; the session screen had no Start button. With the testing switch on, session 2 was offered: Yes or No, "One step harder this session: a flash of 68 ms", pace choices one step either side.
  - Session 2 (Yes or No, Faster pace): 210 trials, 164 right, 5 min 34 s; each round started at 4 to 5% contrast (carried from session 1) instead of 32%; stars 1 to 3; 6,560 points plus the 656 bonus. Session 3 then announced "New this session: level stripes" and nothing else.
  - Flash timing in these two sessions: 4 and 3 of 210 trials differed from the requested length. Two test browsers were running at once on the desktop; earlier runs alone had none. The iPad decides.
  - Free practice: "Patch among four neighbors" (First or Second), "Which flash was stronger", "Four neighbors twice" (Yes or No) and "Crowded E", 25 trials each, none saved; the short try-out of the nine-exercise session, not saved; a nine-exercise session stopped after exercise 1 was kept as paused without touching the program.
  - No page errors in any run.
- **The flashed letter test with flashes that come by themselves**, same kind of run: a stop in block 2 saved nothing; the try-out ran all seven blocks (91 letters, all flashes as requested) and saved nothing; the full test ran 183 letters in 5 min 8 s, every block ended after 8 reversals from a start of 7 pixels, and was saved with "Each flash came by itself after the answer"; 2 of the 183 flashes were one frame long (other test runs were busy on the same desktop). A second test stopped after block 3 was kept and compared with the first. The evaluation list and its baseline were untouched. No page errors.
- **One real short session after a finished program** (25 sessions played quickly first): 4 rounds, 104 trials, 4 min 28 s, 85 right, stars and points after each round, saved as "Short session 1", no bonus; the next one offered from 14 days later. The glasses line from the set-up shows on the session, free practice, evaluation and flashed letter test screens.
- Flash timing to watch on the iPad: the desktop runs of this version had a few flashes a frame off (1 to 4 in a session), where earlier versions run alone had none. The line "Flash timing" on the end-of-session screen will show whether the iPad has any.
- Forbidden-wording scan of the app files: no hits. No network calls in the app besides the service worker's own fetch of the app's files.
- Not checked on a desktop, and so Frank's to check: how the new kinds of round look and feel; whether the calendar file opens in the iPad's Calendar; whether the backup file saves to Files and can be put back; whether the pace steps feel different enough.

### What Frank should test (one sitting, on a fresh day)

1. Update to 0.5.0, do the set-up, and do session 1 of the program. Try Pause once.
2. On the Progress screen: make the calendar file and add it to the Calendar; save a backup file to Files.
3. A photo of the end-of-session screen.

Optional, on later days: the sessions simply continue, one a day. A vision evaluation with the present settings on a day without a session would make a cleaner baseline than the one of 1 January (done before the ring and the buttons around the picture).

### Open questions

For Frank:

- Does a session of patches only (no letters) match his memory of the original's sessions? Letters are in Free practice and the evaluations only.
- Are 210 trials in about 12 minutes the right length?
- The score, stars and target are our own arithmetic. Does the target bar feel about right after a few sessions?
- Still open from before: the Surface Book model; the Letter E bench tab; the home-screen refresh reading.

For the research chat:

- How many sessions the original spent at each level, and what exactly moved a setting on (the "contrast criterion").
- The original's score and target formula, and its star rule.
- Whether letter tasks were part of ordinary sessions.
- The contrast of the letters in the flashed letter test (black or 29%).

### Known issues and limits

- The weak simulated viewer never moved a setting in 27 sessions: the criterion of 4% may be strict for some eyes. It is one number (`program.advanceAtContrast`).
- A backup replaces everything; there is no merging of two devices.
- The reminder is a calendar entry. Changing the days means deleting the old entry in the Calendar and making a new file.
- The first flashed letter test (1 January, 8:06 PM) was a tired reading after three sessions; it can be deleted on the Results screen and redone.

## 2027-01-01: Plan B built: flashed crowded-letter test (version 0.3.6)

### Current stage and state

Frank tested version 0.3.5 (results in the entry below) and wrote "Proceed to the next step unless you have questions." Plan B is built and published as version 0.3.6 and waits for his iPad test. Plans C and D are not started; each needs his go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 147 pass, 0 fail (`node --test`).

### What was built

- **A new test, "Flashed letter test"**, on the home screen and offered at the foot of the Vision evaluation screen. It stands beside the three evaluation tests and never replaces them. It follows the method published for the original's own letter test on phones (Journal of Vision 2015, 15(8):23), in our own words and code.
- **The picture:** a block of 5 x 5 tumbling Es, black on the gray background. The answer is the direction of the middle E; the other 24 point at random. The gap from the edge of one letter to the edge of the next is 1 letter ("well apart") or 0.4 of a letter ("close together"), and grows and shrinks with the letters.
- **One letter:** a small ring marks the middle **until the user taps anywhere on the screen** (or presses Space); then 300 ms of plain gray; then the flash; then the four arrows answer, with no time limit. High tone for right, low tone for wrong, tick or cross, as elsewhere.
- **Seven blocks in the published order:** 238 ms well apart (warm-up), 116 ms close, 116 ms apart, 68 ms close, 68 ms apart, 34 ms close, 34 ms apart (14, 7, 7, 4, 4, 2, 2 frames at 60 Hz). A card before each block says which it is; a break can be taken there.
- **The rule:** one size larger after each mistake, one size smaller after two right answers in a row. A block ends after 8 reversals and its result is the geometric mean of the sizes at the last 6. It also ends at the smallest size after six right in a row ("or smaller"), and at the largest size on the first mistake there ("not read at the largest size").
- **Sizes in whole screen pixels**, as in the study: the stroke of the E is 1, 2, 3 ... 14 device pixels on the iPad, which is logMAR -0.08, 0.22, 0.39, 0.52, 0.62 ... 1.06. Every block starts at a stroke of 7 pixels (logMAR 0.76).
- **Results:** a table of flash length against "letters well apart", "letters close together" and the extra size needed when close (close minus apart), with the warm-up on its own row; after the first test, the change since that first test in brackets. Shown at the end of the test and under a new heading, "Flashed letter tests", on the Results screen, each with its own Delete button.
- **Stored apart from the baseline.** The records carry their own kind (`crowded-letters`); the evaluation list, the Baseline badge and the "compared with your baseline" lines do not see them. Each record holds every letter shown (size, direction, answer, answer time, frames actually shown) and the settings in force.
- **Stop keeps what is done.** Stopping after at least one block beyond the warm-up saves the finished blocks, marked "Stopped after n of 7 blocks". Stopping earlier saves nothing.
- **"Short try-out (not saved)"**: all seven blocks with very few letters each, to see how the test goes.
- The answer arrows stand further out in this test (4.7 degrees from the middle instead of 3), so that the largest block of letters fits between them. Training and the evaluation keep their usual places.
- The trial screen gained "wait for a tap to start" (`waitForTap`). A pause, or leaving the app, while the ring waits does not spoil the letter that follows.
- The left-or-right reaction test of the same paper is not built.

### Assumptions settled, changed or added (with the config key)

All under `evaluation.crowded` in `js/config.js`.

- PUBLISHED: `gridLetters` 5; `gaps` 1 and 0.4 letter; `blocks` (lengths and order); `preBlankMs` 300 and the tap to start; `rightInRowToShrink` 2; `reversalsToEnd` 8 and `reversalsIgnored` 2; `floorRightInRow` 6; the stop at the largest size on a mistake; `maxLogMar` 1.06; sizes in whole pixels with a smallest stroke of one pixel.
- `startLogMar` 0.78: worked out, not stated. The paper says eight mistakes from the start reach the largest size; on its phones (pixels of 0.078 mm) that puts the start at logMAR 0.78. On the iPad the nearest whole-pixel size is a stroke of 7 pixels, logMAR 0.76, which is 7 sizes below the largest, not 8.
- `contrast` 1 (black letters): ASSUMPTION. The paper says "black on a gray background" and also gives the contrast as 29%. Frank's default was black. Still a question for the research chat.
- `maxTrials` 80 per block: ASSUMPTION, a safety net that is not in the study. A block ended by it is marked "(rough)".
- `buttonClearanceDeg` 0.4: ASSUMPTION, the room between the largest block of letters and the arrows.
- `demo`: the try-out ends a block after 3 reversals or 14 letters. Ours, not published.
- Different from the study and not adjustable here: the iPad's pixels are larger for the eye than the phones' (0.83 against 0.67 minutes of arc), so the smallest letter is logMAR -0.08 against -0.18 and the steps between the small sizes are coarser; the gray background's brightness is whatever the iPad is set to (the study used 120 cd/m2).

### Checks run

- `node --test`: 147 pass, 0 fail. Sixteen new tests: the sizes on the study's phones match its published limits (-0.18 to 1.06, seventeen sizes, start eight below the largest); the iPad's sizes; the block order and frame counts; the rule for larger and smaller; where reversals are counted; the end after 8 reversals with the geometric mean of the last 6; the end at the smallest size; the end at the largest size; the safety net; the try-out; 300 simulated viewers end near the size they read 7 times in 10, in under 45 letters a block; the 25 directions; the gaps in whole pixels with no letters touching and the middle letter in the middle of the picture; the arrows clear of the largest block; the results table; the first test.
- One simulated run in a hidden desktop browser at the iPad's screen size, signed out, with a simulated viewer whose limit is worse with close letters and short flashes:
  - A stop during the second block saved nothing. A try-out ran all seven blocks (94 letters) and saved nothing.
  - The full test: 179 letters in 2 min 56 s for the simulated viewer (a person will take far longer, since each letter waits for a tap). All seven blocks ended after 8 reversals, each with 21 to 28 letters. Results: warm-up 0.31; 116 ms 0.35 apart and 0.41 close; 68 ms 0.35 and 0.51; 34 ms 0.49 and 0.58. The simulated limits were 0.30 to 0.55, so the order and sizes came out as put in.
  - **Every flash ran for the frames asked (14, 7, 4, 2) and every blank for 18 frames, in all 179 letters.** Every block started at a stroke of 7 pixels.
  - A second test stopped after block 3 was saved, marked as stopped, and showed its change since the first. The Results screen listed both under their own heading; the evaluation list still showed one evaluation with its Baseline badge; the Vision evaluation screen still named the right baseline.
  - No page errors. The test browser profile was checked afterward: no account, no sync, no extensions.
- By hand in the app's own browser pane: an arrow tapped while the ring waits starts the flash and is not taken as an answer; Space starts it too; a long pause at the ring does not repeat the letter; the vision evaluation's short demo still runs (the trial screen was changed).
- Forbidden-wording scan of the app files: no hits.
- Not checked on a desktop: how the flashes look to the eye on the iPad, and whether the arrows are comfortable further out. That is Frank's test.

### Frank's test results (version 0.3.6, iPad, flashed letter test of 8:06 PM)

- The full test, all seven blocks: 183 letters in "maybe 5 to 7 minutes". **Flash timing: all 183 flashes ran as requested.**

  | Flash | Letters well apart | Letters close together | Extra size needed when close |
  | --- | --- | --- | --- |
  | 238 ms (warm-up) | logMAR 0.38 | | |
  | 116 ms | 0.35 | 0.45 | +0.10 |
  | 68 ms | 0.52 | 0.55 | +0.02 |
  | 34 ms | 0.49 | 0.64 | +0.15 |

- Saved as the first test. It was done late in the evening after three training sessions and several evaluations the same day, and Frank said it was tiring for that reason, so it is a tired reading; he may wish to repeat it when fresh and delete this one.
- Tapping the screen for each flash and then tapping the answer felt "a little odd and cumbersome". He asked whether the original did it that way (it did, by the 2015 paper) and for something less cumbersome with the same result.
- The arrows further out were fine. No card was unclear.
- **Way of working changed by Frank:** "why do I have to do a test every blasted time? Couldn't you just build everything and do one test." From here the remaining work (plans C and D and Stage 5) is built in one go, checked in the simulator, and handed to him for a single test. This replaces the brief's "stop after each stage" for the rest of the build.
- He recalled that the original allowed one session a day. Several were done today for testing; today's levels should not be read as a trend.

### What Frank should test on the iPad

1. Update to 0.3.6 (Home, Check for update) and check the version at the foot of the home screen.
2. Home, Flashed letter test. First tick "Short try-out (not saved)" and run it to see how it goes; then run the full test without the tick, reading glasses off, 40 cm.
3. Tell me: is tapping the screen for each flash comfortable; are the arrows still easy to reach now that they stand further out; was any card unclear; how long did it take; was it tiring.
4. A photo of the results table.

### Open questions

- For Frank, after his test: keep black letters, or try the paper's other reading (29% contrast)? Should the test be repeated on a schedule (for example with each follow-up evaluation, which is plan D)?
- For the research chat: the 2015 paper's letters, black or 29%; its exact starting size.
- Still recommended once: redo the vision evaluation with the ring and the buttons around the picture.
- Unanswered from earlier, not blocking: Surface Book model; impressions of the Letter E bench tab; the home screen's refresh reading.

### Known issues

- With whole-pixel sizes the steps at the small end are coarse (logMAR -0.08, 0.22, 0.39). A result between two of them is an average of sizes shown, not a size that was shown. Small differences between two blocks or two tests mean little.
- The try-out's figures are rough by design.
- The app's own browser pane on this desktop sometimes draws only one frame a second while hidden; letters are then shown again, as they should be. This does not concern the iPad.

## 2027-01-01: Plan A built and tested on the iPad: published timing around the flashes (version 0.3.5)

### Current stage and state

Frank approved plan A of the entry below ("Do step 1, then stop"). It is built and published as version 0.3.5 and waits for his iPad test. Plans B, C and D are not started; each needs his go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 131 pass, 0 fail (`node --test`).

### What was built

- **Blank before the flash: 300 ms** in place of 150 ms (`training.preStimulusBlankMs`).
- **A random wait added to that blank**, drawn afresh for every trial: any length from 250 to 750 ms, each as likely as another, so 500 ms on average (`training.preStimulusWaitMs`). The whole blank is therefore 550 to 1050 ms, shown in whole frames (33 to 63 at 60 Hz).
- **800 ms between the two flashes** of a First or Second trial, in place of 600 ms (`training.intervalGapMs`). The wait comes once, before the first flash; the pause between the flashes is fixed.
- Applies to all nine training exercises and to their practice trials. The ring still shows for 400 ms. **The vision evaluation is unchanged**, so the baseline stays comparable.
- Each trial stores its wait (`waitMs`) beside the frames actually shown. A trial without a wait is refused by the timeline; it is never given a default.
- Results shows one more line for sessions made from this version on: the blank, the range of the wait and the pause between flashes. The "Flash timing" check judges the flashes, as before, not the waits.
- Levels carry over from version 0.3.3 and 0.3.4 sessions: the patches, flashes and delays are the same, only the pauses before them changed.

### Assumptions settled, changed or added (with the config key)

- `training.preStimulusBlankMs`: 150 to 300. Now PUBLISHED: the 2015 paper gives 300 ms for the original's own letter test on phones, and the 2014 paper for its laboratory test. Neither gives it for the training exercises themselves.
- `training.preStimulusWaitMs`: new, `[250, 750]`. The average of about 500 ms is PUBLISHED (2014 laboratory test, read through a summary); the spread and its even shape are an ASSUMPTION. The original's program also added a random extra to this blank; its length came from the server.
- `training.intervalGapMs`: 600 to 800. PUBLISHED for the 2014 laboratory test (read through a summary); the 2012 study used 500 ms.
- `training.fixationMs` (400 ms, the ring) stays an ASSUMPTION. In the original's letter test the ring stayed until the user tapped; in training its pace setting governed this pause. That belongs to plan D.

### Checks run

- `node --test`: 131 pass, 0 fail. New tests: the wait is a whole number from 250 to 750 ms, evenly spread, 500 on average; every planned and practice trial carries one; the blank is 33, 48 or 63 frames for waits of 250, 500 and 750 ms; in a First or Second trial the wait comes once and the pause between flashes is 48 frames; a trial without a wait is refused; a session's flash timelines add up to 2.6 minutes more than before.
- One full simulated session (hidden desktop browser at the iPad's screen size, signed out, simulated viewer), 170 of 210:
  - Waits stored for all 210 trials: 253 to 748 ms, mean 509 ms. Blanks shown: 33 to 63 frames, mean 48.5, none more than one frame from what was asked. Pause between flashes: 48 frames in 100 trials (49 once or twice).
  - Time on the exercises 8 min 36 s, against 5 min 58 s for the same simulated viewer on 0.3.4: 2.6 minutes more, as worked out. (The simulated viewer answers faster than a person.)
  - Results showed the new line. Stop and Continue, practice for the three newest exercises, the second session and the evaluation demo behaved as before. No page errors.
- **"Flash timing" flagged 13 of 210 trials in that run**, each a flash one frame (17 ms) long; earlier desktop runs had 3 to 6. They came in three bursts (trials 1 and 2 of one exercise, 7 to 15 of another, 14 to 22 of a third), with six exercises clean, and they do not go with long or short waits. That pattern fits the desktop computer being busy in bursts rather than the new timing, but this was not proven with a second run. The iPad ran 210 of 210 on version 0.3.3; its "Flash timing" line is the check that counts.
- Forbidden-wording scan of the app files: no hits.

### Frank's test results (version 0.3.5, iPad, session of 7:25 PM, his third full session of the day)

- 173 of 210 right (82%). Time on the exercises 10 min 46 s (8 min 8 s on 0.3.3; 10.7 minutes was expected).
- **Flash timing: all 210 trials ran as requested.** Blank between the patch and what follows it: 2 frames (33 ms), shown so in all 125 flashes. So the 13 flagged trials of the desktop run were the desktop, not the new timing.
- The uneven pause feels fine. The pause between flash 1 and flash 2 is comfortable.
- He could not find the "Flash timing" line when asked; it is the small gray text under the table and was in his screenshot. From now on a photo of the results is asked for, not the line.
- Levels reached (same settings as before):

  | Exercise | Level reached | Right |
  | --- | --- | --- |
  | Shrinking E | logMAR 0.40 | 16 of 20 |
  | Striped patch: yes or no | 3.0% | 20 of 25, yes to nothing 0 of 13 |
  | Striped patch: first or second | 3.5% | 23 of 25 |
  | Patch between neighbors | 2.4% | 20 of 25 |
  | Fading E | 3.5% | 17 of 20 |
  | Patch, then a crowd | 2.2% | 20 of 25, yes to nothing 1 of 12 |
  | Patch, then neighbors | 1.1% | 22 of 25 |
  | Neighbors twice | 2.4% | 20 of 25 |
  | Crowded E | logMAR 0.32 | 15 of 20 |

- Against the 5:14 PM session most levels are lower (better), most of all Fading E (10% to 3.5%), "Patch, then a crowd" (4.5% to 2.2%) and "Patch, then neighbors" (4.0% to 1.1%). Three sessions in one day, the third with a different pause before the flash, cannot separate practice at the task from the change in timing, so no conclusion is drawn.
- He approved going on to plan B with the defaults: all seven blocks, black letters.

### What Frank was asked to test

Check for update, Update now, Version 0.3.5, then one full Training session. Expect a longer and uneven pause between the ring and each flash, and a slightly longer pause between flash 1 and flash 2.

1. Does the uneven pause feel natural, or is any wait too long or too short?
2. Is the pause between flash 1 and flash 2 comfortable?
3. The "Flash timing" line and the two lines under it.
4. The time on the exercises (expected about 10 to 11 minutes).
5. A photo of the results table.

### Open questions for Frank

1. After this test: go-ahead for plan B (flashed crowded-letter test), with its two decisions: all seven blocks or a short form; black letters or 29% contrast.
2. Still open: redo the vision evaluation once with the ring and the buttons around the picture.

### Known issues

- Unchanged from the entries below.

## 2027-01-01: Version 0.3.4 seen on the iPad; three papers read; four plans put to Frank

### Current stage and state

Nothing was built for this entry. Frank confirmed version 0.3.4 on the iPad with a screenshot of the Training screen: the delay line under Test settings shows, with a 116 ms patch flash and a 150 ms delay. He asked for plans for all four next pieces of work. The plans below were given to him in chat and wait for his approval. Stage 4 has not started.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 126 pass, 0 fail (`node --test`).

### What the three cited papers say (read in this session)

How they were read: the usual pages refused automated reading, so nothing was forced. The 2014 and 2016 papers were read through the open Europe PMC full-text service, and the 2015 paper from its PDF. All findings are in our own words.

**2015, Journal of Vision 15(8):23, "Crowding is proportional to visual acuity in young and aging eyes" (method section read in full).** The letter test of the original's own software, on iPhones and iPods at 40 cm:

- A 5 by 5 block of Es shown in the middle of the screen. The answer is the direction of the middle E. Four directions. Dark letters on gray.
- Before each trial a small circle marks the middle. It goes when the user taps the screen; then 300 ms of plain gray; then the flash. A sound tells right from wrong. Both eyes, no reading glasses.
- Gaps between letters, edge to edge: one letter ("wide"), or 0.4 of a letter ("tight"). The gaps grow and shrink with the letters.
- Sizes are whole pixels: the smallest E is 5 by 5 pixels, and each step adds 5 pixels.
- Rule: one size larger after each mistake, one size smaller after two right answers in a row. A block ends after 8 reversals; its result is the geometric mean of the last 6. It also ends early at the smallest size after 6 right in a row, and at the largest size.
- Seven blocks in a fixed order: 238 ms wide (practice), then 116 ms tight, 116 wide, 68 tight, 68 wide, 34 tight, 34 wide. Up to 15 minutes with breaks.
- The paper says the letters were black on gray and also gives their contrast as 29%. These do not agree; which was meant is open.

**2016, Scientific Reports 6:25188 (method section read directly).** The study of the program in people of 40 to 63:

- About 210 trials and about 12 minutes a session on the phones; at least 3 sessions a week, on different days; 25 to 65 sessions, stopping when improvement leveled off.
- Stripe widths from 2 to 8 cycles per degree, the start chosen from the first acuity; the next width came after a contrast level was reached (the level is not given). Four stripe directions, changed every 2 sessions.
- Neighbors at 60% contrast. Crowds of 4 to 11 patches. Flash of 34, 68 or 116 ms; what follows lasts as long as the flash; delays of 68, 83, 116 or 150 ms (not said whether from the start or the end of the flash).
- Between sessions one setting changed at a time, chosen from the previous session's results.
- A staircase ended when the patch reached 1% contrast.
- Not given: neighbor distances in numbers, Yes/No or First/Second, the adaptive rule, the trial timing, any pace setting, score or levels.

**2014, Scientific Reports 4:7251 (young adults; the method section was reached only through an automatic summary of the page, so these points are less certain).**

- The timing in the research notes (300 ms blank, a random wait averaging about 500 ms, 800 ms between the two flashes, trial started by a button press) describes that paper's laboratory tests on a desktop screen, not the phone training.
- Training on the phones: 6 rounds of the patch alone and 5 rounds taken from the other conditions per session; neighbors in line, side by side or crossed, at 0 to 4 stripe-widths. **A distance of 0 is the "pedestal" condition:** a patch on a patch, where the task is to tell the stronger one. That is the original program's "two patches, which flash was stronger" type. It is not neighbors on top of a detection target.
- Its letter test used flashes of 30, 60, 120 and 240 ms and the tight gap.

What this changes in the earlier proposals: proposal 11 (distance 0) becomes part of the "which flash was stronger" exercise in plan C. Proposal 12 keeps its figures but with the caveat above. With the longer waits a session would take about 10.7 minutes on Frank's figures (8 min 8 s now), which is nearer the published 12.

### The four plans (for approval; nothing built)

Suggested order: A, B, C, then D, each as its own version with an iPad test before the next. Stage 4 chooses among exercises and timings, so those come first.

**Plan A. Timing around the flashes (version 0.3.5, small).**
- Training trials: ring, then a blank of 300 ms plus a random extra, then the flash. 800 ms between the two flashes of a First/Second trial.
- The random extra averages 500 ms. Its spread is not published: proposed 250 to 750 ms, evenly spread, in whole frames (`training.preStimulusJitterMs`, ASSUMPTION).
- Applies to every training exercise. The vision evaluation is left as it is, so the baseline stays comparable.
- Each trial records the blank it was given. The "Flash timing" check keeps judging only the flashes.
- Cost: about 2.6 minutes more per session.

**Plan B. Flashed crowded-letter test (version 0.3.6, medium).**
- A new test on the Vision evaluation screen, beside the present three, never in place of them. Built to the 2015 method above: 5 by 5 Es, tap to start each trial, 300 ms blank, flash, four arrows; two right in a row smaller, each mistake larger; 8 reversals; geometric mean of the last 6; the early stops.
- Sizes in whole screen pixels as published. On the iPad that gives logMAR -0.08, 0.22, 0.39, 0.52, 0.62 and so on up to 1.06. The steps are coarse at the small end; the original's were too (-0.18, 0.13, 0.30, 0.43, 0.52).
- Results: its own card with six sizes (three flash lengths by two gaps) and, for each flash length, the difference between tight and wide. Stored apart from the three baseline measures.
- Decisions: all seven blocks (10 to 15 minutes) or a short form; letter color black or 29% contrast.
- Not included: the original's left/right reaction test (60 ms flash, 60 trials). It can be added later.

**Plan C. More exercise types (version 0.3.7, medium).**
- "Which flash was stronger": a patch in both flashes, stronger in one. The level is the difference the user can just tell. The strength of the weaker patch is not published: proposed 20% (`training.pedestalContrast`, ASSUMPTION).
- "Cross of neighbors": the patch with four neighbors, two in line and two side by side; and its late forms (patch, then the four; patch among four, then the four again).
- "Neighbors, then a crowd": the original had this combination.
- Neighbor distance 1.5 stripe-widths added to the choices (a 2014 laboratory value). Overlapping patches can already be drawn, since patches are added together.
- Each new type gets a short card with two pictures and four practice trials, as in 0.3.3.
- The standard session stays at 9 exercises and 210 trials. The new types are reached through a new "Try one exercise" choice on the Training screen and on the bench, until Stage 4 decides which session gets which.

**Plan D. Stage 4, program logic (version 0.4.0, large; proposed in two parts).**
- 4a, the program itself:
  - One session a calendar day; three a week advised; a hidden switch for testing (brief).
  - A session of 8 rounds and about 210 trials, one answer type per session (original's program).
  - Five levels in the original's order: speed, sequential, crowding, contrast, consolidation. What each level contained was decided by the company's server and is lost. Proposed contents, all ASSUMPTIONS: speed = patch alone and between neighbors, with the flash shortening 116, 68, 34 ms; sequential = late neighbors, with the delay shortening 150 to 68 ms; crowding = crowds growing from 4 to 11 and the cross; contrast = finer stripes from 2 toward 8 cycles per degree and "which flash was stronger"; consolidation = a mix.
  - Between sessions (2016): stripe direction changes every 2 sessions; otherwise one setting changes at a time from the last session's results. The levels that trigger a change are ASSUMPTIONS.
  - Pace setting of five steps that changes only the pause before each trial, one step at a time between sessions (original's program); the lengths are ASSUMPTIONS.
  - Start-up questions in our own words, kept on the device: glasses worn, year of birth, what the user wants from it, and a reminder to see an eye doctor about any eye condition. Used only for the glasses reminder before a session and the starting size of the first evaluation, as in the original.
  - A staircase stops at 1% contrast (2016). A pause button, and an automatic pause after 30 seconds without an answer (original's program).
- 4b, score and follow-up: points and 1 to 3 stars per round and a bonus for training within 2 days (original's rules); a target score (formula is an ASSUMPTION); the program ends after at least 25 sessions when results level off (2016; "level off" needs a definition); an evaluation offered about every 6 sessions (ASSUMPTION); maintenance of 2 short sessions a month afterward (brief).
- Decision: the original trained with patches only and used letters only in its tests, while the brief lists three letter exercises. Proposed: program sessions use patches only, and the letter exercises stay available under "Try one exercise".
- Left for Stage 5 as planned: progress screen, backup, reminders.

### Open questions for Frank

1. Approve the order A, B, C, D and the defaults, or change them.
2. Plan B: all seven blocks or a short form; black letters or 29%.
3. Plan D: patches only in program sessions; the proposed contents of the five levels; the split into 4a and 4b.
4. Still open: redo the vision evaluation once with the ring and the buttons around the picture.

### Questions for the research chat

1. Is the spread of the random wait before a flash given anywhere (range, or even or bell-shaped)?
2. In "which flash was stronger", how strong was the weaker patch?
3. The 2015 letter test: black letters or 29% contrast?
4. Does any source say what the five levels (speed, sequential, crowding, contrast, consolidation) contained, or how many sessions each had?
5. The 2014 method section could only be read through a summary. Can its training details be confirmed from the paper itself: 6 plus 5 rounds, distances 0 to 4, pedestal at 0, and that the 300/500/800 ms timing is the laboratory test?
6. The 2016 paper points to a supplementary file. Does it hold the contrast level for moving to finer stripes, or the neighbor distances?

### Known issues

- Unchanged from the entries below.

## 2027-01-01: Research notes compared; mask-delay check built (version 0.3.4)

### Current stage and state

Stage 3 is tested on the iPad (version 0.3.3, entry below). Frank passed on a set of research notes from his other chat, with the rule that his own answers and test results in this project take priority over them. Only their item 1 (the mask-delay check) was built, as version 0.3.4. Items 2 to 5 are logged below as proposals and wait for his yes. Stage 4 has not started.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 126 pass, 0 fail (`node --test`).
- The papers behind the notes were not read in this session. Their figures are recorded here as reported by the research chat.

### The research notes against what is built

| Item | Already covered | Differs from what is built | New |
| --- | --- | --- | --- |
| 1. Mask delay | Delay counted from the start of the target since 0.3.3 (`timing.maskDelayMs`). | The notes describe version 0.3.2 (a cover on the target, 150 ms after it ended). That was replaced in 0.3.3. Their worry was right in substance: 0.3.3 accepted a delay shorter than the target and showed the mask straight after the target instead, without saying so. It did not become 1 frame; the blank was left out. | Start or end as a labeled setting; refusing too-short delays; recording the blank frames. Built, see below. |
| 2. Mask and neighbors | The mask is two patches in line with the target, the same as the neighbors and in the same places (0.3.3). Contrast 60% (`flankers.contrast`, `mask.contrast`). | Distances on offer are 2, 3 and 4 stripe-widths (the 2012 lab values); the notes give 0 to 4 for app training. | Distances of 0 and 1. The 40% contrast of 2012 is noted, not used. |
| 3. Two-flash timing | Nothing. | Built: ring 400 ms, blank 150 ms, no random wait, 600 ms between the two flashes (all labeled assumptions). 2014 paper: 300 ms blank, a random wait averaging about 500 ms, 800 ms between flashes. | The published figures. The original's program also added a random extra to the blank, which agrees. |
| 4. Session make-up | The adaptive rule (3 right in a row harder, 1 wrong easier) settles at 79%, as published. First-or-second answers exist. | Built: 9 exercises of which 2 are Yes/No and 3 are letter exercises. 2014 paper: 6 target-alone blocks and 5 blocks of paired conditions, all first-or-second. | Block counts and 24 sessions (plus or minus 3) for Stage 4. |
| 5. Crowded-E test | Nothing built. It is proposal 9 of the 0.3.2 entry, and the original's program showed the same 5 by 5 grid. | The present evaluation shows one E until answered and uses a different rule. It stays; this test would be added beside it. | The numbers: gaps, flash lengths, rule, stopping rule, scoring. |
| 6. Rules | All three are already rules of the brief and are kept. | None. | `*.apk` added to `.gitignore` as a guard. The patent note. |
| 7. Notes | The not-found values are labeled assumptions in `js/config.js`. | The Yes/No target rate is labeled ORIGINAL, not ASSUMPTION: the papers do not give it, but the original's program does (half the trials). | The gray-step note. |

### What was built (version 0.3.4): the mask-delay check

- **New setting `timing.maskDelayFrom`** in `js/config.js`: `'target-start'` (in use) or `'target-end'`. Counted from the start, the blank before the mask is the delay minus the target's length. Counted from the end, the delay is the blank itself.
- **A delay shorter than the target flash is refused.** `maskGapFrames` (`js/logic/timing.js`) raises an error for it, and so does the trial timeline. Nothing is quietly turned into another delay or into a single frame.
- **The settings cannot produce one.** On the Training screen, under Test settings, delays shorter than the chosen patch flash are grayed out. If the patch flash is lengthened past the chosen delay, the delay moves to the shortest one that fits and a line says so. A saved plan with such a delay is corrected the same way. The bench's Timing tab offers only delays that fit.
- **The blank frames are recorded.** Each exercise with a late mask stores what was asked (`mask`: delay, where it is counted from, target, blank and mask frames), and each trial stores the blank frames actually shown (`blankFrames`, one per flash). Results shows a line under "Flash timing": the blank asked for, and whether every flash showed it.
- The level of an exercise is not carried over between the two ways of counting (`paramSignature`).

Blank frames at 60 Hz, for every pairing on offer (target ms / delay ms):

| Target | 68 | 83 | 116 | 150 |
| --- | --- | --- | --- | --- |
| 34 ms (2 frames) | 2 | 3 | 5 | 7 |
| 68 ms (4 frames) | 0 | 1 | 3 | 5 |
| 116 ms (7 frames) | refused | refused | 0 | 2 |

Frank's two sessions used 116 ms and 150 ms: 2 blank frames (33 ms). They are not affected by this change.

### Assumptions settled, changed or added (with the config key)

- `timing.maskDelayFrom`: new, `'target-start'`, labeled ORIGINAL. The papers say "ISI" without defining it, so they do not prove either reading; the original's program counts from the start of the target.

### Checks run

- `node --test`: 126 pass, 0 fail. New tests: the table of blank frames above, pair by pair; a too-short delay is refused by the frame count, by the trial timeline and by the settings; every plan the settings can produce gives a timeline; counting from the end of the target; the stored record of the mask timing.
- Training screen in the desktop preview: with a 116 ms patch flash the 68 and 83 ms delays are grayed out; choosing a 34 ms flash and a 68 ms delay, then going back to 116 ms, moves the delay to 116 ms and shows the line that says so.
- Bench, Timing tab: with a 116 ms target only 116 and 150 ms are offered.
- One full simulated session (hidden desktop browser at the iPad's screen size, simulated viewer): 172 of 210. The three exercises with a late mask each stored 7 target frames, 2 blank frames and 7 mask frames as asked, and all 125 flashes showed 2 blank frames. Results showed the new line. Stop and Continue, practice, the second session and the evaluation demo behaved as in 0.3.3. No page errors.
- In that run 3 of 210 trials were flagged by "Flash timing", all in letter exercises (a letter flash of 16 frames in place of 15, a blank of 10 in place of 9). As before this is read as the hidden desktop browser dropping frames; the iPad ran 210 of 210 on 0.3.3 and is the real check.
- Forbidden-wording scan of the app files: no hits.

### A fault in the test set-up, found and fixed (not in the app)

The hidden test browser (Microsoft Edge with a throwaway profile folder in the temp directory) signed in to Frank's Microsoft account by itself and turned on sync. Nine of ten earlier throwaway profiles had done so. In this session's first run it also brought in his Edge extensions, one of which opened its own page in front of the test and froze it.

- The throwaway profiles were on this PC only. All were deleted. Nothing in the app or the repository was involved.
- The test scripts now start the browser signed out, with sync and extensions off. Checked after the run: no account and no extensions in the profile.
- Frank was told in chat.

### Proposals from the research notes (nothing built; each needs Frank's yes)

These continue the numbering of the 0.3.2 entry, where proposals 6, 8 and 9 are still open.

11. **Neighbor distances below 2 stripe-widths** (notes item 2). Add 0 and 1 to `flankers.distancesWavelengths`. Question to settle first: at 0 the neighbors sit on the target itself, and at 1 they overlap it. That is a different thing from the original's program, where nothing was drawn on the target's place. Which exercises it would apply to, and in what order the distances are used across sessions, belongs to Stage 4.
12. **Published timing around the flashes** (notes item 3). Blank before the flash 300 ms in place of 150 ms; a random wait after it averaging about 500 ms (the spread is not given and would be a labeled assumption); 800 ms between the two flashes in place of 600 ms. Cost: a session becomes roughly 2 to 3 minutes longer. It should be decided together with the pace setting of Stage 4, since the original's pace setting changed this same pause.
13. **Session make-up from the 2014 paper** (notes item 4), for Stage 4: 6 target-alone blocks and 5 blocks of paired conditions, first-or-second answers, about 24 sessions. Points to decide: that study's participants were young adults, so it may not be the program this project recreates; the present session also has Yes/No exercises (which the original's program had) and letter exercises (which the brief asks for).
14. **Crowded-E test, with numbers** (notes item 5; this fills in proposal 9). A 5 by 5 grid of Es, black on gray, four directions; gaps of 1 letter and of 0.4 letter; flashes of 34, 68 and 116 ms; harder after 2 right in a row, easier after each mistake; ends after 8 reversals; the result is the geometric mean of the last 6. Added beside the present evaluation, never in place of it. Not given in the notes, to be asked or assumed: which letter is the target, the starting size and the step, whether all six pairings of gap and flash are run each time, and how the result is reported.

### Rules and notes from the research chat

- Never commit the original app's package, or any code, text, artwork or sound from it. Findings are kept in our own words. Checked: no such file is in the repository; `*.apk` is now in `.gitignore`.
- No moving or game-style training targets without asking Frank. The research chat reports a patent that appears active (US 10,390,696) covering training with moving images. Not checked here. Nothing built moves.
- No vision-improvement claims in the app.
- The brief's 0.8% gray step was in pixel values, not in light, as found in Stage 1.
- Not found in the papers, and kept as labeled assumptions: contrast tables, sessions per level, the target-score formula, and how often evaluations were repeated. The Yes/No target rate is also not in the papers; it is taken from the original's program (half the trials) and labeled ORIGINAL.

### Open questions for Frank

1. Which of proposals 6, 8, 9 and 11 to 14 to build, and whether before or as part of Stage 4.
2. Confirm the button arrangement (he liked "Around the picture").
3. Redo the vision evaluation once with the ring and the chosen buttons.

### Known issues

- Unchanged from the entries below.

## 2027-01-01: Version 0.3.3 tested on the iPad

### Current stage and state

Stage 3 is tested on the iPad in its corrected form (version 0.3.3) and works. Nothing new was built for this entry. Stage 4 has not started and waits for Frank's go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 122 pass, 0 fail (`node --test`).

### Frank's test results (version 0.3.3, iPad A16 11-inch, Home Screen app, landscape, session of 5:14 PM)

- Full session finished: 170 of 210 right (81%). Time on the exercises 8 min 8 s.
- **Flash timing: all 210 trials ran as requested.** This settles the doubt from the desktop runs, where a few flashes ran one frame long: on the iPad none did.
- The three new exercises were clear after their practice.
- The ring is comfortable and is gone cleanly before the flash.
- Yes/No with half the trials empty: fine.
- "Patch, then neighbors" at its starting speed: seemed okay.
- Button arrangement: he liked the one he tested, "Around the picture" (the default). He asked to be shown what the other one looks like; a drawing was given in chat.
- He recalls that the original let the user adjust the speed (something like hard, medium, easy).
- Levels reached (settings: 2 cycles per degree, upright, patch flash 116 ms, followers start 150 ms after the patch, neighbors 4 stripe-widths, crowd of 8, letter flash 250 ms):

  | Exercise | Level reached | Right |
  | --- | --- | --- |
  | Shrinking E | logMAR 0.46 | 15 of 20 |
  | Striped patch: yes or no | 3.8% | 19 of 25, yes to nothing 1 of 13 |
  | Striped patch: first or second | 4.0% | 20 of 25 |
  | Patch between neighbors | 2.0% | 20 of 25 |
  | Fading E | 10% (rough) | 16 of 20 |
  | Patch, then a crowd | 4.5% | 20 of 25, yes to nothing 0 of 12 |
  | Patch, then neighbors | 4.0% | 21 of 25 |
  | Neighbors twice | 3.4% | 21 of 25 |
  | Crowded E | logMAR 0.47 | 18 of 20 |

Reading of these results:

- Every patch exercise now ends between 2% and 4.5%, with 19 to 21 of 25 right, which is where the adaptive rule is meant to hold the user. The 32% of "Neighbors then cover" in version 0.3.0 has no counterpart: the exercise that replaced it ended at 3.4%.
- One "Yes" to nothing in 25 empty trials: he is not guessing Yes.
- The patch between neighbors (2.0%) was seen at a lower contrast than the patch alone (4.0%). That is the direction the published work describes for neighbors in line with the target, but it is one session of 25 trials each, so it is noted and not relied on.
- Shrinking E ended at logMAR 0.46 against 0.35 in the afternoon session, and Fading E at 10% against 7.1%. Crowded E was unchanged (0.47). This was his second full session of the day plus testing, late in the afternoon; one session does not show a trend either way.
- Patch levels of this session are not comparable with the 0.3.0 session (different patch size, different exercises).

### Open questions for Frank

1. Confirm the button arrangement after seeing the drawing of the other one.
2. Redo the vision evaluation once, with the chosen arrangement and the ring, so the baseline is like for like from here on.
3. What to build next: Stage 4 (program logic), or first proposals 6, 8 and 9 from the entry of version 0.3.2.

### Notes for Stage 4

- The original's speed setting had five steps (faster, fast, medium, slow, slower) and changed only the pause before each trial, not the length of the flashes. The flash lengths and delays were set by the program for each session. Frank remembers a speed choice; a pace setting of this kind fits Stage 4.
- The original allowed one session a day. Two were done today for testing.

### Known issues

- The baseline evaluation (1:08 PM, version 0.2.0) was made with a cross and with the buttons at the bottom center.
- Other known issues are unchanged from the entries below.

## 2027-01-01: Exercises brought in line with the original (version 0.3.3)

### Current stage and state

Still Stage 3. Frank approved proposals 1 to 5 and 7 from the entry below ("Match the original"), chose the short wording style for the new instruction cards, and accepted the recommended default on four smaller points. All of it is built and published as version 0.3.3. It has not yet been run on the iPad. Stage 4 has not started.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 122 pass, 0 fail (`node --test`).

### Frank's decisions

1. Wording of the new cards: style C (short).
2. The delay of what follows the patch is counted from the start of the patch, as the original did, not from its end.
3. Yes/No: exactly half the trials hold the patch, in a shuffled order, never more than three alike in a row.
4. The crowd's patches are moved sideways by a random amount of up to a quarter of a stripe-width.
5. The ring is used in the vision evaluation as well.

### What was built

- **The backward mask is now the original's: patches that arrive late beside the target, never on it.** The earlier "cover" (a bright patch on the target's place) is gone.
  - "Patch then cover" is replaced by **Patch, then neighbors**: the faint patch alone, then two bright patches where neighbors would sit.
  - "Neighbors then cover" is replaced by **Neighbors twice**: the faint patch between two neighbors, then the two neighbors again.
- **The crowd comes after the target.** "Patch in a crowd" is replaced by **Patch, then a crowd**: the faint patch alone (or nothing), then eight patches in a 3 by 3 grid with an empty middle. Each crowd patch is moved sideways by its own random amount on every trial.
- The three replaced exercises have new ids (`gabor-then-flankers`, `gabor-flanked-then-flankers`, `gabor-then-crowd`). Old sessions keep their old names in Results.
- **Narrower patch.** The envelope is the original's, exp(-r² / wavelength²): sigma is 0.71 wavelengths (was 1) and the patch ends 2 wavelengths from its middle (was 4). At 2 cycles per degree a patch is now 2 degrees across instead of 4.
- **Timing of what follows.** The delay (68, 83, 116 or 150 ms) runs from the start of the patch. The blank in between is the delay minus the patch's length. With the starting settings (patch 116 ms, delay 150 ms) that is a 33 ms blank, where it was 150 ms before. When the delay is not longer than the patch, there is no blank and the followers come at once.
- **Yes/No.** The patch is there on half the trials (12 or 13 of 25). Every answer now moves the level: a right "No" counts like any right answer, a wrong "Yes" like any mistake.
- **A ring instead of a cross** before every flash, in training, the vision evaluation and the test bench: 0.95 degrees across (about 7 mm), thin and dark, with nothing in its middle.
- **Practice before a new exercise.** An exercise counts as new when it is in no finished session and has not been practiced. It then starts with four trials that do not count: two slow and strong (patch and followers half a second each, patch at 50%; letters a full second), then two at the session's real speed (patch at 30%). With fewer than three right, the card is shown again and the practice repeats once. The Options list has "Practice before every exercise" to bring it back at will. Practiced exercises are remembered with the other preferences (`practiced`).
- **Instruction cards.** The three new exercises have short cards (style C) and two pictures side by side: what comes first, and what follows. The Yes/No card now says the patch is missing on about half the trials.
- **Fresh start for patch levels.** The carry-over key of every patch exercise now includes the patch shape, so no level reached with the wider patch is carried into a session. Letter exercises carry over as before.
- **Results** shows a note under any session made before 0.3.3, saying its patch levels are not like for like with later sessions.
- A session paused by an earlier version is thrown away on opening Training, because it was started with the wider patch.
- **Test bench:** the Gabor and Timing tabs show the late neighbors and the crowd in place of the cover and the old crowded layout.

### Assumptions settled, changed or added (with the config key)

Settled by the original's own program (marked ORIGINAL in `js/config.js`; these were assumptions before):

| Config key | Was | Now |
| --- | --- | --- |
| `gabor.sigmaWavelengths` | 1 | 0.7071 |
| `gabor.cutoffSigmas` | 4 sigma (4 wavelengths) | 2.83 sigma (2 wavelengths) |
| `mask.content` | a Gabor on the target's place | two late patches beside it, or the crowd; nothing on the target |
| `crowding.arrangement` | shown with the target | shown after the target; 8 patches are a 3 by 3 grid with an empty middle |
| `timing.gapMs` (blank before the cover) | 68 to 150 ms of blank | replaced by `timing.maskDelayMs`, counted from the start of the target |
| `training.catchRate` 0.2 and `training.falseAlarmCountsAsMistake` | 1 empty trial in 5; a right "No" did not move the level | replaced by `training.targetPresentShare` 0.5; every answer moves the level |
| `trial.fixationArmDeg` (a cross) | cross, 0.15 degree arms | replaced by `trial.fixationRing.diameterDeg` 0.95 |

New assumptions:

| Config key | Value | Note |
| --- | --- | --- |
| `gabor.cutoffShape` | round | The original's patch picture was square. At the edge the envelope is 1.8%, so a 60% patch ends with a step of about 1% contrast. |
| `mask.distance` | the session's neighbor distance | The original took a separate distance for the late pair from its server. |
| `crowding.jitterWavelengths` | 0.25 | Largest sideways shift of a crowd patch, each way. The original's amount came from its server. |
| `training.yesNoOrder`, `training.yesNoMaxRun` | exactly half, shuffled, at most 3 alike running | The original drew each trial at random. |
| `trial.fixationRing.thicknessDeg`, `grayCode` | 0.05, 40 | A thin dark line. |
| `training.practice.*` | 2 slow + 2 fast trials, pass at 3 right, at most 2 rounds; slow flash 500 ms, followers 750 ms after the patch starts, letter 1000 ms; patch 50% then 30%; letter logMAR 0.8 | The original used tutorials; this practice is this project's stand-in. |

Unchanged assumptions that the original shows to be server values: the flash lengths, the delay steps, the mask's length (same as the target), the neighbor distance, the crowd spacing (4 wavelengths) and the contrast steps.

Not taken over from the original: its random extra wait before each flash; its two small crosses beside every flash (this project keeps its four corner marks and the click, which Frank found helpful); adding 20 ms to every flash.

### Checks run

- `node --test`: 122 pass, 0 fail. New or rewritten tests cover: the patch shape against the original's formula; the late neighbors (two patches at the flanker distance, none on the target, at all four directions); the crowd (3 by 3 with an empty middle, sideways shifts within the limit, a different shift for every patch); the delay arithmetic for every published pairing of flash length and delay; the half-and-half Yes/No order; every answer moving the level; always-Yes and always-No both scoring half and never reaching the floor; a simulated Yes/No viewer landing near the true limit; no carry-over from a signature written before 0.3.3 while letters still carry over; the practice rules.
- **Two full sessions played by a simulated viewer** in a hidden desktop browser (Edge) set to the iPad's screen: 1180 by 820 points, 2 device pixels per point, calibrated at 264 ppi. Before each, one session as saved by version 0.3.0 was put in the store. Results:
  - The levels reached were near the viewer's true limits (for example Yes/No 2.9% and 4.7% against a true 3%; "Patch, then a crowd" 6.3% and 6.1% against 5%; Crowded E logMAR 0.47 both times against 0.45). With 25 trials an exercise can still land a step or two off, as before.
  - Every patch exercise started at 30% (no carry-over from the 0.3.0 session). The letter exercises started from the 0.3.0 levels plus the usual margin (Shrinking E at 0.45 after 0.35).
  - Yes/No blocks held 12 or 13 trials with the patch and 13 or 12 without.
  - Frames shown per trial, as counted by the app: patch 7, blank 2, followers 7 (116 ms, 33 ms, 116 ms), twice over in First/Second trials.
  - Practice ran for exactly the three new exercises (2 slow and 2 fast trials each), was recorded as done, and did not come back in the next session.
  - Stop in the middle of exercise 3, reload, Continue: the session resumed at exercise 3 and was saved once.
  - A paused session in the format of earlier versions was not offered again.
  - Results listed the 0.3.0 session under its old exercise names, with the "not like for like" note.
  - The next session started from the new levels plus the margin, with no practice.
- **Flash timing in those runs:** 4 of 210 trials in one run, and 6 of 210 in the run where the test script was also copying the screen, had one flash a single frame (17 ms) longer than asked. The app reported each of them. This is the hidden desktop browser dropping a frame now and then; the same drawing code ran 210 of 210 on the iPad in version 0.3.0. **The iPad's own "Flash timing" line is the real check.**
- Pictures captured during the runs and looked at: the ring; for each new exercise the order ring, blank, faint patch, short blank, followers, with nothing on the target's place; the crowd with its empty middle. The evaluation's short demo ran through with the ring. The test bench shows the late neighbors and the crowd.
- The instruction cards were photographed at the iPad's size. The first version stacked the two pictures and pushed the Practice button below the edge of the card; fixed, and confirmed that no card needs scrolling.
- No errors in the browser console during any run.

### What Frank should test on the iPad

See the checklist given in chat. In short: update to 0.3.3, run one full session, and report whether the three new exercises are clear after their practice, whether the ring is comfortable, how Yes/No feels with half the trials empty, the flash timing line, and a photo of the results table.

### Open questions for Frank

1. After the session: are the three new cards and their practice clear enough in the short style?
2. Is the 33 ms blank before the late neighbors too hard as a starting point? The delay can be lengthened only by shortening the patch, since the published delays end at 150 ms.
3. Which button arrangement he prefers (still open from 0.3.2), and then a fresh baseline evaluation.
4. Still open: proposals 6, 8 and 9 (cross of four neighbors and "which flash was stronger"; ending a block by reversals; the crowded-grid evaluation).

### Known issues

- Version 0.3.3 has not been run on the iPad.
- Patch levels from the session of 1 January (version 0.3.0) are not comparable with later ones, and the three replaced exercises have no earlier level at all.
- Frank's baseline evaluation was made with a cross and with the buttons at the bottom center. A new baseline is needed once the button arrangement is chosen.
- A strong patch (60%) now ends with a faint round edge of about 1% contrast. This follows the original's size; it is the same in both flashes of a trial, so it gives no clue to the answer.
- With a crowd, the picture is drawn afresh before each trial. On the iPad this should take a few milliseconds between trials; the flash timing line in the results will show if it ever delays a flash.
- Other known issues are unchanged from the entries below.

## 2027-01-01: Stage 3 tested on the iPad; answer buttons moved around the picture (version 0.3.2); the original's Android app file examined

### Current stage and state

Stage 3 (training session) was tested by Frank on the iPad and works. Versions 0.3.1 and 0.3.2 move the answer buttons around the stimulus, as Frank asked. Frank supplied an old Android copy of the original app; it was examined without running it, and it settles many points that were assumptions. Nothing from those findings has been built yet: they are listed below as proposals and wait for Frank's decision. Stage 4 has not started.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 109 pass, 0 fail (`node --test`).

### Frank's test results (Stage 3, version 0.3.0, iPad A16 11-inch, Home Screen app, landscape)

- Full session finished: 178 of 210 right (85%). Time on the exercises 8 min 11 s; about 12 minutes in all including the cards and some interruptions. Not tiring.
- Flash timing: all 210 trials ran as requested.
- He could tell when each flash happened. The corner marks and click did not distract.
- Stop part-way, and closing the app, then Continue: resumed correctly.
- Yes/No and First/Second are both fine; a mix works.
- Instructions for "Patch then cover" and "Neighbors then cover" were understood only after doing the exercise. He asked for clearer wording, with options to choose from.
- Levels reached (settings: 2 cycles per degree, upright, patch flash 116 ms, cover delay 150 ms, neighbors 4 wavelengths, crowd of 8, letter flash 250 ms):

  | Exercise | Level reached | Right |
  | --- | --- | --- |
  | Shrinking E | logMAR 0.35 | 16 of 20 |
  | Striped patch: yes or no | 3.2% | 22 of 25, yes to nothing 0 of 5 |
  | Striped patch: first or second | 6.3% (rough) | 24 of 25 |
  | Patch between neighbors | 1.1% | 23 of 25 |
  | Fading E | 7.1% | 18 of 20 |
  | Patch in a crowd | 4.5% | 22 of 25, yes to nothing 0 of 5 |
  | Patch then cover | 3.4% | 18 of 25 |
  | Neighbors then cover | 32% | 17 of 25 |
  | Crowded E | logMAR 0.47 | 18 of 20 |

Reading of these results:

- "Striped patch: first or second" ended at 6.3% with 24 of 25 right: 25 trials were too few to get from the 30% start down to his limit. The next session starts lower, so this corrects itself.
- "Patch between neighbors" reached 1.1%, close to the 1% floor. The floor may be hit in later sessions.
- "Neighbors then cover" stayed near its 30% start with 17 of 25 right. That fits the unclear instructions, not a visual limit: a patch of 30% contrast is easy to see. See the finding below that the original's "cover" was something else.

### What was built (versions 0.3.1 and 0.3.2)

- **Answer buttons around the picture.** The stimulus stays in the middle. Arrows: up above, down below, left and right at the sides, each 3 degrees (about 21 mm on the iPad) from the middle to the button's near edge. Yes/No and First/Second: one button left, one right, 6 degrees (about 42 mm) from the middle, which clears the largest picture (the crowd of patches with its corner marks).
- **A second arrangement, "Screen edges and corners" (0.3.2):** up at the top center, down at the bottom center, left and right in the bottom corners, and Yes/No or First/Second in the bottom corners. These are the places the original used on a phone held sideways.
- The checklist screen offers "Around the picture" (the default), "Screen edges and corners", and the three bottom places as before. The choice is saved as `answerLayout`; the old `answerSide` setting is no longer read, so everyone starts on the new default.
- On a screen too small for it (a phone), the buttons fall back to the bottom center.
- Every saved evaluation and session now records the button layout used (`answerLayout`). Results shows a note when a reaction time is compared with a baseline made with a different layout, because reaction time includes the hand movement. **Frank's baseline (1:08 PM, version 0.2.0) was made with the buttons at the bottom center.**
- New files: `js/logic/buttons.js` (placement arithmetic), `tests/buttons.test.js`.

Checks run: 109 unit tests pass; in the desktop preview the arrows and the word buttons sit where computed, a tap on them is taken, the largest picture fits between Yes and No, and a phone-sized window falls back to the bottom.

### Assumptions added or changed (with the config key)

| Config key | Value | Note |
| --- | --- | --- |
| `trial.answersAround.arrowsEdgeDeg` | 3 | Distance from the middle to the near edge of each arrow. The layout itself (up at the top, down at the bottom, left and right at the sides, stimulus in the middle) is what the original did; the distance is an assumption. |
| `trial.answersAround.choiceEdgeDeg` | 6 | Same for Yes/No and First/Second. |
| `trial.answersAround.minShare` | 0.75 | Below this share of the wanted distance the buttons go to the bottom. |

### Findings from the original's Android app file

Frank supplied an old Android package of the original app (version 1.0.0.27). It was unpacked and read with small read-only decoders written for the purpose; nothing in it was run, and no artwork, sound or text from it is used in this project. Its program code is not obfuscated, so the rules below are read directly from the code unless marked "inferred". **The package holds the rules, not the numbers:** every session (which exercises, how long each flash, how far apart, how faint) was sent by the company's server, which no longer exists. So durations, distances and contrast tables remain the published values or assumptions.

**Training exercises**

- Training used striped patches only. Letters appeared only in the vision evaluation. (The package also mentions "games" inside a session, but holds no game.)
- One trial builder served every exercise. A session had one answer type for all its blocks: Yes/No, or First/Second.
- Eleven exercise types, set by which extra patches were added and when:

  | Type | What was shown |
  | --- | --- |
  | Single target | The patch alone |
  | Two patches | A patch in both flashes, stronger in one (which flash looked stronger?) |
  | Lateral masking | Patch between two neighbors, shown together |
  | Lateral masking, cross | Patch with four neighbors (two in line, two at right angles), together |
  | Backward masking | Patch alone, then **two neighbors appear where neighbors would be** |
  | Backward masking, cross | Patch alone, then four neighbors |
  | Backward masking on lateral masking | Patch between neighbors, then the neighbors again |
  | The same, cross | With four neighbors |
  | Crowding on target | Patch alone, then a square grid of patches around the empty middle |
  | Crowding on lateral masking | Patch between neighbors, then the grid |
  | Crowding, backward masking on lateral masking | A further combination |

- **The backward mask was the neighbors arriving late, not something on top of the target.** Nothing was ever drawn over the target's place. This project's "cover" (a bright patch over the target) was an assumption and differs.
- **The crowd was shown after the target, never with it**, as a grid of 3 by 3 (or larger odd size) with the middle left empty, each patch nudged sideways by a small random amount.
- Neighbors, mask and crowd patches had the target's size and direction. Directions on offer: 0, 45, 90 and 135 degrees.
- **Patch shape:** envelope exp(-(x² + y²) / σ²) with σ equal to the wavelength. In this project's formula, exp(-r² / (2σ²)), that is σ = 0.71 wavelengths, not 1. The patch was cut off at 2 wavelengths from its middle. So the original's patches were about 30% narrower than ours.
- Patches were drawn in 8-bit gray levels around gray 127 with no gamma correction and no dithering, so the faintest possible patch was 1 gray level (about 0.8% in pixel values, roughly double that in light). Sizes were sent in units of 0.332 mm and converted by the phone's pixel density.
- **Yes/No: the target was present on half the trials**, chosen at random each trial. (This project uses 4 in 5.)
- **Trial order:** a ring in the middle (not a cross), a blank of fixed length plus a random extra, the flash, then for masked types a gap and the mask. In First/Second trials the second flash followed after a pause, with no ring in between. Then the answer buttons.
- Every flash, with or without the target, carried two small crosses, upper left and lower right of the middle, about 15 mm away. Nothing but the target was in the middle.
- Each flash length was rounded up to whole screen refreshes, and 20 ms was added to the length the server sent.

**The adaptive rule in training**

- Three right answers in a row made it one level harder; one wrong answer made it one level easier. Always one level at a time. (Same rule as this project uses; the level tables came from the server.)
- The starting level of every block came from the server. Nothing was carried over inside the app; the server chose the next session from the results sent to it (inferred).
- A block ended after a set number of reversals (the first few ignored), or a maximum number of trials, or after a set number of mistakes in a row at the easiest level, or at once after three right in a row at the hardest level.
- The block's threshold was the plain average of the patch strength at the counted reversals.
- Reaction time was recorded in training but did not affect the level or the score.
- Score: points for every right answer, more at harder levels. Stars (1 to 3) came from how far the level moved during the block. A bonus of 10% of the session's points was given when the previous session was no more than 2 days earlier.

**The vision evaluation**

- **Letter size:** the target E sat in the middle of a square grid of Es (the tutorial picture shows 5 by 5), each of the others the same size and turned at random. So the original measured a crowded letter, which is harder than a single letter. The E was flashed for a set time, then removed before the answer. The level moved one size harder after a set number of right answers in a row and one size easier after each mistake. The result was the average over the counted reversals. Which size the test started from depended on the user's age band.
- **Reaction time:** the E faced only left or right, answered with two buttons, and was flashed for 60 ms. 60 trials, the first 10 with a larger letter as a run-in (50 trials the first time, which also set the contrast). The app reported the average time of the right answers. The "more than half right" pass mark was applied by the server.
- **Contrast:** one block, fixed letter size, four directions, same adaptive rule over a list of contrasts. Result: the geometric mean of the contrast at the counted reversals.
- No time limit on an answer. Feedback was a green or red flash of the background plus a sound. Screen brightness was forced to 80% during trials. The stimulus field was a gray disc on a dark surround, in landscape.
- The answer arrows were four buttons around the ring: up at the top center, down at the bottom center, left at the bottom left, right at the bottom right. Yes and First were at the bottom left, No and Second at the bottom right.
- The server returned the figures shown on the progress screens: an overall score, "comfortable reading" and "smallest font size" in points, contrast sensitivity (index up to 100), reaction time, each as first value, current value and improvement. How the server computed them is not in the package.

**The program around the exercises**

- **Start-up questions:** what the user wants to improve (four choices, any number), whether they wear glasses (none, distance only, reading only, two pairs, bifocals or multifocals), year of birth, and whether they have a medical condition that affects vision. In the app itself the answers changed only one thing: the reminder about glasses shown before each session (reading glasses off, distance glasses on, no multifocals). Age chose the starting point of the first evaluation. Everything else was used by the server.
- **Five levels** in order: speed, sequential, crowding, contrast, consolidation. Each had a number of sessions set by the server. The home screen showed a score against a target score.
- **A session** had up to 8 rounds (blocks). Before each round: the task in one line with a picture. After each: the round's score and 1 to 3 stars. At the end: score, bonus for training on schedule, total.
- **One session a day**, enforced by dates on each session; a softer "wait" notice when the next session was not yet recommended. Help text: at least 3 sessions a week, ideally every other day; same conditions every time; avoid breaks inside a session.
- **Evaluations during the program:** the server decided when a session started with a letter-size, reaction-time or contrast test. Not on a fixed count of sessions.
- **Progress screens:** an overview of five measures (processing speed from the training sessions, comfortable reading size, smallest font size, contrast sensitivity, reaction time), each with first and latest value and percent change; a reading bar from 0 to 120 in five color bands; a history list of sessions by month with minutes and stars. Processing speed and the reading change were shown only after 3 sessions.
- **Maintenance** after the program: 2 sessions a week, 1 a week, 2 a month or 1 a month, chosen by the server, with a "next session by" date.
- **Pace setting:** five steps that changed only the pause before each trial. Only one step of change was allowed between sessions.
- **Pause:** a pause button, and an automatic pause after 30 seconds without an answer.
- Tutorials: two interactive ones (the E test, and the patch yes/no task) and short videos for the others, shown the first time a task appeared.
- Not in the package (server side): how long each pace step was, the target score formula, sessions per level, how often evaluations came, the contrast and size tables, the reading-size formula.

### Proposals from these findings (nothing built yet; each needs Frank's yes)

1. **Replace the "cover" with the original's backward mask:** the neighbors appear after the target instead of a bright patch on top of it. Affects "Patch then cover" and "Neighbors then cover" (which would be renamed), and settles an assumption.
2. **Show the crowd after the target**, as a 3 by 3 grid with an empty middle, not together with it.
3. **Narrow the patch to match:** `gabor.sigmaWavelengths` 1 to 0.71, cut-off at 2 wavelengths. This changes every Gabor exercise slightly, so levels before and after are not like for like.
4. **Yes/No: target on half the trials** instead of 4 in 5.
5. **A ring instead of a cross** before each flash, so nothing sits where the target will be; no ring between the two flashes of a First/Second trial.
6. **Add the missing exercise types:** four neighbors in a cross, and "which flash was stronger".
7. **A short practice the first time an exercise appears** (a few easy trials that do not count), in place of the original's tutorials.
8. **End a block by reversals** with a maximum number of trials, in place of a fixed number of trials.
9. **Evaluation:** offer the crowded-grid letter test and a left/right reaction test beside the present ones. Changing the present tests would break the comparison with Frank's baseline, so these would be added, not swapped.
10. For Stage 4 and 5 (already planned): the five levels, session rounds with one-line task and stars, the one-a-day rule, the start-up questions, the pace setting, the five progress measures and the history list.

Letter exercises in training (Shrinking E, Fading E, Crowded E) are in the brief but were not in this version of the original. They stay unless Frank says otherwise.

### Open questions for Frank

1. Which of the proposals above to build, and in what order.
2. Which wording for the two unclear cards (options given in chat).
3. Which button arrangement he prefers after trying both on the iPad.
4. Whether to redo the baseline evaluation with the chosen button arrangement, so reaction time stays comparable.
5. Still open from before: the Letter E tab in the test bench; the refresh rate on the home screen; the Surface Book model.

### Questions for the research chat

1. The server values are the main gap: for each exercise type, the flash length, the delay between target and mask, the mask length, the neighbor distance in wavelengths, the wavelengths and sizes used, and how they changed over the program.
2. The contrast levels: how many, how spaced (linear or log), and the range.
3. Block end: how many reversals were counted and how many ignored; the maximum trials per block.
4. How many sessions each of the five levels had, and which exercise types belonged to which level.
5. How "processing speed", "comfortable reading size" and "smallest font size" were computed.
6. How often evaluations were repeated.
7. Whether the published studies used the same late-neighbor mask and the same 50% target rate.

### Known issues

- Versions 0.3.1 and 0.3.2 have not been run on the iPad.
- With the buttons around the picture, the hand is near the middle of the screen after an answer and can hide the next flash if it is not moved away in time.
- Reaction time depends on where the buttons are. The baseline was made with the buttons at the bottom center.
- The "cover" in two exercises is known to differ from the original (see the proposals).
- Other known issues are unchanged from the entry below.

## 2027-01-01: Stage 3 built and published (version 0.3.0), waiting for Frank's iPad test

### Current stage and state

Stage 3 (training session) is built and published as version 0.3.0. It has been tried in a desktop browser only. Frank has not yet tested it on the iPad. Stage 4 has not started and waits for Frank's go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 105 pass, 0 fail (`node --test`).

### What was built

- **Training session** (Home > Training session): the checklist, then nine exercises one after another, 210 trials in all, then a summary. Each trial is a cross, a brief flash, an answer, then a tone and a tick or cross.

  | # | Exercise (name in the app) | Config id | Answer | Adapts | Trials |
  | --- | --- | --- | --- | --- | --- |
  | 1 | Shrinking E | `e-size` | Arrow | Size | 20 |
  | 2 | Striped patch: yes or no | `gabor-yesno` | Yes / No | Contrast | 25 |
  | 3 | Striped patch: first or second | `gabor-interval` | First / Second | Contrast | 25 |
  | 4 | Patch between neighbors (lateral masking) | `gabor-flanked` | First / Second | Contrast | 25 |
  | 5 | Fading E | `e-contrast` | Arrow | Contrast | 20 |
  | 6 | Patch in a crowd | `gabor-crowded` | Yes / No | Contrast | 25 |
  | 7 | Patch then cover (backward mask) | `gabor-masked` | First / Second | Contrast | 25 |
  | 8 | Neighbors then cover (flankers and backward mask) | `gabor-flanked-masked` | First / Second | Contrast | 25 |
  | 9 | Crowded E | `e-crowded` | Arrow | Size | 20 |

- **Before each exercise**: a card with instructions and a picture of what to look for, shown at true size and much stronger than in the exercise. The card is also the rest point.
- **Gabor flashes are marked** by four corner marks well outside the stimulus and a quiet click. In first-or-second exercises the two flashes are numbered 1 and 2.
- **Adaptive rule**: the Stage 2 staircase module, run for a fixed number of trials per exercise. From the second session on, an exercise starts a little easier than the level reached the last time it ran with the same settings.
- **Pause and continue**: progress is saved after every finished exercise. After Stop, or if the app is closed, the home screen shows "Continue training session" and the session resumes at the exercise that was interrupted.
- **Short try-out**: five trials per exercise, nothing saved.
- **Test settings** (folded away on the checklist screen): stripe width, stripe direction, patch flash length, cover delay, neighbor distance, crowd size, letter flash length. They stay fixed for a session. Stage 4 will set them automatically.
- **Summary and Results**: after a session, and under Home > Results, a table of the level reached and the number right in each exercise, false alarms for the yes-or-no exercises, time spent, whether every flash ran for the requested number of frames, and the settings used.
- **Storage**: a third IndexedDB store, `sessions`. Each record holds every trial (level, what was shown, answer, time, actual frames per phase), the results per exercise, the plan, the device figures and a copy of the settings used.
- **New files**: `js/logic/session.js`, `js/ui/stimuli.js`, `js/ui/prep.js`, `js/views/train.js`, `js/views/train-text.js`, `tests/session.test.js`. `js/ui/trial.js` now plays any timeline of pictures and offers three sets of answer buttons; the evaluation uses the same code.

Checks run before publishing (desktop browser, 264 ppi preset, 60 Hz):

- A simulated viewer with known limits (3% contrast for patches, logMAR 0.30 for single letters, 0.40 for crowded letters) ran a full session of 210 trials. Levels reported: patches 2.7% to 4.5%, Shrinking E logMAR 0.35, Crowded E 0.39. That is where the rule should settle.
- The pictures actually flashed were captured and looked at: target, collinear neighbors, crowd grid with an empty middle on no-target trials, cover, corner marks and flash numbers.
- Stop after exercise 2, then Continue: the session resumed at exercise 3 and was saved as one session.
- A second session started each exercise from the first session's level plus the carry-over margin (for example Shrinking E 0.35 then 0.45).
- Flash lengths matched the request on every flash in the try-out. In the full simulated run, 4 of 210 trials had a phase one frame long in the desktop preview; two were pauses, two were the 250 ms letter.
- The vision evaluation was run again after the shared trial code changed, and still behaves as before.

### Assumptions added or changed (with the config key)

Only "about 210 trials, about 12 minutes" and the stimulus values are published. Everything below is an assumption.

| Config key | Value | Note |
| --- | --- | --- |
| `training.exercises` | the nine rows above, in that order | Which exercises make a session, how each is answered and how many trials each gets. Includes the four conditions of the 2012 lab study. |
| `training.defaults` | 2 cycles per degree, 0 degrees, target 116 ms, mask gap 150 ms, flankers at 4 wavelengths, crowd of 8, letter 250 ms | The easiest published values. Fixed within a session. |
| `training.letterDurationsMs` | 250, 116, 68, 34 | Letter flash lengths on offer. Not published. |
| `training.fixationMs`, `training.preStimulusBlankMs` | 400, 150 | The blank keeps the cross from hiding a faint target in the same place. |
| `training.intervalGapMs` | 600 | Pause between the two flashes of a first-or-second trial. |
| `training.catchRate` | 0.2 | Share of no-target trials in yes-or-no exercises. |
| `training.falseAlarmCountsAsMistake` | true | Yes to nothing moves the staircase easier. |
| `training.contrast.*` | start 30%, ceiling 100%, steps 0.2 then 0.1 log units | Floor is `gabor.contrastFloor` (published, 1%). |
| `training.letters.*` | start logMAR 0.8, steps 0.1 then 0.05; fading E at logMAR 1.0 from 50% down to 0.5% | |
| `training.carryOver.*` | 0.2 log units of contrast, 0.1 logMAR | How much easier the next session starts. |
| `training.marks.*` | corners 0.6 degrees outside the stimulus, gray level 110 | |
| `training.limitRunTrials` | 5 | Trials in a row at the hardest or easiest level before it is reported as the limit. |
| `training.tryOutTrials` | 5 | |
| `feedback.click*` | 1200 Hz, 25 ms, half volume | The click at each Gabor flash. |

Also assumed, with no config key:

- Within a session only size or contrast adapts. The second thing the brief lists for some exercises (flash length, letter spacing, flanker distance, mask gap) is fixed per session, for Stage 4 to change between sessions.
- The mask is shown after both flashes of a first-or-second trial, so it cannot give the answer away.
- In the Crowded E the four surrounding letters point in random directions.
- Letters are not followed by a mask.

### Open questions for Frank

1. After the iPad test: how long did a full session take, and was it tiring?
2. Could you tell when each flash happened (corner marks and click)? Are the marks distracting?
3. Were any instructions unclear, in particular for "Patch then cover" and "Neighbors then cover"?
4. Yes/No or First/Second: is one of them clearly easier to work with?
5. What does the summary say about flash timing on the iPad?
6. Still open: anything remembered about the original sessions; the Letter E tab; the refresh rate on the home screen; the Surface Book model.

### Questions for the research chat

1. Did the original sessions use yes-or-no answers, two flashes with first-or-second, or both? Which tasks used which?
2. How was a session divided among tasks, and how many trials per task?
3. Was each flash announced by a sound or a visual cue, and was the fixation mark still visible during the flash?
4. How long were letters shown in the letter tasks, and were they masked?
5. In the 2012 study, what exactly was the backward mask (content, contrast, size), and were catch trials used?
6. How was crowding laid out (positions, spacing, contrast of the surrounding patches)?
7. Earlier questions from Stages 1 and 2 are still open.

### Known issues

- Not yet run on the iPad.
- A full session has not been timed with a person. The simulated viewer (which answers in about a tenth of a second) spent 6 minutes 10 seconds on the exercises; a person will take longer, probably 10 to 13 minutes plus reading the cards.
- One session per day is not enforced. That belongs to Stage 4.
- The crowd of patches at 2 cycles per degree is about 8 degrees across (58 mm). It fits the iPad. On a small or low-resolution screen it could be cut off.
- With a crowd size that is not 4 or 8 the crowd is lopsided, because positions are filled in a fixed order.
- Below about 1% contrast is not reachable for patches (published floor). A viewer who is right every time at 1% is reported as "the limit of this exercise".
- The click is a cue only; its timing against the flash is not measured.
- Other known issues are unchanged from the entries below.

### Frank's test results

None yet for Stage 3.

## 2027-01-01: Stage 2 tested on the iPad; sound fix confirmed (version 0.2.1)

### Current stage and state

Frank tested Stage 2 (version 0.2.0) on the iPad on 2027-01-01. Everything worked except that he heard no tones (see his results below). Version 0.2.1 was published with a fix for that, and Frank confirmed the same day that the tones now play in all three tests. Stage 2 is complete and tested. His first evaluation is saved on the iPad as the baseline. Stage 3 has not started and waits for Frank's go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 83 pass, 0 fail (`node --test`).

### What was built

- **Sound on the iPad** (`js/ui/audio.js`): the app now asks the browser for the "playback" kind of sound (`navigator.audioSession.type`), where the browser offers that choice. Without it an iPad treats a web page's sounds like ringtones, and Silent Mode (the bell in Control Center) mutes them even with the volume up. The desktop test browser does not offer this setting, so it could only be confirmed on the iPad, which Frank did.
- The sound engine is also restarted if the iPad paused it while the app was in the background.
- **Test sound button** on the evaluation's checklist screen: plays the high tone, then the low tone, and says whether the browser has started sound.
- The tones are louder, and the low tone is higher in pitch, so a small tablet speaker carries them.

A side effect of the "playback" setting: music playing from another app stops when the tones start.

### Assumptions added or changed (with the config key)

| Config key | Value | Note |
| --- | --- | --- |
| `feedback.volume` | 0.5 (was 0.2) | Louder. |
| `feedback.wrongHz`, `feedback.wrongMs` | 330 Hz for 250 ms (was 196 Hz for 220 ms) | Small tablet speakers are weak below about 300 Hz. |
| `feedback.correctMs` | 120 ms (was 90 ms) | |

### Open questions for Frank

1. Still open: anything remembered about the original evaluation; the Letter E tab; the refresh rate on the home screen; the Surface Book model.

### Questions for the research chat

Unchanged from the Stage 2 entry below.

### Known issues

- The first evaluation (the baseline) was done without tones. The tick and cross were shown, so the results stand.
- Other known issues are unchanged from the Stage 2 entry below.

### Frank's test results

iPad (A16, 11-inch), installed to the Home Screen, version 0.2.0, 2027-01-01:

| Check | Result |
| --- | --- |
| Version number changed to 0.2.0 | Yes |
| Tones heard | No, with the volume on |
| Arrow buttons: size and position | Fine as they are |
| Taps missed or slow | No |
| Screen dimmed or locked during a test | No |
| Time taken | About 5 to 6 minutes |
| Instructions | Clear |

After updating to version 0.2.1, the same day: the tones play in all three tests.

Baseline evaluation, saved on the iPad (started 1:08 PM, done on version 0.2.0, without reading glasses as the checklist asks):

| Measure | Result | Detail |
| --- | --- | --- |
| Smallest readable size | logMAR 0.22 (about 20/33) | 42 letters |
| Reaction time | 616 ms | Middle value of 24 right answers out of 24; letter size logMAR 0.50 |
| Contrast sensitivity | 3.2% contrast (log sensitivity 1.50) | 33 letters |

The reaction-time letter size (logMAR 0.50) is now fixed for every later evaluation on this iPad. These figures are a personal starting point on this screen, not a clinical measurement.

## 2027-01-01: Stage 2 built and published (version 0.2.0), waiting for Frank's iPad test

### Current stage and state

Stage 2 (vision evaluation) is built and published as version 0.2.0. It has been tried in a desktop browser only. Frank has not yet tested it on the iPad. Stage 3 has not started and waits for Frank's go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 83 pass, 0 fail (`node --test`).

### What was built

- **Vision evaluation** (Home > Vision evaluation): a checklist, then three tests with a single tumbling E, both eyes open.
  1. Smallest readable size: a black E that stays until answered and changes size by the adaptive rule.
  2. Reaction time: an easy E after a wait of unpredictable length, 24 times; the result is the middle (median) time of the right answers.
  3. Contrast sensitivity: a large E that stays until answered and fades by the adaptive rule.
- **Answering**: four large arrow buttons at the bottom of the screen (left, center or right; the choice is remembered), or the arrow keys on a keyboard. A high tone and a tick for a right answer, a low tone and a cross for a wrong one.
- **Around the tests**: an instruction card and four unscored warm-up letters before each test; a Stop button (a stopped evaluation is not saved); the screen is kept awake where the browser allows it; a letter shown while the app was in the background is shown again.
- **Results**: the three measures after each evaluation and on a Results screen (Home > Results). The first saved evaluation is the baseline; later ones show the change from it. Any evaluation can be deleted. The "not a clinical eye exam" notice is on both screens.
- **Short demo**: a tick-box on the checklist screen runs the same three tests with very few letters and saves nothing.
- **Adaptive rule as its own module** (`js/logic/staircase.js`), with unit tests, ready to reuse in Stage 3. Scoring and set-up for the evaluation are in `js/logic/evaluation.js`, also unit tested.
- **Storage**: a second IndexedDB store, `evaluations`. Each record holds the three results, every single answer (letter, direction, answer, time), the device figures (pixels per mm, refresh rate) and a copy of the settings used, so a later backup file can carry everything.
- **New files**: `js/logic/staircase.js`, `js/logic/evaluation.js`, `js/ui/audio.js`, `js/ui/trial.js`, `js/views/evaluate.js`, `js/views/results.js`, `tests/staircase.test.js`, `tests/evaluation.test.js`.

Checks run before publishing (desktop browser, calibrated with the 264 ppi preset):

- A simulated viewer answered a full evaluation by reading the letters from the screen's pixels. Its true limits were set to logMAR 0.30 for size and 2% for contrast. The app reported logMAR 0.35 and 2.2%, which is where a 3-down 1-up rule should settle (79% correct). Measured on screen, the letters were the requested size and contrast, including the ones under 1%.
- The evaluation was saved, shown as the baseline, compared correctly with a second record, and deleted.
- Stop, the demo run, all three button positions and a tablet-sized window were tried.

### Assumptions added or changed (with the config key)

None of the original evaluation's details are published beyond "tumbling E tests for size, reaction time and contrast". Everything below is an assumption. Frank did not answer the optional questions about what he remembers of the original, so these stand until he says otherwise.

| Config key | Value | Note |
| --- | --- | --- |
| `adaptive.downAfterCorrect` | 3 | Harder after three right answers in a row, easier after each mistake. Settles near 79% correct. |
| `adaptive.quickDescent` | on | Until the first mistake, harder after every single right answer. Saves letters. |
| `adaptive.bigStepUntilReversals` | 2 | Large steps until the second change of direction, small steps after. |
| `adaptive.stopAfterReversals`, `adaptive.thresholdFromLastReversals` | 8, 6 | A test ends after 8 changes of direction; the result is the mean of the last 6. |
| `adaptive.maxTrials`, `adaptive.floorStopBlockedMoves`, `adaptive.ceilingStopBlockedMoves` | 60, 2, 3 | Safety limits: letter count, and how often the hardest or easiest level may be hit before the test ends there. |
| `trial.fixationMs`, `trial.feedbackMs`, `trial.gapAfterMs` | 500, 300, 250 | Cross before each letter, tick or cross after, short pause. |
| `feedback.*` | 880 Hz for 90 ms, 196 Hz for 220 ms | Plain tones made in the app. |
| `evaluation.practiceTrials` | 4 | Unscored warm-up letters before each test. |
| `evaluation.acuity.*` | start logMAR 0.8, steps 0.1 then 0.05, largest 1.0, 100% contrast | Letter stays until answered; no time pressure. |
| `evaluation.reaction.trials` | 24 | |
| `evaluation.reaction.sizeAboveAcuityLogMar` | 0.3 | Letter twice as big as the smallest readable size, fixed at the baseline and reused in every later evaluation. |
| `evaluation.reaction.foreperiodMs` | 600 to 1400 | Random wait before the letter. |
| `evaluation.reaction.minValidMs`, `timeoutMs`, `minValidTrials` | 150, 3000, 8 | Answers under 150 ms are ignored; no answer in 3 s counts as a miss; at least 8 valid answers for a result. |
| `evaluation.contrast.*` | letter logMAR 1.0, start 50%, steps 0.2 then 0.1 log units, floor 0.5% | Weber contrast, dark letter. |
| `evaluation.demo.*` | 2 warm-ups, 6 timed letters, 3 reversals | Demo only; nothing saved. |

Also assumed, with no config key:

- Answers are given with four arrow buttons (or arrow keys), not by swiping.
- The baseline is the earliest saved evaluation. If it is deleted, the next oldest becomes the baseline.
- No age figure is shown (the brief says not to invent an age formula).

### Open questions for Frank

1. After the iPad test: are the arrow buttons the right size and in a comfortable place? Would swiping be better?
2. Is the whole evaluation a reasonable length (aim: 6 to 8 minutes)?
3. Anything remembered about the original evaluation (one letter or a row, timed or not, what the results screen showed) would replace the assumptions above.
4. Still open from Stage 1: the Letter E tab, the refresh rate shown on the home screen, and the Surface Book model.

### Questions for the research chat

1. Did the original evaluation show one E or a row or block of Es (crowded)? Was each letter shown briefly or until answered?
2. How was reaction time measured and scored in the original or in the published studies (letter size, number of trials, mean or median)?
3. How was contrast sensitivity measured with letters (letter size, step size, stopping rule)?
4. Which staircase did the published studies use for thresholds (rule, step sizes, number of reversals, how the threshold was taken)?
5. Earlier questions from Stage 1 (mask, crowding arrangement, gray steps, dither, E polarity, frequency steps) are still open.

### Known issues

- Not yet run on the iPad. Sound, touch timing and the keep-awake feature can behave differently there.
- Reaction time includes the touchscreen's own delay and about one screen refresh before the letter is visible. It is a trend on one device, not an absolute figure, and should not be compared between the iPad and the Surface.
- On the iPad the size test cannot go below logMAR -0.05 (one pixel per stroke). A result there is reported as "or smaller".
- The contrast test has no fixed viewing time, so it measures an unhurried limit. Below about 1% the letter is drawn with noise dither, whose grain is visible close up.
- A very different brightness or room lighting between evaluations will shift the contrast result. The checklist asks for the same set-up each time but cannot check it.
- If the iPad is muted there are no tones; the tick and cross still show.
- Keeping the screen awake depends on the browser. If it is refused (for example in Low Power Mode) the test still runs.
- The built-in browser pane in the Claude app still cannot register the service worker for the live site, so offline use of each new version is checked another way.

### Frank's test results

None yet for Stage 2.

## 2027-01-01: Stage 1 built and tested on the iPad (version 0.1.0)

### Current stage and state

Stage 1 (display test bench) is built and published as version 0.1.0. Frank tested it on the iPad on 2027-01-01 and the checks he ran all passed (see his results below). The Letter E tab has not been reported on yet. Stage 2 has not started and waits for Frank's go-ahead.

- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- Unit tests: 57 pass, 0 fail (`node --test`).

### What was built

- **Pure logic with unit tests** (`js/logic/`): unit conversion (degrees, mm, pixels, logMAR, Snellen-style), sRGB and linear light, noise dithering that is correct on average in linear light, Gabor math, flanker, crowding and mask layouts, exact pixel coverage for the tumbling E, refresh-rate estimation and whole-frame schedules.
- **One config file** (`js/config.js`) with every value labeled PUBLISHED, ASSUMPTION or BENCH.
- **Home screen**: calibration status, measured refresh rate, installed or not, offline or not, update check, and the "not a clinical eye exam" notice. Version number on every screen.
- **Calibration screen**: bank-card match (drag, slider, one-pixel nudges), presets for 264 ppi and 260 ppi, a 50 mm ruler-check line. Saved in IndexedDB; persistent storage is requested on save.
- **Test bench**, four tabs:
  - Pixels: 1-pixel line patterns beside solid gray (pixel mapping and brightness curve), single gray-level steps, and what the app reads from the screen.
  - Gabor: frequency, orientation, contrast down to 1%, dithering on or off; target alone, two collinear flankers, crowded, and the mask frame.
  - Timing: refresh-rate readout; flash with or without mask; requested versus actual frames per phase, for 1, 5 or 20 flashes.
  - Letter E: every size from the one-pixel floor up to logMAR 1.0 in 0.05 steps, four directions, contrast, crowded; crisp versus anti-aliased side by side with an enlarged pixel view; a strip of the nine smallest sizes in both renderings.
- **Installable shell**: web app manifest, icons, service worker with an offline copy of every file, and an Update button. A new version is downloaded in the background and takes over only when Update is pressed.
- **Helpers, not part of the site**: `tools/dev-server.mjs` (local preview) and `tools/make-icons.mjs` (icon generator), plus `package.json` so Node runs the tests.

Changes from the approved plan:

- The Gabor patch is drawn out to 4 sigma, not 3. At 3 sigma a 60% patch still has 0.7% contrast at its edge.
- Flanker, crowding and mask layouts are shown on the Gabor tab (a Layout control) instead of a separate tab.
- The Pixels tab is an addition: it is the quickest way to see whether the screen is rescaling the picture or bending the brightness curve.

### Assumptions added or changed (with the config key)

| Config key | Value | Note |
| --- | --- | --- |
| `display.backgroundCode` | 188 | Linear mid-gray is level 187.5; 188 (50.3%) keeps the background flat with no dither. |
| `display.dither` | spatial white noise, fixed per stimulus | Picks between the two nearest gray levels so the mean is right in linear light. No per-frame (temporal) dither. |
| `gabor.spatialFrequenciesCpd` | 2, 3, 4, 6, 8 | Range is published; the steps are not. |
| `gabor.orientationsDeg` | 0 = vertical bars, clockwise | Convention only. |
| `gabor.sigmaWavelengths` | 1 | From the brief. |
| `gabor.phaseDeg` | 0 | Cosine phase, bright bar at the center. |
| `gabor.cutoffSigmas` | 4 | See "changes from the plan". |
| `crowding.contrast` | 0.6 | Same as the lateral-masking flankers. |
| `crowding.spacingWavelengths` | 4 | At 3 the patches merge into one grating. |
| `crowding.arrangement` | grid | Four nearest neighbors, then diagonals, then the next ring along the two axes. A draft. |
| `mask.content` | Gabor at the target position, plus flankers in the flanked condition | From the brief; not verified against the 2012 paper. |
| `mask.contrast` | 0.6 | "High contrast" taken as the flanker contrast. |
| `timing.maskMs` | same as target | |
| `optotype.polarity` | dark letter on the mid-gray background | |
| `optotype.contrastDefinition` | Weber | 100% is a black letter. |
| `optotype.crowd.count` | 4 | One letter on each side. |
| `optotype.crowd.gapLetters` | 1 | From the brief: one letter width, edge to edge. |
| `bench.*` | fixation 500 ms, cross arm 0.15 degrees | Test bench only. |

Visual angle uses the small-angle form (1 degree = 6.981 mm at 40 cm), which gives the brief's 8.594 arcminutes per mm.

### Open questions for Frank

- Is the Surface Book 3 the 13.5-inch or the 15-inch model? (Only the 15-inch preset exists.)
- The first commit made by GitHub still shows a personal email address. Left as it is unless Frank asks for it to be rewritten.
- Does the crowded Gabor layout look anything like what the original showed?

### Questions for the research chat

1. **Mask.** What exactly is the backward mask in the 2012 paper (supplementary figure): a Gabor at the target position, the flankers, or something else? What contrast, and is its duration the same as the target's? The build session could not open the paper (the site blocks automated reading).
2. **Crowding.** How were the "4 to 11 flankers of the same orientation" arranged, and at what spacing?
3. **Gray-level step.** The brief says an 8-bit screen steps by roughly 0.8% contrast near mid-gray. On the sRGB curve one level at mid-gray is a 1.18% luminance step (0.59% as Michelson contrast between neighboring levels). Which definition did the 0.8% use? Either way a 1% Gabor peaks below one gray level (0.84 of a level), so it exists on screen only through dithering.
4. **Dither.** Is a fixed spatial noise pattern per stimulus acceptable, or should the noise be redrawn every frame? What did Bach 1997 do?
5. **Letter tests.** In the original evaluation, was the E black on white or on gray? Is Weber contrast the right definition for the fading E?
6. **Spatial frequencies.** Which steps between 2 and 8 cycles per degree?

### Known issues

- On the iPad (iPadOS 27.2) Home Screen install, zoom blocking and offline use are confirmed. Still unconfirmed there: that Low Power Mode halves the frame rate, and that the Home Screen app's storage is separate from Safari's.
- "Actual frames" are inferred from the time between frame callbacks. The browser cannot report when light left the screen.
- On the iPad at 40 cm one pixel is logMAR -0.08, so the smallest size offered is -0.05, and sizes under about 0.3 have strokes under 2.5 pixels.
- Windows display scaling of 150% or 250% on the Surface Book may misalign canvas pixels. Untested.
- On a phone held upright the bank card is wider than the screen; the calibration screen says to turn the device sideways.
- On the developer's own computer (localhost) the offline copy is switched off unless the address ends in `?sw=1`.

### Frank's test results

2027-01-01, iPad (A16) 11-inch, version 0.1.0, installed to the Home Screen:

- **Settings:** True Tone off, Night Shift off, Low Power Mode off, auto-brightness off, brightness a little under half. This iPad has no Display Zoom option.
- **Calibration:** the 264 ppi preset matched a bank card exactly. Saved.
- **Pixels tab:** with glasses on, the 1-pixel horizontal and vertical lines are visible; without glasses the striped squares look plain gray.
- **Gabor tab:** with glasses on, the patch starts to be barely visible at 2% to 3% contrast.
- **Timing tab:** 20 flashes, every line OK.
- **Zoom:** pinch did not zoom.
- **Offline:** the app still opened in Airplane Mode.
- **Glasses:** the "glasses on" results above were with over-the-counter +1.50 reading glasses. That suits a screen check. The evaluation and training are to be done without them.
- **Not reported yet:** the Letter E tab; the refresh rate shown on the home screen.

## 2027-01-01: Stage 0 complete

### Current stage and state

Stage 0 (repository setup) is complete and waiting for Frank's confirmation. Stage 1 has not started; it needs Frank's approval of a plan first.

- Repository: https://github.com/F-Bruno-Logic/near-vision-trainer (public, no license)
- Published site: https://f-bruno-logic.github.io/near-vision-trainer/
- GitHub Pages: deploys from branch `main`, root folder. The placeholder page was confirmed live on 2027-01-01.

### What was built

- GitHub repository `near-vision-trainer` under `F-Bruno-Logic`, created with a README through the GitHub website.
- Local working folder connected to it on branch `main`.
- `BUILD_BRIEF.md` (unchanged copy of the brief), `.nojekyll`, `.gitattributes` (consistent line endings), this file, a placeholder `index.html`, and a fuller `README.md`.
- GitHub Pages switched on.

Environment found on Frank's PC:

- Local session on Windows 11 Pro.
- Git 2.53 installed, with Git's sign-in helper already holding a GitHub sign-in. Pushing works without a new sign-in.
- GitHub command-line tool (`gh`) not installed. Not needed so far: the two website steps were done in the app's browser pane.
- Node 24 installed (needed for `node --test` from Stage 1).

Decisions made with Frank:

- No license file. The README says all rights reserved, not a medical device, no warranty.
- Commits from this folder use GitHub's private no-reply email address (set for this repository only).

### Assumptions added or changed (with the config key)

None yet. The config file arrives in Stage 1.

### Open questions for Frank

- The very first commit ("Initial commit"), which GitHub itself made when creating the README, shows Frank's personal email address in the public history. Leave it, or rewrite that one commit to use the no-reply address?

### Questions for the research chat

None yet.

### Known issues

None.

### Frank's test results

None yet.
