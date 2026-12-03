'use strict';
/* Who can use which part of AfyaSlot. The client builds its navigation from this,
   but every page load and every action is checked again on the server. */

const SERVICES = {
  book: { route: 'home', label: 'Book and manage appointments', icon: 'calendar', blurb: 'Book for yourself or your family, reschedule or cancel.' },
  desk: { route: 'desk', label: 'Appointments', icon: 'calendar', blurb: "The day's appointments: book for a patient, reschedule, cancel, and mark who attended." },
  clinician: { route: 'clinician', label: 'Clinician schedule', icon: 'user', blurb: 'Your booked appointments by day, and blocked time for emergencies or leave.' },
  history: { route: 'history', label: 'Past appointments', icon: 'clock', blurb: 'Appointments before today: close the ones still open as attended or missed.' },
  users: { route: 'users', label: 'Users and roles', icon: 'users', blurb: 'Register doctors, nurses, receptionists and administrators, and see what each role can use.' },
  reports: { route: 'reports', label: 'Reports', icon: 'download', blurb: 'Appointment lists, attendance and missed appointments for any period, as CSV or PDF.' },
  admin: { route: 'admin', label: 'Settings', icon: 'sliders', blurb: 'Services, opening days, slot lengths and places kept free.' },
  testing: { route: 'facilitator', label: 'Testing tools', icon: 'sliders', blurb: 'Trigger error paths and reset demo data between test participants.' },
};

const ROLES = {
  patient: { label: 'Patient', services: ['book'] },
  receptionist: { label: 'Receptionist', services: ['desk', 'history'] },
  clinician: { label: 'Clinician', services: ['clinician', 'history'] },
  admin: { label: 'Clinic administrator', services: ['desk', 'clinician', 'history', 'reports', 'users', 'admin', 'testing'] },
};

function servicesFor(role) {
  const r = ROLES[role];
  return r ? r.services.map((key) => Object.assign({ key }, SERVICES[key])) : [];
}

module.exports = { SERVICES, ROLES, servicesFor };
