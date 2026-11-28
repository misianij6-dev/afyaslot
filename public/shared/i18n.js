/* AfyaSlot — language strings and date/time formatting.
   Kiswahili text is a DRAFT: verify every line with native speakers and test
   participants before the final prototype (requirements doc, section 9.4). */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const AS = (root.AS = root.AS || {});

  const STR = {
    en: {
      back: 'Back', help: 'Help', lang_target: 'Kiswahili', lang_aria: 'Change language to Kiswahili',
      emergency: "Emergency? Don't book. Call 999 or go to the nearest hospital now.",
      offline: "You're offline. Showing your saved appointments.",
      step: 'Step {n} of {total}', step_review: 'Review',
      nav_home: 'Home', nav_appts: 'Appointments', nav_family: 'Family', nav_help: 'Help', nav_services: 'Services', menu: 'Menu', close_menu: 'Close menu',
      today: 'Today', tomorrow: 'Tomorrow', me: 'Me', ref: 'Ref', close: 'Close', continue: 'Continue',
      change: 'Change', change_x: 'Change {what}', undo: 'Undo', remove: 'Remove', for_person: 'For {name}',
      phone_label: 'Your phone number',
      sending: 'Sending…',
      err_phone_empty: 'Enter your phone number, e.g. 0712 345 678.',
      err_phone_len: 'This number has {n} digits. Kenyan numbers have 10, e.g. 0712 345 678.',
      err_phone_prefix: 'Kenyan mobile numbers start with 07 or 01, e.g. 0712 345 678.',
      err_phone_chars: 'Use numbers only, e.g. 0712 345 678.',
      phone_ok: 'Number looks right',

      reg_title: 'Tell us who you are',
      reg_lead: 'We only keep your name, phone number and year of birth.',
      name_label: 'Full name', yob_label: 'Year of birth', yob_hint: 'For example 1990',
      sex_label: 'Sex (optional)', sex_f: 'Female', sex_m: 'Male', sex_x: 'Prefer not to say',
      err_name: 'Enter the name the clinic should call you.',
      err_yob: 'Enter a 4-digit year between 1900 and {y}, e.g. 1990.',
      save_continue: 'Save and continue', data_link: 'How we use your data',

      hello: 'Hello, {name}', next_appt: 'Your next appointment',
      see_all: 'See all appointments', no_upcoming: 'You have no upcoming appointments.',
      book_cta: 'Book an appointment', book_again: 'Book again', book_again_for: '{service} for {person}',
      queue_in: 'You are {pos} in the queue, about {min} min.',
      queue_out: 'Check in at the front desk when you arrive.',
      queue_turn: "It's your turn. Go to Room {room}.",
      see_queue: 'Queue status', reschedule: 'Reschedule', cancel_appt: 'Cancel appointment',

      'st_booked': 'Booked', 'st_reminded': 'Reminder sent', 'st_checked-in': 'Checked in',
      'st_in-consultation': 'With clinician', 'st_completed': 'Completed', 'st_cancelled': 'Cancelled',
      'st_no-show': 'Missed', 'st_pending': 'Waiting to send',

      who_title: 'Who is the appointment for?', me_name: 'Me ({name})', age_years: '{n} years',
      rel_child: 'Child', rel_parent: 'Parent', rel_spouse: 'Husband or wife', rel_other: 'Someone else',
      add_family: 'Add a family member',

      svc_title: 'Choose a service', days_hidden: 'Days:', cost_hidden: 'Cost:',
      sha_covered: 'SHA covers this', sha_partial: 'SHA covers part of this', sha_none: 'Not covered by SHA',
      sha_note: 'The front desk confirms your SHA cover when you arrive.',
      what_to_bring: 'What to bring', choose_x: 'Choose {x}',

      time_title: 'Choose a day and time', day_label: 'Day',
      morning: 'Morning', afternoon: 'Afternoon', full: 'Full', free_n: '{n} free',
      day_full_msg: '{day} is full. The remaining places are kept for walk-in patients.',

      next_free_day: 'Go to the next free day', past_hidden: 'Earlier times today have passed.',
      choose_time_first: 'Choose a time to continue', continue_with: 'Continue with {when}',
      slot_taken: 'Sorry, someone just booked the {time} slot. Here are the next free times.',
      no_slots: 'No times left on this day.', no_days: 'No free days in the next 2 weeks. Call the clinic on {phone}.',

      review_title: 'Check your appointment',
      r_who: 'Who', r_service: 'Service', r_when: 'Day and time', r_where: 'Where', r_cost: 'Cost',
      arrive_early: 'Arrive 10 minutes early.', booking_free: 'Booking is free.',
      more_details: 'Add more details (optional)', reason_label: 'Reason for visit',
      reason_hint: 'A few words help the clinic prepare, e.g. "fever for 3 days".',
      chars: '{n} of 200 characters',
      consent: 'I agree that {clinic} can keep this appointment and any details I add, only to plan my care.',
      consent_err: 'Tick the box to agree, so we can book your appointment.',
      confirm_for: 'Confirm appointment for {when}', move_to: 'Move appointment to {when}',
      confirming: 'Confirming…',

      done_title: 'Your appointment is booked', done_moved: 'Your appointment has moved',
      done_pending: "Saved. We'll send it when you're back online.",
      done_pending_lead: 'Your choices are kept on this device. We will confirm the appointment as soon as you are back online.',
      saved_note: 'Your appointment is saved under Appointments. Add it to your calendar so your phone reminds you.',
      ref_label: 'Your reference',
      add_calendar: 'Add to calendar', directions: 'Get directions', done_btn: 'Done',

      appts_title: 'Your appointments', upcoming: 'Upcoming', past: 'Past',
      no_past: 'No past appointments yet.',
      change_closed: 'Changes close 2 hours before. To change now, call {phone}.',
      cancel_q: 'Cancel your appointment on {when}?', cancel_body: 'The time will be offered to someone else.',
      keep: 'Keep appointment', cancelled_toast: 'Appointment cancelled.', restored: 'Appointment restored.',

      queue_title: 'Your place in the queue',
      q_not_in: 'When you arrive, check in at the front desk. Show this reference:',
      q_waiting_now: '{n} people are waiting now.', q_your_time: 'Your time: {time}',
      q_next: "You're next. Please stay close to the waiting area.",
      q_ticket: 'Ticket {t}', q_done: 'Your visit is complete. Get well soon.',
      q_updated: 'Updated {time}', q_none: 'You have no appointment today.',
      late_q: 'Running late?', late_15: "Tell the clinic I'll be about 15 minutes late",
      late_sent: "The front desk knows you'll be about 15 minutes late.",
      late_note: 'If you are more than 30 minutes late, your place may be given to someone else.',

      family_title: 'Family', family_lead: 'Book for children or older parents from your account. Up to 6 people.',
      family_max: 'You can add up to 6 family members.', remove_q: 'Remove {name} from your family list?',
      removed: '{name} removed.', add_title: 'Add a family member', rel_label: 'They are your',
      add_btn: 'Add family member', added: '{name} added.',
      account: 'Your account', text_size: 'Text size', text_normal: 'Normal', text_large: 'Large',
      language: 'Language', your_data: 'See or delete your data', sign_out: 'Sign out',
      data_title: 'Your data', data_lead: 'This is everything AfyaSlot keeps about you.',
      d_name: 'Name', d_phone: 'Phone', d_yob: 'Year of birth', d_sex: 'Sex', d_family: 'Family members',
      d_appts: 'Appointments', d_none: 'None',
      delete_account: 'Delete my account and data', delete_q: 'Delete your account and all your data?',
      delete_body: 'Your upcoming appointments will be cancelled. This cannot be undone.',
      deleted: 'Your account and data were deleted.',

      help_title: 'Get help', call_clinic: 'Call the clinic',
      clinic_hours: 'Monday to Saturday, 8 a.m. to 5 p.m.',
      callback: 'Ask the clinic to call you', callback_lead: 'A staff member will call you back, free of charge.',
      cb_topic: 'What do you need help with?', cb_t1: 'Booking an appointment', cb_t2: 'Changing an appointment',
      cb_t3: 'Costs and SHA', cb_t4: 'Something else', cb_when: 'When should we call?',
      cb_asap: 'As soon as possible', cb_morning: 'Morning', cb_afternoon: 'Afternoon',
      cb_submit: 'Request a call-back', cb_done_title: "We'll call you back",
      cb_done: 'A staff member will call {phone} {when}.',
      cb_asap_p: 'within 30 minutes during opening hours', cb_morning_p: 'in the morning', cb_afternoon_p: 'in the afternoon',
      services_info: 'Services, days and costs', faq: 'Common questions',
      emergency_title: 'Emergencies',
      emergency_body: 'Do not book for an emergency. Go to the nearest hospital now, or call 999 or 112.',
      call_999: 'Call 999', testing_tools: 'Testing tools (for facilitators)', back_home: 'Back to home',

      faq1q: 'Does booking cost anything?',
      faq1a: 'No. Booking, changing and cancelling are free. You pay for the service at the clinic, as usual.',
      faq2q: "What if I'm late?",
      faq2a: 'Tell us from the queue screen. If you are more than 30 minutes late, the front desk may give your place to someone else, and you can join the walk-in queue.',
      faq3q: 'Can I book for someone else?',
      faq3a: 'Yes. Add your children or parents under Family, then choose them when you book. A community health promoter (CHP) or the front desk can also book for you.',
      faq4q: 'Can I book on a computer?',
      faq4a: 'Yes. AfyaSlot works in any web browser, on a smartphone, tablet or computer. If you cannot book yourself, the front desk or a community health promoter can book for you.',
      faq5q: 'Do walk-in patients still get seen?',
      faq5a: 'Yes. Part of every day is kept for walk-in patients, and urgent cases are always seen first.',
      faq6q: 'Does SHA cover my visit?',
      faq6a: 'Each service shows whether SHA covers it. The front desk confirms your cover when you arrive.',
      faq7q: 'How is my data used?',
      faq7a: "We keep only your name, phone number, year of birth and appointments, in line with Kenya's Data Protection Act, 2019. Other patients never see your details, and the waiting-room screen shows ticket numbers only. You can see or delete your data under Family.", email_label: 'Work email', password_label: 'Password',
      staff_sign_in: 'Sign in', signing_in: 'Signing in…', staff_err: 'That email and password do not match. Check them and try again.',
      too_many: 'Too many attempts. Wait a minute, then try again.', network_err: 'We could not reach AfyaSlot. Check your connection and try again.', no_access: "You don't have access to this page", no_access_lead: 'Your account can use these services instead.',
      offline_saved: "You're offline. Your appointment is saved and will send when you reconnect.",
      outbox_sent: 'You are back online. Your appointment is booked. Ref {ref}.', outbox_failed: 'You are back online, but that time was taken. Please choose another time.',
      needs_move: 'The clinic needs to change this appointment. Please choose a new time.',
      needs_move_call: 'The clinic needs to change this appointment. Please call {phone}.',
    },

    sw: {
      back: 'Rudi', help: 'Msaada', lang_target: 'English', lang_aria: 'Badilisha lugha kuwa Kiingereza',
      emergency: 'Ni dharura? Usisubiri. Piga 999 au nenda hospitali iliyo karibu sasa.',
      offline: 'Hakuna mtandao. Unaona miadi yako iliyohifadhiwa.',
      step: 'Hatua {n} kati ya {total}', step_review: 'Hakiki',
      nav_home: 'Nyumbani', nav_appts: 'Miadi', nav_family: 'Familia', nav_help: 'Msaada', nav_services: 'Huduma', menu: 'Menyu', close_menu: 'Funga menyu',
      today: 'Leo', tomorrow: 'Kesho', me: 'Mimi', ref: 'Nambari', close: 'Funga', continue: 'Endelea',
      change: 'Badilisha', change_x: 'Badilisha {what}', undo: 'Rudisha', remove: 'Ondoa', for_person: 'Kwa {name}',
      phone_label: 'Nambari yako ya simu',
      sending: 'Inatuma…',
      err_phone_empty: 'Andika nambari yako ya simu, mfano 0712 345 678.',
      err_phone_len: 'Nambari hii ina tarakimu {n}. Nambari za Kenya zina tarakimu 10, mfano 0712 345 678.',
      err_phone_prefix: 'Nambari za simu za Kenya huanza na 07 au 01, mfano 0712 345 678.',
      err_phone_chars: 'Tumia tarakimu pekee, mfano 0712 345 678.',
      phone_ok: 'Nambari iko sawa',

      reg_title: 'Tuambie wewe ni nani',
      reg_lead: 'Tunahifadhi jina lako, nambari ya simu na mwaka wa kuzaliwa pekee.',
      name_label: 'Jina kamili', yob_label: 'Mwaka wa kuzaliwa', yob_hint: 'Mfano 1990',
      sex_label: 'Jinsia (si lazima)', sex_f: 'Mwanamke', sex_m: 'Mwanamume', sex_x: 'Sipendi kusema',
      err_name: 'Andika jina ambalo kliniki inapaswa kukuita.',
      err_yob: 'Andika mwaka wa tarakimu 4 kati ya 1900 na {y}, mfano 1990.',
      save_continue: 'Hifadhi na uendelee', data_link: 'Jinsi tunavyotumia taarifa zako',

      hello: 'Habari, {name}', next_appt: 'Miadi yako ijayo',
      see_all: 'Ona miadi yote', no_upcoming: 'Huna miadi ijayo.',
      book_cta: 'Panga miadi', book_again: 'Panga tena', book_again_for: '{service} kwa {person}',
      queue_in: 'Wewe ni wa {pos} kwenye foleni, takriban dakika {min}.',
      queue_out: 'Ukifika, jisajili kwenye dawati la mapokezi.',
      queue_turn: 'Ni zamu yako. Nenda Chumba {room}.',
      see_queue: 'Hali ya foleni', reschedule: 'Badilisha muda', cancel_appt: 'Ghairi miadi',

      'st_booked': 'Imepangwa', 'st_reminded': 'Ukumbusho umetumwa', 'st_checked-in': 'Umesajiliwa',
      'st_in-consultation': 'Kwa daktari', 'st_completed': 'Imekamilika', 'st_cancelled': 'Imeghairiwa',
      'st_no-show': 'Hukufika', 'st_pending': 'Inasubiri kutumwa',

      who_title: 'Miadi ni ya nani?', me_name: 'Mimi ({name})', age_years: 'miaka {n}',
      rel_child: 'Mtoto', rel_parent: 'Mzazi', rel_spouse: 'Mume au mke', rel_other: 'Mtu mwingine',
      add_family: 'Ongeza mwanafamilia',

      svc_title: 'Chagua huduma', days_hidden: 'Siku:', cost_hidden: 'Gharama:',
      sha_covered: 'SHA inalipia huduma hii', sha_partial: 'SHA inalipia sehemu ya huduma hii', sha_none: 'Haigharamiwi na SHA',
      sha_note: 'Dawati la mapokezi litathibitisha bima yako ya SHA ukifika.',
      what_to_bring: 'Unachopaswa kuleta', choose_x: 'Chagua {x}',

      time_title: 'Chagua siku na muda', day_label: 'Siku',
      morning: 'Asubuhi', afternoon: 'Mchana', full: 'Imejaa', free_n: 'nafasi {n}',
      day_full_msg: '{day} imejaa. Nafasi zilizobaki ni za wagonjwa wanaofika bila miadi.',

      next_free_day: 'Nenda siku inayofuata yenye nafasi', past_hidden: 'Saa za mapema leo zimepita.',
      choose_time_first: 'Chagua muda ili uendelee', continue_with: 'Endelea na {when}',
      slot_taken: 'Samahani, nafasi ya {time} imechukuliwa. Hizi ni nafasi zilizo wazi.',
      no_slots: 'Hakuna nafasi zilizobaki siku hii.', no_days: 'Hakuna siku yenye nafasi katika wiki 2 zijazo. Piga simu kliniki: {phone}.',

      review_title: 'Hakiki miadi yako',
      r_who: 'Nani', r_service: 'Huduma', r_when: 'Siku na muda', r_where: 'Wapi', r_cost: 'Gharama',
      arrive_early: 'Fika dakika 10 mapema.', booking_free: 'Kupanga miadi ni bure.',
      more_details: 'Ongeza maelezo (si lazima)', reason_label: 'Sababu ya kuja',
      reason_hint: 'Maneno machache husaidia kliniki kujiandaa, mfano "homa kwa siku 3".',
      chars: 'Herufi {n} kati ya 200',
      consent: 'Ninakubali {clinic} ihifadhi miadi hii na maelezo ninayoongeza, kwa ajili ya kupanga matibabu yangu tu.',
      consent_err: 'Weka alama kwenye kisanduku ili tuweze kupanga miadi yako.',
      confirm_for: 'Thibitisha miadi ya {when}', move_to: 'Hamisha miadi hadi {when}',
      confirming: 'Inathibitisha…',

      done_title: 'Miadi yako imepangwa', done_moved: 'Miadi yako imehamishwa',
      done_pending: 'Imehifadhiwa. Tutaituma mtandao ukirudi.',
      done_pending_lead: 'Uchaguzi wako umehifadhiwa kwenye kifaa hiki. Tutathibitisha miadi mara tu utakapopata mtandao.',
      saved_note: 'Miadi yako imehifadhiwa kwenye Miadi. Iweke kwenye kalenda ili simu yako ikukumbushe.',
      ref_label: 'Nambari yako ya miadi',
      add_calendar: 'Weka kwenye kalenda', directions: 'Pata maelekezo', done_btn: 'Maliza',

      appts_title: 'Miadi yako', upcoming: 'Ijayo', past: 'Zilizopita',
      no_past: 'Bado hakuna miadi iliyopita.',
      change_closed: 'Mabadiliko hufungwa saa 2 kabla. Ili kubadilisha sasa, piga {phone}.',
      cancel_q: 'Ghairi miadi yako ya {when}?', cancel_body: 'Nafasi hii itapewa mtu mwingine.',
      keep: 'Baki na miadi', cancelled_toast: 'Miadi imeghairiwa.', restored: 'Miadi imerudishwa.',

      queue_title: 'Nafasi yako kwenye foleni',
      q_not_in: 'Ukifika, jisajili kwenye dawati la mapokezi. Onyesha nambari hii:',
      q_waiting_now: 'Watu {n} wanasubiri sasa.', q_your_time: 'Muda wako: {time}',
      q_next: 'Wewe ndiye unayefuata. Tafadhali kaa karibu na eneo la kusubiri.',
      q_ticket: 'Tiketi {t}', q_done: 'Ziara yako imekamilika. Upone haraka.',
      q_updated: 'Imesasishwa {time}', q_none: 'Huna miadi leo.',
      late_q: 'Unachelewa?', late_15: 'Iambie kliniki nitachelewa takriban dakika 15',
      late_sent: 'Dawati la mapokezi limejulishwa kwamba utachelewa takriban dakika 15.',
      late_note: 'Ukichelewa zaidi ya dakika 30, nafasi yako inaweza kupewa mtu mwingine.',

      family_title: 'Familia', family_lead: 'Panga miadi ya watoto au wazazi kupitia akaunti yako. Hadi watu 6.',
      family_max: 'Unaweza kuongeza hadi wanafamilia 6.', remove_q: 'Mwondoe {name} kwenye orodha ya familia?',
      removed: '{name} ameondolewa.', add_title: 'Ongeza mwanafamilia', rel_label: 'Yeye ni',
      add_btn: 'Ongeza mwanafamilia', added: '{name} ameongezwa.',
      account: 'Akaunti yako', text_size: 'Ukubwa wa maandishi', text_normal: 'Kawaida', text_large: 'Kubwa',
      language: 'Lugha', your_data: 'Ona au futa taarifa zako', sign_out: 'Toka',
      data_title: 'Taarifa zako', data_lead: 'Hizi ndizo taarifa zote ambazo AfyaSlot inahifadhi kukuhusu.',
      d_name: 'Jina', d_phone: 'Simu', d_yob: 'Mwaka wa kuzaliwa', d_sex: 'Jinsia', d_family: 'Wanafamilia',
      d_appts: 'Miadi', d_none: 'Hakuna',
      delete_account: 'Futa akaunti yangu na taarifa zangu', delete_q: 'Futa akaunti yako na taarifa zako zote?',
      delete_body: 'Miadi yako ijayo itaghairiwa. Hatua hii haiwezi kurudishwa.',
      deleted: 'Akaunti yako na taarifa zako zimefutwa.',

      help_title: 'Pata msaada', call_clinic: 'Piga simu kliniki',
      clinic_hours: 'Jumatatu hadi Jumamosi, saa 2 asubuhi hadi saa 11 jioni.',
      callback: 'Omba kliniki ikupigie', callback_lead: 'Mfanyakazi atakupigia, bila malipo.',
      cb_topic: 'Unahitaji msaada gani?', cb_t1: 'Kupanga miadi', cb_t2: 'Kubadilisha miadi',
      cb_t3: 'Gharama na SHA', cb_t4: 'Kitu kingine', cb_when: 'Tukupigie lini?',
      cb_asap: 'Haraka iwezekanavyo', cb_morning: 'Asubuhi', cb_afternoon: 'Mchana',
      cb_submit: 'Omba kupigiwa simu', cb_done_title: 'Tutakupigia',
      cb_done: 'Mfanyakazi atapiga {phone} {when}.',
      cb_asap_p: 'ndani ya dakika 30 wakati wa saa za kazi', cb_morning_p: 'asubuhi', cb_afternoon_p: 'mchana',
      services_info: 'Huduma, siku na gharama', faq: 'Maswali ya kawaida',
      emergency_title: 'Dharura',
      emergency_body: 'Usipange miadi kwa dharura. Nenda hospitali iliyo karibu sasa, au piga 999 au 112.',
      call_999: 'Piga 999', testing_tools: 'Zana za majaribio (kwa wasimamizi)', back_home: 'Rudi nyumbani',

      faq1q: 'Je, kupanga miadi kunagharimu?',
      faq1a: 'Hapana. Kupanga, kubadilisha na kughairi miadi ni bure. Unalipia huduma kliniki, kama kawaida.',
      faq2q: 'Je, nikichelewa?',
      faq2a: 'Tuambie kupitia skrini ya foleni. Ukichelewa zaidi ya dakika 30, dawati la mapokezi linaweza kumpa mtu mwingine nafasi yako, na unaweza kujiunga na foleni ya wasio na miadi.',
      faq3q: 'Naweza kupanga miadi ya mtu mwingine?',
      faq3a: 'Ndiyo. Ongeza watoto au wazazi wako kwenye Familia, kisha uwachague unapopanga miadi. Mhudumu wa afya ya jamii (CHP) au dawati la mapokezi pia wanaweza kukupangia.',
      faq4q: 'Je, naweza kupanga miadi kwa kompyuta?',
      faq4a: 'Ndiyo. AfyaSlot inafanya kazi kwenye kivinjari chochote, kwa simu janja, kishikwambi au kompyuta. Kama huwezi kupanga mwenyewe, dawati la mapokezi au mhudumu wa afya ya jamii anaweza kukupangia.',
      faq5q: 'Je, wagonjwa wasio na miadi bado wanahudumiwa?',
      faq5a: 'Ndiyo. Sehemu ya kila siku imetengwa kwa wasio na miadi, na wagonjwa wa dharura huhudumiwa kwanza.',
      faq6q: 'Je, SHA inalipia ziara yangu?',
      faq6a: 'Kila huduma inaonyesha kama SHA inailipia. Dawati la mapokezi litathibitisha bima yako ukifika.',
      faq7q: 'Taarifa zangu zinatumiwaje?',
      faq7a: 'Tunahifadhi jina lako, nambari ya simu, mwaka wa kuzaliwa na miadi yako pekee, kwa mujibu wa Sheria ya Ulinzi wa Data, 2019. Wagonjwa wengine hawaoni taarifa zako, na skrini ya chumba cha kusubiri inaonyesha nambari za tiketi pekee. Unaweza kuona au kufuta taarifa zako kwenye Familia.', email_label: 'Barua pepe ya kazi', password_label: 'Nenosiri',
      staff_sign_in: 'Ingia', signing_in: 'Inaingia…', staff_err: 'Barua pepe na nenosiri havilingani. Viangalie ujaribu tena.',
      too_many: 'Majaribio mengi mno. Subiri dakika moja, kisha ujaribu tena.', network_err: 'Hatukuweza kufikia AfyaSlot. Angalia mtandao ujaribu tena.', no_access: 'Huna ruhusa ya ukurasa huu', no_access_lead: 'Akaunti yako inaweza kutumia huduma hizi.',
      offline_saved: 'Hakuna mtandao. Ombi lako limehifadhiwa na litatumwa ukipata mtandao.',
      outbox_sent: 'Mtandao umerudi. Miadi yako imepangwa. Nambari {ref}.', outbox_failed: 'Mtandao umerudi, lakini muda huo umechukuliwa. Tafadhali chagua muda mwingine.',
      needs_move: 'Kliniki inahitaji kubadilisha miadi hii. Tafadhali chagua muda mpya.',
      needs_move_call: 'Kliniki inahitaji kubadilisha miadi hii. Tafadhali piga {phone}.',
    },
  };

  /* Language is a per-device preference (AS.prefs), not clinic data. The server sets AS.prefs per request. */
  AS.lang = () => (AS.prefs && AS.prefs.lang) || 'en';

  /** Translate a key, filling {placeholders}. Falls back to English, then the key. */
  AS.t = function (key, vars, lang) {
    const l = lang || AS.lang();
    let s = (STR[l] && STR[l][key]) ?? STR.en[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
    return s;
  };

  /** Pick the right language from a {en, sw} object. */
  AS.tx = (obj, lang) => (obj ? obj[lang || AS.lang()] || obj.en : '');

  const DAYS = {
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    enLong: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    sw: ['Jumapili', 'Jumatatu', 'Jumanne', 'Jumatano', 'Alhamisi', 'Ijumaa', 'Jumamosi'],
    swShort: ['Jpl', 'Jtt', 'Jnn', 'Jtn', 'Alh', 'Ijm', 'Jms'],
  };
  const MONTHS = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    sw: ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ago', 'Sep', 'Okt', 'Nov', 'Des'],
  };
  const SW_NUM = ['kumi na mbili', 'moja', 'mbili', 'tatu', 'nne', 'tano', 'sita', 'saba', 'nane', 'tisa', 'kumi', 'kumi na moja', 'kumi na mbili'];

  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const hm = (t) => t.split(':').map(Number);

  AS.dayName = (iso, lang) => { const d = parseISO(iso).getDay(); return (lang || AS.lang()) === 'sw' ? DAYS.sw[d] : DAYS.en[d]; };
  AS.dayShort = (dow, lang) => ((lang || AS.lang()) === 'sw' ? DAYS.swShort[dow] : DAYS.en[dow]);
  AS.dayFull = (dow, lang) => ((lang || AS.lang()) === 'sw' ? DAYS.sw[dow] : DAYS.enLong[dow]);

  /** "Tue 3 Dec" / "Jumanne 3 Des" */
  AS.fmtDate = function (iso, lang) {
    const l = lang || AS.lang();
    const d = parseISO(iso);
    return `${AS.dayName(iso, l)} ${d.getDate()} ${MONTHS[l === 'sw' ? 'sw' : 'en'][d.getMonth()]}`;
  };

  /** "Today" / "Tomorrow" / "Tue 3 Dec" */
  AS.fmtDay = function (iso, lang) {
    const today = AS.todayISO();
    if (iso === today) return AS.t('today', null, lang);
    if (iso === AS.addDays(today, 1)) return AS.t('tomorrow', null, lang);
    return AS.fmtDate(iso, lang);
  };

  /** Short time for chips: "10:30 a.m." / "saa 4:30" (East African time) */
  AS.fmtTime = function (t, lang, opts) {
    const l = lang || AS.lang();
    const [h, m] = hm(t);
    if (l === 'sw') {
      const swh = ((h - 6) % 12 + 12) % 12 || 12;
      const base = `saa ${swh}:${String(m).padStart(2, '0')}`;
      return opts && opts.bare ? base : `${base} ${swPeriod(h)}`;
    }
    const h12 = h % 12 || 12;
    const ap = h < 12 ? 'a.m.' : 'p.m.';
    return opts && opts.bare ? `${h12}:${String(m).padStart(2, '0')}` : `${h12}:${String(m).padStart(2, '0')} ${ap}`;
  };

  /** Compact time: "10:30am" / "saa 4:30 asubuhi" */
  AS.fmtTimeSms = function (t, lang) {
    const l = lang || AS.lang();
    if (l === 'sw') return AS.fmtTime(t, 'sw');
    const [h, m] = hm(t);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
  };

  function swPeriod(h) {
    if (h < 12) return 'asubuhi';
    if (h < 16) return 'mchana';
    if (h < 19) return 'jioni';
    return 'usiku';
  }

  /** Spoken Kiswahili time: "saa nne na nusu asubuhi" */
  AS.swSpoken = function (t) {
    let [h, m] = hm(t);
    let tail = '';
    if (m === 45) { h += 1; tail = ' kasorobo'; }
    else if (m === 30) tail = ' na nusu';
    else if (m === 15) tail = ' na robo';
    else if (m) tail = ` na dakika ${m}`;
    const swh = ((h - 6) % 12 + 12) % 12 || 12;
    return `saa ${SW_NUM[swh]}${tail} ${swPeriod(m === 45 ? h - 1 : h)}`;
  };

  /** "Tue 3 Dec, 10:30 a.m." */
  AS.fmtWhen = (date, time, lang) => `${AS.fmtDate(date, lang)}, ${AS.fmtTime(time, lang)}`;
  AS.fmtWhenSms = (date, time, lang) => `${AS.fmtDate(date, lang)} ${AS.fmtTimeSms(time, lang)}`;

  /** 1st, 2nd... / "4" for Kiswahili ("wa 4") */
  AS.ordinal = function (n, lang) {
    if ((lang || AS.lang()) === 'sw') return String(n);
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  AS.fmtPhone = (p) => (p && p.length === 10 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p || '');
  AS.fmtClock = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
})();
