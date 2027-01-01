# Near Vision Trainer: build brief

Written 2027-01-01 for Claude Code. The owner is Frank. "Near Vision Trainer" is a working name.

## 1. What this is

A personal, standalone web app that recreates, as closely as published sources allow, the training program of GlassesOff, a discontinued perceptual-learning app for near vision. Frank used the original and wants the same daily routine back.

Read this whole brief before writing code. Start with Stage 0, which creates the repository. Build one stage at a time (section 9) and stop after each stage so Frank can test on his iPad.

Every value marked ASSUMPTION is a stand-in for something the original never published. Keep all such values in one config file, labelled, so they can be tuned later. Do not invent further details silently: if something needed is missing here, ask Frank or add a labelled assumption and tell him.

## 2. Hard constraints

- Static site only: HTML, CSS and JavaScript ES modules. No build step, no framework, no backend, no accounts, no analytics, no network calls at runtime, no CDN dependencies.
- Hosted on GitHub Pages from this public repository. The site is served from a sub-path (`https://<user>.github.io/<repo>/`), so use relative URLs everywhere, including the service worker scope and manifest. Add a `.nojekyll` file.
- Installable to the iPad Home Screen and usable offline (web app manifest, service worker, icons).
- All data stays on the device (IndexedDB). Request persistent storage where the browser offers it. Provide export and import of a JSON backup file.
- This repository is the only one in scope. The owner's GitHub account holds other, unrelated projects. Never read from, write to, rename, delete or change the settings of any other repository, and never change account-level settings.
- Do not use the name, logo, artwork, sounds or wording of GlassesOff. No medical or vision-improvement claims in the interface. Say in the app that its tests show a personal trend and are not a clinical eye exam.
- Pure logic (staircases, scheduling, unit conversion, scoring) lives in modules with no DOM access and has unit tests runnable with `node --test`.

## 3. Devices

| Device | Role | Screen |
| --- | --- | --- |
| iPad (A16), 11-inch, iPadOS 27.2, Safari | Primary | 2360 x 1640, 264 ppi, 60 Hz expected |
| Surface Book 3, Windows 11 Pro | Backup | 3240 x 2160 at 260 ppi if it is the 15-inch model; 60 Hz expected |
| Android phone | Backup | Unknown |

Design for the iPad first, touch first, portrait and landscape. Each device keeps its own history; there is no sync.

## 4. Display rules

These matter more than anything else in the app.

- **Units.** Specify every stimulus in degrees of visual angle at a 40 cm viewing distance. Convert to device pixels through a calibration value (pixels per millimetre).
- **Calibration.** A one-time screen: the user matches an on-screen rectangle to a bank card (85.60 mm wide). Offer presets for 264 ppi (iPad) and 260 ppi (Surface Book 3, 15-inch). Store the result.
- **Device pixels.** Size every canvas at CSS size times `devicePixelRatio` and draw in device pixels. Disable page zoom and scrolling during trials.
- **Refresh rate.** Measure it at start-up with `requestAnimationFrame`. Schedule all stimulus timing in whole frames, never with timers. Log requested and actual frame counts per trial.
- **Linear light.** Assume an sRGB display. Compute all contrast and all anti-aliasing in linear luminance, then encode to sRGB. Background is mid-grey in linear terms.
- **Low contrast.** An 8-bit screen steps by roughly 0.8% contrast near mid-grey. Use noise dithering so contrasts near the 1% floor are rendered correctly on average.
- **Pre-render.** Build each stimulus into an offscreen buffer before its trial and blit it on the frame it is due.
- **Session checklist.** Before each session show: hold at 40 cm (suggest a 40 cm string or ruler), dim room, no reading glasses (distance glasses stay on), True Tone and Night Shift off, auto-brightness off, brightness at a fixed level the user picks once.
- **Keep the screen awake** during a session if the Screen Wake Lock API is available.
- **Audio.** Feedback sounds use Web Audio and must be unlocked by a tap before the first trial.

## 5. Stimuli

**Gabor patch.** Luminance = L0 x [1 + c x cos(2*pi*f*x' + phase) x exp(-(x^2 + y^2) / (2*sigma^2))], with c the Michelson contrast.

| Parameter | Value | Status |
| --- | --- | --- |
| Spatial frequency | 2 to 8 cycles per degree | Published (2016) |
| Orientation | 0, 45, 90, 135 degrees | Published (2016) |
| Envelope sigma | Equal to one wavelength | ASSUMPTION, common in this literature |
| Contrast floor | 1% | Published (2016) |
| Flankers | Two, collinear with the target, 60% contrast | Published (2016) |
| Flanker distance | 2, 3 or 4 wavelengths | 2012 lab values; the app's own are unpublished |
| Crowding | 4 to 11 flankers of the same orientation | Published (2016) |
| Target and mask duration | 34, 68 or 116 ms (2, 4 or 7 frames at 60 Hz) | Published (2016) |
| Gap before mask | 68, 83, 116 or 150 ms (4, 5, 7 or 9 frames at 60 Hz) | Published (2016) |
| Mask content | High-contrast Gabor at the target position, with the flankers when present | ASSUMPTION; check the 2012 paper's supplementary figure |

**Tumbling E.** Standard 5 x 5 grid letter, four directions. Size is set by stroke width: logMAR = log10(stroke in arcminutes). At 40 cm, stroke in mm x 8.594 = arcminutes.

- Draw with anti-aliased edges: each pixel's linear luminance follows the fraction of the pixel the ideal letter covers (supersample or compute coverage exactly). Do not use the canvas's built-in smoothing for this.
- Size steps of 0.05 logMAR. Never draw a stroke narrower than one device pixel.
- Variants: single high-contrast E; E surrounded by other Es (crowded; spacing is an ASSUMPTION, start at one letter width); single E at reducing contrast.

## 6. Exercises

Each trial: fixation mark, brief stimulus, response by tapping, then sound and visual feedback.

| Exercise | Response | Adapts |
| --- | --- | --- |
| Tumbling E, shrinking and shorter | Tap direction | Size, duration |
| Crowded E | Tap direction | Size, spacing |
| Fading E | Tap direction | Contrast |
| Gabor detection | Yes or No | Contrast |
| Two-interval detection: two flashes, one holds the target | First or Second | Contrast |
| Flanked Gabor (lateral masking) | Yes or No, or two-interval | Contrast, flanker distance |
| Crowded Gabor | Yes or No, or two-interval | Contrast |
| Backward masking, with and without flankers | Yes or No, or two-interval | Contrast, gap before mask |

The 2012 lab study ran four conditions per session: target alone, target with flankers, target with backward mask, flankers with backward mask. Yes/No tasks need target-absent catch trials.

The original also had game-style tasks (a shooter, a letter hidden in a pattern). No details survive. Leave them out unless Frank describes them.

**Adaptive rule.** ASSUMPTION: 3-down, 1-up staircase per condition, contrast and size stepped in log units, larger steps until the first few reversals and smaller after. Threshold is the mean of the later reversals. The original said difficulty rose until mistakes began and then stayed near that level.

## 7. Program logic

| Element | Rule | Status |
| --- | --- | --- |
| Initial evaluation | Tumbling-E tests giving three baseline measures: smallest readable size, reaction time, contrast sensitivity | Published in outline; test details are ASSUMPTIONS |
| Session | About 210 trials, about 12 minutes | Published (2016) |
| Frequency | One session per calendar day at most; three per week recommended; daily allowed | Published (FAQ) |
| Basic program | At least 25 sessions, ending at a performance plateau; 25 to 65 in the study, over 2 to 4 months | Published (2016) |
| Between sessions | Orientation changes every 2 sessions; spatial frequency advances after a contrast-threshold criterion; one parameter changes at a time, based on the previous session | Published (2016); the criterion value is an ASSUMPTION |
| Target score | A personal score accumulates on the main screen and the program ends when it is reached | Existence published; formula is an ASSUMPTION |
| Stages | Five stages | ASSUMPTION from one unverified user review |
| Progress evaluations | Repeat the evaluation when progress warrants, roughly every 2 to 3 weeks, and compare with baseline | Published in outline |
| Maintenance | After completion, about two short sessions per month | Published (FAQ) |

Provide a hidden testing switch to bypass the one-per-day rule.

## 8. Progress screen

- History of sessions and evaluations with simple charts.
- The three measures against baseline: smallest readable size (logMAR and Snellen-style), reaction time, contrast sensitivity.
- Target-score progress and current stage.
- The original showed a "vision age". Do not invent an age formula. Show change from baseline instead unless Frank supplies a sourced age curve.
- Reminders: no push server. Offer a downloadable calendar file for the chosen session days, and verify it opens on iPad.
- Backup export and import.

## 9. Stages

Stop after each stage. Report what was built, what the tests show, and what Frank should check on the iPad.

### Stage 0: repository setup

The repository does not exist yet. Create it before anything else, then report and stop.

1. **Check your environment and tell Frank what you found.** Is this a local session on his Windows PC or a cloud session? Is `git` installed (`git --version`)? Is the GitHub CLI installed and signed in? Can you use the app's browser pane, where Frank is signed in to GitHub?
2. **Confirm the details with Frank.** Name `near-vision-trainer` unless he gives another, under his personal account, public, created with a README, no license file unless he asks for one.
3. **Check the name is free.** If a repository with that name already exists on his account, stop and ask. Never reuse, overwrite or delete an existing repository.
4. **Create the repository.** Use the GitHub CLI if it is signed in; otherwise use the GitHub website in the browser pane. Tell Frank before you create it.
5. **Connect the working folder.** Initialise git if needed, use `main` as the default branch, add this brief, a first `STATUS.md` and `.nojekyll`, then commit and push. The first push may open a GitHub sign-in window, so tell Frank to expect it.
6. **Switch on GitHub Pages.** Add a placeholder `index.html`, then set Pages to deploy from branch `main`, root folder (repository Settings, Pages). Tell Frank before changing the setting. Publishing can take a few minutes. Confirm the placeholder loads at the published address, and record the address in `STATUS.md` and the README.
7. **Keep access narrow.** If GitHub asks which repositories the Claude app may access, choose only this one.

If a step cannot be done from your session, for example because Git is not installed or you cannot operate the GitHub website, stop and give Frank the exact steps to do it himself. Do not install software or create accounts without asking.

### Stages 1 to 5

1. **Display test bench.** Calibration screen, refresh-rate readout, and a test page showing: Gabors with selectable frequency, orientation and contrast (including near 1%); flash timing with requested versus actual frames; the tumbling E at whole-pixel and in-between sizes, crisp versus anti-aliased side by side; flanker and mask layouts. Plus the installable shell, offline support and GitHub Pages publishing.
2. **Vision evaluation.** The three baseline tests and their results screen.
3. **Training session.** All exercises, the staircase, feedback, and a full session of about 210 trials.
4. **Program logic.** Scheduling, between-session changes, target score, stages, progress evaluations, maintenance.
5. **Progress and upkeep.** Progress screen, backup, reminders, polish.

Status log: keep a `STATUS.md` file in the repository root and update it at the end of every stage and whenever something notable changes. It is how Frank and a separate research chat follow the build without re-reading the code. Keep these headings: current stage and state; what was built; assumptions added or changed (with the config key); open questions for Frank; questions for the research chat; known issues; Frank's test results as he reports them. Newest entries first, dated.

Publishing: the site updates when changes reach the default branch. If you cannot push there directly, open a pull request and tell Frank to merge it. Stage 0 switches on GitHub Pages. At the end of every later stage, give Frank the address to open on the iPad and confirm the new version is live there.

## 10. Sources

- Polat et al. 2012, Scientific Reports: https://pmc.ncbi.nlm.nih.gov/articles/PMC3284862
- Yehezkel et al. 2016, Scientific Reports: https://pmc.ncbi.nlm.nih.gov/articles/PMC4848560
- GlassesOff FAQ (stored copy): http://www.glassesoff.com/the-product/faq/
- Digital Trends hands-on: https://www.digitaltrends.com/mobile/glassesoff-iphone-app-eyes-on/
- Pixelated letter charts and anti-aliasing: https://core.ac.uk/download/85125579.pdf
- Bach 1997, anti-aliasing and dithering in the Freiburg Visual Acuity Test: https://pubmed.ncbi.nlm.nih.gov/9304755/
- Full research doc: https://claude.ai/artifact/GDETQwV5GBQsL1HvNiMaDB (private to Frank)
