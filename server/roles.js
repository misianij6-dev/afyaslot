'use strict';
/* Who can use which part of AfyaSlot. The client builds its navigation from this,
   but every page load and every action is checked again on the server. */

const SERVICES = {
  book: { route: 'home', label: 'Book and manage appointments', icon: 'calendar', blurb: 'Book for yourself or your family, follow the queue, reschedule or cancel.' },
  desk: { route: 'desk', label: 'Front desk', icon: 'monitor', blurb: 'Check patients in, add walk-ins and keep one fair queue.' },
  clinician: { route: 'clinician', label: 'Clinician schedule', icon: 'user', blurb: 'Your day, your next patient, and blocked time for emergencies.' },
  chp: { route: 'chp', label: 'Community bookings', icon: 'users', blurb: 'Book for neighbours who cannot book themselves, with their consent.' },
  display: { route: 'display', label: 'Waiting-room display', icon: 'ticket', blurb: 'Ticket numbers for the TV in the waiting room. Never names.' },
  admin: { route: 'admin', label: 'Settings', icon: 'sliders', blurb: 'Services, opening days, slot lengths, walk-in reserve and accounts.' },
  reports: { route: 'reports', label: 'Dashboard', icon: 'chart', blurb: 'Visits, waits, missed appointments and how patients came, with CSV and PDF export.' },
  testing: { route: 'facilitator', label: 'Testing tools', icon: 'sliders', blurb: 'Trigger error paths and reset demo data between test participants.' },
  history: { route: 'history', label: 'Past appointments', icon: 'clock', blurb: 'Appointments before today: close the ones still open by marking them finished or cancelling them.' },
  research: { route: 'research', label: 'Research', icon: 'users', blurb: 'Participants, interviews, task results, SUS and heuristic evaluation for milestones 2, 3 and 5.' },
};

const ROLES = {
  patient: { label: 'Patient', services: ['book'] },
  receptionist: { label: 'Receptionist', services: ['desk', 'history', 'display'] },
  clinician: { label: 'Clinician', services: ['clinician', 'history', 'display'] },
  chp: { label: 'Community Health Promoter', services: ['chp'] },
  admin: { label: 'Clinic administrator', services: ['reports', 'admin', 'desk', 'history', 'clinician', 'chp', 'display', 'testing', 'research'] },
};

function servicesFor(role) {
  const r = ROLES[role];
  return r ? r.services.map((key) => Object.assign({ key }, SERVICES[key])) : [];
}

module.exports = { SERVICES, ROLES, servicesFor };
