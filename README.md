# AfyaSlot

Clinic appointments on your smartphone or computer. AfyaSlot lets patients at an outpatient clinic book a time, add it to their calendar and follow their place in the queue, in English or Kiswahili. Clinic staff sign in to the tools for their role.

A BIT 2305 Human-Computer Interaction group project. The clinic (Mwangaza Health Centre) and its phone number are fictional. AfyaSlot works in any web browser; there is no USSD or SMS channel.

## What's inside

- **Public website** (`/`): the product, the problem, how it works, accessibility and privacy, project milestones, team and a contact form. Rendered on the server with live numbers from the demo clinic.
- **Sign-in** (`/signin`): one form for everyone. Patients use their phone number and password; clinic staff use their work email and password. New patients can create an account.
- **The app** (`/app/`): what you see depends on your role.

| Role | Can use |
|---|---|
| Patient | Book for themselves and family, reschedule, cancel, follow the queue |
| Receptionist | Front desk (check-in, walk-ins, fair queue, booking on a patient's behalf), waiting-room display |
| Clinician | Their own schedule and next patient, call patients in, block time for emergencies |
| Community Health Promoter | Book for community members with their consent; see only their own bookings |
| Clinic administrator | A glass dashboard of reports (visits, waits, missed appointments, how patients came; CSV and PDF export), plus everything above, settings, staff accounts, website messages and testing tools |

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

- **Colour, 60-30-10:** ashy white for surfaces and cards (60%), navy blue for structure such as top bars, dark bands, selected days and times and the queue ticket (30%), and emerald for actions and "you", such as main buttons, the current tab and your place in the queue (10%). Red and amber appear only where they mean danger or a warning. All text meets WCAG 2.2 AA contrast.
- **Type:** Source Sans 3, a humanist sans in the tradition of hospital signage, self-hosted (29 KB).
- **Motion:** short and quiet (Emil Kowalski's approach): small press feedback, gentle entrances for dialogs and messages, nothing on actions staff repeat all day, and no motion at all when the device asks for reduced motion.
- **Dashboard:** frosted-glass panels on a deep navy backdrop; chart colours checked for lightness, chroma and contrast against their surface; every chart has a hover tooltip and a table view.
- **Logo:** a queue ticket holding a clock whose hands form a tick (your time slot, confirmed). All versions are in [public/assets/brand](public/assets/brand): colour and white, horizontal and stacked, app icons and PNGs for documents and posters. Rebuild them with `python tools/make_logo.py public/assets/fonts/source-sans-3-latin.woff2 public/assets/brand` (needs `pip install fonttools brotli`).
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
5. **Automatic deploys:** the repository is connected to Render, so every push to `main` deploys by itself. To redeploy without a change, use **Manual Deploy > Deploy latest commit** in the Render dashboard.

Render's free plan sleeps after 15 minutes without visitors, so the first visit after a quiet spell takes about a minute to wake up. The data stays in Aiven.

## Add the team

Edit [data/team.json](data/team.json) with each member's name, role, bio, email and photo path (put photos in `public/assets/img/team/`). The home page shows them in the Team section; until then it says the profiles are on their way. Project milestones and their status are in [data/project.json](data/project.json).

## Photographs

Free-licence photographs from Pexels (Speak Media Uganda, Kureng Workx, Abdulkadir Muhammad Sani) and Unsplash (Vitaly Gariev, Michael Njoroge, National Cancer Institute). Credits and links are in the site footer.

## Project layout

```
server/           Express server: auth, roles, actions, MySQL, page templates
  schema.sql      database tables
public/shared/    booking rules and Kiswahili/English text, used by both server and browser
public/app/       the signed-in app (patient, front desk, clinician, CHP, admin)
public/assets/    website styles, scripts and photographs
data/             team and project milestones shown on the home page
```
