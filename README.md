# AfyaSlot

Clinic appointments on your smartphone or computer. AfyaSlot lets patients at an outpatient clinic book a time, add it to their calendar and follow their place in the queue, in English or Kiswahili. Clinic staff sign in to the tools for their role.

A BIT 2305 Human-Computer Interaction group project. The clinic (Mwangaza Health Centre) and its phone number are fictional. AfyaSlot works in any web browser; there is no USSD or SMS channel.

## What's inside

- **Public website** (`/`): the product, the problem, how it works, accessibility and privacy, project milestones with their reports, team and a contact form. Rendered on the server with live numbers from the demo clinic.
- **Projects** (`/projects`): the projects each team member has built, with descriptions and links to them.
- **Preview panel**: reports (Word, PowerPoint, PDF) and links on the website open in a side panel inside AfyaSlot instead of in Word, PowerPoint or another website. Word and PowerPoint files are drawn in the browser; other sites show live when they allow it, otherwise as a summary (title, picture, description and opening paragraphs) fetched by our server.
- **Sign-in** (`/signin`): one form for everyone. Patients use their phone number and password; clinic staff use their work email and password. New patients can create an account.
- **The app** (`/app/`): what you see depends on your role.
- **Research and evaluation** (administrators → Research): participants with consent and anonymous codes, interview notes, a task recorder with a timer, private SUS questionnaire links scored automatically, private heuristic-evaluation links for other groups, live results and a CSV export. Research records survive a demo reset.
- **USSD menu and SMS** (design alternative B): book, list, cancel and follow the queue by dialling a code or texting, on the same clinic data. Free test set-up with the Africa's Talking sandbox: [docs/channels-setup.md](docs/channels-setup.md).

| Role | Can use |
|---|---|
| Patient | Book for themselves and family, reschedule, cancel, follow the queue |
| Receptionist | Front desk (check-in, walk-ins, fair queue, booking on a patient's behalf), waiting-room display |
| Clinician | Their own schedule and next patient, call patients in, block time for emergencies |
| Community Health Promoter | Book for community members with their consent; see only their own bookings |
| Clinic administrator | A dashboard: what is happening right now, then visits, waits, missed appointments and how patients came, each compared with the previous period (CSV and PDF export), plus everything above, settings, staff accounts, website messages and testing tools |

The server checks the role on every page and every change; each role only receives the data it needs (a patient never receives other patients' names or phone numbers).

Each browser tab keeps its own sign-in, so you can open several tabs and be signed in as a different role in each (handy for testing). A tab the app opens itself, such as the waiting-room display, keeps the sign-in of the tab that opened it.

## Run it on your laptop

You need Node.js 20 or newer and MySQL 8.

1. Start MySQL.
2. Copy `.env.example` to `.env` and put your MySQL login in it. `.env` is ignored by git.
3. Install and set up:

   ```
   npm install
   npm run db:setup
   npm start
   ```

   `db:setup` creates the `afyaslot` database and its tables, and fills an empty database with the demo clinic. (Starting the server does the same if you skip it.)
4. Open <http://localhost:3000> (or the `PORT` in your `.env`).

### Demo accounts

All demo accounts use the password `afyaslot-demo` (change it with `DEMO_PASSWORD`). They are also listed on the sign-in page while `DEMO_MODE=true`.

| Role | Sign in with |
|---|---|
| Patient (Wanjiru Kamau, two children, checked in today) | 0712 345 678 |
| Patient (Joseph Otieno, monthly blood pressure check-up) | 0722 000 111 |
| Receptionist | reception@afyaslot.demo |
| Clinician (Dr Amani Njeri, Room 1) | dr.amani@afyaslot.demo |
| Clinician (Mercy Achieng, Room 2) | co.mercy@afyaslot.demo |
| Clinician (Nurse Wairimu Kiprono, Room 3) | nurse.wairimu@afyaslot.demo |
| Clinician (Dr Hassan Ali, dentist, Room 4) | dr.hassan@afyaslot.demo |
| Community Health Promoter | chp.amina@afyaslot.demo |
| Administrator | admin@afyaslot.demo |

To start fresh between usability-test participants, sign in as the administrator and use **Testing tools > Reset all demo data**.

## Design

- **A sibling of [Afya Outlook](https://afya-outlook.onrender.com):** the same paper grounds, serif headings, square corners, hairline borders, double-rule bars and tile logo, with navy as AfyaSlot's own colour.
- **Colour, 60-30-10:** warm paper for grounds and panels (60%), navy blue for structure such as the sidebar, dark bands, selected days and times and the queue ticket (30%), and emerald for actions and "you", such as main buttons, the page you are on and your place in the queue (10%). Red and amber appear only where they mean danger or a warning. All text meets WCAG 2.2 AA contrast.
- **Type:** Public Sans for reading and controls, Source Serif 4 for headings, as in Afya Outlook. Both self-hosted under the SIL Open Font Licence.
- **Motion:** short and quiet (Emil Kowalski's approach): small press feedback, gentle entrances for dialogs and messages, nothing on actions staff repeat all day, and no motion at all when the device asks for reduced motion.
- **Navigation:** every signed-in screen has the same navy sidebar (pages for your role, who you are, sign out). On phones it opens as a drawer from the Menu button; patients also keep the bottom tab bar. The waiting-room TV has no sidebar.
- **Home page:** an enterprise product page. The hero shows the product itself (the front desk queue and a patient's queue ticket, drawn in HTML), then the problem, the booking-to-report flow, a tab per role, accessibility, milestones, team and contact.
- **Feedback and feedforward:** a thin activity bar shows whenever the app is waiting on the server; buttons show a spinner while they work; toasts carry an icon for their tone; the booking steps are named (Who, Service, Day and time, Review) so people see what comes next.
- **Dropdowns:** one styled field and chevron everywhere. With a mouse, a custom list opens (arrow keys, Home, End, type to jump, Enter, Esc); touch screens keep the phone's own picker.
- **Dashboard:** light cards like the rest of the app, a live "Right now" band first, then totals and charts. Chart colours checked for lightness, chroma and contrast against their surface; every chart has a hover tooltip and a table view.
- **Colour tokens:** every colour in the app and the website comes from `public/shared/tokens.css`. The app stylesheet has no raw colour values; the website keeps only navy-tinted shadows and the photo overlay on the sign-in page.
- **Logo:** the team's design, redrawn as vectors: a teal-to-navy tile with a calendar, a green check for a confirmed slot, a swoosh and a plus, beside "Afya" in navy and "*Slot*" in teal italic (Jost) over "Clinic Appointments". All versions are in [public/assets/brand](public/assets/brand): full logo (colour and white), a compact lockup for headers and the sidebar, stacked, icon, and PNGs. Rebuild the SVGs with `python tools/make_logo.py tools/fonts public/assets/brand` (needs `pip install fonttools brotli`), then the PNGs with `node tools/render_logo.mjs` (needs a Chromium browser started with `--remote-debugging-port=9334`). Logo URLs carry the build version, so a new logo is never hidden by a cached old one.
- Tokens for all of this are in [public/shared/tokens.css](public/shared/tokens.css), shared by the website and the app.

## Database

MySQL is the system of record. The schema is in [server/schema.sql](server/schema.sql): patients, staff accounts, family members, services, clinicians, appointments with their full status history (DR-02), blocked times, waitlist, call-back requests, website messages and a few clinic settings. Passwords are stored only as bcrypt hashes.

The server loads the clinic from MySQL when it starts and keeps a working copy in memory, so the slot and queue rules run the same way on the server and in the browser. Every change is written to MySQL, in one transaction, before the server replies.

## Deploy on Render

Render does not host MySQL, so the live site uses a free hosted MySQL from Aiven.

1. **Create the database.** Sign up at [aiven.io](https://aiven.io), create a new service, choose **MySQL** and the **Free** plan, and wait until it says *Running*. On the service's Overview page, copy the **Service URI** (it looks like `mysql://avnadmin:...@mysql-xxxx.aivencloud.com:12345/defaultdb?ssl-mode=REQUIRED`). Optionally download **CA certificate** too.
2. **Create the web service.** Open <https://render.com/deploy?repo=https://github.com/misianij6-dev/afyaslot> (or in Render choose **New > Blueprint** and pick this repository). Render reads [render.yaml](render.yaml).
3. **Fill in the settings Render asks for:** `DATABASE_URL` = the Service URI. `DB_CA_CERT` = the contents of the CA certificate file (optional; without it the connection is still encrypted, but the certificate is not checked).
4. **Deploy.** The first start creates the tables and the demo clinic. Open the `onrender.com` address Render gives you.
5. **Deploying changes:** pushing to `main` does not deploy by itself. After each push, open the service in the Render dashboard and choose **Manual Deploy > Deploy latest commit**.

Render's free plan sleeps after 15 minutes without visitors, so the first visit after a quiet spell takes about a minute to wake up. The data stays in Aiven.

## Add the team, reports and projects

**Team** ([data/team.json](data/team.json)): each member's `name`, `role`, `bio`, `email` and `photo` path (put photos in `public/assets/img/team/`). Add `profileUrl`, and any other links as `"links": [{ "label": "GitHub", "href": "https://github.com/..." }]`. Web addresses typed in a bio become links too. All of them open in the preview panel. Until members are added, the Team section says the profiles are on their way.

**Reports and slides**: put the file in `public/docs/` (for example `public/docs/milestone-2-report.docx`) and link it from its milestone in [data/project.json](data/project.json):

```json
"links": [{ "label": "Problem domain report", "href": "/docs/milestone-2-report.docx" }]
```

The Part 2, 3 and 4 documents and the Poster session 1 file are built from the team's specification by `python tools/make_deliverables.py <specification.docx> public/docs` (needs `pip install python-docx python-pptx`); shaded boxes in them mark what the team completes from its own interviews and tests.

`.docx`, `.pptx` and `.pdf` files open in the preview panel with a Download button. Use file names without spaces. Old `.doc` and `.ppt` files cannot be previewed: save them as `.docx` or `.pptx` first.

**Projects** ([data/projects.json](data/projects.json)): one entry per member, each with their projects. Only `title` is required. Project links leave AfyaSlot on purpose, in a new tab.

```json
{ "name": "Jane Wanjiru", "role": "UX research", "projects": [
  { "title": "Shamba Market", "description": "A price board for smallholder farmers.", "url": "https://example.com", "repo": "https://github.com/...", "tags": ["React", "Firebase"], "year": 2025 }
] }
```

A member's photo and role come from team.json when the names match. After editing, commit and push, then deploy on Render.

## Photographs

Free-licence photographs (no attribution required by their licences; listed here as a courtesy):

- Children's ward and newborn nursery: Speak Media Uganda, [Pexels](https://www.pexels.com/photo/nurse-caring-for-child-in-hospital-setting-34185202/)
- Nurses: Abdulkadir Muhammad Sani, [Pexels](https://www.pexels.com/photo/group-of-african-nurses-in-uniform-and-hijab-34605560/)
- Woman with a smartphone: Vitaly Gariev, [Unsplash](https://unsplash.com/photos/q3FhJGKvRqM)
- Nairobi: Michael Njoroge, [Unsplash](https://unsplash.com/photos/H1Z6DxyVYbE)
- Clinician with a patient: National Cancer Institute, [Unsplash](https://unsplash.com/photos/bM4MXYPY61U)

## Project layout

```
server/           Express server: auth, roles, actions, MySQL, page templates
  schema.sql      database tables
public/shared/    booking rules and Kiswahili/English text, used by both server and browser
public/app/       the signed-in app (patient, front desk, clinician, CHP, admin)
public/assets/    website styles, scripts, photographs and the preview panel (vendor/: Word and PowerPoint viewers)
public/docs/      reports and slides linked from the milestones
data/             team, project milestones and the projects page
```
