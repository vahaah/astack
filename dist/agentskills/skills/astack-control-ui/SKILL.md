---
name: "astack-control-ui"
description: "Drive and inspect web, Electron, Chromium, mobile and terminal UIs, also interactive CLIs and TUIs. Use for visual proof, accessibility, logs, profiles, terminal bugs, hangs, or bug reproduction."
license: "MIT"
metadata:
  astack-version: "0.6.5"
  source: "astack"
---

# Control UI

Verify UI behavior in a real browser, device or terminal.
Follow the user and repo instructions. Prefer the native browser or device tools and existing repo workflows.
For an interactive CLI or TUI, read [references/cli.md](references/cli.md) and no other tool reference.

## When to use it

- Reproduce behavior that depends on focus, keys, scrolling, resize, or rendering.
- Check visual or accessibility changes with screenshots and snapshots.
- Verify local web, Electron, or mobile behavior before release.
- Capture console logs, network logs, CPU profiles, traces, or heap snapshots.
- Save evidence before and after a change.

## Choose the tool

Use a driver that supports the target and the permitted session.
Prefer the repo tests for repeatable checks and a native interactive tool for exploration.
Use a signed-in session only within the request.
Do not post, buy, send, or change account settings in that session without the user's request.

Read the reference for the tool that you chose, and no other tool reference:

- Playwright MCP: `references/playwright.md`.
- claude-in-chrome: `references/claude-in-chrome.md`.
- argent: `references/argent.md`. Never derive tap coordinates from a screenshot.
- A local Playwright or CDP script, when no listed tool is available: `references/fallback-script.md`.
- Raw CDP, when the other tools cannot answer the question: `references/raw-cdp.md`.

## Verify each action

1. Capture a snapshot or screenshot.
2. Choose the target from the latest page structure.
3. Do one click, text entry, keypress, drag, scroll, navigation, or resize.
4. Capture a fresh snapshot or screenshot.
5. Check the expected state change.
6. Save before-and-after files when the user requests proof.

Prefer roles, labels, and stable `data-*` selectors over coordinates.

## Identify the page

When several pages share a debug port, match a positive marker for the target.
Add a negative marker when needed to exclude another page.
If nothing matches, report page titles and URLs.
Do not guess.

## Keep the run isolated

Do not reuse element refs after navigation or a structural change.
Use coordinates only after a fresh screenshot, and never on argent targets.
Keep test data local and disposable.
Do not save private screenshots or heap snapshots without the user's agreement.
Find selectors, ports, and script paths in the current repo.

Stop the dev servers, debug sessions, browsers, and temporary profiles you started.
