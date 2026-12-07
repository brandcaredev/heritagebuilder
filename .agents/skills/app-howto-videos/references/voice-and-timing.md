# Voice and timing

## Making the voice

Any text-to-speech that gives an audio file works. Ask the user which voice or service they want and which key to use. Do not pick a paid service on your own. For a draft, macOS `say` is free and good enough to time the recording against.

- Generate one file per chapter, not one per sentence and not one for the whole film. A chapter in one go sounds natural, and a changed line means redoing one chapter.
- Keep the same voice, model and speed for every part. A speed around 1.1 keeps a how-to moving.
- Listen to each part, or at least read its transcript. Text-to-speech sometimes skips a word, repeats one, or says a label wrong. Regenerate the part if it did.
- Join the parts into one `voice.wav` with about a second of silence between chapters:

```bash
# list.txt has: file 'p1.wav' / file 'gap.wav' / file 'p2.wav' ...
ffmpeg -y -f lavfi -i anullsrc=r=44100:cl=mono -t 1 gap.wav
for f in p*.mp3; do ffmpeg -y -i "$f" -ar 44100 -ac 1 "${f%.mp3}.wav"; done
ffmpeg -y -f concat -safe 0 -i list.txt -c:a pcm_s16le voice.wav
```

- Check the level: `ffmpeg -i voice.wav -af volumedetect -f null -` should show a mean volume around -16 dB. Much lower is too quiet next to other videos.

## Word timings

The plan needs the start time of every spoken word. Either of these gives it:

```bash
npx --yes hyperframes transcribe voice.wav                       # local, writes transcript.json next to the file
whisper voice.wav --word_timestamps True --output_format json    # OpenAI Whisper
```

`plan.py` reads both formats. Read the transcript once. It shows what the voice really said, and the phrases in `clips.json` have to match it, not the script. Numbers are the usual trap: the script says "six" and the transcript says "6".

## Planning

```bash
python3 scripts/plan.py clips.json transcript.json --voice voice.wav
```

It prints every take with its start, its length and the time of each step, and writes `takes.json`. It stops with a list if a phrase is not found.

- A take starts 0.6 s before its `from` phrase and runs until the next take's `from`, or until its own `until` phrase.
- A step lands `lead` seconds before its phrase. The default 0.9 covers the cursor travelling to the element. Use a smaller lead for a click that should hit exactly on the word, a bigger one when a page has to load before the voice talks about it.
- Typing takes time: characters x `delay`. Forty characters at 45 ms is 1.8 s. Leave that much narration before the next step.
- After any change to the voice, run the transcription and the plan again and record the takes whose times moved. The recordings are only valid for the voice they were timed to.

## Changing one line later

Regenerate that chapter's audio, rebuild `voice.wav`, transcribe, plan, and compare the new `takes.json` with the old one. Takes in other chapters keep their length and their step times relative to their own start, so they do not need recording again. Only their position in the film moves.
