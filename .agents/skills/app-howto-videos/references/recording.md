# Recording the takes

`node scripts/record.mjs takes.json [take ...] [--out DIR] [--dry] [--headed]`

- With no take names it records all of them. Name one or more to redo just those.
- `--dry` ignores the planned times and spaces the steps 1.5 s apart. Use it to test selectors before the voice exists.
- `--headed` shows the browser window, which helps when a selector will not match.
- Output, in `takes/` next to `takes.json`: `<take>.mp4`, `<take>.marks.json`, `<take>.sheet.jpg` (six frames on one image).
- The script exits with an error if any step failed, and prints which.

## How it works

The script opens a headless Chromium page at 1600x900 with a device scale of 2 and asks Chrome for a screencast of that page (`Page.startScreencast` over the DevTools protocol). Chrome sends a jpg each time the page changes. The script saves every frame with its timestamp and acknowledges it, then builds the video with ffmpeg, showing each frame until the next one arrived. The result is a 3200x1800, 30 fps mp4, sharp enough to zoom into.

A headless page has no mouse pointer, so the script draws one: a small circle that follows the mouse events and shrinks on click, with a ripple.

Two details that are easy to get wrong when writing this from scratch:

- Chromium has to be launched with `--force-device-scale-factor=2` as well as `deviceScaleFactor: 2` on the context. Without the launch flag the frames come out at 1600x900.
- Every `Page.screencastFrame` has to be answered with `Page.screencastFrameAck`, or Chrome stops sending frames after the first few.

## Settings

All optional, under `"settings"` in `clips.json` (plan.py copies them into `takes.json`).

| Key | What it does |
| --- | --- |
| `viewport` | Page size in CSS pixels, default `[1600, 900]`. |
| `scale` | Device scale, default 2. |
| `storageState` | Path to a Playwright storage state file, to start already logged in. A take can set its own. |
| `hooks` | Path to a JS module with `export async function prepare({ page, context, take, name })`. Runs after the take's `url` is opened and before the camera starts. |
| `block` | URL globs to abort, such as `**/api/send-email`, `**/download/**`, `https://zoom.us/**`. |
| `hide` | CSS selectors to hide, such as dev-tool buttons, chat widgets and cookie banners. |
| `locale` | Browser locale, such as `en-GB`. |

A take can also have `waitFor`, a selector that must be visible before the camera starts.

## Logging in and resetting data

Put it in a hooks file so it happens off camera:

```js
// hooks.mjs
import { execFileSync } from "node:child_process";

export async function prepare({ page, name }) {
  if (name === "notes") execFileSync("psql", [process.env.DEMO_DB, "-c", "delete from notes where author = 'alex'"]);
  if (name !== "login") {            // every take except the login one starts signed in
    await page.goto("http://localhost:3000/login");
    await page.fill("input[type=email]", "alex@example.com");
    await page.fill("input[type=password]", process.env.DEMO_PASSWORD);
    await page.click("role=button[name=\"Log in\"]");
    await page.waitForURL("**/home");
    await page.goto("http://localhost:3000/documents");
  }
}
```

Keep passwords in environment variables or the project's own test fixtures, not in the clips file.

For a login that sends a code by email, block the request that sends the email and get a valid code another way (the auth system's admin API on a local or staging stack, or a fixed test code). Type that code as a normal `type` step.

## When something goes wrong

- **"nothing visible matches …"**: the selector is wrong, or the element is in a closed menu or a hidden tab panel. Run with `--headed --dry`, and add `:visible` to the selector if several copies exist.
- **"started N s late"**: the step before it took longer than the gap to this one (slow page load, long typing). Give it more room by moving the cue to a later phrase, lower the typing `delay`, or change the narration so there is time.
- **The take shows the wrong page**: look at `sheet.jpg`. Usually the session expired, a banner covers the page, or `waitFor` is missing and the camera started before the page loaded.
- **A click opened a new tab**: extra tabs are closed automatically so the recorded page stays in place. Block the target URL in `settings.block` if it should not load at all.
- **Typed text is missing**: the field did not get focus. Click a more specific element (the input itself, not its wrapper).
- **Leftovers from an earlier run**: reset that data in `prepare`.

## What marks.json is for

```json
{ "at": 2.07, "name": "#send", "do": "click", "zoom": true, "box": [520, 306, 121, 42] }
```

`at` is when the step really happened in the take, `box` is `[x, y, width, height]` of the element in page pixels. The edit uses the boxes to zoom to the right place and the real times to start each zoom, so nothing is positioned by eye.
