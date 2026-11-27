# Builds the AfyaSlot logo set as plain SVG (text converted to outlines, no font needed to display it).
# Usage: pip install fonttools brotli
#        python tools/make_logo.py public/assets/fonts/source-sans-3-latin.woff2 public/assets/brand
# Mark: a queue ticket (the app's signature element) holding a clock whose hands form a tick:
# "your time slot, confirmed". No cross, per the spec (the Red Cross emblem is protected).
import io, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

NAVY, INK, EMERALD, EMERALD_BRIGHT, WHITE, ASH = '#153462', '#0B1F3A', '#047857', '#10B981', '#FFFFFF', '#F0F1ED'

# ---------- wordmark outlines ----------
font = instantiateVariableFont(TTFont(FONT), {'wght': 700})
cmap, gs, hmtx = font.getBestCmap(), font.getGlyphSet(), font['hmtx']
upem = font['head'].unitsPerEm
cap = font['OS/2'].sCapHeight or 660

def word_path(text, x, baseline, cap_px, tracking_em=-0.012):
    s = cap_px / cap
    pen = SVGPathPen(gs)
    cursor = 0.0
    for ch in text:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x + cursor * s, baseline))
        gs[g].draw(tp)
        cursor += hmtx[g][0] + tracking_em * upem
    return pen.getCommands(), cursor * s

# ---------- the mark (64 x 64 grid) ----------
TICKET = ('M13 12H51A9 9 0 0 1 60 21V26A6 6 0 0 0 60 38V43A9 9 0 0 1 51 52H13A9 9 0 0 1 4 43'
          'V38A6 6 0 0 0 4 26V21A9 9 0 0 1 13 12Z')
HANDS = 'M26.6 29.4L31 34L37.8 25.6'  # clock hands that read as a tick (vertex near the centre)

def mark(ticket, ring, hands, dx=0, dy=0, scale=1.0, ring_w=4, hand_w=4.2):
    return (f'<g transform="translate({dx} {dy}) scale({scale})">'
            f'<path d="{TICKET}" fill="{ticket}"/>'
            f'<circle cx="32" cy="32" r="12.4" fill="none" stroke="{ring}" stroke-width="{ring_w}"/>'
            f'<path d="{HANDS}" fill="none" stroke="{hands}" stroke-width="{hand_w}" stroke-linecap="round" stroke-linejoin="round"/>'
            '</g>')

def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-labelledby="t">'
            f'<title id="t">{title}</title>{body}</svg>\n')

files = {}
# 1. mark on light backgrounds
files['afyaslot-mark.svg'] = svg(64, 64, mark(NAVY, EMERALD_BRIGHT, WHITE), 'AfyaSlot')
# 2. mark on navy or dark backgrounds
files['afyaslot-mark-reversed.svg'] = svg(64, 64, mark(WHITE, EMERALD, INK), 'AfyaSlot')
# 3. app icon / favicon: square tile (safe for maskable icons), heavier strokes for small sizes
files['afyaslot-icon.svg'] = svg(64, 64, f'<rect width="64" height="64" rx="14" fill="{NAVY}"/>' +
                                 mark(WHITE, EMERALD, INK, dx=8, dy=8, scale=0.75, ring_w=5, hand_w=5.4), 'AfyaSlot')

# 4. horizontal lockups: mark + wordmark
d, width = word_path('AfyaSlot', 78, 43.5, 26)
W = 78 + width + 4
files['afyaslot-logo.svg'] = svg(W, 64, mark(NAVY, EMERALD_BRIGHT, WHITE) + f'<path d="{d}" fill="{INK}"/>', 'AfyaSlot')
files['afyaslot-logo-reversed.svg'] = svg(W, 64, mark(WHITE, EMERALD, INK) + f'<path d="{d}" fill="{WHITE}"/>', 'AfyaSlot')

# 5. stacked lockup with a descriptor, for posters and slides
d2, w2 = word_path('AfyaSlot', 0, 0, 34)
d3, w3 = word_path('Clinic appointments', 0, 0, 12, tracking_em=0.01)
SW = max(w2, w3) + 16
stack = (mark(NAVY, EMERALD_BRIGHT, WHITE, dx=(SW - 96) / 2, dy=0, scale=1.5) +
         f'<g transform="translate({(SW - w2) / 2:.2f} 136)"><path d="{d2}" fill="{INK}"/></g>' +
         f'<g transform="translate({(SW - w3) / 2:.2f} 162)"><path d="{d3}" fill="{EMERALD}"/></g>')
files['afyaslot-logo-stacked.svg'] = svg(SW, 172, stack, 'AfyaSlot, clinic appointments')

for name, content in files.items():
    open(os.path.join(OUT, name), 'w', encoding='utf8').write(content)
    print(f'{name:32s} {len(content.encode()):6d} bytes')
