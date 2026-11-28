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


def borders(t):
    tblPr = t._tbl.tblPr
    b = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + edge); e.set(qn('w:val'), 'single'); e.set(qn('w:sz'), '4'); e.set(qn('w:color'), 'C3B597'); b.append(e)
    tblPr.append(b)


def base():
    """A document with the specification's styles and an empty body."""
    d = docx.Document(SPEC)
    body = d.element.body
    for el in list(body):
        if el.tag != qn('w:sectPr'):
            body.remove(el)
    return d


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
    p = d.add_paragraph(style=sty(d, 'Title')); p.add_run(f'AfyaSlot · {part}')
    p = d.add_paragraph(style=sty(d, 'Heading 1')); p.add_run(title)
    d.add_paragraph(lead)
    meta = d.add_paragraph()
    meta.add_run(f'Team: {TEAM}\n').bold = True
    meta.add_run(f'{COURSE} · {TODAY} · Prototype: {SITE}')


def shade(cell, hex_fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hex_fill)
    tcPr.append(shd)


def callout(d, title, text, fill='FDF3DC'):
    """A shaded box. Used for anything the team must complete from real research."""
    t = d.add_table(rows=1, cols=1)
    borders(t)
    c = t.rows[0].cells[0]
    shade(c, fill)
    c.paragraphs[0].add_run(title).bold = True
    for line in text if isinstance(text, list) else [text]:
        c.add_paragraph(line)
    d.add_paragraph()


def table(d, head, rows, widths=None):
    t = d.add_table(rows=1, cols=len(head))
    borders(t)
    for i, h in enumerate(head):
        cell = t.rows[0].cells[i]
        cell.text = ''
        cell.paragraphs[0].add_run(h).bold = True
        shade(cell, 'E4E8EE')
    for r in rows:
        cells = t.add_row().cells
        for i, v in enumerate(r):
            cells[i].text = str(v)
    if widths:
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

# ======================================================================================
# Part 2: Problem domain investigation
# ======================================================================================
d = base()
cover(d, 'Part 2', 'Problem domain investigation',
      'Users, tasks, domain, technology review and requirements for AfyaSlot, an inclusive clinic appointment booking system.')
callout(d, 'How to read this draft', [
    'Sections 2 to 7 are the team\'s working analysis. Every problem, persona and figure in them is a hypothesis.',
    'The research plan and instruments at the end are ready to use. Each shaded box marks where the team adds what it actually learns from interviews and observation, and what it changes as a result.'])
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

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Findings')
callout(d, f'{FIELDWORK}: participants', 'Table of participants: code (P1…), group (student, caregiver, older adult, staff…), phone type, preferred language, date. No names.')
callout(d, f'{FIELDWORK}: what we learned', 'For each problem P1–P5 in section 2.4: confirmed, changed or dropped, with the evidence (quotes, counts, observations).')
callout(d, f'{FIELDWORK}: personas', 'Rewrite each persona in section 3 from the interviews. Keep only what the research supports.')
callout(d, f'{FIELDWORK}: changes to the requirements', 'Requirements added, changed or reprioritised because of the research, with the reason.')
d.save(os.path.join(OUT, 'part-2-problem-domain-investigation.docx'))

# ======================================================================================
# Part 3: Design alternatives
# ======================================================================================
d = base()
cover(d, 'Part 3', 'Design alternatives and their evaluation',
      'Two genuinely different designs, a guided web app and a USSD and SMS menu, compared against design principles. Both run on the same clinic data, so each can be tried and evaluated for real.')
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
d.add_paragraph('Both working alternatives book into the same fair queue. Bookings from B appear at the front desk with a "Booked by USSD" tag and in the dashboard\'s "How patients came" chart.')
table(d, ['Alternative', 'How to try it', 'What it does'], [
    ['A. Guided web app', f'{SITE} (any browser). Demo patient 0722 000 111, password afyaslot-demo.',
     'Book for yourself or family, see service days, costs and SHA cover, choose a free time, review, confirm; follow the queue; reschedule or cancel with undo.'],
    ['B. USSD and SMS', 'In the Africa\'s Talking sandbox, a free test environment: open developers.africastalking.com/simulator and dial *384*0086#. It works in the simulator, not from a real phone. Guide: "How to use the USSD menu (sandbox)" on milestone 3.',
     'Menu by number: book (new callers give name and year of birth, consent before confirming), my appointments and cancel, place in the queue, English or Kiswahili, 0 back. SMS confirmation and an evening reminder; text QUEUE, NEXT or CANCEL <ref>.'],
], widths=[3.5, 5.5, 8])

d.add_paragraph(style=sty(d, 'Heading 2')).add_run('Example USSD session')
for line in ['CON AfyaSlot, Mwangaza Health Centre / 1. Book an appointment / 2. My appointments / 3. My place in the queue / 4. Kiswahili',
             '→ 1 → CON Choose a service / 1. See a doctor / 2. Child clinic / … / 0. Back',
             '→ 2 → CON Choose a day / 1. Mon 30 Nov (23 free) / …',
             '→ 1 → CON Choose a time / 1. 8:15 a.m. / …',
             '→ 1 → CON Child clinic / Mon 30 Nov, 8:15 a.m. / The clinic keeps your name and phone number to manage this appointment. / 1. Confirm / 2. Cancel',
             '→ 1 → END Booked: Child clinic, Mon 30 Nov, 8:15 a.m. Ref AF7K2. An SMS confirmation is on its way.']:
    d.add_paragraph(line, style=sty(d, 'List Paragraph'))

d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Heuristic evaluation by other groups')
d.add_paragraph('3–5 evaluators from other groups each review both alternatives against Nielsen\'s ten heuristics (section 9.2), working alone, then the findings are merged. Severity: 0 not a problem, 1 cosmetic, 2 minor, 3 major, 4 catastrophe.')
table(d, ['Evaluator', 'Alternative', 'Heuristic', 'Problem and where', 'Severity 0–4'], [['', '', '', '', ''] for _ in range(8)], widths=[2.4, 2.4, 3.2, 7, 2.2])
callout(d, f'{FIELDWORK}: merged findings', 'The merged list ranked by severity, how many evaluators found each problem, and which problems changed the choice or the design.')
d.save(os.path.join(OUT, 'part-3-design-alternatives.docx'))

# ======================================================================================
# Part 4: Prototype and evaluation plan (with the test kit)
# ======================================================================================
d = base()
cover(d, 'Part 4', 'Prototype and evaluation plan',
      f'The selected design, Alternative A, is built as a working web app at {SITE}, with B and C running alongside. This plan says how we will test it with real users.')
copy_section(d, '10. Prototype Specification', '11.5 How findings improve the design')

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
callout(d, 'To complete in Part 5', 'Results per task (success rate, mean time, errors), SUS scores, the problems found with severity and quotes, and the changes made, with before-and-after screens.')
d.save(os.path.join(OUT, 'part-4-prototype-and-evaluation-plan.docx'))

# ======================================================================================
# How to use the USSD menu (Africa's Talking sandbox)
# ======================================================================================
USSD_CODE = '*384*0086#'
d = base()
cover(d, 'USSD guide', 'How to use the USSD menu',
      'Design alternative B lets anyone book, check and cancel appointments by dialling a code, with SMS confirmations. It runs on the same clinic data as the web app.')
callout(d, 'This runs in the Africa\'s Talking sandbox', [
    'The sandbox is Africa\'s Talking\'s free test environment. The code works in their phone simulator in a web browser, not from the dialler of a real phone, and SMS arrive in the simulator\'s inbox, not on a real phone.',
    'Everything behind it is real: the menus come from our live server and bookings join the clinic\'s real queue. Running the code on real SIM cards would need a paid USSD service code from Africa\'s Talking.'], fill='E4E8EE')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Try it in five steps')
for i, step in enumerate([
        'Open the simulator: https://developers.africastalking.com/simulator',
        'Type a Kenyan phone number, for example +254712345678, and press Launch.',
        'Choose USSD and dial ' + USSD_CODE + ' (the AfyaSlot sandbox channel).',
        'Press 1 to book. New callers type their name and year of birth, then choose a service, a day and a time, and press 1 to confirm.',
        'Open SMS in the simulator to see the confirmation. Text QUEUE, NEXT or CANCEL and the reference to get replies.'], 1):
    d.add_paragraph(f'{i}.  {step}', style=sty(d, 'List Paragraph'))
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('The menu')
table(d, ['Key', 'What it does'], [
    ['1', 'Book an appointment: who it is for, service, day (with how many free times), time, then a consent and confirm screen. An SMS confirmation follows.'],
    ['2', 'My appointments: the next three, each with a Cancel option (changes close 2 hours before).'],
    ['3', 'My place in the queue: your number and the expected wait on the day, or a reminder to check in.'],
    ['4', 'Kiswahili or English for the rest of the session.'],
    ['0 / 00', '0 goes back one screen; 00 returns to the start.'],
], widths=[2.5, 14.5])
d.add_paragraph('The first screen also says "Emergency? Call 999." so that nobody uses booking for an emergency (requirement CR-04). The evening before an appointment, booked patients get an SMS reminder.')
d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Where bookings appear')
d.add_paragraph('USSD bookings appear at the front desk (sign in as reception@afyaslot.demo, password afyaslot-demo) under "Arriving soon" with a "Booked by USSD" tag, and in the dashboard\'s "How patients came" chart. The administrator\'s Testing tools page shows each USSD session and SMS as it happens.')
d.save(os.path.join(OUT, 'ussd-how-to-sandbox.docx'))


# ======================================================================================
# How each milestone was met (one short evidence document per milestone)
# ======================================================================================
STATUS = {'done': 'Done', 'current': 'In progress', 'next': 'Coming up'}


def evidence(n, title, status, intro, delivered, links, todo):
    d = base()
    cover(d, f'Milestone {n}', title, intro)
    callout(d, f'Status: {STATUS[status]}', {'done': 'Everything this milestone needs is in place; the evidence is listed below.',
                                            'current': 'The parts listed under "Done so far" exist and can be checked. The parts under "Still to do" need the team\'s own work with real people.',
                                            'next': 'This milestone has not started. The section below says what it will contain and what is already prepared for it.'}[status],
            fill={'done': 'E3F5EE', 'current': 'FDF3DC', 'next': 'E4E8EE'}[status])
    d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Done so far' if status != 'done' else 'What was delivered')
    if delivered:
        bullets(d, delivered)
    else:
        d.add_paragraph('Nothing yet.')
    if links:
        d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Where to check it')
        table(d, ['Evidence', 'Where'], links, widths=[6, 11])
    if todo:
        d.add_paragraph(style=sty(d, 'Heading 1')).add_run('Still to do')
        bullets(d, todo)
    d.save(os.path.join(OUT, f'milestone-{n}-evidence.docx'))


evidence(1, 'Website and group identity', 'done',
         'The project website, the group\'s identity, the team and a summary of the problem (Part 1).',
         ['A live website with the product, the problem, how it works, accessibility, milestones, team, projects and a contact form.',
          'A group identity: the AfyaSlot logo, one colour palette and type system shared by the website and the prototype (WR-08).',
          'The team section with all four members, and a Projects page listing each member\'s projects.',
          'Every milestone document opens inside the site in a preview panel, with a download button (WR-04).',
          'Accessible and responsive: colour contrast checked against WCAG 2.2 AA, keyboard navigation, headings, and layouts for phones (WR-06, WR-07).'],
         [['Website', SITE], ['Team and projects', SITE + '/#team and ' + SITE + '/projects'], ['Problem summary', SITE + '/#product']],
         ['Add each member\'s role and email address, and optionally a photo, to the team section (WR-02 asks for them).'])

evidence(2, 'Problem domain investigation', 'current',
         'Users, tasks, domain, technology review and requirements (Part 2).',
         ['A report draft covering the problem space, user analysis, task analysis, domain analysis, technology review and 50 classified and prioritised requirements, with a problem-to-requirement traceability table.',
          'A research plan with the people to recruit, a consent script, an interview guide and an observation checklist, ready to use.',
          'A Research page in the administrator\'s area of AfyaSlot: add each participant with consent and an anonymous code, and keep interview notes and quotes against that code.'],
         [['Report draft and research plan', 'Milestone 2 → "Report draft and research plan"']],
         ['Interview 6–8 people who match the personas, and observe a clinic waiting area (with permission).',
          'Fill in the shaded "To complete after the fieldwork" boxes: participants, what was confirmed or changed, rewritten personas and changed requirements.'])

evidence(3, 'Design alternatives', 'current',
         'Two genuinely different designs compared against design principles, and Poster session 1 (Part 3).',
         ['Two designs with different interaction styles: A, a guided web app (direct manipulation), and B, a USSD and SMS menu (menu selection).',
          'A scored comparison against eight design principles: A 35 and B 27 out of 40, with A selected and B kept as a supporting channel for phones without data.',
          'Both are built and working on the same clinic data. B runs in the Africa\'s Talking sandbox (dial ' + USSD_CODE + ' in their simulator).',
          'A poster for Poster session 1.',
          'Private evaluation links for evaluators from other groups: each records findings against Nielsen\'s heuristics with a severity, and AfyaSlot merges and ranks them (administrator\'s Research page).'],
         [['Design alternatives report', 'Milestone 3 → "Design alternatives report"'], ['Poster', 'Milestone 3 → "Poster session 1"'],
          ['USSD menu (sandbox)', 'Milestone 3 → "How to use the USSD menu (sandbox)"'], ['Web app', SITE + '/signin']],
         ['Run the heuristic evaluation with 3–5 evaluators from other groups and merge their findings by severity.',
          'Present the poster at Poster session 1.'])

evidence(4, 'Prototype and evaluation plan', 'done',
         'A working prototype of the selected design and the plan for testing it with real users (Part 4).',
         ['A working prototype of Alternative A, well beyond the five required screens: booking for yourself or family, service information, day and time choice, review and confirmation, queue status, rescheduling, cancelling with undo, and help with a call-back request.',
          'The required paths: the main success path, two error and recovery paths (a time that was just taken, a wrong entry), a change path and an escalation path.',
          'Visible feedback throughout: named booking steps, a summary bar, loading indicators, confirmation and error messages.',
          'Staff screens for the front desk, clinicians, community health promoters and administrators, with a live dashboard.',
          'An evaluation plan with aims, methods, participants, six test tasks with success criteria, and a test kit: consent form, facilitator script, observation sheet and the SUS questionnaire with scoring.',
          'Testing tools for facilitators: reset the demo data between participants and trigger the "time just taken" error on demand.'],
         [['Prototype', SITE + '/signin (demo patient 0722 000 111, password afyaslot-demo)'], ['Evaluation plan and test kit', 'Milestone 4 → "Evaluation plan and test kit"']],
         [])

evidence(5, 'Evaluation and redesign', 'next',
         'Heuristic evaluation, think-aloud usability tests and SUS scores, and what was changed as a result (Part 5).',
         ['The test kit from milestone 4 is ready: consent form, facilitator script, six task cards, observation sheet and the SUS questionnaire.',
          'The Testing tools page can reset the data between participants and trigger the recovery task.',
          'The Research page records each task\'s outcome, time (with a built-in timer) and errors, gives each participant a private link to the SUS questionnaire on their phone, scores it automatically, and shows the results and a CSV export.'],
         [['Test kit', 'Milestone 4 → "Evaluation plan and test kit"']],
         ['Run think-aloud tests with 6–8 participants who match the personas.',
          'Score SUS for each participant (target 70 or more) and record task success, time and errors.',
          'List every problem with its severity, fix all severity 3–4 problems, and show before-and-after screens for the top five changes.',
          'Re-test the changed screens with at least 2 new participants.'])

evidence(6, 'Final prototype and presentation', 'next',
         'The improved prototype with before-and-after evidence, the final presentation and Poster session 2 (Part 6).',
         [],
         [],
         ['Apply the changes from milestone 5 to the prototype.',
          'Prepare the final presentation and Poster session 2 with before-and-after evidence.'])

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
P('AfyaSlot is an inclusive appointment booking and queue system for outpatient clinics in Kenya. Patients book from any phone, in English or Kiswahili, and see their place in the queue on the day, so they arrive close to their turn instead of at dawn. The front desk, clinicians, community health promoters and administrators all work from the same live, fair queue.')
P('It is our BIT 2305 Human-Computer Interaction group project, built as a working system rather than a mock-up, and run with a fictional clinic, Mwangaza Health Centre.')
callout(d, 'The problem we solve', [
    'At many outpatient clinics patients arrive early and wait for hours without knowing when they will be seen.',
    'Phone lines are busy at opening time, nobody sends reminders, and changing an appointment means another trip.',
    'Existing booking sites are slow, English-only and hard to read, which leaves out older patients and people with low vision.',
    'Front-desk staff juggle paper registers, walk-ins and calls at once.'], fill='E4E8EE')

H1('2. Who uses it')
table(d, ['User', 'What they do in AfyaSlot'], [
    ['Patients and caregivers', 'Book for themselves, a child or an older parent; see service days, costs and SHA cover; follow their place in the queue; reschedule or cancel with undo.'],
    ['Patients without data or a smartphone', 'Use the USSD menu (alternative B): book, check and cancel by dialling a code, with SMS confirmations and reminders.'],
    ['Receptionists (front desk)', 'One screen for the day: arriving, waiting and with a clinician. Check in with Enter, add walk-ins, book on a patient\'s behalf, call the next patient. Keyboard shortcuts.'],
    ['Clinicians', 'Their schedule and next patient, call patients to their room, block time for emergencies, see who needs a new time.'],
    ['Community health promoters', 'Book for neighbours who cannot book themselves, with consent recorded; they see only their own bookings.'],
    ['Administrators', 'Live dashboard (counts only, never names), CSV and PDF export, services, opening days, slot lengths, walk-in places, staff accounts, testing tools.'],
    ['Waiting-room display', 'A TV screen showing ticket numbers only, never names.'],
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
    ['Patient', '0712 345 678 (Wanjiru Kamau)', 'Family members, queue status on the day'],
    ['Receptionist', 'reception@afyaslot.demo', 'Front desk queue, walk-ins, check-in'],
    ['Clinician', 'dr.amani@afyaslot.demo', 'Schedule, next patient, blocking time'],
    ['Community health promoter', 'chp.amina@afyaslot.demo', 'Booking for someone else with consent'],
    ['Administrator', 'admin@afyaslot.demo', 'Dashboard, settings, testing tools'],
], widths=[4, 6, 7])
P('Each browser tab keeps its own sign-in, so you can open one tab as a patient and another as the receptionist and watch a booking arrive live.')
H2('A two-minute patient booking')
bullets(d, ['Sign in as the patient, press "Book an appointment".',
            'Choose who it is for, a service, a day and a free time; the steps are named (Who, Service, Day and time, Review).',
            'Review, tick consent and confirm: the confirmation shows the reference.',
            'On the day: Home shows the queue position and expected wait.'])
H2('The USSD menu (Africa\'s Talking sandbox)')
P('It runs in Africa\'s Talking\'s free sandbox: open their simulator in a browser, enter a Kenyan number such as +254712345678, choose USSD and dial *384*0086#. It works in the simulator, not from a real phone\'s dialler. Book with 1, check appointments with 2, the queue with 3, Kiswahili with 4. The SMS confirmation appears in the simulator\'s SMS inbox. The booking appears at the front desk tagged "Booked by USSD".')
H2('Before a demo')
bullets(d, ['Open ' + SITE + ' a minute early: the free server sleeps after 15 quiet minutes and takes about a minute to wake.',
            'As administrator, open Testing tools and press "Reset all demo data" for a clean queue.',
            'Keep the receptionist tab open beside the patient tab.'])

H1('4. The milestones')
table(d, ['Milestone', 'Status', 'Evidence', 'Still to do'], [
    ['1. Website and group identity', 'Done', 'Live site, logo and identity, team, projects, documents that open in the page', 'Add each member\'s role and email'],
    ['2. Problem domain investigation', 'In progress', 'Report draft, 50 requirements, research plan and instruments', 'Interviews and observation; update personas and requirements'],
    ['3. Design alternatives', 'In progress', 'Two designs scored (35 and 27 of 40), both working; poster', 'Peer heuristic evaluation; Poster session 1'],
    ['4. Prototype and evaluation plan', 'Done', 'Working prototype with all required paths; test kit with SUS', '—'],
    ['5. Evaluation and redesign', 'Coming up', 'Test kit and testing tools ready', 'Usability tests, SUS, fixes, re-test'],
    ['6. Final prototype and presentation', 'Coming up', '—', 'Apply changes, final presentation, Poster session 2'],
], widths=[4.2, 2.3, 5.5, 5])
P('Every milestone on the website has a "How this milestone was met" (or "Progress so far" / "What is planned") link that opens its evidence in the page.')

H1('5. Why the design is good HCI')
bullets(d, [
    'User-centred and inclusive: English and Kiswahili on every screen, large text and touch targets, works on 360-pixel phones and slow connections, and a USSD channel for phones without data.',
    'Norman\'s principles: visibility (summary bar and named steps), feedback (loading bars, spinners, confirmations), constraints (full times cannot be picked), mapping (times in order, morning and afternoon), consistency (one primary button style), affordances (slots look tappable).',
    'Nielsen\'s heuristics: error prevention and recovery ("time just taken" path, undo after cancelling), recognition rather than recall, flexibility for experts (front-desk keyboard shortcuts), help and documentation (help screen and call-back).',
    'Accessibility: WCAG 2.2 AA colour contrast, keyboard navigation, screen-reader labels, reduced motion respected.',
    'Privacy and ethics (Kenya Data Protection Act 2019): consent before booking, only name, phone and year of birth kept, reports show counts never names, the waiting-room screen shows ticket numbers only, patients can see and delete their data.',
    'Fairness: part of every day is kept for walk-ins, and booked and walk-in patients share one queue.'])

H1('6. How to pitch it to the lecturer')
H2('A five-minute structure')
table(d, ['Time', 'What to say or show'], [
    ['0:00–0:45', 'The problem, in one story: a mother arrives at 6 a.m. with a sick child and waits until noon without knowing when she will be seen.'],
    ['0:45–1:30', 'Who we designed for: patients and caregivers, older adults, people on basic phones, and the clinic team. Name the research plan and what we will confirm.'],
    ['1:30–2:15', 'The two design alternatives and why we chose the web app (35 against 27 of 40), keeping USSD and SMS for people without data.'],
    ['2:15–4:15', 'Live demo: a patient books on the phone screen; the booking appears on the receptionist\'s screen; check in; the queue position updates; then dial the USSD code in the simulator.'],
    ['4:15–5:00', 'HCI quality and next steps: principles and heuristics applied, accessibility and privacy, and the usability tests planned for Part 5 with the SUS target of 70.'],
], widths=[2.5, 14.5])
H2('Likely questions, and honest answers')
table(d, ['Question', 'Answer'], [
    ['Have you tested it with real users?', 'Not yet. The test kit (tasks, consent form, SUS) is ready, and Part 5 runs think-aloud tests with 6–8 people.'],
    ['Is the USSD menu real?', 'The menus and bookings are real and run on our server. It is dialled in Africa\'s Talking\'s sandbox simulator; real SIM cards would need a paid service code.'],
    ['Why not just a mobile app?', 'A web app needs no install or storage, works on low-cost phones and updates instantly; USSD covers phones without data.'],
    ['How do you protect patient data?', 'Consent before booking, minimal data, role-based access checked on the server for every action, counts-only reports, and ticket numbers on the waiting-room screen.'],
    ['Are the personas real?', 'They are hypotheses from desk research; the Part 2 interviews will confirm, change or drop them.'],
], widths=[5, 12])
H2('Tips')
bullets(d, ['Lead with the user\'s problem, not the technology.',
            'Show one complete journey live rather than many screens.',
            'Be open about what is still to do; it shows a real user-centred process.',
            'Divide the talk: one person on the problem and users, one on the designs, one on the demo, one on HCI quality and next steps.'])

H1('7. Limitations and next steps')
bullets(d, ['Interviews, the peer heuristic evaluation and usability tests are still to be done (milestones 2, 3 and 5).',
            'Kiswahili text is a draft to be checked with native speakers.',
            'USSD runs in the sandbox only; SMS go to the simulator.',
            'Team roles, emails and photos are still to be added to the website.'])

os.makedirs(os.path.join(ROOT, 'docs'), exist_ok=True)
d.save(os.path.join(ROOT, 'docs', 'AfyaSlot-project-guide.docx'))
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
text(30, 140, 534, 70, 'Patients at outpatient clinics queue for hours with no idea when they will be seen. We designed two genuinely different ways to book and follow the queue, built both on the same clinic data, and compared them.', size=32, color=TEXT2)

cols = [
    ('A. Guided web app', 'Direct manipulation', ['Tap service, day and time; review; confirm.', 'All options visible; rich service info; live queue.', 'Needs a smartphone and data.'], SITE.replace('https://', '')),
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

for f in sorted(os.listdir(OUT)):
    print(f'{f:45s} {os.path.getsize(os.path.join(OUT, f)):8d} bytes')
