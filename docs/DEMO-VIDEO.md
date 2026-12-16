# Demo video plan: "It walked my dad through his router"

A 30 to 45 second vertical video (9:16) for X, TikTok, Reels and Shorts. The aim is one real person, one real screen, one moment of relief.

## Shot list

| # | Seconds | Shot | On-screen text |
|---|---|---|---|
| 1 | 0 to 3 | Close on a parent squinting at a TV or router page, phone in hand, sighing. | "My dad calls me every time the Wi-Fi does this" |
| 2 | 3 to 6 | Over the shoulder: they open the page and say "Turn on the guest Wi-Fi". | "So I built him this" |
| 3 | 6 to 14 | Phone held up to the screen, tap, the yellow arrow lands on "Guest Network", the voice reads the step. | "It shows him exactly where to tap" |
| 4 | 14 to 24 | Two quick cuts: the toggle, then Save, each arrow appearing on the phone. | none, let the arrows speak |
| 5 | 24 to 30 | Green tick, the parent smiles or says "that's it?". | "No app. Any AI model. Free." |
| 6 | 30 to 35 | Screen recording of the GitHub page and the demo button. | "Overshoulder, open source, link in bio" |

## Tips
- Film the phone screen and the real screen in the same shot where you can; viewers need to see the arrow match the real button.
- Use the phone's own screen recording for shot 3 and cut it in picture-in-picture.
- Keep the real voice; the read-aloud step is part of the charm.
- Alternative cast if a parent isn't available: a TV subtitles hunt, or a foreign-language ticket machine while travelling.
- Get the person's OK before posting their face or voice.

## The silent GIF and MP4 in this repo
`docs/img/demo.gif` and `docs/img/demo.mp4` are made from the built-in demo by `npm run assets`. To rebuild the GIF from the frames it prints:

```bash
ffmpeg -framerate 10 -i frames/f%04d.png -vf "scale=300:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none" docs/img/demo.gif
```
