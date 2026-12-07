---
name: app-howto-videos
description: Make narrated how-to or walkthrough videos of a web app (voice-over, screen recording, cursor, zooms on the thing being clicked). Use whenever someone asks for a tutorial video, explainer, product tour, onboarding or help-center video, a "show how to do X in the app" clip, or a screen recording of a web app, even if they only say "record the screen" or mention QuickTime or a screen recorder. The page is captured through Playwright, so it needs no screen recording permission and works headless.
---

# Narrated how-to videos of a web app

The video is built from three things: a voice track, screen takes that are timed to that voice, and an edit that puts them together. The order matters. The voice is made first, because every click in the recording is scheduled to the moment its words are spoken. Recording first and narrating later gives a video where the voice chases the cursor.

The screen is never recorded with QuickTime or another screen recorder. `scripts/record.mjs` drives a Chromium page with Playwright and saves the frames Chrome itself hands over. That needs no macOS permission, shows nothing of the real desktop, and a take can be repeated exactly.

## The steps

1. **Explore the app.** Open it with Playwright (or a browser tool) and walk through what the video has to show. Write down the exact labels on screen and a selector for each thing that gets clicked. Use the app in the language the viewers will see. Use a demo or staging environment with made-up people, never real customer data.
2. **Write the narration.** One short chapter per task. See "Writing the narration" below.
3. **Make the voice.** One audio file per chapter, joined into one `voice.wav`. See `references/voice-and-timing.md`.
4. **Get word timings.** Transcribe `voice.wav` into a list of words with start and end times (same reference).
5. **Plan the takes.** Write `clips.json`: for each take the page it starts on and a list of steps, each tied to a phrase of the narration. `scripts/plan.py` turns it into `takes.json` with a time for every step.
6. **Record.** `node scripts/record.mjs takes.json`. One mp4 per take, plus a `marks.json` with the time and on-page box of every element that was touched. See `references/recording.md` for logins, test data and the things that go wrong.
7. **Rough cut.** `python3 scripts/rough_cut.py takes.json voice.wav` lays the takes under the voice. Check here that each click matches its word. Fix timing with `lead` or `extra` on single steps, then plan and record that take again.
8. **Edit.** Zooms, labels, chapter cards, intro and recap. See `references/editing.md`. If the rough cut is good enough for the purpose, it can be the deliverable.
9. **Check and report.** Look at frames from the finished file, check the audio level, and say plainly what was and was not checked.

`example/` has a tiny demo page, a narration and a `clips.json`. Running steps 3 to 7 on it takes two minutes and proves the setup works before touching the real app:

```bash
cd example
say -o voice.aiff -f narration.txt && ffmpeg -y -i voice.aiff -ar 44100 -ac 1 voice.wav   # macOS draft voice
npx --yes hyperframes transcribe voice.wav                                               # writes transcript.json
python3 ../scripts/plan.py clips.json transcript.json --voice voice.wav
node ../scripts/record.mjs takes.json
python3 ../scripts/rough_cut.py takes.json voice.wav -o rough.mp4
```

Needs: Node 18+, Python 3, `ffmpeg`, and Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`, or set `PLAYWRIGHT_DIR` to a project that already has it).

## Writing the narration

- Speak to one person who has the app open and wants to get something done. Say what to click using the exact words on the button.
- One action per phrase. "Open Prepare, and click Documents" gives two cues to time two clicks to. A long sentence with one verb gives the recording nothing to hold on to.
- Start each chapter with a spoken title ("One. Logging in."). The chapter can then be cut out as a video of its own, and a title card has a moment to sit on.
- Around 150 words is a minute. A single task is usually 20 to 40 seconds.
- Keep product names and labels spelled the way the voice should say them. Check the transcript afterwards for words the voice got wrong.
- Keep the text generic if the video should be reused: no client names, no dates, no real people.

## The clips file

```json
{
  "settings": { "viewport": [1600, 900], "scale": 2 },
  "takes": {
    "login": {
      "url": "http://localhost:3000/login",
      "waitFor": "input[type=email]",
      "from": "One. Logging in",
      "steps": [
        ["Type in your email", "type", "input[type=email]", { "text": "alex@example.com" }],
        ["then click Send", "click", "role=button[name=\"Send code\"]", { "zoom": true }],
        ["A welcome message", "hover", "h1", {}]
      ]
    }
  }
}
```

- A step is `[phrase, action, selector, options]`. Copy the phrase from the transcript as it was transcribed, three or four words. Steps are matched in order, so a phrase that occurs twice resolves to the next occurrence.
- Actions: `hover` (point at something while it is mentioned), `click`, `type` (`text`, optional `delay` per key in ms, `clear` to replace what is there), `key` (`key: "Enter"`), `scroll` (`dy`), `goto` (`url`), `wait`.
- Selectors are Playwright selectors: CSS, `text=Send code`, `role=button[name="Save"]`. The first visible match is used.
- `zoom: true` marks the steps the edit should zoom in on. Use it for the few things that are small or easy to miss, two or three per chapter. A video that zooms on everything is tiring.
- Each action lands `lead` seconds before its phrase (default 0.9) so the viewer sees it happen as it is said. Set `lead` or `extra` on a step to move just that one.
- A take is one continuous recording from one starting page. Start a new take when the chapter changes or when the state needs resetting. Short takes mean one scene can be redone without the rest.

## Things that decide whether it looks good

- **Hover before you click.** Pointing at a thing while the voice introduces it, then clicking when the voice says "click", reads much better than a cursor that jumps and clicks at once.
- **Leave the page still while it is explained.** If the voice describes a list for five seconds, the cursor rests on the list for five seconds.
- **Every take starts from a known state.** Reset the data a take changes (notes, form entries) before recording it again, or the second recording shows the leftovers of the first.
- **Nothing real leaves the machine.** Block real emails, downloads and external links in `settings.block`, and use made-up accounts.
- **Look before you report.** Open each take's `sheet.jpg`. A take can "succeed" while showing a login page, a cookie banner or an error toast.
