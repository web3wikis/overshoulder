---
name: overshoulder
description: Guide someone through a screen you cannot control, from a photo of it. Use when the user is stuck on a TV menu, router admin page, BIOS or boot menu, printer panel, ATM, kiosk, car display, a phone, or a computer you have no access to, and can send a photo or screenshot of it.
---

# Overshoulder: where to tap on a screen you can't touch

You can't click on a TV, a BIOS screen or someone's locked work laptop. The person can, and they have a phone camera. This skill turns their photo into one clear next step and an arrow on the exact spot.

## Steps

1. Ask for a photo of the screen (straight on, whole screen in frame) and what they want to do, in their words.
2. Run:

   ```bash
   npx -y github:web3wikis/overshoulder "<photo path or URL>" "<goal>" --json --out step.svg
   ```

   It needs one key in the environment. `GEMINI_API_KEY` is free at aistudio.google.com/apikey. `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` or `CUSTOM_BASE_URL` (Ollama, LM Studio) also work.
3. Read the JSON:
   - `instruction`: say this to the person, as is or in your own words.
   - `box` and `center`: where on their photo to press, in pixels.
   - `status`: `step` (do it), `done` (goal reached), `need_camera` (ask for a better photo, using `cameraTip`), `stop` (looks like a scam: explain `caution` and stop).
   - `step.svg`: the photo with the arrow drawn on. Show or send it when you can.
4. After they do it, ask for a new photo and run again, passing the steps so far. The MCP tool takes them as `history`; on the command line, repeat the goal and mention the last step.

## Rules

- One step at a time. Never guess ahead from an old photo.
- Never ask for a password, PIN or code. The arrow only points at the box; they type it themselves.
- At an ATM or card terminal, remind them to cover the keypad.

## As an MCP server

```json
{ "mcpServers": { "overshoulder": { "command": "npx", "args": ["-y", "github:web3wikis/overshoulder", "mcp"], "env": { "GEMINI_API_KEY": "your-key" } } } }
```

The tool is `where_to_tap({ image, goal, history? })`.
