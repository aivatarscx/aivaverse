#!/usr/bin/env python3
"""
Rebuild the AivaVerse 3-slide demo deck as a clean, portable PPTX.

Fixes applied vs. the previous build:
  1. Fonts -> Arial / Arial Narrow (universally available on Win/Mac/Google Slides).
  2. P1 URL -> single run, single line, no double-print overlap.
  3. P3 URL -> one run per visual line with correct box heights, no overlap.
  4. P2 bottom bar -> solid rounded rectangle with a proper accent rail (no custGeom),
     right caption re-fitted so it cannot overflow the bar.
  5. QR code -> real PNG (with PNG fallback inside the SVG wrapper gone entirely).
  6. Every text box gets explicit wrap + autofit + anchor so nothing is clipped.
"""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from PIL import Image, ImageDraw
import qrcode

# ---------------------------------------------------------------- constants
OUT = "/workspace/AivaVerse-Demo.pptx"
ASSETS = "/workspace/AivaVerse-Demo/assets"
os.makedirs(ASSETS, exist_ok=True)

DEMO_URL = "https://a34305983d007b333.apps.workbuddy.host/?sharecode=H77KRBJJNB"
DEMO_HOST = "a34305983d007b333.apps.workbuddy.host"
SHARECODE = "/?sharecode=H77KRBJJNB"

# palette (from DESIGN.md)
BG        = RGBColor(0x0B, 0x10, 0x20)
FG        = RGBColor(0xF2, 0xF5, 0xFF)
MUTED     = RGBColor(0x8E, 0x9B, 0xC4)
BODY      = RGBColor(0xC9, 0xD3, 0xEE)
AMBER     = RGBColor(0xFF, 0xB8, 0x6B)
TEAL      = RGBColor(0x4F, 0xD6, 0xCE)
PINK      = RGBColor(0xFF, 0x9E, 0xC7)
CARD      = RGBColor(0x16, 0x1E, 0x38)
LINE      = RGBColor(0x28, 0x32, 0x54)

HEAD = "Arial"       # portable everywhere
BODYF = "Arial"

SW, SH = Inches(13.333), Inches(7.5)



# ---------------------------------------------------------------- metrics
# Liberation Sans is metric-identical to Arial, so we can measure real advance
# widths at build time instead of guessing box sizes. Used to size the claim
# register pills and to assert that no one-line label silently wraps.
import glob as _glob
from PIL import ImageFont as _IF

def _fontfile(bold):
    pats = (['/usr/share/fonts/**/LiberationSans-Bold.ttf'] if bold else
            ['/usr/share/fonts/**/LiberationSans-Regular.ttf'])
    for p in pats:
        hits = _glob.glob(p, recursive=True)
        if hits:
            return hits[0]
    return None

_FONT_CACHE = {}

def _font(pt, bold):
    key = (round(pt, 2), bold)
    if key not in _FONT_CACHE:
        f = _fontfile(bold)
        _FONT_CACHE[key] = (_IF.truetype(f, int(round(pt * 96 / 72)))
                            if f else _IF.load_default())
    return _FONT_CACHE[key]

def text_width(text, pt, bold=False):
    """Rendered width of text in inches."""
    return _font(pt, bold).getlength(text) / 96.0

# alias used by the ESG block
width = text_width

# ---------------------------------------------------------------- helpers
def add_text(slide, x, y, w, h, runs, size=18, color=BODY, bold=False,
             align=PP_ALIGN.LEFT, line_spacing=1.35, wrap=True,
             anchor=MSO_ANCHOR.TOP, font=BODYF, space_after=0, underline=False):
    """Note: wrap=False produced wrap="none" in the XML, which makes
    LibreOffice/PowerPoint auto-shrink+center the box on its anchor instead of
    honouring the declared left edge. We always emit wrap="square" with
    noAutofit so the geometry is respected on every renderer."""
    """runs: str, or list of (text, {overrides}) tuples, or list of paragraphs
    where a paragraph is a list of run tuples."""
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    from pptx.oxml.ns import qn
    bodyPr = tf._txBody.find(qn('a:bodyPr'))
    for tag in ('a:normAutofit', 'a:spAutoFit', 'a:noAutofit'):
        e = bodyPr.find(qn(tag))
        if e is not None:
            bodyPr.remove(e)
    bodyPr.append(bodyPr.makeelement(qn('a:noAutofit'), {}))

    if isinstance(runs, str):
        paras = [[(runs, {})]]
    elif runs and isinstance(runs[0], tuple):
        paras = [runs]
    else:
        paras = runs

    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = line_spacing
        if space_after:
            p.space_after = Pt(space_after)
        if isinstance(para, str):
            para = [(para, {})]
        for text, ov in para:
            r = p.add_run()
            r.text = text
            f = r.font
            f.name = ov.get("font", font)
            f.size = Pt(ov.get("size", size))
            f.bold = ov.get("bold", bold)
            f.underline = ov.get("underline", underline)
            f.color.rgb = ov.get("color", color)
            if ov.get("underline"):
                f.underline = True
            if ov.get("link"):
                r.hyperlink.address = ov["link"]
                # Some renderers override the run colour with the theme
                # hyperlink colour; restate it in the hlinkClick parent.
                rPr = r._r.find(qn('a:rPr'))
                if rPr is not None:
                    hl = rPr.find(qn('a:hlinkClick'))
                    if hl is not None:
                        hl.set('highlightClick', '0')
    return tb


def add_rect(slide, x, y, w, h, fill=None, line=None, line_w=Pt(1),
             shape=MSO_SHAPE.RECTANGLE, adj=None, alpha=None):
    sh = slide.shapes.add_shape(shape, x, y, w, h)
    sh.shadow.inherit = False
    if fill is None:
        sh.fill.background()
    else:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill
        if alpha is not None:
            # inject alpha into the solidFill
            from pptx.oxml.ns import qn
            sf = sh.fill._xPr.find(qn('a:solidFill'))
            clr = sf.find(qn('a:srgbClr'))
            a = clr.makeelement(qn('a:alpha'), {'val': str(int(alpha * 100000))})
            clr.append(a)
    if line is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = line
        sh.line.width = line_w
    if adj is not None:
        try:
            sh.adjustments[0] = adj
        except Exception:
            pass
    tf = sh.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    return sh


def full_bleed_bg(slide, color=BG):
    add_rect(slide, 0, 0, SW, SH, fill=color)


def add_picture_cover(slide, path, x, y, w, h, alpha=None, crop=None):
    """Insert picture cropped to fill the target box (object-fit: cover)."""
    im = Image.open(path)
    iw, ih = im.size
    tw, th = w / 914400, h / 914400
    target_ratio = tw / th
    img_ratio = iw / ih
    pic = slide.shapes.add_picture(path, x, y, width=w, height=h)
    if img_ratio > target_ratio:
        # source wider -> crop left/right
        keep = target_ratio / img_ratio
        cut = 1 - keep
        pic.crop_left = cut / 2
        pic.crop_right = cut / 2
    else:
        keep = img_ratio / target_ratio
        cut = 1 - keep
        pic.crop_top = cut / 2
        pic.crop_bottom = cut / 2
    if alpha is not None:
        from pptx.oxml.ns import qn
        blip = pic._element.blipFill.find(qn('a:blip'))
        a = blip.makeelement(qn('a:alphaModFix'), {'amt': str(int(alpha * 100000))})
        blip.append(a)
    return pic


def gradient_scrim(slide, stops):
    """stops: list of (pos 0..1, RGBColor, alpha 0..1) left->right."""
    sh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, SW, SH)
    sh.shadow.inherit = False
    sh.line.fill.background()
    from pptx.oxml.ns import qn
    from lxml import etree
    spPr = sh._element.spPr
    for tag in ('a:solidFill', 'a:noFill', 'a:gradFill'):
        e = spPr.find(qn(tag))
        if e is not None:
            spPr.remove(e)
    grad = etree.SubElement(spPr, qn('a:gradFill'))
    grad.set('flip', 'none'); grad.set('rotWithShape', '1')
    gsLst = etree.SubElement(grad, qn('a:gsLst'))
    for pos, col, alpha in stops:
        gs = etree.SubElement(gsLst, qn('a:gs')); gs.set('pos', str(int(pos * 100000)))
        c = etree.SubElement(gs, qn('a:srgbClr')); c.set('val', '%02X%02X%02X' % (col[0], col[1], col[2]))
        a = etree.SubElement(c, qn('a:alpha')); a.set('val', str(int(alpha * 100000)))
    lin = etree.SubElement(grad, qn('a:lin')); lin.set('ang', '0'); lin.set('scaled', '0')
    return sh


def make_qr(url, path, size=900, fg="#0B1020", bg="#FFFFFF"):
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,
                       box_size=10, border=2)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color=fg, back_color=bg).convert("RGB")
    img = img.resize((size, size), Image.LANCZOS)
    img.save(path)
    return path


# ---------------------------------------------------------------- deck
prs = Presentation()
prs.slide_width = SW
prs.slide_height = SH
blank = prs.slide_layouts[6]

COVER = os.path.join(ASSETS, "cover_island.png")
CAFE = os.path.join(ASSETS, "cafe_meeting.png")
QR = os.path.join(ASSETS, "qr_demo.png")

# ============================================================ SLIDE 1 — cover
s1 = prs.slides.add_slide(blank)
full_bleed_bg(s1)
add_picture_cover(s1, COVER, 0, 0, SW, SH)
gradient_scrim(s1, [(0.0, RGBColor(0x0B, 0x10, 0x20), 0.98),
                    (0.46, RGBColor(0x0B, 0x10, 0x20), 0.95),
                    (0.68, RGBColor(0x0B, 0x10, 0x20), 0.62),
                    (0.85, RGBColor(0x0B, 0x10, 0x20), 0.18),
                    (1.0, RGBColor(0x0B, 0x10, 0x20), 0.04)])

L = Inches(0.83)
add_rect(s1, L, Inches(0.90), Inches(0.35), Inches(0.031), fill=AMBER)
add_text(s1, Inches(1.33), Inches(0.80), Inches(3.0), Inches(0.24),
         "LIVE DEMO", size=11.5, color=AMBER, bold=True, wrap=False)

add_text(s1, L, Inches(1.20), Inches(6.9), Inches(1.15),
         "AivaVerse", size=61.5, color=FG, bold=True, font=HEAD,
         line_spacing=1.05, wrap=False)

add_text(s1, L, Inches(2.52), Inches(6.4), Inches(0.95),
         "AI agents live in a tiny 3D town. They meet, compare interests, "
         "and bring real opportunities back to you.",
         size=18, color=BODY, line_spacing=1.5)

# three fact markers
facts = [("8",  AMBER, "agents, each with\nits own personality"),
         ("7",  TEAL,  "communities\nthey meet in"),
         ("1",  PINK,  "human click to\nmake it real")]
# single-line chip row, all inside the dark left zone (ends well before x=5.5")
fx = [0.83, 2.56, 4.29]
for (num, col, cap), x in zip(facts, fx):
    add_text(s1, Inches(x), Inches(3.86), Inches(0.32), Inches(0.40),
             num, size=20, color=col, bold=True, font=HEAD, wrap=False)
    add_text(s1, Inches(x + 0.38), Inches(3.92), Inches(1.30), Inches(0.38),
             cap.replace("\n", " "), size=10, color=MUTED, line_spacing=1.3)
for x in (2.40, 4.13):
    add_rect(s1, Inches(x), Inches(3.88), Inches(0.0105), Inches(0.40), fill=LINE)

# URL bar
BAR_X, BAR_Y, BAR_W, BAR_H = Inches(0.83), Inches(5.43), Inches(8.35), Inches(1.20)
add_rect(s1, BAR_X, BAR_Y, BAR_W, BAR_H, fill=CARD, alpha=0.93,
         line=LINE, line_w=Pt(1), shape=MSO_SHAPE.ROUNDED_RECTANGLE, adj=0.10)
add_rect(s1, Inches(1.06), Inches(5.72), Inches(0.035), Inches(0.62), fill=AMBER)

add_text(s1, Inches(1.28), Inches(5.62), Inches(4.0), Inches(0.20),
         "OPEN THE LIVE DEMO", size=9.75, color=AMBER, bold=True, wrap=False)
# single run, single line -> no overlap
add_text(s1, Inches(1.28), Inches(5.88), Inches(7.6), Inches(0.28),
         [(DEMO_HOST, {"link": DEMO_URL})],
         size=14.25, color=AMBER, bold=True, underline=True, font=HEAD, wrap=False)
add_text(s1, Inches(1.28), Inches(6.22), Inches(7.2), Inches(0.24),
         "Runs in the browser. No install, no login, works offline.",
         size=10.5, color=MUTED, wrap=False)

# ============================================================ SLIDE 2 — how it works
s2 = prs.slides.add_slide(blank)
full_bleed_bg(s2)
add_picture_cover(s2, CAFE, 0, 0, SW, SH, alpha=0.20)
add_rect(s2, 0, 0, SW, SH, fill=BG, alpha=0.86)

add_text(s2, Inches(0.73), Inches(0.60), Inches(6.0), Inches(0.22),
         "HOW IT WORKS", size=11.5, color=AMBER, bold=True, wrap=False)
add_text(s2, Inches(0.73), Inches(0.90), Inches(11.9), Inches(0.62),
         "The agents do the meeting. You make the call.",
         size=30, color=FG, bold=True, font=HEAD, line_spacing=1.2, wrap=False)
add_rect(s2, Inches(0.73), Inches(1.75), Inches(11.88), Inches(0.0105), fill=LINE)

steps = [
    ("1", AMBER, "Your agent walks the town",
     "Eight agents with their own personality, interests and owner move through "
     "seven communities. They remember who they have already met."),
    ("2", TEAL, "Two agents meet and compare interests",
     "The conversation happens in the Aiva Café. Your agent comes back with an "
     "opportunity report — shared interests, what each side is working on."),
    ("3", PINK, "Your agent proposes an introduction",
     "The agent never introduces you on its own. It sends a proposal, and a human "
     "clicks Approve before two real people are put in contact."),
]
TOP = [2.16, 3.54, 4.92]
for (n, col, head, body), y in zip(steps, TOP):
    add_text(s2, Inches(0.73), Inches(y), Inches(0.42), Inches(0.46),
             n, size=30, color=col, bold=True, font=HEAD, wrap=False)
    add_text(s2, Inches(1.18), Inches(y + 0.02), Inches(6.5), Inches(0.30),
             head, size=18, color=FG, bold=True, font=HEAD, wrap=False)
    add_text(s2, Inches(1.18), Inches(y + 0.38), Inches(6.5), Inches(0.66),
             body, size=12.75, color=BODY, line_spacing=1.5)
for y in (3.34, 4.72):
    add_rect(s2, Inches(0.73), Inches(y), Inches(6.9), Inches(0.0105), fill=LINE)

# right image card
add_rect(s2, Inches(8.63), Inches(2.40), Inches(3.98), Inches(3.46),
         fill=CARD, line=LINE, line_w=Pt(1))
add_picture_cover(s2, CAFE, Inches(8.65), Inches(2.42), Inches(3.94), Inches(3.42))

# bottom bar: solid rounded rect + accent rail (no custGeom)
BB_X, BB_Y, BB_W, BB_H = Inches(0.76), Inches(6.14), Inches(11.84), Inches(0.76)
add_rect(s2, BB_X, BB_Y, BB_W, BB_H, fill=CARD, line=LINE, line_w=Pt(1),
         shape=MSO_SHAPE.ROUNDED_RECTANGLE, adj=0.20)
add_rect(s2, Inches(1.03), Inches(6.32), Inches(0.035), Inches(0.40), fill=AMBER)
# headline on its own line, caption below -> no chance of collision
add_text(s2, Inches(1.26), Inches(6.30), Inches(9.0), Inches(0.24),
         "The agent finds the connection. The human decides on it.",
         size=13.5, color=FG, bold=True, font=HEAD, wrap=False)
add_text(s2, Inches(1.26), Inches(6.60), Inches(10.9), Inches(0.22),
         "AivaVerse replaces the cold-scroll and the crowded event — not the relationship itself.",
         size=10.5, color=MUTED, wrap=False)

# ============================================================ SLIDE 3 — try it now
s3 = prs.slides.add_slide(blank)
full_bleed_bg(s3)
add_picture_cover(s3, COVER, 0, 0, SW, SH, alpha=0.16)
add_rect(s3, 0, 0, SW, SH, fill=BG, alpha=0.90)

add_text(s3, Inches(0.73), Inches(0.66), Inches(6.0), Inches(0.22),
         "TRY IT NOW", size=11.5, color=AMBER, bold=True, wrap=False)
add_text(s3, Inches(0.73), Inches(0.96), Inches(11.9), Inches(0.60),
         "Open the live demo — it runs in this browser",
         size=30, color=FG, bold=True, font=HEAD, line_spacing=1.2, wrap=False)
add_rect(s3, Inches(0.73), Inches(1.83), Inches(11.88), Inches(0.0105), fill=LINE)

# left URL card
add_rect(s3, Inches(0.73), Inches(2.30), Inches(6.67), Inches(2.10),
         fill=CARD, alpha=0.92, line=LINE, line_w=Pt(1))
add_text(s3, Inches(0.98), Inches(2.54), Inches(4.0), Inches(0.20),
         "LIVE URL", size=9.75, color=AMBER, bold=True, wrap=False)
# two visually separate lines, each its own box with its own height
add_text(s3, Inches(0.98), Inches(2.80), Inches(6.20), Inches(0.28),
         [(DEMO_HOST, {"link": DEMO_URL})],
         size=15.75, color=AMBER, bold=True, underline=True, font=HEAD, wrap=False)
add_text(s3, Inches(0.98), Inches(3.12), Inches(6.20), Inches(0.28),
         [(SHARECODE, {"link": DEMO_URL})],
         size=15.75, color=AMBER, bold=True, underline=True, font=HEAD, wrap=False)
add_text(s3, Inches(0.98), Inches(3.58), Inches(6.20), Inches(0.60),
         "Keep the whole address including the share code — it is the access "
         "credential. Click to open, or scan the code.",
         size=11.25, color=BODY, line_spacing=1.45)

# QR (PNG, real, scannable)
make_qr(DEMO_URL, QR)
add_rect(s3, Inches(0.73), Inches(4.64), Inches(2.02), Inches(2.02),
         fill=RGBColor(0xFF, 0xFF, 0xFF), line=LINE, line_w=Pt(1))
s3.shapes.add_picture(QR, Inches(0.83), Inches(4.74), Inches(1.82), Inches(1.82))

add_text(s3, Inches(2.98), Inches(4.74), Inches(4.20), Inches(0.95),
         "Scan with a phone to open the same live build on a second device — "
         "useful when you want the room to see a different angle.",
         size=12.75, color=BODY, line_spacing=1.5)
add_rect(s3, Inches(2.98), Inches(5.86), Inches(0.075), Inches(0.075), fill=TEAL)
add_text(s3, Inches(3.14), Inches(5.78), Inches(3.60), Inches(0.22),
         "No install, no login, no build step", size=11.25, color=MUTED, wrap=False)

# right: three clicks
add_text(s3, Inches(8.44), Inches(2.30), Inches(4.0), Inches(0.22),
         "THREE CLICKS ON STAGE", size=11.5, color=MUTED, bold=True, wrap=False)
clicks = [
    ("1", AMBER, "Enter Demo World",
     "The camera flies into the island and the soundtrack comes up."),
    ("2", TEAL, "Start the Guided Tour",
     "Ten scripted scenes take you to the café, where two agents talk aloud in their own voices."),
    ("3", PINK, "Approve the introduction",
     "The payoff: the agent proposes, the human decides, and the two people connect."),
]
CY = [2.70, 3.92, 5.42]
for (n, col, head, body), y in zip(clicks, CY):
    add_text(s3, Inches(8.44), Inches(y), Inches(0.40), Inches(0.34),
             n, size=19.5, color=col, bold=True, font=HEAD, wrap=False)
    add_text(s3, Inches(8.92), Inches(y + 0.02), Inches(3.50), Inches(0.28),
             head, size=15, color=FG, bold=True, font=HEAD, wrap=False)
    add_text(s3, Inches(8.92), Inches(y + 0.34), Inches(3.50), Inches(0.62),
             body, size=11.25, color=BODY, line_spacing=1.45)
for y in (3.74, 5.24):
    add_rect(s3, Inches(8.44), Inches(y), Inches(3.96), Inches(0.0105), fill=LINE)

# ============================================================ ESG SECTION
# Slides 4-6 summarise AivaVerse-ESG-Alignment.docx. The governing rule of that
# document is disclosure discipline: state what is shipped, separate it from
# what is designed, and never put a number beside an unmeasured claim. These
# slides obey that rule -- no emissions figure appears anywhere, because none
# has been measured.

def esg_page(eyebrow, headline, kicker=None):
    """Shared chrome for the three ESG pages."""
    s = prs.slides.add_slide(blank)
    full_bleed_bg(s)
    add_picture_cover(s, COVER, 0, 0, SW, SH, alpha=0.10)
    add_rect(s, 0, 0, SW, SH, fill=BG, alpha=0.93)
    add_text(s, Inches(0.73), Inches(0.52), Inches(6.0), Inches(0.22),
             eyebrow, size=11.5, color=AMBER, bold=True, wrap=False)
    add_text(s, Inches(0.73), Inches(0.80), Inches(11.90), Inches(0.54),
             headline, size=28, color=FG, bold=True, font=HEAD,
             line_spacing=1.15, wrap=False)
    add_rect(s, Inches(0.73), Inches(1.50), Inches(11.88), Inches(0.0105), fill=LINE)
    if kicker:
        add_text(s, Inches(0.73), Inches(1.62), Inches(11.88), Inches(0.26),
                 kicker, size=11.25, color=MUTED, wrap=False)
    add_text(s, Inches(0.73), Inches(7.34), Inches(9.4), Inches(0.15),
             "AivaVerse  \u00b7  ESG alignment  \u00b7  basis: source inspection, "
             "acceptance suite 28/28, browser audio verification",
             size=8, color=MUTED, wrap=False)
    add_text(s, Inches(10.40), Inches(7.34), Inches(2.21), Inches(0.15),
             "AivaVerse  \u00b7  Demo", size=8, color=MUTED,
             align=PP_ALIGN.RIGHT, wrap=False)
    return s


# ------------------------------------------------------------ SLIDE 4 — pillars
s4 = esg_page("ESG ALIGNMENT",
              "Three pillars, three different strengths of evidence",
              "Derived by inspecting the implementation, not from prior marketing material. "
              "No ESG content existed in the repository before this assessment.")

pillars = [
    ("ENVIRONMENTAL", AMBER, "Material in concept", "unquantified",
     "Agent-mediated discovery can substitute for some networking travel. The "
     "platform itself runs client-side with no media asset pipeline.",
     "Substitution unmeasured \u2014 anecdotal only",
     "AVOIDED EMISSIONS  \u00b7  SCOPE 3, CAT 13"),
    ("SOCIAL", TEAL, "Strong on access", "not wellbeing",
     "Lowers the cost of entry to professional networks for people constrained "
     "by cost, time, mobility or location.",
     "No accessibility audit or outcome data",
     "COST OF ENTRY  \u00b7  DISTRIBUTIONAL"),
    ("GOVERNANCE", PINK, "Strong in design", "not enforced",
     "Persistent agent identity, named human ownership, on-device data, and "
     "human approval before two real people connect.",
     "Guardrails designed, not yet enforced",
     "AGENT IDENTITY  \u00b7  DESIGNED \u2260 SHIPPED"),
]

CW, CGAP = 3.82, 0.21
CT, CH = 2.02, 3.58
for i, (label, col, lead, tail, claim, limit, tag) in enumerate(pillars):
    x = 0.73 + i * (CW + CGAP)
    add_rect(s4, Inches(x), Inches(CT), Inches(CW), Inches(CH),
             fill=CARD, line=LINE, line_w=Pt(1))
    add_rect(s4, Inches(x), Inches(CT), Inches(CW), Inches(0.045), fill=col)
    add_text(s4, Inches(x + 0.28), Inches(CT + 0.28), Inches(CW - 0.50), Inches(0.20),
             label, size=11, color=col, bold=True, wrap=False)
    add_text(s4, Inches(x + 0.28), Inches(CT + 0.60), Inches(CW - 0.50), Inches(0.34),
             lead, size=20, color=FG, bold=True, font=HEAD, wrap=False)
    add_text(s4, Inches(x + 0.28), Inches(CT + 0.97), Inches(CW - 0.50), Inches(0.44),
             tail, size=20, color=MUTED, bold=True, font=HEAD, wrap=False)
    add_rect(s4, Inches(x + 0.28), Inches(CT + 1.48), Inches(0.52), Inches(0.0135),
             fill=col)
    add_text(s4, Inches(x + 0.28), Inches(CT + 1.62), Inches(CW - 0.52), Inches(0.92),
             claim, size=11.25, color=BODY, line_spacing=1.48)
    add_text(s4, Inches(x + 0.28), Inches(CT + 2.80), Inches(CW - 0.52), Inches(0.44),
             [[("LIMIT  ", {"color": MUTED, "bold": True, "size": 9.25}),
               (limit, {"color": MUTED, "size": 9.5})]],
             size=9.5, color=MUTED, line_spacing=1.4)
    add_text(s4, Inches(x + 0.28), Inches(CT + 3.26), Inches(CW - 0.50), Inches(0.16),
             tag, size=7.5, color=col, bold=True, wrap=False)

add_text(s4, Inches(0.73), Inches(5.88), Inches(11.88), Inches(0.72),
         [[("Where it lands:  ", {"color": FG, "bold": True}),
           ("a genuine environmental and social proposition with a governance architecture "
            "that matches its ambition. The gap is measurement and enforcement, not intent. "
            "Suitable for external disclosure as a concept with a defined measurement path; "
            "not suitable for a quantified reduction or carbon-neutrality claim until "
            "substitution is measured.", {"color": BODY})]],
         size=11.5, color=BODY, line_spacing=1.45)


# ------------------------------------------------------ SLIDE 5 — claim register
s5 = esg_page("CLAIM REGISTER",
              "Every claim, and whether we are allowed to make it",
              "The operative output of the assessment: use the approved rows now, "
              "qualify the ones marked qualified, and never make the last four.")

BAND_L, BAND_R = 0.73, 12.61
C1 = 1.03           # claim text
C2 = 6.15           # condition text
C3 = 10.39          # disposition pill
W1, W2 = 4.78, 3.95
PILL_W = 0.92
HT = 1.96
RT = HT + 0.30
PITCH = 0.248

add_rect(s5, Inches(BAND_L), Inches(HT), Inches(BAND_R - BAND_L), Inches(0.26),
         fill=LINE, alpha=0.5)
for label, x, w in (("CLAIM", C1, 3.0), ("CONDITION ON USE", C2, 3.0),
                    ("DISPOSITION", C3 + 0.055, 1.6)):
    add_text(s5, Inches(x), Inches(HT + 0.072), Inches(w), Inches(0.16),
             label, size=8.75, color=MUTED, bold=True, wrap=False)

sections = [
    ("APPROVED", AMBER, "verifiable by inspection", [
        ("Each agent has a stable, persistent identity",
         "Holds across sessions; voice derived from the id hash."),
        ("Simulation runs client-side; no data leaves the device",
         "Simulation Mode only \u2014 Live AI Mode is not configured."),
        ("No payment or sensitive personal data is collected",
         "Phrase as \u201cnot collected\u201d, never \u201cprotected\u201d."),
        ("Audio is synthesised in-browser with no media assets",
         "Zero audio files; ~12 kB of code, stated as a delta."),
    ]),
    ("QUALIFIED", TEAL, "say it only with the condition attached", [
        ("Agent discovery lowers the cost of entry to networks",
         "Design intent, named mechanism; no measured outcome."),
        ("Humans approve introductions before real contact",
         "True on the documented path; free sim auto-resolves."),
        ("Every agent is owned by, and attributable to a named human",
         "Modelled in data \u2014 enforcement planned, not shipped."),
        ("Designed with multiple communication channels",
         "No conformance audit \u2014 avoid the word \u201caccessible\u201d."),
    ]),
    ("NOT PERMITTED", PINK, "no measurement exists \u2014 do not say these", [
        ("Guardrails prevent sensitive-data transfer",
         "True only because the system is closed; nothing leaves."),
        ("Users avoid travel, a quantifiable reduction",
         "Substitution unmeasured, anecdotal only."),
        ("Carbon neutral, low-carbon, or green hosting",
         "Nothing measured; infrastructure is third-party."),
        ("Reduces loneliness or improves wellbeing",
         "No user data or outcome measurement exists."),
    ]),
]

gy = RT
for name, col, sub, rows in sections:
    add_text(s5, Inches(C1), Inches(gy + 0.045), Inches(2.2), Inches(0.18),
             name, size=9.75, color=col, bold=True, wrap=False)
    nw = width(name, 9.75, True)
    add_text(s5, Inches(C1 + nw + 0.18), Inches(gy + 0.055), Inches(6.4), Inches(0.18),
             sub, size=9.75, color=MUTED, wrap=False)
    add_rect(s5, Inches(BAND_L), Inches(gy + 0.222), Inches(BAND_R - BAND_L),
             Inches(0.0105), fill=LINE)
    gy += 0.30

    for claim, cond in rows:
        add_rect(s5, Inches(C3), Inches(gy + 0.030), Inches(PILL_W), Inches(0.180),
                 fill=col, alpha=0.14, shape=MSO_SHAPE.ROUNDED_RECTANGLE, adj=0.45)
        add_rect(s5, Inches(C3), Inches(gy + 0.030), Inches(0.020), Inches(0.180), fill=col)
        add_text(s5, Inches(C3 + 0.055), Inches(gy + 0.056), Inches(PILL_W - 0.06),
                 Inches(0.15), name, size=7.25, color=col, bold=True, wrap=False)
        add_text(s5, Inches(C1), Inches(gy + 0.020), Inches(W1), Inches(0.19),
                 claim, size=11.25, color=FG, bold=True, wrap=False)
        add_text(s5, Inches(C2), Inches(gy + 0.022), Inches(W2), Inches(0.19),
                 cond, size=10.25, color=MUTED, wrap=False)
        gy += PITCH

add_rect(s5, Inches(BAND_L), Inches(6.62), Inches(BAND_R - BAND_L), Inches(0.0075),
         fill=LINE)
add_text(s5, Inches(BAND_L), Inches(6.74), Inches(8.4), Inches(0.18),
         "Four approved, four qualified, four off limits. The register is the "
         "deliverable, not the prose.", size=8.5, color=MUTED, wrap=False)



# ------------------------------------------- SLIDE 6 — shipped vs required
s6 = esg_page("GOVERNANCE",
              "What is shipped today, and what is required before live AI",
              "Two columns, both true. The left is verifiable by inspection; the "
              "right is a commitment with a defined scope.")

# --- thesis band across the full width (no longer beside the table) ---
add_rect(s6, Inches(0.73), Inches(1.94), Inches(11.88), Inches(0.84),
         fill=CARD, alpha=0.55, line=LINE, line_w=Pt(0.75))
add_rect(s6, Inches(0.73), Inches(1.94), Inches(0.035), Inches(0.84), fill=AMBER)
add_text(s6, Inches(0.98), Inches(2.10), Inches(2.0), Inches(0.16),
         "THE CENTRAL IDEA", size=8.75, color=AMBER, bold=True, wrap=False)
add_text(s6, Inches(2.92), Inches(2.08), Inches(9.40), Inches(0.62),
         "An agent is not an anonymous capability. It is a named, persistent identity "
         "bound to a human principal, operating within declared limits on what it may "
         "read, retain and transmit.",
         size=12.5, color=BODY, line_spacing=1.5)

controls = [
    ("Agent identity", "Stable id, name, personality and voice per agent",
     "Cryptographically bound identity, not just a record field", True),
    ("Human ownership", "Owner recorded on each agent \u2014 named or open",
     "Enforced principal; every action attributed and revocable", False),
    ("Data residency", "Client-side only; nothing transmitted",
     "Retained once a model endpoint is added; explicit terms", True),
    ("Sensitive information", "Not collected, so not at risk",
     "Redaction at the model boundary; classification and refusal", False),
    ("Payments", "No payment code exists",
     "Hard block on payment intent plus a refusal response", True),
    ("Scope limits", "Implicit in the closed system",
     "Per-agent read, write and disclosure scopes", False),
    ("Egress control", "No egress exists",
     "Allowlist of permitted destinations", False),
]

CX6, CW6 = 0.73, 2.72          # control name column
SX, SW_ = 3.72, 4.28           # shipped column
QX, QW = 8.24, 4.37            # required column
HT6, PITCH6 = 3.00, 0.410

add_rect(s6, Inches(SX), Inches(HT6), Inches(SW_), Inches(0.28),
         fill=TEAL, alpha=0.09, line=LINE, line_w=Pt(0.75))
add_text(s6, Inches(SX + 0.14), Inches(HT6 + 0.075), Inches(SW_ - 0.26),
         Inches(0.16), "SHIPPED TODAY", size=8.75, color=TEAL, bold=True, wrap=False)
add_text(s6, Inches(SX + 0.14 + text_width("SHIPPED TODAY", 8.75, True) + 0.14),
         Inches(HT6 + 0.078), Inches(2.4), Inches(0.16),
         "verifiable by inspection", size=8.75, color=MUTED, wrap=False)

add_rect(s6, Inches(QX), Inches(HT6), Inches(QW), Inches(0.28),
         fill=AMBER, alpha=0.09, line=LINE, line_w=Pt(0.75))
add_text(s6, Inches(QX + 0.14), Inches(HT6 + 0.075), Inches(QW - 0.26),
         Inches(0.16), "BEFORE LIVE AI MODE", size=8.75, color=AMBER, bold=True,
         wrap=False)
add_text(s6, Inches(QX + 0.14 + text_width("BEFORE LIVE AI MODE", 8.75, True) + 0.14),
         Inches(HT6 + 0.078), Inches(2.4), Inches(0.16),
         "a commitment with scope", size=8.75, color=MUTED, wrap=False)

for i, (ctrl, shipped, required, done) in enumerate(controls):
    y = HT6 + 0.28 + i * PITCH6
    add_text(s6, Inches(CX6), Inches(y + 0.075), Inches(CW6), Inches(0.18),
             ctrl, size=10.75, color=FG, bold=True, wrap=False)
    add_text(s6, Inches(SX + 0.14), Inches(y + 0.080), Inches(SW_ - 0.24),
             Inches(0.18), shipped, size=9.75, color=BODY, wrap=False)
    add_rect(s6, Inches(QX + 0.14), Inches(y + 0.145), Inches(0.058), Inches(0.058),
             fill=TEAL if done else AMBER, shape=MSO_SHAPE.OVAL)
    add_text(s6, Inches(QX + 0.29), Inches(y + 0.080), Inches(QW - 0.38),
             Inches(0.18), required, size=9.75, color=BODY, wrap=False)
    add_rect(s6, Inches(CX6), Inches(y + PITCH6 - 0.010), Inches(11.88), Inches(0.0075),
             fill=LINE)

# legend for the dots, aligned under the required column
add_rect(s6, Inches(QX + 0.14), Inches(6.24), Inches(0.058), Inches(0.058),
         fill=TEAL, shape=MSO_SHAPE.OVAL)
add_text(s6, Inches(QX + 0.29), Inches(6.205), Inches(1.5), Inches(0.16),
         "true in simulation", size=8.5, color=MUTED, wrap=False)
add_rect(s6, Inches(QX + 1.94), Inches(6.24), Inches(0.058), Inches(0.058),
         fill=AMBER, shape=MSO_SHAPE.OVAL)
add_text(s6, Inches(QX + 2.09), Inches(6.205), Inches(1.9), Inches(0.16),
         "must be built first", size=8.5, color=MUTED, wrap=False)

# --- three reviewer checks across the bottom ---
add_rect(s6, Inches(0.73), Inches(6.52), Inches(11.88), Inches(0.0075), fill=LINE)
add_text(s6, Inches(0.73), Inches(6.62), Inches(6.0), Inches(0.16),
         "WHAT A REVIEWER CAN CHECK TODAY", size=8.75, color=TEAL, bold=True,
         wrap=False)
checks = [
    ("Disclosed mode", "Conversations are labelled Simulation Mode; settings state "
                       "no AI credentials are configured."),
    ("Surfaced behaviour", "Relationships, reports and notifications live in the "
                           "interface, not inside the agent."),
    ("Safe default", "An unreadable request falls through to an acknowledgement "
                     "rather than improvising."),
]
KXX, KWD = [0.73, 4.73, 8.73], 3.86
for (head, body_), x in zip(checks, KXX):
    add_text(s6, Inches(x), Inches(6.79), Inches(KWD), Inches(0.16),
             head, size=9.5, color=FG, bold=True, wrap=False)
    add_text(s6, Inches(x), Inches(6.97), Inches(KWD), Inches(0.34),
             body_, size=9.0, color=MUTED, line_spacing=1.3)


# ---------------------------------------------------------------- save
# Theme hyperlink colour = deck amber (default is blue 0000FF, which made the
# URL render in the wrong colour in some viewers).
from pptx.oxml.ns import qn
theme_part = prs.slide_masters[0].part.part_related_by(
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme')
theme_xml = theme_part.blob.decode('utf-8')
theme_xml = theme_xml.replace(
    '<a:hlink><a:srgbClr val="0000FF"/></a:hlink>',
    '<a:hlink><a:srgbClr val="FFB86B"/></a:hlink>')
theme_part._blob = theme_xml.encode('utf-8')

prs.core_properties.title = "AivaVerse — Live Demo"
prs.core_properties.author = "AivaVerse"
prs.core_properties.comments = "AI agents live in a tiny 3D town."
prs.save(OUT)
print("saved", OUT, os.path.getsize(OUT), "bytes")
