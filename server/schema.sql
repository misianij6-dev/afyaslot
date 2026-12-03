-- AfyaSlot database schema (MySQL 8). Created automatically by `npm run db:setup` or on first start.
-- Times are stored as Unix milliseconds (BIGINT) so they match the app; appointment days and times as DATE and CHAR(5).

CREATE TABLE IF NOT EXISTS services (
  id           VARCHAR(20)  PRIMARY KEY,
  name_en      VARCHAR(80)  NOT NULL,
  name_sw      VARCHAR(80)  NOT NULL,
  sub_en       VARCHAR(120) NOT NULL,
  sub_sw       VARCHAR(120) NOT NULL,
  cost_en      VARCHAR(120) NOT NULL,
  cost_sw      VARCHAR(120) NOT NULL,
  bring_en     VARCHAR(255) NOT NULL,
  bring_sw     VARCHAR(255) NOT NULL,
  days         VARCHAR(20)  NOT NULL COMMENT 'comma-separated weekdays, 0 = Sunday',
  slot_min     TINYINT UNSIGNED NOT NULL,
  capacity     TINYINT UNSIGNED NOT NULL COMMENT 'places per slot',
  reserve      TINYINT UNSIGNED NOT NULL COMMENT 'percent of daily places kept free for people who come without booking (ER-03)',
  sha          ENUM('covered','partial','none') NOT NULL,
  sort_order   TINYINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinicians (
  id     VARCHAR(20) PRIMARY KEY,
  name   VARCHAR(80) NOT NULL,
  title  VARCHAR(60) NOT NULL,
  room   TINYINT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinician_services (
  clinician_id VARCHAR(20) NOT NULL,
  service_id   VARCHAR(20) NOT NULL,
  PRIMARY KEY (clinician_id, service_id),
  CONSTRAINT fk_cs_clinician FOREIGN KEY (clinician_id) REFERENCES clinicians(id) ON DELETE CASCADE,
  CONSTRAINT fk_cs_service   FOREIGN KEY (service_id)   REFERENCES services(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Patients sign in with their phone number and a password (DR-01: minimum personal data).
CREATE TABLE IF NOT EXISTS patients (
  phone          CHAR(10)    PRIMARY KEY,
  name           VARCHAR(80) NOT NULL,
  yob            SMALLINT UNSIGNED NULL,
  sex            CHAR(1)     NOT NULL DEFAULT '',
  password_hash  VARCHAR(100) NULL COMMENT 'bcrypt; NULL for people registered only through USSD',
  created_at     BIGINT      NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Clinic staff and their role, which decides what they can see and do.
CREATE TABLE IF NOT EXISTS staff_accounts (
  id             VARCHAR(40)  PRIMARY KEY,
  email          VARCHAR(120) NOT NULL UNIQUE,
  name           VARCHAR(80)  NOT NULL,
  role           ENUM('receptionist','clinician','chp','admin') NOT NULL,
  clinician_id   VARCHAR(20)  NULL,
  password_hash  VARCHAR(100) NOT NULL,
  created_at     BIGINT       NOT NULL,
  CONSTRAINT fk_staff_clinician FOREIGN KEY (clinician_id) REFERENCES clinicians(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS family_members (
  id           VARCHAR(20) PRIMARY KEY,
  owner_phone  CHAR(10)    NOT NULL,
  name         VARCHAR(80) NOT NULL,
  relation     ENUM('child','parent','spouse','other') NOT NULL,
  yob          SMALLINT UNSIGNED NULL,
  CONSTRAINT fk_family_owner FOREIGN KEY (owner_phone) REFERENCES patients(phone) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS appointments (
  id                 VARCHAR(20)  PRIMARY KEY,
  ref                CHAR(5)      NOT NULL UNIQUE,
  kind               ENUM('booked','walkin') NOT NULL,
  owner_phone        CHAR(10)     NULL,
  phone              CHAR(10)     NULL COMMENT 'contact number; may differ from the owner for assisted bookings',
  person_id          VARCHAR(20)  NULL COMMENT 'self or a family_members.id',
  person_name        VARCHAR(80)  NOT NULL,
  service_id         VARCHAR(20)  NOT NULL,
  appt_date          DATE         NOT NULL,
  appt_time          CHAR(5)      NOT NULL,
  reason             VARCHAR(200) NOT NULL DEFAULT '' COMMENT 'optional, DR-03',
  status             ENUM('booked','reminded','checked-in','in-consultation','completed','cancelled','no-show','pending') NOT NULL,
  prev_status        VARCHAR(20)  NULL,
  booked_by          VARCHAR(20)  NOT NULL DEFAULT 'self',
  booked_by_account  VARCHAR(40)  NULL COMMENT 'staff account that made an assisted booking (ER-07)',
  channel            ENUM('web','ussd','desk') NOT NULL DEFAULT 'web' COMMENT 'ussd kept only for old rows',
  lang               CHAR(2)      NOT NULL DEFAULT 'en',
  consent_at         BIGINT       NULL COMMENT 'ER-01',
  urgent             TINYINT(1)   NOT NULL DEFAULT 0,
  ticket             CHAR(3)      NULL,
  room               TINYINT UNSIGNED NULL,
  checked_in_at      BIGINT       NULL,
  called_at          BIGINT       NULL,
  done_at            BIGINT       NULL,
  late_by            TINYINT UNSIGNED NULL,
  late_at            BIGINT       NULL,
  needs_move         TINYINT(1)   NOT NULL DEFAULT 0,
  cancelled_by       VARCHAR(20)  NULL,
  cancel_sms_sent    TINYINT(1)   NOT NULL DEFAULT 0,
  rem24              TINYINT(1)   NOT NULL DEFAULT 0,
  rem2               TINYINT(1)   NOT NULL DEFAULT 0,
  yob                VARCHAR(4)   NULL,
  simulated          TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'demo appointment',
  created_at         BIGINT       NOT NULL,
  INDEX idx_appt_day (appt_date, service_id, appt_time),
  INDEX idx_appt_owner (owner_phone),
  CONSTRAINT fk_appt_owner   FOREIGN KEY (owner_phone) REFERENCES patients(phone) ON DELETE SET NULL,
  CONSTRAINT fk_appt_service FOREIGN KEY (service_id)  REFERENCES services(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every status change with its time (DR-02).
CREATE TABLE IF NOT EXISTS appointment_history (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  appointment_id  VARCHAR(20) NOT NULL,
  seq             SMALLINT UNSIGNED NOT NULL,
  status          VARCHAR(20) NOT NULL,
  at              BIGINT      NOT NULL,
  from_date       DATE        NULL,
  from_time       CHAR(5)     NULL,
  UNIQUE KEY uq_hist (appointment_id, seq),
  CONSTRAINT fk_hist_appt FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blocked_times (
  id            VARCHAR(20) PRIMARY KEY,
  clinician_id  VARCHAR(20) NOT NULL,
  block_date    DATE        NOT NULL,
  start_time    CHAR(5)     NOT NULL,
  end_time      CHAR(5)     NOT NULL,
  reason        VARCHAR(40) NOT NULL,
  created_at    BIGINT      NOT NULL,
  CONSTRAINT fk_block_clinician FOREIGN KEY (clinician_id) REFERENCES clinicians(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS waitlist (
  phone       CHAR(10)    NOT NULL,
  service_id  VARCHAR(20) NOT NULL,
  wait_date   DATE        NOT NULL,
  at          BIGINT      NOT NULL,
  PRIMARY KEY (phone, service_id, wait_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS callbacks (
  id         VARCHAR(20) PRIMARY KEY,
  name       VARCHAR(80) NOT NULL,
  phone      CHAR(10)    NOT NULL,
  topic      VARCHAR(20) NOT NULL,
  when_pref  VARCHAR(20) NOT NULL,
  at         BIGINT      NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Messages from the contact form on the public home page.
CREATE TABLE IF NOT EXISTS contact_messages (
  id       VARCHAR(20)   PRIMARY KEY,
  name     VARCHAR(80)   NOT NULL,
  email    VARCHAR(120)  NOT NULL,
  message  VARCHAR(2000) NOT NULL,
  at       BIGINT        NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Small clinic-wide values: demo seeding date, testing switches.
CREATE TABLE IF NOT EXISTS clinic_settings (
  setting_key  VARCHAR(40) PRIMARY KEY,
  value_json   TEXT        NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Research and evaluation records from the earlier research toolkit (kept, no longer edited in the app).
CREATE TABLE IF NOT EXISTS research_records (
  id         VARCHAR(20) PRIMARY KEY,
  kind       VARCHAR(20) NOT NULL,
  data_json  MEDIUMTEXT  NOT NULL,
  at         BIGINT      NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
