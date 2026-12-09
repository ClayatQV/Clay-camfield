# Note for the handoff chat (from the Practice Coach build session, 2026-12-08)

## The prompt, as sent
> amp desktop app testing cloud: store for context dont worry bout now

## Where it was sent
Mid-turn in the Practice Coach build session (repo `ClayatQV/Clay-camfield`, branch
`claude/new-session-odqpr5`), while the audio chart engine was being built. It was meant for the
handoff chat, not for that session. No action was taken on it; it was only stored.

## Context of that session at the time
- Clay's brief in force: charts must be built from the original recording, very accurate,
  cross-checked against published charts and other versions, using the open-source chord model;
  Chordify rejected; "first start with the audio integration with the charts."
- What was shipped that day: the app listens to the record in the browser (BTC chord model in ONNX,
  essentia.js beats, JavaScript spectrogram matching librosa), writes key, tempo, bars, sections
  and chart text, verified against the model authors' Python pipeline and a synthesised song with a
  known chart; live at https://ai-guitar-coach-pi.vercel.app/ on every Gig song page.
- Next in that project: the cross-check step (published charts and other versions, voicings and
  colour, section names from lyrics), then the chart UI pass after Clay's feedback or interview.

## What the note itself refers to
Unknown to the build session: "amp", "desktop app", "testing", "cloud" were not expanded. Clay
asked for it to be kept for context only ("dont worry bout now").
