# Running design alternatives B and C for real (free)

AfyaSlot's three design alternatives all work on the same clinic data:

| Alternative | How people use it | Where it runs |
| --- | --- | --- |
| A. Guided web app | Browser on any smartphone or computer | https://afyaslot.onrender.com |
| B. USSD menu and SMS | Dial a code on any phone; text replies | Africa's Talking calls `/ussd` and `/sms/inbound` |
| C. WhatsApp assistant | Chat with buttons and lists | Meta calls `/webhooks/whatsapp` |

Bookings made through B and C appear at the front desk with a "Booked by USSD" or "Booked on WhatsApp" tag, and in the dashboard's "How patients came" chart. The admin's **Testing tools** page shows each channel's address, whether it is switched on, and the latest activity.

Both providers have free test accounts. Nothing below needs a credit card.

---

## B. USSD and SMS with the Africa's Talking sandbox (free)

The sandbox is free. You dial the USSD code and read SMS on Africa's Talking's **phone simulator** in your browser, and the simulator talks to our real server. (Putting the code on real SIM cards needs a paid live account and a service code from Africa's Talking; real SMS cost about KES 0.5 to 1 each. The sandbox is enough for the coursework, the poster session and usability tests.)

1. **Create an account** at https://account.africastalking.com/auth/register and sign in.
2. **Open the sandbox**: on the dashboard choose **Sandbox** (the "Go to sandbox app" button).
3. **Get an API key**: Sandbox → **Settings → API Key** → enter your password → copy the key. Keep it private.
4. **Pick a secret** for our callbacks, any long random word, for example `afya-7f3k9q`. This stops strangers from posting fake bookings.
5. **Create the USSD channel**: Sandbox → **USSD → Create channel**.
   - Service code: any free number it offers (for example `*384*1234#`).
   - Callback URL: `https://afyaslot.onrender.com/ussd?key=YOUR-SECRET`
6. **Set the SMS inbox callback**: Sandbox → **SMS → SMS Callback URLs → Incoming Messages**:
   `https://afyaslot.onrender.com/sms/inbound?key=YOUR-SECRET`
7. **Give the keys to the server** (Render → afyaslot → **Environment**), then deploy:
   - `AT_USERNAME` = `sandbox`
   - `AT_API_KEY` = the key from step 3
   - `CHANNEL_KEY` = your secret from step 4
   - optional `SMS_FOR_WEB` = `1` to also text confirmations for web-app bookings
8. **Try it**: open the simulator at https://developers.africastalking.com/simulator, type a Kenyan number (for example `+254712345678`), choose **USSD**, and dial your code. Book an appointment; the confirmation SMS arrives in the simulator's **SMS** inbox. Text `QUEUE`, `NEXT` or `CANCEL <ref>` from the simulator to get replies.

What the USSD menu does: book (registers new callers with name and year of birth, asks for consent), list and cancel your appointments, show your place in the queue, and switch between English and Kiswahili. `0` goes back, `00` goes home. Everyone gets an SMS reminder the evening before (after 5 p.m.) once SMS is switched on.

## C. WhatsApp with Meta's free test number

Meta gives every developer app a **test WhatsApp number** that can chat, free, with up to **5 phone numbers you register**. That covers demos and usability tests.

1. **Create a Meta developer account** at https://developers.facebook.com with a Facebook account, and verify it.
2. **Create an app**: My Apps → **Create app** → choose the use case **Connect with customers through WhatsApp** (or type *Business*), and follow the steps. A test WhatsApp Business Account and test number are created for you.
3. **API Setup** (WhatsApp → API Setup):
   - copy the **Phone number ID** of the test number,
   - copy the **temporary access token** (it lasts 24 hours; for longer, create a *System user* token in Meta Business Settings with the `whatsapp_business_messaging` permission),
   - under **To → Manage phone number list**, add the phones of the people who will test (up to 5) and confirm each with the code WhatsApp sends.
4. **App secret**: App settings → **Basic** → App secret → **Show** → copy.
5. **Give the keys to the server** (Render → Environment), then deploy:
   - `WA_TOKEN` = the access token
   - `WA_PHONE_NUMBER_ID` = the phone number ID
   - `WA_VERIFY_TOKEN` = any word you choose, for example `afyaslot-verify`
   - `WA_APP_SECRET` = the app secret
6. **Connect the webhook**: WhatsApp → **Configuration → Webhook → Edit**:
   - Callback URL: `https://afyaslot.onrender.com/webhooks/whatsapp`
   - Verify token: the same word as `WA_VERIFY_TOKEN`
   - Press **Verify and save**, then **Manage** the webhook fields and subscribe to **messages**.
7. **Try it**: from one of the registered phones, send "Hi" to the test number in WhatsApp. The assistant answers with a menu: book (with lists of services, days and times, and a consent step), my appointments (with cancel), my place in the queue, and Kiswahili.

## When something does not work

- **The Testing tools page says "Logged only"**: the keys are not set on Render, or the service was not redeployed after setting them. Messages are written to the activity list instead of being sent, so you can still see what would have gone out.
- **USSD shows "Not allowed"**: the `?key=` in the callback URL does not match `CHANNEL_KEY`.
- **WhatsApp verify fails**: the verify token in Meta and `WA_VERIFY_TOKEN` differ, or the server was not redeployed.
- **WhatsApp error 131030**: the phone is not on the test number's recipient list (step 3).
- **No WhatsApp reply after a day**: the temporary token expired; paste a new one or use a System user token.
- **The free Render plan was asleep**: the first request after 15 quiet minutes can take about a minute, which can make the first USSD screen time out. Open https://afyaslot.onrender.com in a browser first to wake it.
