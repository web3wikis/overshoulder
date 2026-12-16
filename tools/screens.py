"""Draw the sample screens used by the demo and the tests.

Each screen is an SVG with known element boxes, so tests know exactly where
the right answer is. Run: python3 tools/screens.py OUT_DIR
Then render with tools/render-svg.mjs and photograph with tools/photosim.py.
"""
import json
import sys
from pathlib import Path

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "build/screens")
OUT.mkdir(parents=True, exist_ok=True)

FONT = "Inter, DejaVu Sans, sans-serif"


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=20, fill="#1b1f24", weight=400, anchor="start"):
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')


# ---------------------------------------------------------------- router UI
def router(page):
    W, H = 1280, 800
    nav = ["Status", "Internet", "Wireless", "Guest Network", "Security", "System"]
    p = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         f'<rect width="{W}" height="{H}" fill="#f3f5f8"/>',
         # browser chrome
         '<rect width="1280" height="56" fill="#dfe3e8"/>',
         '<rect x="120" y="12" width="760" height="32" rx="16" fill="#fff"/>',
         text(140, 34, "192.168.0.1/admin", 16, "#4b5563"),
         '<circle cx="30" cy="28" r="7" fill="#f05a52"/><circle cx="54" cy="28" r="7" fill="#f6bd2e"/><circle cx="78" cy="28" r="7" fill="#33c748"/>',
         # header
         '<rect y="56" width="1280" height="72" fill="#0b3a6e"/>',
         text(40, 102, "NetLink AX3000", 28, "#fff", 700),
         text(1240, 100, "Logout", 18, "#cfe0f5", 500, "end"),
         # nav
         '<rect y="128" width="260" height="672" fill="#ffffff"/>',
         ]
    boxes = {}
    for i, n in enumerate(nav):
        y = 160 + i * 64
        active = (page == "home" and n == "Status") or (page != "home" and n == "Guest Network")
        if active:
            p.append(f'<rect x="12" y="{y - 6}" width="236" height="52" rx="10" fill="#e3edf9"/>')
        p.append(text(36, y + 27, n, 21, "#0b3a6e" if active else "#26313d", 600 if active else 400))
        boxes[n] = [12, y - 6, 248, y + 46]
    if page == "home":
        p += [text(300, 180, "Status", 30, "#111827", 700),
              '<rect x="300" y="210" width="440" height="240" rx="14" fill="#fff"/>',
              text(330, 250, "Internet", 20, "#6b7280"), text(330, 285, "Connected", 26, "#059669", 700),
              text(330, 330, "Download 412 Mbps", 18, "#374151"), text(330, 362, "Upload 96 Mbps", 18, "#374151"),
              '<rect x="760" y="210" width="480" height="240" rx="14" fill="#fff"/>',
              text(790, 250, "Devices online", 20, "#6b7280"), text(790, 300, "14", 44, "#111827", 700),
              '<rect x="300" y="470" width="940" height="290" rx="14" fill="#fff"/>',
              text(330, 510, "Wireless", 20, "#6b7280"),
              text(330, 550, "HomeNet  2.4 GHz  On", 18, "#374151"),
              text(330, 585, "HomeNet  5 GHz  On", 18, "#374151"),
              text(330, 620, "Guest network  Off", 18, "#374151")]
    else:
        on = page in ("guest_on", "saved")
        p += [text(300, 180, "Guest Network", 30, "#111827", 700),
              '<rect x="300" y="210" width="940" height="520" rx="14" fill="#fff"/>',
              text(330, 268, "Enable guest network", 22, "#111827", 600)]
        # toggle
        tx, ty = 1110, 240
        p.append(f'<rect x="{tx}" y="{ty}" width="96" height="48" rx="24" fill="{"#16a34a" if on else "#c7ccd3"}"/>')
        p.append(f'<circle cx="{tx + (72 if on else 24)}" cy="{ty + 24}" r="19" fill="#fff"/>')
        boxes["toggle"] = [tx, ty, tx + 96, ty + 48]
        fade = "#111827" if on else "#b6bcc5"
        p += [text(330, 350, "Network name", 18, "#6b7280"),
              f'<rect x="330" y="366" width="520" height="52" rx="8" fill="#f8fafc" stroke="#d1d5db"/>',
              text(348, 400, "HomeNet-Guest", 20, fade),
              text(330, 460, "Password", 18, "#6b7280"),
              f'<rect x="330" y="476" width="520" height="52" rx="8" fill="#f8fafc" stroke="#d1d5db"/>',
              text(348, 510, "••••••••••", 20, fade),
              text(330, 570, "Guests can use the internet but cannot see your devices.", 17, "#6b7280")]
        bx, by = 1046, 650
        p.append(f'<rect x="{bx}" y="{by}" width="160" height="56" rx="10" fill="{"#0b63ce" if on else "#9db8da"}"/>')
        p.append(text(bx + 80, by + 36, "Save", 22, "#fff", 700, "middle"))
        boxes["Save"] = [bx, by, bx + 160, by + 56]
        if page == "saved":
            p.append('<rect x="560" y="140" width="420" height="56" rx="12" fill="#dcfce7" stroke="#16a34a"/>')
            p.append(text(770, 176, "Settings saved", 22, "#166534", 700, "middle"))
            boxes["banner"] = [560, 140, 980, 196]
    p.append("</svg>")
    return "\n".join(p), boxes, (W, H)


# -------------------------------------------------------------------- TV UI
def tv(page):
    W, H = 1280, 720
    p = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d1442"/><stop offset="1" stop-color="#0a2a4a"/></linearGradient></defs>',
         f'<rect width="{W}" height="{H}" fill="url(#g)"/>']
    boxes = {}
    if page == "home":
        p += [text(64, 90, "Good evening", 40, "#ffffff", 700), text(64, 130, "Continue watching", 22, "#b9c3e6")]
        apps = [("#e50914", "Movies"), ("#1db954", "Music"), ("#ff0000", "Video"), ("#0f79af", "Sports"), ("#f5a623", "Kids")]
        for i, (c, n) in enumerate(apps):
            x = 64 + i * 230
            p.append(f'<rect x="{x}" y="420" width="206" height="150" rx="16" fill="{c}"/>')
            p.append(text(x + 103, 505, n, 26, "#fff", 700, "middle"))
        # settings gear, top right
        gx, gy = 1180, 60
        p.append(f'<circle cx="{gx}" cy="{gy}" r="30" fill="#ffffff22" stroke="#fff" stroke-width="2"/>')
        for k in range(8):
            p.append(f'<rect x="{gx - 4}" y="{gy - 24}" width="8" height="12" rx="2" fill="#fff" transform="rotate({k * 45} {gx} {gy})"/>')
        p.append(f'<circle cx="{gx}" cy="{gy}" r="13" fill="none" stroke="#fff" stroke-width="5"/>')
        boxes["Settings"] = [gx - 32, gy - 32, gx + 32, gy + 32]
        p.append(text(1100, 66, "9:41 PM", 22, "#d6ddf5", 500, "end"))
    else:
        title = "Settings" if page == "settings" else "Accessibility"
        p += ['<rect width="460" height="720" fill="#00000055"/>', text(60, 90, title, 38, "#fff", 700)]
        items = (["Picture", "Sound", "Network", "Accessibility", "General", "Support"] if page == "settings"
                 else ["Subtitles", "Audio description", "High contrast", "Text size"])
        sel = "Accessibility" if page == "settings" else "Subtitles"
        for i, n in enumerate(items):
            y = 150 + i * 82
            if n == sel:
                p.append(f'<rect x="40" y="{y}" width="380" height="66" rx="12" fill="#ffffff" />')
            col = "#0b1b3a" if n == sel else "#e6ebff"
            p.append(text(70, y + 42, n, 26, col, 600 if n == sel else 400))
            if page != "settings":
                val = "On" if (n == "Subtitles" and page == "subs_on") else ("Off" if n in ("Subtitles", "Audio description", "High contrast") else "Medium")
                p.append(text(400, y + 42, val, 22, "#4b5b84" if n == sel else "#9fb0de", 500, "end"))
            boxes[n] = [40, y, 420, y + 66]
        p.append(text(860, 380, "Use the arrows on your remote, then press OK", 22, "#b9c3e6", 400, "middle"))
    p.append("</svg>")
    return "\n".join(p), boxes, (W, H)


SCREENS = {
    "router-1": router("home"),
    "router-2": router("guest_off"),
    "router-3": router("guest_on"),
    "router-4": router("saved"),
    "tv-1": tv("home"),
    "tv-2": tv("settings"),
    "tv-3": tv("subs_off"),
    "tv-4": tv("subs_on"),
}

meta = {}
for name, (svg, boxes, size) in SCREENS.items():
    (OUT / f"{name}.svg").write_text(svg)
    meta[name] = {"size": size, "boxes": boxes}
(OUT / "screens.json").write_text(json.dumps(meta, indent=1))
print("wrote", len(SCREENS), "screens to", OUT)
