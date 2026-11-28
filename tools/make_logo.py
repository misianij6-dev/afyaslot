# Builds the AfyaSlot logo set as plain SVG (text converted to outlines, no font needed to display it).
# Usage: pip install fonttools brotli
#        python tools/make_logo.py tools/fonts public/assets/brand
# Then:  node tools/render_logo.mjs   (PNG icons, through a headless browser)
#
# The team's logo, redrawn as vectors: a teal-to-navy tile holding a calendar with a confirmed slot
# (green check badge), a sweeping swoosh and a plus; beside it "Afya" in navy and "Slot" in teal
# italic (Jost, a geometric sans close to the original lettering), over "Clinic Appointments".
# Coordinates are in the original artwork's pixels (2121 x 741), so the redraw can be checked
# against it side by side.
import os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONTS, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

NAVY_TEXT, TEAL, SUB = '#0A2A57', '#00978A', '#2F5470'
WHITE = '#FFFFFF'


class Face:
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


heavy = Face('jost.woff2', 800)
heavy_italic = Face('jost-italic.woff2', 800)
medium = Face('jost.woff2', 500)

# ---------- the mark, in artwork pixels (tile spans x 180-692, y 115-555) ----------
DEFS = '''<defs>
<linearGradient id="as-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#08AB91"/><stop offset=".5" stop-color="#05858A"/><stop offset="1" stop-color="#063D60"/></linearGradient>
<linearGradient id="as-swoosh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#039A80"/><stop offset=".6" stop-color="#0BAF96"/><stop offset="1" stop-color="#0A8E8A"/></linearGradient>
<linearGradient id="as-check" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16A673"/><stop offset="1" stop-color="#0A6A4E"/></linearGradient>
<linearGradient id="as-cal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E6F4F2"/></linearGradient>
<radialGradient id="as-shadow"><stop offset="0" stop-color="#0E9C8C" stop-opacity=".55"/><stop offset="1" stop-color="#0E9C8C" stop-opacity="0"/></radialGradient>
<clipPath id="as-clip"><rect x="180" y="115" width="512" height="440" rx="96"/></clipPath>
</defs>'''

SQ = '#7BD0C5'


def mark_body(swoosh_outside=True):
    grid = ''.join(f'<rect x="{x}" y="{y}" width="58" height="58" rx="12" fill="{SQ}"/>'
                   for x, y in [(272, 283), (355, 283), (438, 283), (272, 358), (355, 358)])
    swoosh = ('<path d="M78 404C200 440 430 478 690 270L692 304C470 512 210 488 78 404Z" fill="url(#as-swoosh)"/>'
              '<path d="M236 500C390 522 566 496 684 414L688 434C566 522 390 544 244 520Z" fill="#FFFFFF" opacity=".92"/>')
    inner = (
        '<rect x="180" y="115" width="512" height="440" rx="96" fill="url(#as-tile)"/>'
        # calendar: body, two rings, a 3 x 2 grid of slots
        '<rect x="230" y="200" width="312" height="235" rx="30" fill="url(#as-cal)"/>'
        '<rect x="292" y="172" width="30" height="70" rx="15" fill="#FFFFFF" stroke="#CFE9E5" stroke-width="4"/>'
        '<rect x="456" y="172" width="30" height="70" rx="15" fill="#FFFFFF" stroke="#CFE9E5" stroke-width="4"/>'
        + grid +
        # plus
        '<rect x="565" y="196" width="76" height="26" rx="5" fill="#FFFFFF"/><rect x="590" y="171" width="26" height="76" rx="5" fill="#FFFFFF"/>'
    )
    badge = ('<circle cx="540" cy="412" r="80" fill="#FFFFFF"/><circle cx="540" cy="412" r="64" fill="url(#as-check)"/>'
             '<path d="M505 413L530 438L577 386" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>')
    if swoosh_outside:
        return inner + swoosh + badge
    return f'<g clip-path="url(#as-clip)">{inner}{swoosh}</g>' + badge


SHADOW = '<ellipse cx="440" cy="606" rx="250" ry="14" fill="url(#as-shadow)"/>'


def svg(vb, body, title, w=None, h=None):
    x, y, vw, vh = vb
    size = f' width="{w or vw:.0f}" height="{h or vh:.0f}"'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:.0f} {y:.0f} {vw:.0f} {vh:.0f}"{size} role="img" aria-labelledby="t">'
            f'<title id="t">{title}</title>{DEFS}{body}</svg>\n')


files = {}
# icon: the tile alone (swoosh kept inside), square, for favicons and app icons
files['afyaslot-icon.svg'] = svg((170, 100, 540, 540), mark_body(False), 'AfyaSlot', 64, 64)
# mark: the full mark with the swoosh tail, no shadow (headers, sidebar)
files['afyaslot-mark.svg'] = svg((70, 100, 640, 520), mark_body(True), 'AfyaSlot', 80, 65)
files['afyaslot-mark-reversed.svg'] = files['afyaslot-mark.svg']


def wordmark(x0, afya, slot, cap):
    d1, w1 = heavy.path('Afya', x0, 392, cap)
    d2, w2 = heavy_italic.path('Slot', x0 + w1 + cap * 0.32, 392, cap)
    return f'<path d="{d1}" fill="{afya}"/><path d="{d2}" fill="{slot}"/>', w1 + cap * 0.32 + w2


def full(afya, slot, sub, rule, shadow=True):
    text, tw = wordmark(840, afya, slot, 178)
    d3, w3 = medium.path('Clinic Appointments', 0, 0, 54, tracking_em=0.01)
    mid = 840 + tw / 2
    sx = mid - w3 / 2
    body = (mark_body(True) + (SHADOW if shadow else '') +
            f'<rect x="776" y="190" width="5" height="335" rx="2.5" fill="{rule}"/>' + text +
            f'<g transform="translate({sx:.1f} 548)"><path d="{d3}" fill="{sub}"/></g>' +
            f'<rect x="{840:.0f}" y="519" width="{sx - 40 - 840:.0f}" height="4" rx="2" fill="{rule}"/>'
            f'<rect x="{sx + w3 + 40:.0f}" y="519" width="{840 + tw - (sx + w3 + 40):.0f}" height="4" rx="2" fill="{rule}"/>')
    return body, 840 + tw


body, right = full(NAVY_TEXT, TEAL, SUB, TEAL)
files['afyaslot-logo.svg'] = svg((60, 100, right + 30 - 60, 570), body, 'AfyaSlot, clinic appointments', None, None)
body, right = full(WHITE, '#3FCAB6', '#C3D0E0', '#3FCAB6', shadow=False)
files['afyaslot-logo-reversed.svg'] = svg((60, 100, right + 30 - 60, 470), body, 'AfyaSlot, clinic appointments')

# compact lockups (no descriptor) for headers and the sidebar, where small text would not be legible
def compact(afya, slot):
    text, tw = wordmark(760, afya, slot, 205)
    body = mark_body(True) + f'<g transform="translate(0 -30)">{text}</g>'
    return svg((70, 100, 760 + tw + 20 - 70, 520), body, 'AfyaSlot')


files['afyaslot-lockup.svg'] = compact(NAVY_TEXT, TEAL)
files['afyaslot-lockup-reversed.svg'] = compact(WHITE, '#3FCAB6')

# stacked: mark above the words, for posters and slides
text, tw = wordmark(0, NAVY_TEXT, TEAL, 205)
d3, w3 = medium.path('Clinic Appointments', 0, 0, 62, tracking_em=0.01)
SW = max(tw, 640) + 40
mx = (SW - 640) / 2 - 70
stack = (f'<g transform="translate({mx:.1f} 0)">{mark_body(True)}{SHADOW}</g>'
         f'<g transform="translate({(SW - tw) / 2:.1f} 380)">{text}</g>'
         f'<g transform="translate({(SW - w3) / 2:.1f} 900)"><path d="{d3}" fill="{SUB}"/></g>')
files['afyaslot-logo-stacked.svg'] = svg((0, 100, SW, 830), stack, 'AfyaSlot, clinic appointments')

for name, content in files.items():
    open(os.path.join(OUT, name), 'w', encoding='utf8').write(content)
    print(f'{name:32s} {len(content.encode()):6d} bytes')
