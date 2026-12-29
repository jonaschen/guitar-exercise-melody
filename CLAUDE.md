# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

A planned web app that generates guitar exercises (choose genre, level, and practice goals; see the notation; play along). **No application code exists yet**, so there are no build, lint, or test commands. EN-01 in the backlog adds them; update this file when it lands.

- `docs/design.md`: architecture, data model, generation pipeline, playback design, verified AlphaTab behaviour, test strategy.
- `docs/backlog.md`: the only source for stories, acceptance criteria, sprint plan, and Definition of Done. Update story status here.
- `docs/cloud-handoff.md`: working rules, cloud environment limits, and tested package versions. Read it before starting a story in a cloud session.
- `數拍練習.md`: a guide to self-training rhythmic counting. It is the source for the app's metronome modes, swing ratios, and counting labels.

All documents are in Traditional Chinese (Taiwan usage).

Git escapes the Chinese filename in its output by default; use `git -c core.quotepath=false <command>` to see it readably.

## How to work on the app

- **Scrum:** work on one story at a time from the current sprint, on its own branch (`feat/us-07-loop`). The user is Product Owner and accepts stories at the sprint review.
- **TDD:** turn each acceptance criterion into a failing test before writing the code for it, then refactor.
- **SOLID:** dependencies point inward: `ui` and `adapters` → `application` → `generation` / `practice` → `domain`. Only `adapters/alphatab` may import AlphaTab. New genres and metronome modes are added as a new `GenreProfile` or `ClickStrategy`, without changing the pipeline.
- **Easy to get wrong:**
  - Time is integer ticks (quarter note = 960) and pitch is the sounding MIDI number, an octave below written guitar notation.
  - Chord shapes in the docs run from string 6 to string 1 (`320003`); AlphaTex `\chord` runs from string 1 to string 6.
  - If every metronome event is removed from the MIDI, AlphaTab silently adds a full click track back. Set the metronome volume to 0 instead.
  - AlphaTab's docs differ from its real behaviour in places. Check section 7.1 of the design before relying on either.

## How the counting guide (`數拍練習.md`) fits together

It addresses instrumentalists, singers, percussionists, and dancers, not only guitarists. Seven numbered sections (`## 一、` to `## 七、`) build from theory to practice, and later ones reuse numbers and terms from earlier ones. Lines are whole paragraphs, so search by phrase and check these links when changing a value:

- **Section 三's five-stage metronome fade-out** (dense subdivision → every beat → 2 and 4 → one click per bar/displaced → gap/random mute) is the backbone of the 12-week plan and the 25-minute daily routine in section 六.
- **Section 四's techniques** (swing ratio, odd-meter grouping, LCM polyrhythm grids, metric modulation) are scheduled in weeks 7–12 of section 六, with specific tempos repeated there (e.g. 120 → 180/160/80 BPM).
- **The ~100 ms lower limit for subdivisions** appears in the tempo table (一) and the swing discussion (四).
- **Syllable rates and the vowel-onset (P-center) advice** from section 二 reappear in the troubleshooting table (五) and the week 1–3 goals (六).
- **Timing sign convention:** early = negative, late = positive (七). Section 五 notes that some papers use the opposite.
- **Counting units:** musicians count a 4-beat bar, dancers an 8-count spanning two 4/4 bars. The guide keeps these distinct throughout.

## Computed tables in the guide

These tables follow formulas, so recalculate the whole row when editing one:

- Tempo grid (一): `60000 ÷ BPM ÷ subdivisions per beat`
- Syllables per second (二): `BPM ÷ 60 × subdivisions per beat`
- Swing (四): short = `beat ÷ (SR + 1)`, long = `beat × SR ÷ (SR + 1)`. The SR values are labelled illustrative, not the study's regression, so they intentionally differ from the measured "2:1 near 200 BPM".
- Polyrhythm (四): positions are 1-indexed on an LCM grid; layer N lands every `LCM ÷ N` cells
- Tolerance (七): `beat length × percentage`

## Editing conventions in the guide

- Research claims are deliberately hedged: sample sizes, preprint status, second-hand citations, and what a study did not test are stated inline. Keep those qualifiers when condensing or rewording.
- The guide states that no universal millisecond pass mark exists. Peer-reviewed figures and commercial tools' scoring scales are kept separate (七).
- Sources are named inline only; there is no bibliography or link list, so claims cannot be traced further from within the repo.
- App prices and platform requirements carry the date they were checked (mostly 2026 年 7 月). Update the date along with the value.
- Technical terms are given in Chinese with the English in parentheses on introduction, e.g. `複節奏（Polyrhythm）`.
- Many sentences have a stray space before the closing punctuation (` 。`). It is an artifact, not a convention to copy.
