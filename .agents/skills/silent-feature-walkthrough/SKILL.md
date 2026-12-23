---
name: silent-feature-walkthrough
description: Create a silent, visual walkthrough of an app feature. Use when the user asks to see how a feature works in a video, requests a feature demo or screen recording without narration, or explicitly asks for a walkthrough with no voice.
---

# Silent feature walkthrough

Record the actual feature operating in a demo or local environment. Deliver a playable video with no audio stream. Make the actions and their results easy to follow through a visible cursor, deliberate pauses, and short on-screen labels when useful.

## Workflow

1. Identify the feature's normal entry point, relevant user-facing states, and successful outcome. Explore with the app in the viewer's language. Use the project's browser-profile instructions for browser-use tasks and an isolated Playwright context for the local recording.
2. Prepare disposable demo data and verify the feature works. Use local email capture or authentication fixtures for verification codes. Avoid real accounts, credentials, notifications, and customer data in the recording. Keep temporary fixtures out of tracked files.
3. Plan short takes around the actual actions. Assign explicit times in seconds to each action, allow enough room for typing and loading, and pause on each important result. Record a successful end-to-end path for each requested flow.
4. Use the existing [app-howto-videos recorder](../app-howto-videos/scripts/record.mjs) with a handwritten `takes.json`. Read its [recording reference](../app-howto-videos/references/recording.md) for action types, hooks, and troubleshooting. Use `settings.hooks` to prepare each take off camera. Skip narration, voice generation, transcription, and phrase-based planning.
5. Edit the takes into one video with the actual UI at a readable scale. Add brief captions or chapter cards only when they help explain a state change. Use FFmpeg or the editing method in the [editing reference](../app-howto-videos/references/editing.md). Export H.264 MP4 with `-an` and a compatible pixel format (`yuv420p`).
6. Inspect the contact sheets and frames across each take. Verify all recorded steps succeeded, the important controls are legible, the final result is visible, and the final video has no audio stream. Share the local video path and disclose any simulated states or unverified behavior.

## Timed take example

Write the recorder's native format directly, with `at` relative to the beginning of each take and `len` long enough to show the completed state.

```json
{
  "settings": {"viewport": [1440, 900], "scale": 1},
  "takes": {
    "feature": {
      "url": "http://localhost:3002/hu",
      "len": 10,
      "waitFor": "role=button[name=\"Send code\"]",
      "steps": [
        {"at": 1, "do": "hover", "sel": "role=button[name=\"Send code\"]"},
        {"at": 2.5, "do": "click", "sel": "role=button[name=\"Send code\"]"},
        {"at": 5, "do": "wait", "sel": "input[autocomplete=one-time-code]", "timeout": 10000}
      ]
    }
  }
}
```

Run `node ../app-howto-videos/scripts/record.mjs /path/to/takes.json --out /path/to/takes` from this skill directory. Set `PLAYWRIGHT_DIR` when Playwright is installed in another project. Use actual selectors from the app. A successful process exit by itself is insufficient, so inspect the visual output and the resulting state.
