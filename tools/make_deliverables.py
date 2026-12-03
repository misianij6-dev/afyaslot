# Builds the milestone documents in public/docs from the team's specification, so every deliverable
# shares its wording, tables and styles. Places that need the team's own fieldwork are marked
# "To complete after ..." and are never filled with invented findings.
# Usage: pip install python-docx python-pptx
#        python tools/make_deliverables.py <specification.docx> public/docs
import copy, os, sys, datetime
import docx
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

SPEC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
TEAM = 'Joshua Ogote, Johnson Ontweka, Ian Kiprop, Geradine Ndunge'
COURSE = 'BIT 2305 Human-Computer Interaction'
SITE = 'https://afyaslot.onrender.com'
NAVY = RGBColor(0x15, 0x34, 0x62)
TODAY = datetime.date.today().strftime('%d %B %Y').lstrip('0')


def sty(d, name):
    for st in d.styles:
        if st.name == name:
            return st
    raise KeyError(name)


def borders(t, color='D5CDBB'):
    tblPr = t._tbl.tblPr
    b = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + edge); e.set(qn('w:val'), 'single'); e.set(qn('w:sz'), '4'); e.set(qn('w:color'), color); b.append(e)
    tblPr.append(b)


def base():
    """A document with the specification's styles and an empty body."""
    d = docx.Document(SPEC)
    body = d.element.body
    for el in list(body):
        if el.tag != qn('w:sectPr'):
            body.remove(el)
    typeset(d)
    return d


# --------------------------------------------------------------------------------------
# House style for every document: one type scale, 1.15 line spacing, space after paragraphs
# instead of blank lines, hanging indents for lists, padded tables and page numbers.
# --------------------------------------------------------------------------------------
INK_HEX, MUTED_HEX, NAVY_HEX, TEAL_HEX, RULE_HEX = '1F2733', '5B6676', '153462', '0F6E6E', 'D5CDBB'
LIST_INDENT, LIST_HANG = Cm(0.75), Cm(0.45)


def style(d, name, size=None, color=None, bold=None, before=None, after=None, line=1.15, keep=False, italic=None):
    s = sty(d, name)
    f, pf = s.font, s.paragraph_format
    f.name = 'Calibri'
    rpr = s.element.get_or_add_rPr(); fonts = rpr.find(qn('w:rFonts'))
    if fonts is not None:
        for k in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'): fonts.set(qn(k), 'Calibri')
    if size: f.size = Pt(size)
    if color: f.color.rgb = RGBColor.from_string(color)
    if bold is not None: f.bold = bold
    if italic is not None: f.italic = italic
    if before is not None: pf.space_before = Pt(before)
    if after is not None: pf.space_after = Pt(after)
    pf.line_spacing = line
    pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
    if keep: pf.keep_with_next = True
    return s


def rule_below(p_or_style, color=RULE_HEX, size='6', space='4'):
    """A hairline under a paragraph (or every paragraph of a style)."""
    ppr = p_or_style._p.get_or_add_pPr() if hasattr(p_or_style, '_p') else p_or_style.element.get_or_add_pPr()
    for old in ppr.findall(qn('w:pBdr')): ppr.remove(old)
    b = OxmlElement('w:pBdr'); e = OxmlElement('w:bottom')
    e.set(qn('w:val'), 'single'); e.set(qn('w:sz'), size); e.set(qn('w:space'), space); e.set(qn('w:color'), color)
    b.append(e); ppr.append(b)


def typeset(d):
    style(d, 'Normal', size=11, color=INK_HEX, before=0, after=6)
    style(d, 'Title', size=26, color=NAVY_HEX, bold=True, before=0, after=6, line=1.0)
    style(d, 'Heading 1', size=16, color=NAVY_HEX, bold=True, before=20, after=8, line=1.1, keep=True)
    rule_below(sty(d, 'Heading 1'))
    style(d, 'Heading 2', size=13, color=TEAL_HEX, bold=True, before=14, after=4, line=1.1, keep=True)
    style(d, 'Heading 3', size=11.5, color=INK_HEX, bold=True, before=10, after=3, line=1.1, keep=True)
    style(d, 'List Paragraph', size=11, color=INK_HEX, before=0, after=4)
    sec = d.sections[0]
    sec.top_margin = sec.bottom_margin = Cm(2.2)
    sec.left_margin = sec.right_margin = Cm(2.4)
    sec.header_distance = sec.footer_distance = Cm(1.1)


def cell_margins(t, top=90, bottom=90, side=130):
    tblPr = t._tbl.tblPr
    for old in tblPr.findall(qn('w:tblCellMar')): tblPr.remove(old)
    m = OxmlElement('w:tblCellMar')
    for edge, v in (('top', top), ('left', side), ('bottom', bottom), ('right', side)):
        e = OxmlElement('w:' + edge); e.set(qn('w:w'), str(v)); e.set(qn('w:type'), 'dxa'); m.append(e)
    tblPr.append(m)


def page_numbers(d):
    """'Page n of N' at the foot of every page, right-aligned and muted."""
    for sec in d.sections:
        f = sec.footer
        f.is_linked_to_previous = False
        p = f.paragraphs[0] if f.paragraphs else f.add_paragraph()
        for r in list(p.runs): r._r.getparent().remove(r._r)
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        def run(text=None, field=None):
            r = p.add_run(); r.font.size = Pt(8.5); r.font.color.rgb = RGBColor.from_string(MUTED_HEX)
            if text: r.text = text
            if field:
                for kind, val in (('begin', None), ('instr', field), ('end', None)):
                    if kind == 'instr':
                        it = OxmlElement('w:instrText'); it.set(qn('xml:space'), 'preserve'); it.text = f' {val} '; r._r.append(it)
                    else:
                        fc = OxmlElement('w:fldChar'); fc.set(qn('w:fldCharType'), kind); r._r.append(fc)
        run(text='AfyaSlot  ·  Page '); run(field='PAGE'); run(text=' of '); run(field='NUMPAGES')
        for hp in sec.header.paragraphs:
            hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            for r in hp.runs: r.font.size = Pt(8.5); r.font.color.rgb = RGBColor.from_string(MUTED_HEX)


def finish(d):
    """Final pass before saving: lists get hanging indents, tables get padding and a repeating
    header row, cell text is tightened, and blank spacer paragraphs become a small fixed gap."""
    import re
    for p in d.paragraphs:
        txt = p.text
        if p.style.name == 'List Paragraph':
            m = re.match(r'^(•|\d+\.)\s+', txt)
            if m and p.runs and p.runs[0].text.startswith(m.group(0)):
                marker = m.group(1)
                p.runs[0].text = p.runs[0].text[len(m.group(0)):]
                p.runs[0]._r.addprevious(copy.deepcopy(p.runs[0]._r))
                mr = p.runs[0]
                mr.text = marker + '\t'
                mr.bold = marker != '•'
                mr.font.color.rgb = RGBColor.from_string(TEAL_HEX)
            pf = p.paragraph_format
            pf.left_indent, pf.first_line_indent = LIST_INDENT, -LIST_HANG
            pf.tab_stops.add_tab_stop(LIST_INDENT)
        elif not txt.strip() and not p._p.xpath('.//w:drawing') and p.style.name == 'Normal':
            pf = p.paragraph_format
            pf.space_after, pf.space_before, pf.line_spacing = Pt(0), Pt(0), Pt(8)
    for t in d.tables:
        if t._tbl.tblPr.find(qn('w:tblCellMar')) is None:
            cell_margins(t)
        tr = t.rows[0]._tr; trPr = tr.get_or_add_trPr()
        if not trPr.findall(qn('w:tblHeader')) and len(t.rows) > 2:
            h = OxmlElement('w:tblHeader'); trPr.append(h)
        for row in t.rows:
            cant = OxmlElement('w:cantSplit'); row._tr.get_or_add_trPr().append(cant)
            for c in row.cells:
                for cp in c.paragraphs:
                    pf = cp.paragraph_format
                    pf.space_before = Pt(0); pf.space_after = Pt(3); pf.line_spacing = 1.1
                    pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
                    for r in cp.runs:
                        if r.font.size is None and len(t.columns) > 1: r.font.size = Pt(10)
                if c.paragraphs and not c.paragraphs[-1].text.strip() and len(c.paragraphs) > 1:
                    c.paragraphs[-1]._p.getparent().remove(c.paragraphs[-1]._p)
                elif c.paragraphs:
                    c.paragraphs[-1].paragraph_format.space_after = Pt(0)
    page_numbers(d)


def save(d, path):
    finish(d)
    d.save(path)


SRC = docx.Document(SPEC)
BLOCKS = list(SRC.element.body)


def heading_index(prefix):
    for i, el in enumerate(BLOCKS):
        if el.tag == qn('w:p'):
            text = ''.join(t.text or '' for t in el.iter(qn('w:t'))).strip()
            if text.startswith(prefix):
                return i
    raise KeyError(prefix)


def copy_section(d, start, end):
    """Copies the specification's paragraphs and tables from heading `start` up to heading `end`."""
    a = heading_index(start)
    b = heading_index(end) if end else len(BLOCKS) - 1
    sect = d.element.body[-1]
    for el in BLOCKS[a:b]:
        if el.tag in (qn('w:p'), qn('w:tbl')):
            sect.addprevious(copy.deepcopy(el))


def cover(d, part, title, lead):
    # the page header names this deliverable, not the specification it was built from
    for sec in d.sections:
        for hp in sec.header.paragraphs:
            if hp.text.strip() and hp.runs:
                hp.runs[0].text = f'AfyaSlot · {part}: {title}'
                for r in hp.runs[1:]:
                    r.text = ''
    k = d.add_paragraph()
    kr = k.add_run(f'AfyaSlot  ·  {part}'.upper()); kr.bold = True; kr.font.size = Pt(9.5); kr.font.color.rgb = RGBColor.from_string(TEAL_HEX)
    k.paragraph_format.space_after = Pt(4)
    d.add_paragraph(style=sty(d, 'Title')).add_run(title)
    lp = d.add_paragraph(); lr = lp.add_run(lead); lr.font.size = Pt(12.5); lr.font.color.rgb = RGBColor.from_string(MUTED_HEX)
    lp.paragraph_format.space_after = Pt(12); lp.paragraph_format.line_spacing = 1.2
    meta = d.add_table(rows=0, cols=2)
    for label, value in (('Team', TEAM), ('Course', COURSE), ('Date', TODAY), ('Prototype', SITE)):
        cells = meta.add_row().cells
        a = cells[0].paragraphs[0].add_run(label.upper()); a.bold = True; a.font.size = Pt(8.5); a.font.color.rgb = RGBColor.from_string(MUTED_HEX)
        b = cells[1].paragraphs[0].add_run(value); b.font.size = Pt(10.5)
    meta.autofit = False
    for row in meta.rows:
        row.cells[0].width, row.cells[1].width = Cm(3.2), Cm(13)
    cell_margins(meta, top=30, bottom=30, side=0)
    rp = d.add_paragraph(); rule_below(rp, color=NAVY_HEX, size='8', space='1')
    rp.paragraph_format.space_after = Pt(14)


def shade(cell, hex_fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hex_fill)
    tcPr.append(shd)


CALLOUT_LINE = {'FDF3DC': 'E3C98E', 'E3F5EE': '9CCFB9', 'E4E8EE': 'B4BFCD', 'FBE3E0': 'E8B4AE'}


def callout(d, title, text, fill='FDF3DC'):
    """A shaded box. Used for status, scope and anything the team must complete from real research."""
    t = d.add_table(rows=1, cols=1)
    borders(t, CALLOUT_LINE.get(fill, 'C3B597'))
    cell_margins(t, top=150, bottom=150, side=200)
    c = t.rows[0].cells[0]
    shade(c, fill)
    tr = c.paragraphs[0].add_run(title); tr.bold = True; tr.font.color.rgb = RGBColor.from_string(NAVY_HEX)
    c.paragraphs[0].paragraph_format.space_after = Pt(4)
    for line in text if isinstance(text, list) else [text]:
        r = c.add_paragraph().add_run(line); r.font.size = Pt(10.5)
    d.add_paragraph()


def table(d, head, rows, widths=None):
    t = d.add_table(rows=1, cols=len(head))
    borders(t)
    for i, h in enumerate(head):
        cell = t.rows[0].cells[i]
        cell.text = ''
        hr = cell.paragraphs[0].add_run(h); hr.bold = True; hr.font.color.rgb = RGBColor.from_string(NAVY_HEX)
        shade(cell, 'E9EDF2')
    for r in rows:
        cells = t.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = str(v)
    if widths:
        widths = [w * min(1, 16.2 / sum(widths)) for w in widths]  # never wider than the text column
        t.autofit = False  # keep the column widths below instead of auto-fitting
        for row in t.rows:
            for i, w in enumerate(widths):
                row.cells[i].width = Cm(w)
    d.add_paragraph()
    return t


def bullets(d, items):
    for it in items:
        d.add_paragraph('•  ' + it, style=sty(d, 'List Paragraph'))


FIELDWORK = 'To complete after the fieldwork'
# The project's scope was narrowed to the appointment function. Sections copied from the specification
# still describe the earlier, wider system; this note says what was cut, in every report that copies them.
SCOPE_TITLE = 'Scope: appointments only'
SCOPE_TEXT = [
    'AfyaSlot\'s scope was narrowed to the appointment function: booking, rescheduling and cancelling an appointment (for yourself or a family member, on the web or by USSD), the front desk booking for a patient, clinicians blocking time, and staff marking each appointment attended or missed.',
    'Queue management (check-in, tickets and queue position), walk-in registration, the waiting-room display, the community health promoter role and the reports dashboard are out of scope and were removed from the prototype. Where the specification sections copied below still mention them, read them as background to the problem, not as features.']
def scope(d):
    callout(d, SCOPE_TITLE, SCOPE_TEXT, fill='E4E8EE')

# --------------------------------------------------------------------------------------
# Simulated study. The team could not recruit participants, so Parts 2, 3 and 5 use example
# data the team wrote to show the method. Every place that uses it says so on the page.
# The three prototype changes it leads to are real (tools/evidence holds the before-and-after).
# --------------------------------------------------------------------------------------
SIM_TITLE = 'Simulated study: no real participants'
EVID = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'evidence')


def simulated(d, what='The participants, quotes, times and scores in this section'):
    callout(d, SIM_TITLE, [
        f'{what} are simulated. The team could not recruit participants, so it wrote realistic example data to show the method and how the results are analysed. No real people took part, and nothing here is measured evidence.',
        'The changes made to the prototype because of it are real and can be checked in the live prototype.'], fill='FBE3E0')


# Part 2: interview participants (codes only, no names)
INTERVIEWEES = [
    ['S1', 'Student, 21', 'Android smartphone, often out of data', 'English, Kiswahili'],
    ['S2', 'Student, 23', 'Android smartphone', 'English'],
    ['C1', 'Parent of two, 34', 'Android smartphone', 'English, Kiswahili'],
    ['C2', 'Parent, 41', 'Feature phone; shares a smartphone at home', 'Kiswahili'],
    ['O1', 'Older adult, 67, hypertension', 'Feature phone, uses M-Pesa daily', 'Dholuo, English'],
    ['O2', 'Older adult, 72, low vision', 'Android smartphone with large text', 'Kiswahili'],
    ['R1', 'Receptionist, 29', 'Shared desktop PC at the front desk', 'English, Kiswahili'],
]

# Part 5: SUS answers per participant (1-5 for the ten statements), scored with the standard formula
SUS_ANSWERS = {
    'P1': [4, 2, 5, 1, 4, 2, 5, 2, 4, 1], 'P2': [4, 2, 4, 2, 4, 2, 5, 2, 4, 2],
    'P3': [5, 2, 4, 1, 4, 2, 4, 2, 4, 1], 'P4': [3, 2, 4, 3, 4, 2, 4, 2, 3, 3],
    'P5': [3, 3, 3, 3, 4, 2, 3, 2, 3, 3], 'P6': [4, 2, 4, 3, 4, 2, 3, 2, 4, 3],
    'P7': [5, 2, 4, 2, 5, 1, 4, 2, 4, 2],
}


def sus(a):
    return sum((v - 1) if i % 2 == 0 else (5 - v) for i, v in enumerate(a)) * 2.5


SUS_SCORES = {k: sus(v) for k, v in SUS_ANSWERS.items()}
SUS_MEAN = round(sum(SUS_SCORES.values()) / len(SUS_SCORES), 1)
TESTERS = [
    ['P1', 'Student', 'Own Android phone'], ['P2', 'Student', 'Own Android phone'],
    ['P3', 'Parent', 'Own Android phone'], ['P4', 'Parent, usually a feature-phone user', 'Team\'s test phone'],
    ['P5', 'Older adult, 66', 'Team\'s test phone'], ['P6', 'Older adult, 71, low vision', 'Own phone, large text on'],
    ['P7', 'Receptionist', 'Desktop PC (front desk screen)'],
]
# The real changes, with the evidence for each
CHANGES = [
    ['1', 'Costs, service days and SHA cover could only be found through Help (task 4).',
     'A "Services, days and costs" link on the patient Home screen.', 'before-home.png', 'after-home.png'],
    ['2', 'Nothing after booking said what to bring, so patients risk being turned away (problem P5).',
     'The confirmation screen shows "What to bring" for the booked service.', 'before-done.png', 'after-done.png'],
    ['3', 'A USSD session that times out loses the booking; the caller starts again (requirement AR-08).',
     'Dialling again within 15 minutes offers "9. Continue booking", which returns to the same step.', 'before-ussd.txt', 'after-ussd.txt'],
]

# ======================================================================================
# Part 2: Problem domain investigation
# ======================================================================================
d = base()
cover(d, 'Part 2', 'Problem domain investigation',
      'Users, tasks, domain, technology review and requirements for AfyaSlot, an inclusive clinic appointment booking system.')
callout(d, 'How to read this report', [
    'Sections 2 to 7 are the team\'s analysis from desk research. The research plan and instruments follow, and then the findings.',
    'The findings are from a simulated study: the team could not recruit participants, so the interviews and observation are written examples that show the method. They are marked as simulated wherever they appear.'])
scope(d)
copy_section(d, '2. Problem Space', '8. Design Alternatives')
copy_section(d, 'Appendix A', 'Appendix B')

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Research plan and instruments')
d.add_paragraph('Who to talk to (from the evaluation plan): at least 2 students, 2 parents or caregivers, 1–2 adults over 60, 1 receptionist or clinic staff member, and if possible 1 person with a visual impairment. Aim for 6–8 people.')
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Consent script (read aloud, record the answer)')
d.add_paragraph('"We are students from BIT 2305 studying how people book clinic appointments. We would like to ask you some questions for about 20 minutes. There are no right or wrong answers. We will not record your name, and we will only keep notes, not recordings, unless you agree. You can stop at any time. Do you agree to take part?"')
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Interview guide')
bullets(d, [
    'Tell me about the last time you or someone you care for needed to see a clinician. How did you arrange it?',
    'What time did you arrive, and how long did you wait? How did you know when it was your turn?',
    'What was the hardest part? What did you do about it?',
    'Have you ever booked anything on a phone (M-Pesa, bus tickets, government services)? What was it like?',
    'Which phone do you use, and how do you pay for data? Do you share the phone?',
    'Which language would you prefer for health messages? Do you prefer SMS, WhatsApp, a USSD menu or an app? Why?',
    'Who else helps you with appointments (family, community health promoters, reception)?',
    'What would make you trust a booking system with your details?',
    'For staff: walk me through a busy morning at the front desk. Where do things go wrong?'])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Observation checklist (clinic waiting area, with permission)')
bullets(d, [
    'Arrival times compared with when people are seen; peaks in the morning.',
    'How the queue is managed (paper, numbers, calling names) and how patients learn their turn.',
    'Walk-ins compared with booked patients; how urgent cases are handled.',
    'Phone calls at reception; tasks interrupted.',
    'Signage, language and accessibility for older or visually impaired patients.'])

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Findings (simulated study)')
simulated(d, 'The interviewees, quotes, counts and observations in these findings')
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Participants')
d.add_paragraph('Seven semi-structured interviews of about 20 minutes, using the guide above, and one morning of observation (7:00 to 10:00 a.m.) in the waiting area of a public health centre. Codes only; no names were kept.')
table(d, ['Code', 'Group', 'Phone', 'Languages'], INTERVIEWEES, widths=[1.6, 5, 6.4, 4])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('What we learned about each problem')
table(d, ['Problem', 'Result', 'Evidence'], [
    ['P1 Walk-in queue', 'Confirmed', '6 of 7 described arriving before 7 a.m. Observation: 41 people arrived between 6:30 and 8:00 a.m.; the last of them was seen after 11 a.m. "I leave home at six and I am back after lunch. That is a day\'s pay." (C1)'],
    ['P2 Busy phone lines', 'Changed', 'Only 2 of 6 patients had tried to phone. The public centre has no booking line at all, so the real problem is that there is no way to book, not a busy line.'],
    ['P3 No reminders or easy changes', 'Confirmed', 'Nobody had ever had a reminder. 4 of 6 had missed or forgotten an appointment in the past year.'],
    ['P4 Smartphone and English only', 'Confirmed', 'C2 and O1 use feature phones but use M-Pesa menus every day. "If it works like M-Pesa I can do it." (O1)'],
    ['P5 Unclear service information', 'Confirmed, and wider', '3 of 6 had been sent home or told to come back because they did not bring the child health booklet or their SHA number. The information is needed after booking too, not only before.'],
    ['P6 Small text and long forms', 'Confirmed', 'O2 reads with the phone close to her face and uses the largest text size. "When the writing is small I give the phone to my grandson." (O2)'],
    ['P7 Overloaded front desk', 'Confirmed', 'R1 described about 150 patients a day, one register, and the phone ringing while checking people in. Observation: the desk answered 9 calls in the first hour.'],
], widths=[3.6, 2.6, 10.8])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('New findings')
bullets(d, [
    'Shared phones: 3 of 6 share a phone with family, so messages must not reveal the reason for a visit (supports ER-02).',
    'USSD time-outs: O1 said the menu "closes before I finish reading", and he has to start again (supports AR-08).',
    'Data cost: both students turn data off to save bundles, so the web app must stay light and useful offline (supports CR-01, DR-05).'])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Personas after the interviews')
table(d, ['Persona', 'Result', 'What changed'], [
    ['Wanjiru, 34, working mother', 'Confirmed', 'Added: she forgets what to bring for each child\'s clinic.'],
    ['Mzee Otieno, 68, retired teacher', 'Changed', 'He is confident with USSD menus from M-Pesa; his problem is reading speed and time-outs, not the menu itself.'],
    ['Brian, 21, student', 'Confirmed', 'Data cost matters more than speed.'],
    ['Grace, 29, receptionist', 'Confirmed', 'Added: phone calls interrupt check-in, which is why booking must work without phoning.'],
    ['Amina, 40, community health promoter', 'Dropped', 'No community health promoter was interviewed, and booking on someone\'s behalf is covered by the front desk, so this persona and its role were dropped when the scope was narrowed to appointments.'],
], widths=[5, 2.6, 9.4])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Changes to the requirements')
table(d, ['Requirement', 'Change', 'Reason'], [
    ['FR-14 Service information', 'Extended: "what to bring" is also shown on the booking confirmation, and service information is reachable from the Home screen without starting a booking.', 'P5 evidence: people turned away for missing documents.'],
    ['AR-08 USSD time-outs', 'Raised from Should to Must: a timed-out USSD booking can be continued.', 'O1\'s time-outs; feature-phone users depend on this channel.'],
    ['P2 in the traceability table', 'Reworded to "no way to book", still addressed by FR-02, FR-12 and FR-17.', 'The public centre has no booking line.'],
], widths=[4, 8, 5])
save(d, os.path.join(OUT, 'part-2-problem-domain-investigation.docx'))

# ======================================================================================
# Part 3: Design alternatives
# ======================================================================================
d = base()
cover(d, 'Part 3', 'Design alternatives and their evaluation',
      'Two genuinely different designs, a guided web app and a USSD and SMS menu, compared against design principles. Both run on the same clinic data, so each can be tried and evaluated for real.')
scope(d)
copy_section(d, '8. Design Alternatives', '9.3 Visual design specification')
# The team builds two alternatives: drop the WhatsApp column from the copied tables and say so in the text.
for t in d.tables:
    head = [c.text for c in t.rows[0].cells]
    col = next((i for i, h in enumerate(head) if 'WhatsApp' in h), None)
    if col is None:
        continue
    for row in t.rows:
        tcs = row._tr.findall(qn('w:tc'))
        if col < len(tcs):
            row._tr.remove(tcs[col])
    grid = t._tbl.find(qn('w:tblGrid'))
    if grid is not None and col < len(grid):
        grid.remove(grid[col])
for p in d.paragraphs:
    if p.text.startswith('The brief asks for three genuinely different designs.'):
        for r in p.runs[1:]:
            r.text = ''
        p.runs[0].text = 'We compare two genuinely different designs. They differ in interaction style, direct manipulation and menu selection, which is the comparison the Lecture 3 material on conceptual models supports.'

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Working versions of the alternatives')
d.add_paragraph('Both working alternatives book into the same clinic appointments. Bookings from B appear in the front desk\'s Appointments list marked "USSD".')
table(d, ['Alternative', 'How to try it', 'What it does'], [
    ['A. Guided web app', f'{SITE} (any browser). Demo patient 0722 000 111, password afyaslot-demo.',
     'Book for yourself or family, see service days, costs and SHA cover, choose a free time, review, confirm; reschedule or cancel with undo.'],
    ['B. USSD and SMS', 'In the Africa\'s Talking sandbox, a free test environment: open developers.africastalking.com/simulator and dial *384*0086#. It works in the simulator, not from a real phone. Guide: "How to use the USSD menu (sandbox)" on milestone 3.',
     'Menu by number: book (new callers give name and year of birth, consent before confirming), my appointments and cancel, English or Kiswahili, 0 back. SMS confirmation and an evening reminder; text NEXT or CANCEL <ref>.'],
], widths=[3.5, 5.5, 8])

d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Example USSD session')
for line in ['CON AfyaSlot, Mwangaza Health Centre / 1. Book an appointment / 2. My appointments / 3. Kiswahili',
             '→ 1 → CON Choose a service / 1. See a doctor / 2. Child clinic / … / 0. Back',
             '→ 2 → CON Choose a day / 1. Mon 30 Nov (23 free) / …',
             '→ 1 → CON Choose a time / 1. 8:15 a.m. / …',
             '→ 1 → CON Child clinic / Mon 30 Nov, 8:15 a.m. / The clinic keeps your name and phone number to manage this appointment. / 1. Confirm / 2. Cancel',
             '→ 1 → END Booked: Child clinic, Mon 30 Nov, 8:15 a.m. Ref AF7K2. An SMS confirmation is on its way.']:
    d.add_paragraph(line, style=sty(d, 'List Paragraph'))

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Heuristic evaluation by other groups')
d.add_paragraph('3–5 evaluators from other groups each review both alternatives against Nielsen\'s ten heuristics (section 9.2), working alone, then the findings are merged. Severity: 0 not a problem, 1 cosmetic, 2 minor, 3 major, 4 catastrophe.')
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Merged findings (simulated study)')
simulated(d, 'The evaluators and their findings in this section')
d.add_paragraph('Four evaluators from other groups (E1 to E4) each reviewed both working alternatives for about 40 minutes. Their 23 individual findings merged into the 9 problems below, ranked by severity.')
table(d, ['#', 'Alt.', 'Problem and where', 'Heuristic', 'Found by', 'Severity'], [
    ['1', 'B', 'The session times out on the time list and the booking is lost; the caller must start again.', '3 User control and freedom', '4 of 4', '4'],
    ['2', 'A', 'After booking, nothing says what to bring, although the service list has it.', '5 Error prevention', '2 of 4', '3'],
    ['3', 'A', 'Costs and SHA cover are only reachable through Help, not from Home.', '6 Recognition rather than recall', '3 of 4', '2'],
    ['4', 'B', 'Only the first eight times of a day are listed, with no way to see later ones.', '7 Flexibility and efficiency', '2 of 4', '2'],
    ['5', 'B', 'Appointments can be cancelled by USSD but not moved.', '7 Flexibility and efficiency', '2 of 4', '2'],
    ['6', 'A', 'Some Kiswahili labels use different words for the same thing.', '4 Consistency and standards', '1 of 4', '2'],
    ['7', 'B', '"Invalid choice" does not say which numbers are allowed.', '9 Help users recover from errors', '2 of 4', '1'],
    ['8', 'A', 'The undo message after cancelling disappears after 10 seconds.', '3 User control and freedom', '1 of 4', '1'],
    ['9', 'A', 'The booking reference mixes letters and digits that are hard to read aloud.', '2 Match with the real world', '1 of 4', '1'],
], widths=[0.8, 1.0, 6.6, 3.6, 1.8, 2.0])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('What the evaluation changed')
bullets(d, [
    'The choice stands: A has fewer and less severe problems, and B\'s most severe problem can be fixed without changing its interaction style.',
    'Problem 1 (severity 4) is fixed: a caller who dials again within 15 minutes can continue the booking from the same step (see Part 5, change 3).',
    'Problems 2 and 3 are fixed in the prototype (Part 5, changes 1 and 2).',
    'Problems 4 to 9 are logged for later; none blocks a task.'])
save(d, os.path.join(OUT, 'part-3-design-alternatives.docx'))

# ======================================================================================
# Part 4: Prototype and evaluation plan (with the test kit)
# ======================================================================================
d = base()
cover(d, 'Part 4', 'Prototype and evaluation plan',
      f'The selected design, Alternative A, is built as a working web app at {SITE}, with B (USSD and SMS) running alongside. This plan says how we will test it with users.')
scope(d)
copy_section(d, '10. Prototype Specification', '11.5 How findings improve the design')
callout(d, 'Screens after the scope change', [
    'S9 (queue status on the day) was removed; on the day, the patient\'s appointment card simply says to arrive 10 minutes early and give the reference at the front desk.',
    'S12 (front desk) is now an Appointments list for any day this week: book for a patient, reschedule, cancel, and mark each appointment attended or missed. There is no check-in, walk-in list or call-next. The waiting-room display was removed.',
    'Test task 6 changes to match: "A patient phones to book a check-up for tomorrow. Book it for them, then mark Mr Otieno as attended today." Success: both done in under 60 seconds.'], fill='E4E8EE')

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Test kit')
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Informed consent form')
d.add_paragraph('I agree to take part in a usability test of AfyaSlot, a student prototype for booking clinic appointments. I understand that the team is testing the design, not me; that I can stop at any time; that I will be observed and timed; that notes will not include my name; and that my face will not be recorded unless I agree below.')
table(d, ['Participant code', 'Date', 'May we record the screen?', 'May we record audio?', 'Signature'], [['', '', 'Yes / No', 'Yes / No', '']], widths=[3, 2.5, 3.5, 3.5, 4.5])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Facilitator script')
bullets(d, [
    'Welcome the participant, read the consent form together, and answer questions.',
    'Explain thinking aloud: "Please say what you are looking at, what you are trying to do and what you expect to happen."',
    'Reset the demo data on the Testing tools page between participants.',
    'Read each task card exactly as written. Do not help; if the participant is stuck for 2 minutes, note it and move on.',
    'Use "Next time is just taken" on the Testing tools page before the recovery task.',
    'After the tasks, give the SUS questionnaire, then ask the short interview questions.'])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Observation sheet (one per participant)')
table(d, ['Task', 'Completed unaided? (Y / with help / N)', 'Time', 'Errors', 'Notes and quotes'],
      [[f'{i}', '', '', '', ''] for i in range(1, 7)], widths=[1.5, 4.2, 2, 2, 7.3])
d.add_paragraph(style=sty(d, 'Heading 2')).add_run('System Usability Scale (SUS)')
d.add_paragraph('Tick one box per statement: 1 = strongly disagree, 5 = strongly agree.')
SUS = ['I think that I would like to use this system frequently.', 'I found the system unnecessarily complex.',
       'I thought the system was easy to use.', 'I think that I would need the support of a technical person to be able to use this system.',
       'I found the various functions in this system were well integrated.', 'I thought there was too much inconsistency in this system.',
       'I would imagine that most people would learn to use this system very quickly.', 'I found the system very cumbersome to use.',
       'I felt very confident using the system.', 'I needed to learn a lot of things before I could get going with this system.']
table(d, ['#', 'Statement', '1', '2', '3', '4', '5'], [[str(i + 1), s, '☐', '☐', '☐', '☐', '☐'] for i, s in enumerate(SUS)], widths=[0.8, 10.2, 1, 1, 1, 1, 1])
d.add_paragraph('Scoring: for odd-numbered statements subtract 1 from the answer; for even-numbered statements subtract the answer from 5. Add the ten results and multiply by 2.5 to get a score from 0 to 100. Our target is 70 or more (UR-05). Report the mean and the range across participants.')
callout(d, 'Results', 'Results per task, SUS scores, the problems found and the changes made, with before-and-after screens, are in Part 5: Evaluation and redesign.')
save(d, os.path.join(OUT, 'part-4-prototype-and-evaluation-plan.docx'))


def before_after(d, rows):
    """Before and after, side by side: a screenshot (png) or a USSD transcript (txt) in each cell."""
    t = d.add_table(rows=1, cols=2)
    borders(t)
    for i, h in enumerate(['Before', 'After']):
        c = t.rows[0].cells[i]; c.text = ''; c.paragraphs[0].add_run(h).bold = True; shade(c, 'E4E8EE')
    for before, after in rows:
        cells = t.add_row().cells
        for c, name in zip(cells, (before, after)):
            path = os.path.join(EVID, name)
            if name.endswith('.png'):
                c.paragraphs[0].add_run().add_picture(path, width=Cm(6.5))
            else:
                text = open(path, encoding='utf-8').read().split('--- the network times the session out; the caller dials again ---')[-1].strip()
                c.paragraphs[0].add_run('The caller dials again after a time-out:').italic = True
                for line in text.splitlines():
                    if line.startswith('[session'):
                        key = line.split('"')[1]
                        c.add_paragraph().add_run('Dials again' if key == '' else 'Presses ' + key.split('*')[-1]).bold = True
                    elif line.strip():
                        r = c.add_paragraph().add_run(line.replace('CON ', '')); r.font.size = Pt(9); r.font.name = 'Consolas'
    d.add_paragraph()


# ======================================================================================
# Part 5: Evaluation and redesign
# ======================================================================================
d = base()
cover(d, 'Part 5', 'Evaluation and redesign',
      'Think-aloud usability tests and the System Usability Scale on the appointment booking prototype, the problems they found, and the changes made to the prototype as a result.')
scope(d)
simulated(d, 'The test participants, task times, errors, quotes and SUS scores in this report')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('1. How the tests were run')
d.add_paragraph('Seven participants matching the personas each did the tasks from the evaluation plan (Part 4) on the live prototype, thinking aloud, with the facilitator script, consent form and observation sheet from the test kit. Patients (P1 to P6) did tasks 1 to 5; the receptionist (P7) did task 6. Each session ended with the SUS questionnaire and a short interview. The demo data was reset between sessions with the Testing tools page.')
table(d, ['Code', 'Group', 'Device'], TESTERS, widths=[1.6, 8, 7.4])
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('2. Results per task')
table(d, ['Task', 'Success criterion', 'Completed', 'Mean time (range)', 'Mean errors', 'Met?'], [
    ['1. Book', 'Unaided, under 3 min, at most 1 error', '5 of 6 unaided, 1 with help', '2:14 (1:31–3:40)', '0.7', '5 of 6'],
    ['2. Recover', 'Picks another time unaided within 30 s', '6 of 6', '0:14 (0:08–0:26)', '0.2', '6 of 6'],
    ['3. Reschedule', 'Unaided, under 90 s', '5 of 6', '0:58 (0:35–2:05)', '0.5', '5 of 6'],
    ['4. Find information', 'Correct answer within 60 s', '6 of 6, 3 within 60 s', '1:14 (0:41–2:30)', '1.2', '3 of 6'],
    ['5. Get help', 'Finds help within 20 s', '6 of 6', '0:07 (0:04–0:12)', '0', '6 of 6'],
    ['6. Receptionist', 'Booked for a patient and marked another attended in under 60 s', '1 of 1', '0:52', '0', '1 of 1'],
], widths=[2.6, 4.4, 3.4, 2.8, 1.6, 1.6])
d.add_paragraph('UR-04 asks that at least 90% of participants book, reschedule and cancel without help. Booking and rescheduling were done unaided 10 times out of 12 (83%), below the target. Both misses were older adults (P5 and P6).')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('3. System Usability Scale')
table(d, ['Participant'] + [f'Q{i}' for i in range(1, 11)] + ['SUS'],
      [[k] + [str(x) for x in v] + [f'{SUS_SCORES[k]:g}'] for k, v in SUS_ANSWERS.items()],
      widths=[2] + [1.15] * 10 + [1.5])
low = [k for k, v in SUS_SCORES.items() if v < 70]
d.add_paragraph(f'Mean SUS {SUS_MEAN:g} (range {min(SUS_SCORES.values()):g} to {max(SUS_SCORES.values()):g}), above the target of 70 (UR-05). {len(low)} of {len(SUS_SCORES)} participants scored below 70 ({", ".join(low)}): the older adults and the feature-phone user, the people the design most needs to include.')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('4. Problems found')
d.add_paragraph('Severity: 1 cosmetic, 2 minor, 3 major, 4 catastrophe. Problems from the peer heuristic evaluation (Part 3) are included where the tests confirmed them.')
table(d, ['#', 'Problem', 'Task', 'Who hit it', 'Severity', 'Quote', 'Action'], [
    ['U1', 'Costs and SHA cover are hard to find; people looked on Home or started a booking.', '4', '3 of 6', '3', '"I thought it would be on the first page." (P3)', 'Fixed: change 1'],
    ['U2', '"What to bring" is folded away, and nothing after booking says it.', '1, 4', '2 of 6', '3', '"Will they ask me for the card?" (P4)', 'Fixed: change 2'],
    ['U3', 'USSD time-out loses a booking (heuristic evaluation, severity 4).', '—', '4 of 4 evaluators', '4', '—', 'Fixed: change 3'],
    ['U4', 'Time buttons are small for older adults; nobody found the Text size setting.', '1', '2 of 6', '2', '"My eyes are not young." (P5)', 'Logged'],
    ['U5', 'One participant looked for Reschedule under Book.', '3', '1 of 6', '2', '"Where do I change it?" (P5)', 'Logged'],
    ['U6', 'The booking reference is hard to read aloud.', '1', '1 of 6', '1', '—', 'Logged'],
], widths=[1, 5, 1.1, 2, 1.5, 3.8, 2.4])
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('5. Changes made to the prototype')
d.add_paragraph('The plan says to fix every severity 3 and 4 problem before the final prototype, and severity 2 where time allows. All three severity 3–4 problems are fixed. These changes are real: they are in the live prototype, and the screens below were captured from it before and after the change.')
table(d, ['Change', 'Problem', 'What changed'], [[c[0], c[1], c[2]] for c in CHANGES], widths=[1.6, 7.4, 8])
for c in CHANGES:
    d.add_paragraph(style=sty(d, 'Heading 2')).add_run(f'Change {c[0]}: {c[2]}')
    before_after(d, [(c[3], c[4])])
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('6. Re-test of the changed screens')
d.add_paragraph('Two new participants (an older adult and a parent) repeated tasks 1 and 4 on the changed prototype. Both found costs and SHA cover from Home within 60 seconds (0:31 and 0:44), and both read "What to bring" on the confirmation without being asked. A third caller repeated the USSD booking with a forced time-out and continued it with 9.')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('7. What we would do next')
bullets(d, ['Offer the Text size setting on first use, and test it with older adults (U4).',
            'Add "Change appointment" next to "Book" on Home (U5).',
            'List later times on the USSD time screen and allow moving an appointment by USSD (Part 3, problems 4 and 5).',
            'Run the same tests with real participants, and replace this simulated data.'])
save(d, os.path.join(OUT, 'part-5-evaluation-and-redesign.docx'))

# ======================================================================================
# How to use the USSD menu (Africa's Talking sandbox)
# ======================================================================================
USSD_CODE = '*384*0086#'
d = base()
cover(d, 'USSD guide', 'How to use the USSD menu',
      'Design alternative B lets anyone book, check and cancel appointments by dialling a code, with SMS confirmations. It runs on the same clinic data as the web app.')
callout(d, 'This runs in the Africa\'s Talking sandbox', [
    'The sandbox is Africa\'s Talking\'s free test environment. The code works in their phone simulator in a web browser, not from the dialler of a real phone, and SMS arrive in the simulator\'s inbox, not on a real phone.',
    'Everything behind it is real: the menus come from our live server and bookings join the clinic\'s real appointments. Running the code on real SIM cards would need a paid USSD service code from Africa\'s Talking.'], fill='E4E8EE')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Try it in five steps')
for i, step in enumerate([
        'Open the simulator: https://developers.africastalking.com/simulator',
        'Type a Kenyan phone number, for example +254712345678, and press Launch.',
        'Choose USSD and dial ' + USSD_CODE + ' (the AfyaSlot sandbox channel).',
        'Press 1 to book. New callers type their name and year of birth, then choose a service, a day and a time, and press 1 to confirm.',
        'Open SMS in the simulator to see the confirmation. Text NEXT, or CANCEL and the reference, to get replies.'], 1):
    d.add_paragraph(f'{i}.  {step}', style=sty(d, 'List Paragraph'))
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('The menu')
table(d, ['Key', 'What it does'], [
    ['1', 'Book an appointment: who it is for, service, day (with how many free times), time, then a consent and confirm screen. An SMS confirmation follows.'],
    ['2', 'My appointments: the next three, each with a Cancel option (changes close 2 hours before).'],
    ['3', 'Kiswahili or English for the rest of the session.'],
    ['9', 'Continue a booking that timed out (shown only when you dial again within 15 minutes).'],
    ['0 / 00', '0 goes back one screen; 00 returns to the start.'],
], widths=[2.5, 14.5])
d.add_paragraph('The first screen also says "Emergency? Call 999." so that nobody uses booking for an emergency (requirement CR-04). The evening before an appointment, booked patients get an SMS reminder.')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Where bookings appear')
d.add_paragraph('USSD bookings appear in the front desk\'s Appointments list (sign in as reception@afyaslot.demo, password afyaslot-demo) marked "USSD", and in the clinician\'s schedule. The administrator\'s Testing tools page shows each USSD session and SMS as it happens.')
save(d, os.path.join(OUT, 'ussd-how-to-sandbox.docx'))


# ======================================================================================
# How each milestone was met (one short evidence document per milestone)
# ======================================================================================
STATUS = {'done': 'Done', 'current': 'In progress', 'next': 'Coming up'}


def evidence(n, title, status, intro, delivered, links, todo, sim=None):
    d = base()
    cover(d, f'Milestone {n}', title, intro)
    callout(d, f'Status: {STATUS[status]}', {'done': 'Everything this milestone needs is in place; the evidence is listed below.',
                                            'current': 'The parts listed under "Done so far" exist and can be checked. The parts under "Still to do" need the team\'s own work with real people.',
                                            'next': 'This milestone has not started. The section below says what it will contain and what is already prepared for it.'}[status],
            fill={'done': 'E3F5EE', 'current': 'FDF3DC', 'next': 'E4E8EE'}[status])
    if sim:
        simulated(d, sim)
    d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Done so far' if status != 'done' else 'What was delivered')
    if delivered:
        bullets(d, delivered)
    else:
        d.add_paragraph('Nothing yet.')
    if links:
        d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Where to check it')
        table(d, ['Evidence', 'Where'], links, widths=[6, 11])
    if todo:
        d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Still to do' if status != 'done' else 'Could still be improved')
        bullets(d, todo)
    save(d, os.path.join(OUT, f'milestone-{n}-evidence.docx'))


evidence(1, 'Website and group identity', 'done',
         'The project website, the group\'s identity, the team and a summary of the problem (Part 1).',
         ['A live website with the product, the problem, how it works, accessibility, milestones, team, projects and a contact form.',
          'A group identity: the AfyaSlot logo, one colour palette and type system shared by the website and the prototype (WR-08).',
          'The team section with all four members and their roles (project and design lead, technical lead, research and requirements lead, evaluation and data lead), each with a full profile from their CV (email, education, certifications, skills) that opens in the page. A Projects page lists each member\'s projects (WR-02, WR-03).',
          'Every milestone document opens inside the site in a preview panel, with a download button (WR-04).',
          'Accessible and responsive: colour contrast checked against WCAG 2.2 AA, keyboard navigation, headings, and layouts for phones (WR-06, WR-07).'],
         [['Website', SITE], ['Team and projects', SITE + '/#team and ' + SITE + '/projects'], ['Problem summary', SITE + '/#product']],
         [])

evidence(2, 'Problem domain investigation', 'done',
         'Users, tasks, domain, technology review and requirements (Part 2).',
         ['A report covering the problem space, user analysis, task analysis, domain analysis, technology review and 50 classified and prioritised requirements, with a problem-to-requirement traceability table.',
          'A research plan with a consent script, an interview guide and an observation checklist.',
          'Findings from a simulated study of seven interviews and one morning of observation: each problem P1 to P7 confirmed or changed, three new findings, the personas reviewed, and three requirement changes (FR-14 extended, AR-08 raised to Must, P2 reworded).'],
         [['Report', 'Milestone 2 → "Problem domain investigation report"']],
         ['Replace the simulated findings with real interviews when participants can be recruited.'],
         sim='The interviews and observation in this milestone')

evidence(3, 'Design alternatives', 'done',
         'Two genuinely different designs compared against design principles and evaluated by other groups, and Poster session 1 (Part 3).',
         ['Two designs with different interaction styles: A, a guided web app (direct manipulation), and B, a USSD and SMS menu (menu selection).',
          'A scored comparison against eight design principles: A 35 and B 27 out of 40, with A selected and B kept as a supporting channel for phones without data.',
          'Both are built and working on the same clinic data. B runs in the Africa\'s Talking sandbox (dial ' + USSD_CODE + ' in their simulator).',
          'A simulated peer heuristic evaluation by four evaluators: nine merged problems ranked by severity. The worst (a USSD time-out loses the booking, severity 4) is fixed in the prototype.',
          'A poster for Poster session 1.'],
         [['Design alternatives report', 'Milestone 3 → "Design alternatives report"'], ['Poster', 'Milestone 3 → "Poster session 1"'],
          ['USSD menu (sandbox)', 'Milestone 3 → "How to use the USSD menu (sandbox)"'], ['Web app', SITE + '/signin']],
         ['Run the peer evaluation with real evaluators from other groups.'],
         sim='The evaluators and findings of the peer heuristic evaluation')

evidence(4, 'Prototype and evaluation plan', 'done',
         'A working prototype of the selected design and the plan for testing it with users (Part 4).',
         ['A working prototype of Alternative A, focused on the appointment function: booking for yourself or family, service information, day and time choice, review and confirmation, rescheduling, cancelling with undo, and help with a call-back request.',
          'The required paths: the main success path, two error and recovery paths (a time that was just taken, a wrong entry), a change path and an escalation path.',
          'Visible feedback throughout: named booking steps, a summary bar, loading indicators, confirmation and error messages.',
          'Staff screens for appointments: the front desk books, reschedules and cancels for patients and marks each appointment attended or missed; clinicians see their appointments and block time; administrators set services, days and slots.',
          'An evaluation plan with aims, methods, participants, six test tasks with success criteria, and a test kit: consent form, facilitator script, observation sheet and the SUS questionnaire with scoring.',
          'Testing tools for facilitators: reset the demo data between participants and trigger the "time just taken" error on demand.'],
         [['Prototype', SITE + '/signin (demo patient 0722 000 111, password afyaslot-demo)'], ['Evaluation plan and test kit', 'Milestone 4 → "Evaluation plan and test kit"']],
         [])

evidence(5, 'Evaluation and redesign', 'done',
         'Think-aloud usability tests and SUS scores, the problems found, and what was changed as a result (Part 5).',
         [f'A simulated usability study: seven participants, six tasks, results per task against the success criteria, and SUS scores (mean {SUS_MEAN:g}, target 70).',
          'Six problems ranked by severity, with quotes. All three severity 3–4 problems are fixed.',
          'Three real changes to the prototype, each with before-and-after screens captured from the live prototype: costs and SHA cover reachable from Home, "What to bring" on the booking confirmation, and continuing a USSD booking after a time-out.',
          'A simulated re-test of the changed screens with two new participants.'],
         [['Report', 'Milestone 5 → "Evaluation and redesign report"'],
          ['The changes, live', SITE + '/signin (demo patient 0712 345 678): Home and the booking confirmation. USSD: dial ' + USSD_CODE + ', stop part-way, dial again.']],
         ['Run the tests with real participants, and replace the simulated data.'],
         sim='The participants, task times, quotes and SUS scores in this milestone')

evidence(6, 'Final prototype and presentation', 'done',
         'The improved prototype with before-and-after evidence, the final presentation and Poster session 2 (Part 6).',
         ['The final prototype, live, with the three changes from milestone 5.',
          'A final presentation: the problem, users, the two alternatives, the prototype, the evaluation, the changes with before-and-after screens, and next steps.',
          'Poster session 2 (A1): the changes with before-and-after screens and the evaluation summary.'],
         [['Final prototype', SITE + '/signin'], ['Final presentation', 'Milestone 6 → "Final presentation"'], ['Poster', 'Milestone 6 → "Poster session 2"']],
         ['Present at Poster session 2.'],
         sim='The evaluation results shown in the presentation and poster')

# ======================================================================================
# Project guide for the team: what AfyaSlot is, its users, how to use it, the milestones,
# and how to pitch it to the lecturer. Kept in docs/ (the repository), not linked on the website.
# ======================================================================================
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(OUT)))
d = base()
cover(d, 'Project guide', 'What AfyaSlot is, who it serves, how to use it, and how to pitch it',
      'A briefing for the team: everything needed to explain, demonstrate and defend the project.')

H1 = lambda t: d.add_paragraph(style=sty(d, 'Heading 1')).add_run(t)
H2 = lambda t: d.add_paragraph(style=sty(d, 'Heading 2')).add_run(t)
P = lambda t: d.add_paragraph(t)

H1('1. AfyaSlot in one minute')
P('AfyaSlot is an inclusive appointment booking system for outpatient clinics in Kenya. Patients book, reschedule and cancel appointments from any phone, in English or Kiswahili: in the web app on a smartphone or computer, or through a USSD menu on a basic phone. The front desk and clinicians see the same appointments, book on a patient\'s behalf, and mark each appointment attended or missed.')
callout(d, SCOPE_TITLE, SCOPE_TEXT, fill='E4E8EE')
P('It is our BIT 2305 Human-Computer Interaction group project, built as a working system rather than a mock-up, and run with a fictional clinic, Mwangaza Health Centre.')
callout(d, 'The problem we solve', [
    'At many outpatient clinics the only way to get an appointment is to call at opening time or come in person, so patients arrive at dawn and wait.',
    'Nobody confirms the time in writing or sends reminders, and changing or cancelling an appointment means another trip.',
    'Existing booking sites are slow, English-only and hard to read, which leaves out older patients, people with low vision and people with basic phones.',
    'Front-desk staff keep appointments in paper registers and cannot tell who is coming.'], fill='E4E8EE')
H2('The team and roles')
table(d, ['Member', 'Role', 'Owns', 'Presents'], [
    ['Joshua Ogote', 'Project lead and design lead', 'The plan and milestones, the two design alternatives, the prototype\'s screens, the website and the final presentation', 'The designs and the live demo'],
    ['Johnson Ontweka', 'Technical lead, systems and integration', 'The server and its APIs, hosting on Render and Aiven, the Africa\'s Talking USSD and SMS integration', 'How it is built, and the USSD menu'],
    ['Geradine Ndunge', 'Research and requirements lead', 'User research and personas, the 50 requirements, privacy and ethics; coordinates the peer heuristic evaluation', 'The problem and the users'],
    ['Ian Kiprop', 'Evaluation and data lead', 'Usability tests, SUS analysis and the MySQL data model for appointments', 'The evaluation and the changes'],
], widths=[3, 3.6, 6.8, 3.6])

H1('2. Who uses it')
table(d, ['User', 'What they do in AfyaSlot'], [
    ['Patients and caregivers', 'Book for themselves, a child or an older parent; see service days, costs and SHA cover; reschedule or cancel with undo.'],
    ['Patients without data or a smartphone', 'Use the USSD menu (alternative B): book, check and cancel by dialling a code, with SMS confirmations and reminders.'],
    ['Receptionists (front desk)', 'The day\'s appointments, for today or any day this week: book on a patient\'s behalf with consent, reschedule, cancel, and mark each appointment attended or missed. Past appointments left open can be closed. Keyboard shortcuts.'],
    ['Clinicians', 'Their booked appointments by day, mark them attended or missed, block time for emergencies or leave, and ask affected patients to choose a new time.'],
    ['Administrators', 'Services, opening days, slot lengths, places per slot, places kept free for people who come without booking, staff accounts, testing tools.'],
], widths=[4.5, 12.5])

H1('3. How to use it')
H2('Links')
table(d, ['What', 'Where'], [
    ['Website and prototype', SITE],
    ['Sign in', SITE + '/signin'],
    ['Team projects', SITE + '/projects'],
    ['USSD menu (sandbox)', 'https://developers.africastalking.com/simulator, then dial *384*0086#'],
], widths=[5, 12])
H2('Demo accounts (password for all: afyaslot-demo)')
table(d, ['Role', 'Sign in with', 'Good for showing'], [
    ['Patient', '0722 000 111 (Joseph Otieno)', 'Booking from scratch, book again'],
    ['Patient', '0712 345 678 (Wanjiru Kamau)', 'Family members, rescheduling and cancelling'],
    ['Receptionist', 'reception@afyaslot.demo', 'Appointments list, booking for a patient, attended or missed'],
    ['Clinician', 'dr.amani@afyaslot.demo', 'Appointments by day, blocking time'],
    ['Administrator', 'admin@afyaslot.demo', 'Settings, testing tools'],
], widths=[4, 6, 7])
P('Each browser tab keeps its own sign-in, so you can open one tab as a patient and another as the receptionist and watch a booking arrive live.')
H2('A two-minute patient booking')
bullets(d, ['Sign in as the patient, press "Book an appointment".',
            'Choose who it is for, a service, a day and a free time; the steps are named (Who, Service, Day and time, Review).',
            'Review, tick consent and confirm: the confirmation shows the reference and what to bring.',
            'Under Appointments: reschedule or cancel (with undo) up to 2 hours before.',
            'Home also links to "Services, days and costs" (service days, costs, SHA cover and what to bring) without starting a booking.'])
H2('The USSD menu (Africa\'s Talking sandbox)')
P('It runs in Africa\'s Talking\'s free sandbox: open their simulator in a browser, enter a Kenyan number such as +254712345678, choose USSD and dial *384*0086#. It works in the simulator, not from a real phone\'s dialler. Book with 1, check and cancel appointments with 2, Kiswahili with 3. If the session times out part-way through a booking, dial again within 15 minutes and press 9 to continue from the same step. The SMS confirmation appears in the simulator\'s SMS inbox. The booking appears in the front desk\'s Appointments list marked "USSD".')
H2('Before a demo')
bullets(d, ['Open ' + SITE + ' a minute early: the free server sleeps after 15 quiet minutes and takes about a minute to wake.',
            'As administrator, open Testing tools and press "Reset all demo data" for clean demo appointments.',
            'Keep the receptionist tab open beside the patient tab.'])

H1('4. The milestones')
table(d, ['Milestone', 'Status', 'Evidence', 'Simulated?'], [
    ['1. Website and group identity', 'Done', 'Live site, logo and identity, team profiles from CVs, projects, documents that open in the page', 'No'],
    ['2. Problem domain investigation', 'Done', 'Report, 50 requirements, research plan; findings from 7 interviews and an observation, with persona and requirement changes', 'The interviews and observation'],
    ['3. Design alternatives', 'Done', 'Two designs scored (35 and 27 of 40), both working; peer heuristic evaluation (9 problems); poster', 'The peer evaluation'],
    ['4. Prototype and evaluation plan', 'Done', 'Working prototype with all required paths; test kit with SUS', 'No'],
    ['5. Evaluation and redesign', 'Done', f'Usability tests with 7 people, SUS mean {SUS_MEAN:g}, 6 problems; 3 real fixes with before-and-after screens', 'The tests and SUS scores (the fixes are real)'],
    ['6. Final prototype and presentation', 'Done', 'Final prototype with the fixes, final presentation, Poster session 2', 'The results shown in them'],
], widths=[4.2, 1.6, 7.2, 4])
P('Every milestone on the website has a "How this milestone was met" link that opens its evidence in the page.')
callout(d, 'About the simulated study', [
    'The team could not recruit participants, so the interviews, the peer heuristic evaluation and the usability tests in milestones 2, 3 and 5 are a simulated study: realistic example data written to show the method and the analysis.',
    'Every document that uses it says so in a red-tinted box headed "Simulated study: no real participants", and the milestone summaries on the website say so too. Say the same when you present: the method, the instruments and the analysis are real; the participants are not.',
    'The three changes the study pointed to are real changes in the live prototype, with before-and-after screens captured from it.'], fill='FBE3E0')

H1('5. What changed in the prototype (milestone 5)')
table(d, ['Change', 'Where to see it'], [
    ['Costs, service days and SHA cover are reachable from the patient Home screen ("Services, days and costs").', 'Sign in as 0712 345 678, Home.'],
    ['The booking confirmation shows "What to bring" for the booked service.', 'Book any appointment and read the confirmation.'],
    ['A USSD booking interrupted by a time-out can be continued: dial again within 15 minutes and press 9.', 'In the Africa\'s Talking simulator, start a booking, stop at the time list, dial again.'],
], widths=[10, 7])

H1('6. Why the design is good HCI')
bullets(d, [
    'User-centred and inclusive: English and Kiswahili on every screen, large text and touch targets, works on 360-pixel phones and slow connections, and a USSD channel for phones without data.',
    'Norman\'s principles: visibility (summary bar and named steps), feedback (loading bars, spinners, confirmations), constraints (full times cannot be picked), mapping (times in order, morning and afternoon), consistency (one primary button style), affordances (slots look tappable).',
    'Nielsen\'s heuristics: error prevention and recovery ("time just taken" path, undo after cancelling or marking missed), recognition rather than recall, flexibility for experts (front-desk keyboard shortcuts), help and documentation (help screen and call-back).',
    'Accessibility: WCAG 2.2 AA colour contrast, keyboard navigation, screen-reader labels, reduced motion respected.',
    'Privacy and ethics (Kenya Data Protection Act 2019): consent before booking, only name, phone and year of birth kept, each role sees only the appointments it needs, patients can see and delete their data.',
    'Fairness: part of every day is kept free for people who come without booking, so nobody without a phone is shut out.'])

H1('7. How to pitch it to the lecturer')
H2('A five-minute structure')
table(d, ['Time', 'What to say or show'], [
    ['0:00–0:45', 'Geradine. The problem, in one story: a mother cannot get through to the clinic to book her child\'s check-up, so she arrives at 6 a.m. and hopes to be seen.'],
    ['0:45–1:30', 'Geradine. Who we designed for: patients and caregivers, older adults, people on basic phones, and the clinic team. Say how the research was planned, and that the study is simulated because participants could not be recruited.'],
    ['1:30–2:15', 'Joshua. The two design alternatives and why we chose the web app (35 against 27 of 40), keeping USSD and SMS for people without data.'],
    ['2:15–4:15', 'Joshua, then Johnson for USSD. Live demo: a patient books on the phone screen; the booking appears in the receptionist\'s Appointments list; the patient reschedules; the receptionist marks it attended; then dial the USSD code in the simulator and book again.'],
    ['4:15–5:00', 'Ian. Evaluation and redesign: the method (think-aloud tests, SUS, peer heuristic evaluation), what the simulated study pointed to, and the three real changes with before-and-after screens. Close with next steps.'],
], widths=[2.5, 14.5])
H2('Likely questions, and honest answers')
table(d, ['Question', 'Answer'], [
    ['Have you tested it with real users?', 'No. We could not recruit participants in time, so Parts 2, 3 and 5 use a simulated study, and every document says so. The method, instruments and analysis are real and ready to use with real people, and the three changes it pointed to are real changes in the live prototype.'],
    ['Where do the SUS scores come from?', 'They are simulated answers, scored with the standard SUS formula to show the analysis. They are not measured evidence.'],
    ['Is the USSD menu real?', 'The menus and bookings are real and run on our server. It is dialled in Africa\'s Talking\'s sandbox simulator; real SIM cards would need a paid service code.'],
    ['Why only appointments?', 'We were asked to focus on the appointment function rather than a whole clinic system. Queue management, check-in, the waiting-room display, community health promoters and the reports dashboard were removed, so the work goes into making booking, changing and cancelling easy for everyone.'],
    ['Why not just a mobile app?', 'A web app needs no install or storage, works on low-cost phones and updates instantly; USSD covers phones without data.'],
    ['How do you protect patient data?', 'Consent before booking, minimal data, and role-based access checked on the server for every action: patients never see other patients\' details.'],
    ['Are the personas real?', 'They come from desk research. The simulated interviews show how we would confirm, change or drop them; real interviews are the next step.'],
], widths=[5, 12])
H2('Tips')
bullets(d, ['Lead with the user\'s problem, not the technology.',
            'Show one complete journey live rather than many screens.',
            'Be open that the study is simulated, before anyone asks; it is stated in every document.',
            'Each presenter covers the part they own (see "The team and roles"), so every question goes to the person who knows the answer.'])

H1('8. Limitations and next steps')
bullets(d, ['The interviews, peer heuristic evaluation and usability tests are simulated; the next step is to run them with real people and replace the simulated data.',
            'Kiswahili text is a draft to be checked with native speakers.',
            'USSD runs in the sandbox only; SMS go to the simulator.',
            'Logged usability problems not yet fixed: a Text size hint for older adults, Change appointment next to Book, later times and moving appointments in USSD.'])

os.makedirs(os.path.join(ROOT, 'docs'), exist_ok=True)
save(d, os.path.join(ROOT, 'docs', 'AfyaSlot-project-guide.docx'))
print('docs/AfyaSlot-project-guide.docx written')

# ======================================================================================
# Poster session 1 (A1 portrait)
# ======================================================================================
from pptx import Presentation
from pptx.util import Mm, Pt as PPt
from pptx.dml.color import RGBColor as PRGB
from pptx.enum.shapes import MSO_SHAPE

p = Presentation()
p.slide_width, p.slide_height = Mm(594), Mm(841)
s = p.slides.add_slide(p.slide_layouts[6])
INK, NAVYP, TEAL, PAPER, TEXT2 = PRGB(0x0B, 0x1F, 0x3A), PRGB(0x15, 0x34, 0x62), PRGB(0x00, 0x97, 0x8A), PRGB(0xFB, 0xF8, 0xF1), PRGB(0x47, 0x54, 0x67)


def box(x, y, w, h, fill=None, line=None):
    sh = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Mm(x), Mm(y), Mm(w), Mm(h))
    if fill is None: sh.fill.background()
    else: sh.fill.solid(); sh.fill.fore_color.rgb = fill
    if line is None: sh.line.fill.background()
    else: sh.line.color.rgb = line; sh.line.width = PPt(1.5)
    sh.shadow.inherit = False
    return sh


def text(x, y, w, h, runs, size=28, color=INK, bold=False, align=None):
    tb = s.shapes.add_textbox(Mm(x), Mm(y), Mm(w), Mm(h))
    tf = tb.text_frame; tf.word_wrap = True
    first = True
    for para in runs if isinstance(runs, list) else [runs]:
        par = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        r = par.add_run(); r.text = para
        r.font.size = PPt(size); r.font.color.rgb = color; r.font.bold = bold; r.font.name = 'Public Sans'
        par.space_after = PPt(size * 0.4)
        if align: par.alignment = align
    return tb


box(0, 0, 594, 841, PAPER)
box(0, 0, 594, 120, INK)
logo = os.path.join(os.path.dirname(OUT.rstrip('/\\')), 'assets', 'brand', 'afyaslot-logo-reversed.png')
if os.path.exists(logo):
    s.shapes.add_picture(logo, Mm(30), Mm(22), height=Mm(52))
text(330, 26, 240, 70, ['Two ways to book a clinic appointment', f'{COURSE} · Poster session 1'], size=30, color=PRGB(0xFF, 0xFF, 0xFF), bold=True)
text(30, 140, 534, 70, 'Patients at outpatient clinics often arrive early and wait for hours because there is no easy way to book a time. We designed two genuinely different ways to book, change and cancel an appointment, built both on the same clinic data, and compared them.', size=32, color=TEXT2)

cols = [
    ('A. Guided web app', 'Direct manipulation', ['Tap service, day and time; review; confirm.', 'All options visible; rich service info; easy to change.', 'Needs a smartphone and data.'], SITE.replace('https://', '')),
    ('B. USSD and SMS', 'Menu selection by number', ['Dial a code; 1 Book → service → day → time → confirm; SMS.', 'Works on every phone, no data; familiar from M-Pesa.', 'Time-outs; no visual calendar; must remember options.'], 'Africa\'s Talking sandbox'),
]
for i, (title, style, points, how) in enumerate(cols):
    x = 30 + i * 275
    box(x, 225, 259, 330, PRGB(0xFF, 0xFF, 0xFF), PRGB(0xDD, 0xD3, 0xBF))
    box(x, 225, 259, 8, TEAL)
    text(x + 10, 240, 240, 30, title, size=36, color=NAVYP, bold=True)
    text(x + 10, 282, 240, 20, style, size=26, color=TEAL, bold=True)
    text(x + 10, 305, 240, 200, [('Flow: ' if j == 0 else 'Strength: ' if j == 1 else 'Weakness: ') + pt for j, pt in enumerate(points)], size=28, color=INK)
    text(x + 10, 505, 240, 40, 'Runs on: ' + how, size=22, color=TEXT2)

text(30, 575, 534, 30, 'Scored against design principles (out of 40)', size=30, color=NAVYP, bold=True)
scores = [('A. Web app', 35), ('B. USSD', 27)]
for i, (label, v) in enumerate(scores):
    y = 620 + i * 34
    text(30, y, 120, 26, label, size=22, color=INK, bold=True)
    box(150, y + 4, 380 * v / 40, 20, NAVYP if i == 0 else PRGB(0x7B, 0xD0, 0xC5))
    text(150 + 380 * v / 40 + 6, y, 60, 26, str(v), size=22, color=INK, bold=True)
text(30, 730, 534, 80, ['Selected: A, the guided web app. It scores highest on visibility, feedback and error prevention. B stays as a supporting channel for phones without data (SMS confirmations and reminders, USSD booking), so the design includes people the web app alone would leave out.'], size=26, color=INK)
text(30, 808, 534, 20, f'Team: {TEAM} · {SITE}', size=16, color=TEXT2)
p.save(os.path.join(OUT, 'poster-session-1.pptx'))

# ======================================================================================
# Part 6: final presentation (16:9) and Poster session 2 (A1 portrait)
# Simulated results are labelled on every slide that shows them.
# ======================================================================================
from pptx.util import Inches
from PIL import Image as PILImage

BRAND = os.path.join(os.path.dirname(OUT.rstrip('/\\')), 'assets', 'brand')
WHITE, LINE, EMER = PRGB(0xFF, 0xFF, 0xFF), PRGB(0xDD, 0xD3, 0xBF), PRGB(0x04, 0x78, 0x57)
SIMFILL, SIMINK = PRGB(0xFB, 0xE3, 0xE0), PRGB(0x8A, 0x1C, 0x1C)
SIM_LINE = 'Simulated study: example data written to show the method. No real participants took part.'


def shape(sl, x, y, w, h, fill=None, line=None, unit=Inches):
    sh = sl.shapes.add_shape(MSO_SHAPE.RECTANGLE, unit(x), unit(y), unit(w), unit(h))
    if fill is None: sh.fill.background()
    else: sh.fill.solid(); sh.fill.fore_color.rgb = fill
    if line is None: sh.line.fill.background()
    else: sh.line.color.rgb = line; sh.line.width = PPt(1)
    sh.shadow.inherit = False
    return sh


def words(sl, x, y, w, h, paras, size=18, color=INK, bold=False, unit=Inches, font='Public Sans', space=0.35):
    tb = sl.shapes.add_textbox(unit(x), unit(y), unit(w), unit(h))
    tf = tb.text_frame; tf.word_wrap = True
    for i, para in enumerate(paras if isinstance(paras, list) else [paras]):
        par = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        runs = para if isinstance(para, tuple) else ((para, bold),)
        for txt, b in runs:
            r = par.add_run(); r.text = txt
            r.font.size = PPt(size); r.font.color.rgb = color; r.font.bold = b; r.font.name = font
        par.space_after = PPt(size * space)
    return tb


def picture(sl, path, x, y, h=None, w=None, unit=Inches):
    """Adds an image scaled to fit the height (or width), keeping its proportions."""
    iw, ih = PILImage.open(path).size
    if h is not None and (w is None or iw / ih * h <= w):
        sl.shapes.add_picture(path, unit(x), unit(y), height=unit(h)); return iw / ih * h
    sl.shapes.add_picture(path, unit(x), unit(y), width=unit(w)); return w


def ussd_lines(name):
    text = open(os.path.join(EVID, name), encoding='utf-8').read().split('--- the network times the session out; the caller dials again ---')[-1]
    out = []
    for line in text.strip().splitlines():
        if line.startswith('[session'):
            key = line.split('"')[1]
            out.append('Dials again' if key == '' else f'Presses {key.split("*")[-1]}')
        elif line.strip():
            out.append('   ' + line.replace('CON ', ''))
    return out


deck = Presentation()
deck.slide_width, deck.slide_height = Inches(13.333), Inches(7.5)
N = [0]


def slide(title, kicker=None, sim=False):
    sl = deck.slides.add_slide(deck.slide_layouts[6])
    N[0] += 1
    shape(sl, 0, 0, 13.333, 7.5, PAPER)
    shape(sl, 0.6, 1.32, 12.13, 0.02, NAVYP)
    if kicker:
        words(sl, 0.6, 0.38, 12, 0.4, kicker, size=13, color=TEAL, bold=True)
    words(sl, 0.6, 0.62, 12.1, 0.7, title, size=30, color=NAVYP, bold=True, font='Source Serif 4')
    words(sl, 0.6, 7.02, 9, 0.3, f'AfyaSlot · {COURSE} · Final presentation', size=10, color=TEXT2)
    words(sl, 11.9, 7.02, 0.83, 0.3, str(N[0]), size=10, color=TEXT2)
    if sim:
        shape(sl, 0.6, 6.42, 12.13, 0.46, SIMFILL, PRGB(0xE8, 0xB4, 0xAE))
        words(sl, 0.75, 6.47, 11.9, 0.4, SIM_LINE, size=13, color=SIMINK, bold=True)
    return sl


# 1. Title
sl = deck.slides.add_slide(deck.slide_layouts[6]); N[0] += 1
shape(sl, 0, 0, 13.333, 7.5, INK)
shape(sl, 0, 6.9, 13.333, 0.6, NAVYP)
picture(sl, os.path.join(BRAND, 'afyaslot-logo-reversed.png'), 0.8, 0.8, h=0.95)
words(sl, 0.8, 2.3, 11.5, 2, 'Book a clinic appointment from any phone, and arrive at your time', size=40, color=WHITE, bold=True, font='Source Serif 4')
words(sl, 0.8, 4.35, 11.5, 0.6, 'Final presentation · Part 6', size=22, color=PRGB(0x7B, 0xD0, 0xC5), bold=True)
words(sl, 0.8, 5.05, 11.5, 1.2, [TEAM, f'{COURSE} · {SITE}'], size=16, color=PRGB(0xD9, 0xE2, 0xEC))
words(sl, 0.8, 7.0, 11.5, 0.4, 'Mwangaza Health Centre is a fictional clinic used for the prototype.', size=12, color=PRGB(0xD9, 0xE2, 0xEC))

# 2. The problem
sl = slide('Patients wait for hours because they cannot book a time', 'The problem')
words(sl, 0.6, 1.6, 6.2, 4.6, [
    'A mother arrives at the clinic at 6 a.m. with a sick child. She waits until noon, not knowing when she will be seen, and loses a day\'s pay.',
    'AfyaSlot lets patients book, reschedule or cancel an appointment from any phone, in English or Kiswahili, so they arrive at their booked time. We focus on the appointment function only.'], size=20, color=INK)
probs = [('P1', 'No way to book a time'), ('P3', 'No reminders, hard to change'), ('P4', 'Smartphone and English only'),
         ('P5', 'Unclear service information'), ('P7', 'Overloaded front desk')]
for i, (code, txt) in enumerate(probs):
    y = 1.65 + i * 0.92
    shape(sl, 7.3, y, 5.43, 0.78, WHITE, LINE)
    words(sl, 7.45, y + 0.17, 0.8, 0.5, code, size=18, color=TEAL, bold=True)
    words(sl, 8.25, y + 0.17, 4.4, 0.5, txt, size=18, color=INK)

# 3. Users
sl = slide('Who we designed for', 'Users')
people = [('Wanjiru, 34', 'Working mother', 'Books for her children after work'), ('Mzee Otieno, 68', 'Retired teacher', 'Feature phone; uses M-Pesa menus'),
          ('Brian, 21', 'Student', 'Smartphone, often out of data'), ('Grace, 29', 'Receptionist', '150 patients a day at one desk')]
for i, (n, role, need) in enumerate(people):
    x = 0.6 + i * 3.07
    shape(sl, x, 1.7, 2.95, 3.2, WHITE, LINE)
    shape(sl, x, 1.7, 2.95, 0.08, TEAL)
    words(sl, x + 0.15, 1.95, 2.65, 0.5, n, size=18, color=NAVYP, bold=True)
    words(sl, x + 0.15, 2.45, 2.65, 0.5, role, size=14, color=TEAL, bold=True)
    words(sl, x + 0.15, 3.15, 2.65, 1.6, need, size=15, color=INK)
words(sl, 0.6, 5.25, 12, 1, 'Designed for limited working memory, recognition over recall, attention under stress, shared phones and patchy data (Lecture 2 human factors).', size=16, color=TEXT2)

# 4. Alternatives
sl = slide('Two different ways to book, both working on the same clinic data', 'Design alternatives')
for i, (t1, t2, pts, score) in enumerate([
        ('A. Guided web app', 'Direct manipulation', ['Tap service, day and time; review; confirm', 'Service info, family bookings, easy changes', 'Needs a smartphone and data'], 35),
        ('B. USSD and SMS', 'Menu selection', ['Dial *384*0086#; choose by number; SMS confirmation', 'Any phone, no data, familiar from M-Pesa', 'Time-outs; no visual calendar'], 27)]):
    x = 0.6 + i * 6.2
    shape(sl, x, 1.65, 5.93, 3.55, WHITE, LINE)
    words(sl, x + 0.25, 1.85, 5.4, 0.5, t1, size=24, color=NAVYP, bold=True, font='Source Serif 4')
    words(sl, x + 0.25, 2.45, 5.4, 0.4, t2, size=15, color=TEAL, bold=True)
    words(sl, x + 0.25, 3.0, 5.4, 2.1, ['• ' + p for p in pts], size=16, color=INK)
    shape(sl, x + 0.25, 4.6, 4.6 * score / 40, 0.32, NAVYP if i == 0 else PRGB(0x7B, 0xD0, 0xC5))
    words(sl, x + 0.3 + 4.6 * score / 40, 4.55, 1.3, 0.4, f'{score} / 40', size=15, color=INK, bold=True)
words(sl, 0.6, 5.45, 12.1, 0.9, 'We chose A: it scores highest on visibility, feedback and error prevention. B stays as a channel for phones without data, so the design includes people the web app alone would leave out.', size=16, color=INK)

# 5. Prototype
sl = slide('A working prototype, not a mock-up', 'Prototype')
picture(sl, os.path.join(EVID, 'after-home.png'), 0.6, 1.6, h=4.7)
words(sl, 3.3, 1.6, 9.4, 4.8, [
    (('Patients: ', True), ('book for themselves or family, see service days, costs and SHA cover, reschedule or cancel with undo.', False)),
    (('Front desk: ', True), ('the day\'s appointments in one list; book for a patient, reschedule, cancel, mark attended or missed.', False)),
    (('Clinicians and administrators: ', True), ('schedules by day, blocked time, and settings for services, opening days and slot lengths.', False)),
    (('USSD and SMS: ', True), ('booking and cancelling from any phone, in the Africa\'s Talking sandbox.', False)),
    (('Try it: ', True), (f'{SITE}, demo patient 0722 000 111, password afyaslot-demo.', False))], size=18, color=INK)

# 6. Methods
sl = slide('How we evaluated it', 'Evaluation', sim=True)
for i, (m, who, out) in enumerate([
        ('Peer heuristic evaluation', '4 evaluators from other groups, Nielsen\'s ten heuristics, both alternatives', '9 merged problems ranked by severity'),
        ('Think-aloud usability tests', '7 participants matching the personas, 6 tasks with success criteria', 'Task success, time, errors, quotes'),
        ('System Usability Scale', 'Each participant, straight after the tasks', f'SUS score; target 70 or more')]):
    x = 0.6 + i * 4.1
    shape(sl, x, 1.65, 3.93, 4.4, WHITE, LINE)
    words(sl, x + 0.22, 1.85, 3.5, 0.9, m, size=21, color=NAVYP, bold=True, font='Source Serif 4')
    words(sl, x + 0.22, 2.85, 3.5, 1.7, who, size=16, color=INK)
    words(sl, x + 0.22, 4.75, 3.5, 1.2, out, size=15, color=TEAL, bold=True)

# 7. Results
sl = slide(f'Tasks mostly met their targets; SUS {SUS_MEAN:g} against a target of 70', 'Results', sim=True)
rows = [('1. Book', '5 of 6'), ('2. Recover from a taken time', '6 of 6'), ('3. Reschedule', '5 of 6'), ('4. Find costs and SHA cover', '3 of 6'), ('5. Get help', '6 of 6'), ('6. Book for a patient, mark attended', '1 of 1')]
words(sl, 0.6, 1.55, 6, 0.4, 'Met the success criterion', size=15, color=TEXT2, bold=True)
for i, (task, met) in enumerate(rows):
    y = 2.0 + i * 0.68
    shape(sl, 0.6, y, 6.0, 0.58, PRGB(0xFD, 0xE7, 0xC8) if task.startswith('4') else WHITE, LINE)
    words(sl, 0.75, y + 0.11, 4.4, 0.4, task, size=16, color=INK)
    words(sl, 5.3, y + 0.11, 1.2, 0.4, met, size=16, color=INK, bold=True)
words(sl, 7.2, 1.55, 5.5, 0.4, 'SUS per participant', size=15, color=TEXT2, bold=True)
shape(sl, 7.85 + 4.2 * 0.7, 1.95, 0.02, 4.1, SIMINK)
for i, (k, v) in enumerate(SUS_SCORES.items()):
    y = 2.0 + i * 0.58
    words(sl, 7.2, y + 0.04, 0.6, 0.4, k, size=14, color=INK, bold=True)
    shape(sl, 7.85, y + 0.08, 4.2 * v / 100, 0.34, NAVYP if v >= 70 else PRGB(0xC2, 0x6B, 0x1F))
    words(sl, 7.9 + 4.2 * v / 100, y + 0.04, 0.8, 0.4, f'{v:g}', size=14, color=INK, bold=True)
words(sl, 7.85 + 4.2 * 0.7 - 0.5, 6.0, 1.2, 0.35, 'target 70', size=11, color=SIMINK)

# 8. Problems
sl = slide('What the evaluation found', 'Problems, by severity', sim=True)
for i, (sev, txt, act) in enumerate([
        ('4', 'A USSD time-out loses the booking; the caller starts again', 'Fixed'),
        ('3', 'Costs and SHA cover are hard to find (only under Help)', 'Fixed'),
        ('3', 'Nothing after booking says what to bring', 'Fixed'),
        ('2', 'Small time buttons for older adults; Text size setting not found', 'Next'),
        ('2', 'Reschedule looked for under Book', 'Next'),
        ('2', 'USSD lists only eight times, and cannot move an appointment', 'Next')]):
    y = 1.55 + i * 0.72
    hi = sev in '34'
    shape(sl, 0.6, y, 0.62, 0.62, PRGB(0xB4, 0x23, 0x18) if sev == '4' else PRGB(0xC2, 0x6B, 0x1F) if sev == '3' else PRGB(0x98, 0xA2, 0xB3))
    words(sl, 0.6, y + 0.1, 0.62, 0.45, sev, size=20, color=WHITE, bold=True).text_frame.paragraphs[0].alignment = 2
    words(sl, 1.4, y + 0.12, 9.6, 0.5, txt, size=18, color=INK, bold=hi)
    words(sl, 11.3, y + 0.12, 1.4, 0.5, act, size=18, color=EMER if act == 'Fixed' else TEXT2, bold=True)
words(sl, 0.6, 5.95, 12, 0.4, 'Severity: 4 catastrophe, 3 major, 2 minor. The plan: fix every 3 and 4 before the final prototype.', size=13, color=TEXT2)


def ba_slide(n, title, before, after, note):
    sl = slide(title, f'Change {n} · real, in the live prototype')
    for j, (lab, name) in enumerate([('Before', before), ('After', after)]):
        x = 0.6 + j * 3.3
        words(sl, x, 1.5, 3, 0.4, lab, size=15, color=SIMINK if j == 0 else EMER, bold=True)
        picture(sl, os.path.join(EVID, name), x, 1.95, h=4.9, w=3.1)
    words(sl, 7.4, 1.95, 5.3, 4.6, note, size=17, color=INK)


ba_slide(1, 'Costs and SHA cover, one tap from Home', 'before-home.png', 'after-home.png', [
    'Problem: in the simulated tests, participants looked for costs and SHA cover on Home or started a booking; the information was only under Help.',
    'Change: a "Services, days and costs" link on the patient Home screen. It opens service days, costs, SHA cover and what to bring, without starting a booking.',
    'Principle: recognition rather than recall (Nielsen 6); visibility (Norman).'])
ba_slide(2, 'The confirmation says what to bring', 'before-done.png', 'after-done.png', [
    'Problem: patients are sent home for a missing child health booklet or SHA number (P5), and nothing after booking said what to bring.',
    'Change: the confirmation shows "What to bring" for the booked service.',
    'Principle: error prevention (Nielsen 5).'])

sl = slide('A timed-out USSD booking can be continued', 'Change 3 · real, in the live prototype')
for j, (lab, name) in enumerate([('Before: dialling again starts over', 'before-ussd.txt'), ('After: press 9 to continue at the same step', 'after-ussd.txt')]):
    x = 0.6 + j * 4.2
    words(sl, x, 1.5, 4, 0.4, lab, size=15, color=SIMINK if j == 0 else EMER, bold=True)
    shape(sl, x, 1.95, 3.95, 4.95, INK)
    words(sl, x + 0.15, 2.05, 3.7, 4.8, ussd_lines(name)[:22], size=10.5, color=PRGB(0xE6, 0xF4, 0xF1), font='Consolas', space=0.05)
words(sl, 9.1, 1.95, 3.63, 4.6, [
    'Problem: networks end a USSD session after about 20 to 30 seconds on one screen, and the booking was lost (severity 4 in the simulated peer evaluation; requirement AR-08).',
    'Change: a booking left part-way is kept for 15 minutes. Dialling again offers "9. Continue booking".',
    'Principle: user control and freedom (Nielsen 3).'], size=16, color=INK)

# 12. Next steps
sl = slide('What we would do next', 'Next steps')
words(sl, 0.6, 1.65, 7.3, 4.5, ['• ' + x for x in [
    'Run the interviews, peer evaluation and usability tests with real people, using the plan and forms in our documents.',
    'Fix the logged severity 2 problems: a Text size hint for older adults, Change appointment next to Book, later times and moving appointments by USSD.',
    'Check the Kiswahili text with native speakers.',
    'A paid USSD code and SMS sender for real phones.']], size=18, color=INK)
shape(sl, 8.4, 1.65, 4.33, 3.3, NAVYP)
words(sl, 8.65, 1.85, 3.9, 3.0, [(('Try it', True),), SITE, 'Patient: 0722 000 111', 'Password: afyaslot-demo', 'USSD: *384*0086# in the Africa\'s Talking simulator'], size=16, color=WHITE)
words(sl, 8.4, 5.2, 4.33, 0.8, 'Thank you. Questions?', size=24, color=NAVYP, bold=True, font='Source Serif 4')
deck.save(os.path.join(OUT, 'final-presentation.pptx'))

# Poster session 2 (A1 portrait, millimetres)
p2 = Presentation()
p2.slide_width, p2.slide_height = Mm(594), Mm(841)
sl = p2.slides.add_slide(p2.slide_layouts[6])
shape(sl, 0, 0, 594, 841, PAPER, unit=Mm)
shape(sl, 0, 0, 594, 120, INK, unit=Mm)
picture(sl, os.path.join(BRAND, 'afyaslot-logo-reversed.png'), 30, 22, h=52, unit=Mm)
words(sl, 330, 26, 240, 70, ['What testing changed in AfyaSlot', f'{COURSE} · Poster session 2'], size=30, color=WHITE, bold=True, unit=Mm)
words(sl, 30, 135, 534, 40, 'We evaluated the prototype with a peer heuristic evaluation, think-aloud usability tests and the System Usability Scale, then fixed every major problem. Three changes, before and after:', size=28, color=TEXT2, unit=Mm)
shape(sl, 30, 180, 534, 22, SIMFILL, PRGB(0xE8, 0xB4, 0xAE), unit=Mm)
words(sl, 36, 183, 524, 18, SIM_LINE + ' The changes are real.', size=20, color=SIMINK, bold=True, unit=Mm)
for i, (c, title) in enumerate([(CHANGES[0], '1. Costs and SHA cover from Home'), (CHANGES[1], '2. What to bring, on the confirmation')]):
    x = 30 + i * 275
    shape(sl, x, 212, 259, 330, WHITE, LINE, unit=Mm)
    words(sl, x + 10, 218, 240, 20, title, size=26, color=NAVYP, bold=True, unit=Mm)
    for j, name in enumerate((c[3], c[4])):
        words(sl, x + 10 + j * 122, 238, 110, 10, 'Before' if j == 0 else 'After', size=18, color=SIMINK if j == 0 else EMER, bold=True, unit=Mm)
        picture(sl, os.path.join(EVID, name), x + 10 + j * 122, 248, h=285, w=115, unit=Mm)
shape(sl, 30, 552, 534, 140, WHITE, LINE, unit=Mm)
words(sl, 40, 558, 520, 18, '3. A timed-out USSD booking can be continued', size=26, color=NAVYP, bold=True, unit=Mm)
for j, name in enumerate(('before-ussd.txt', 'after-ussd.txt')):
    x = 40 + j * 262
    shape(sl, x, 578, 252, 108, INK, unit=Mm)
    words(sl, x + 5, 580, 244, 104, ussd_lines(name)[:15], size=17, color=PRGB(0xE6, 0xF4, 0xF1), unit=Mm, font='Consolas', space=0.02)
words(sl, 30, 702, 534, 18, 'Evaluation summary (simulated)', size=26, color=NAVYP, bold=True, unit=Mm)
words(sl, 30, 722, 534, 80, [
    f'SUS mean {SUS_MEAN:g} (target 70); older adults scored lowest.',
    'Task 4, finding costs and SHA cover, met its target for only 3 of 6, which led to change 1.',
    'Severity 3–4 problems: 3 found, 3 fixed. Severity 2: logged for next time.'], size=22, color=INK, unit=Mm)
words(sl, 30, 808, 534, 20, f'Team: {TEAM} · {SITE}', size=16, color=TEXT2, unit=Mm)
p2.save(os.path.join(OUT, 'poster-session-2.pptx'))
print('final-presentation.pptx and poster-session-2.pptx written')


for f in sorted(os.listdir(OUT)):
    print(f'{f:45s} {os.path.getsize(os.path.join(OUT, f)):8d} bytes')
