# Status log

Newest entries first. See `BUILD_BRIEF.md` for the full specification.

## 2027-01-01: Stage 0 complete

### Current stage and state

Stage 0 (repository setup) is complete and waiting for Frank's confirmation. Stage 1 has not started; it needs Frank's approval of a plan first.

- Repository: https://github.com/F-Bruno-Logic/near-vision-trainer (public, no licence)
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

- No licence file. The README says all rights reserved, not a medical device, no warranty.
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
