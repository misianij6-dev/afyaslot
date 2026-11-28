# Builds the AfyaSlot logo set as plain SVG (text converted to outlines, no font needed to display it).
# Usage: pip install fonttools brotli
#        python tools/make_logo.py public/assets/fonts public/assets/brand
# Then:  node tools/render_logo.mjs   (PNG icons, through a headless browser)
#
# A sibling of Afya Outlook's logo: a rounded tile holding an "A", beside "Afya" in a roman serif and
# the product name in italic, with a small descriptor line. AfyaSlot's "A" has an emerald crossbar,
# a booked time slot. No cross (the Red Cross emblem is protected).
import os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONTS, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

NAVY, INK, EMERALD, EMERALD_BRIGHT, WHITE, TEXT2 = '#153462', '#0B1F3A', '#047857', '#10B981', '#FFFFFF', '#475467'


class Face:
    """One weight of a variable font, able to turn a string into SVG outline path data."""
    def __init__(self, file, wght):
        self.font = instantiateVariableFont(TTFont(os.path.join(FONTS, file)), {'wght': wght})
        self.cmap, self.gs, self.hmtx = self.font.getBestCmap(), self.font.getGlyphSet(), self.font['hmtx']
        self.upem = self.font['head'].unitsPerEm
        self.cap = self.font['OS/2'].sCapHeight or 0.7 * self.upem

    def path(self, text, x, baseline, cap_px, tracking_em=0.0):
        s = cap_px / self.cap
        pen = SVGPathPen(self.gs)
        cursor = 0.0
        for ch in text:
            g = self.cmap[ord(ch)]
            self.gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x + cursor * s, baseline)))
            cursor += self.hmtx[g][0] + tracking_em * self.upem
        return pen.getCommands(), cursor * s


serif = Face('source-serif-4-latin.woff2', 600)
serif_italic = Face('source-serif-4-latin-italic.woff2', 600)
sans = Face('public-sans-latin.woff2', 500)

# ---------- the mark (64 x 64 grid) ----------
A_LEGS = 'M19.5 48.5L32 15.5L44.5 48.5'
SLOT = '<rect x="20.5" y="35.5" width="23" height="6.5" rx="1.6" fill="{bar}"/>'


def mark(tile, legs, bar, dx=0, dy=0, scale=1.0, outline=None):
    edge = f' stroke="{outline}" stroke-width="1.5"' if outline else ''
    return (f'<g transform="translate({dx} {dy}) scale({scale})">'
            f'<rect x="1" y="1" width="62" height="62" rx="11" fill="{tile}"{edge}/>'
            f'<path d="{A_LEGS}" fill="none" stroke="{legs}" stroke-width="6.6" stroke-linejoin="miter" stroke-miterlimit="10"/>'
            + SLOT.format(bar=bar) + '</g>')


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-labelledby="t">'
            f'<title id="t">{title}</title>{body}</svg>\n')


files = {}
# mark on light backgrounds: navy tile, white A, emerald slot
files['afyaslot-mark.svg'] = svg(64, 64, mark(NAVY, WHITE, EMERALD_BRIGHT), 'AfyaSlot')
# mark on navy: white tile, navy A, emerald slot
files['afyaslot-mark-reversed.svg'] = svg(64, 64, mark(WHITE, NAVY, EMERALD), 'AfyaSlot')
# app icon and favicon: the tile fills the square
files['afyaslot-icon.svg'] = svg(64, 64, mark(NAVY, WHITE, EMERALD_BRIGHT), 'AfyaSlot')


def lockup(ink, sub, tile, legs, bar, title):
    """Mark + "Afya Slot" (roman + italic serif) + descriptor, like Afya Outlook's header logo."""
    d1, w1 = serif.path('Afya', 78, 36, 24)
    d2, w2 = serif_italic.path('Slot', 78 + w1 + 7, 36, 24)
    d3, w3 = sans.path('Clinic appointments', 79, 54, 9.5, tracking_em=0.01)
    width = 78 + max(w1 + 7 + w2, w3 + 1) + 4
    body = (mark(tile, legs, bar) + f'<path d="{d1}" fill="{ink}"/><path d="{d2}" fill="{ink}"/>'
            f'<path d="{d3}" fill="{sub}"/>')
    return svg(width, 64, body, title)


files['afyaslot-logo.svg'] = lockup(INK, TEXT2, NAVY, WHITE, EMERALD_BRIGHT, 'AfyaSlot, clinic appointments')
files['afyaslot-logo-reversed.svg'] = lockup(WHITE, '#B6C2D4', WHITE, NAVY, EMERALD, 'AfyaSlot, clinic appointments')

# stacked lockup for posters and slides
d1, w1 = serif.path('Afya', 0, 0, 36)
d2, w2 = serif_italic.path('Slot', 0, 0, 36)
d3, w3 = sans.path('Clinic appointments', 0, 0, 13, tracking_em=0.01)
word = w1 + 10 + w2
SW = max(word, w3) + 16
stack = (mark(NAVY, WHITE, EMERALD_BRIGHT, dx=(SW - 96) / 2, dy=0, scale=1.5) +
         f'<g transform="translate({(SW - word) / 2:.2f} 142)"><path d="{d1}" fill="{INK}"/>'
         f'<g transform="translate({w1 + 10:.2f} 0)"><path d="{d2}" fill="{INK}"/></g></g>' +
         f'<g transform="translate({(SW - w3) / 2:.2f} 170)"><path d="{d3}" fill="{TEXT2}"/></g>')
files['afyaslot-logo-stacked.svg'] = svg(SW, 182, stack, 'AfyaSlot, clinic appointments')

for name, content in files.items():
    open(os.path.join(OUT, name), 'w', encoding='utf8').write(content)
    print(f'{name:32s} {len(content.encode()):6d} bytes')
