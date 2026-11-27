'use strict';
/* Who can use which part of AfyaSlot. The client builds its navigation from this,
   but every page load and every action is checked again on the server. */

const SERVICES = {
  book: { route: 'home', label: 'Book and manage appointments', icon: 'calendar', blurb: 'Book for yourself or your family, follow the queue, reschedule or cancel.' },
  sms: { route: 'sms', label: 'SMS inbox', icon: 'msg', blurb: 'The reminders and confirmations AfyaSlot sends by SMS. Reply C or R.' },
  ussd: { route: 'ussd', label: 'Feature-phone booking', icon: 'keyboard', blurb: 'The *384*24# USSD menu for phones without data.' },
  desk: { route: 'desk', label: 'Front desk', icon: 'monitor', blurb: 'Check patients in, add walk-ins and keep one fair queue.' },
  clinician: { route: 'clinician', label: 'Clinician schedule', icon: 'user', blurb: 'Your day, your next patient, and blocked time for emergencies.' },
  chp: { route: 'chp', label: 'Community bookings', icon: 'users', blurb: 'Book for neighbours who cannot book themselves, with their consent.' },
  display: { route: 'display', label: 'Waiting-room display', icon: 'ticket', blurb: 'Ticket numbers for the TV in the waiting room. Never names.' },
  admin: { route: 'admin', label: 'Settings and reports', icon: 'sliders', blurb: 'Services, opening days, slot lengths, walk-in reserve, accounts and reports.' },
  testing: { route: 'facilitator', label: 'Testing tools', icon: 'sliders', blurb: 'Trigger error paths and reset demo data between test participants.' },
};

const ROLES = {
  patient: { label: 'Patient', services: ['book', 'sms', 'ussd'] },
  receptionist: { label: 'Receptionist', services: ['desk', 'display'] },
  clinician: { label: 'Clinician', services: ['clinician', 'display'] },
  chp: { label: 'Community Health Promoter', services: ['chp'] },
  admin: { label: 'Clinic administrator', services: ['admin', 'desk', 'clinician', 'chp', 'display', 'testing', 'sms', 'ussd'] },
};

function servicesFor(role) {
  const r = ROLES[role];
  return r ? r.services.map((key) => Object.assign({ key }, SERVICES[key])) : [];
}

module.exports = { SERVICES, ROLES, servicesFor };
