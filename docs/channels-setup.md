# Running design alternative B for real (free)

AfyaSlot's working design alternatives use the same clinic data:

| Alternative | How people use it | Where it runs |
| --- | --- | --- |
| A. Guided web app | Browser on any smartphone or computer | https://afyaslot.onrender.com |
| B. USSD menu and SMS | Dial a code on any phone; text replies | Africa's Talking calls `/ussd` and `/sms/inbound` |

A third alternative, a WhatsApp assistant, was designed and scored in Part 3 but not built: Meta's developer access could not be set up for the project.

Bookings made through B appear at the front desk with a "Booked by USSD" tag and in the dashboard's "How patients came" chart. The admin's **Testing tools** page shows the channel addresses, whether SMS sending is switched on, and the latest activity.

## USSD and SMS with the Africa's Talking sandbox (free)

The sandbox is free. You dial the USSD code and read SMS on Africa's Talking's **phone simulator** in your browser, and the simulator talks to our real server. (Putting the code on real SIM cards needs a paid live account and a service code from Africa's Talking; real SMS cost about KES 0.5 to 1 each. The sandbox is enough for the coursework, the poster session and usability tests.)

1. **Create an account** at https://account.africastalking.com/auth/register and sign in.
2. **Open the sandbox**: on the dashboard choose **Sandbox** (the "Go to sandbox app" button).
3. **Get an API key**: Sandbox → **Settings → API Key** → enter your password → **Generate** → copy the key straight away. Each new key replaces the previous one, so always use the newest. The server needs it only for sending SMS; USSD works without it.
4. **Create the USSD channel**: Sandbox → **USSD → Create channel**.
   - Service code: any free number it offers (for example `*384*1234#`).
   - Callback URL: the USSD address from the admin's **Testing tools** page, including its `?key=…` (the team keeps the key private).
5. **Set the SMS inbox callback**: Sandbox → **SMS → SMS Callback URLs → Incoming Messages**: the SMS address from the same page, including its `?key=…`.
6. **The server's settings** (Render → afyaslot → **Environment**), then deploy:
   - `AT_USERNAME` = `sandbox`
   - `AT_API_KEY` = the key from step 3
   - `CHANNEL_KEY` = the private key in the callback addresses (already set)
   - optional `SMS_FOR_WEB` = `1` to also text confirmations for web-app bookings
7. **Try it**: open the simulator at https://developers.africastalking.com/simulator, type a Kenyan number (for example `+254712345678`), choose **USSD**, and dial your code. Book an appointment; the confirmation SMS arrives in the simulator's **SMS** inbox. Text `QUEUE`, `NEXT` or `CANCEL <ref>` from the simulator to get replies.

What the USSD menu does: book (registers new callers with name and year of birth, asks for consent), list and cancel your appointments, show your place in the queue, and switch between English and Kiswahili. `0` goes back, `00` goes home, and the first screen points emergencies to 999. Everyone gets an SMS reminder the evening before (after 5 p.m.) once SMS sending is on.

## When something does not work

- **"The supplied authentication is invalid"** when sending SMS: the API key is not the newest one, or it was copied from a live app instead of the sandbox. Generate a new key in **Sandbox → Settings → API Key** and update `AT_API_KEY`.
- **The Testing tools page says "Logged only"**: `AT_API_KEY` is not set on Render, or the service was not redeployed after setting it. Messages are written to the activity list instead of being sent, so you can still see what would have gone out.
- **USSD shows "Not allowed"**: the `?key=` in the callback URL does not match `CHANNEL_KEY`.
- **The free Render plan was asleep**: the first request after 15 quiet minutes can take about a minute, which can make the first USSD screen time out. Open https://afyaslot.onrender.com in a browser first to wake it.
