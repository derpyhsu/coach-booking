-- All times are UTC. provider = coach/teacher, client = student.

CREATE TABLE users (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  display_name VARCHAR(50)  NOT NULL,
  role         ENUM('provider','client') NULL,   -- NULL until onboarding
  locale       VARCHAR(10)  NOT NULL DEFAULT 'zh-TW',
  email        VARCHAR(255) NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  deleted_at   DATETIME(3)  NULL
);

CREATE TABLE auth_identities (
  id       BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id  BIGINT NOT NULL,
  provider ENUM('google','line') NOT NULL,
  subject  VARCHAR(255) NOT NULL,
  UNIQUE KEY uq_identity (provider, subject),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE refresh_tokens (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE provider_settings (
  user_id             BIGINT PRIMARY KEY,
  title               VARCHAR(20) NOT NULL DEFAULT '',
  require_approval    BOOLEAN NOT NULL DEFAULT FALSE,
  cancel_cutoff_hours INT NOT NULL DEFAULT 24,
  horizon_days        INT NOT NULL DEFAULT 14,
  timezone            VARCHAR(40) NOT NULL DEFAULT 'Asia/Taipei',
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE invite_codes (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  owner_user_id BIGINT NOT NULL,
  code          CHAR(12) NOT NULL UNIQUE,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at    DATETIME(3) NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

CREATE TABLE pairings (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  provider_id BIGINT NOT NULL,
  client_id   BIGINT NOT NULL,
  status      ENUM('active','ended') NOT NULL DEFAULT 'active',
  ended_by    BIGINT NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ended_at    DATETIME(3) NULL,
  UNIQUE KEY uq_pair (provider_id, client_id),
  FOREIGN KEY (provider_id) REFERENCES users(id),
  FOREIGN KEY (client_id) REFERENCES users(id)
);

CREATE TABLE slot_templates (
  id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  provider_id  BIGINT NOT NULL,
  weekday      TINYINT NOT NULL,          -- 0 = Sunday, in provider timezone
  start_time   TIME NOT NULL,             -- local time
  end_time     TIME NOT NULL,
  slot_minutes INT NOT NULL DEFAULT 60,
  location     VARCHAR(100) NULL,
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (provider_id) REFERENCES users(id)
);

CREATE TABLE slots (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  provider_id BIGINT NOT NULL,
  template_id BIGINT NULL,
  start_at    DATETIME(3) NOT NULL,
  end_at      DATETIME(3) NOT NULL,
  location    VARCHAR(100) NULL,
  status      ENUM('open','held','booked','closed') NOT NULL DEFAULT 'open',
  UNIQUE KEY uq_slot (provider_id, start_at),
  FOREIGN KEY (provider_id) REFERENCES users(id)
);

CREATE TABLE bookings (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  slot_id       BIGINT NOT NULL,
  provider_id   BIGINT NOT NULL,
  client_id     BIGINT NOT NULL,
  start_at      DATETIME(3) NOT NULL,
  status        ENUM('pending_approval','booked','cancel_requested',
                     'provider_cancelled_unacked','cancelled','completed') NOT NULL,
  cancel_reason TEXT NULL,
  cancelled_by  BIGINT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  version       INT NOT NULL DEFAULT 0,
  KEY idx_provider_start (provider_id, start_at),
  KEY idx_client_start (client_id, start_at),
  FOREIGN KEY (slot_id) REFERENCES slots(id)
);

CREATE TABLE booking_events (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  booking_id    BIGINT NOT NULL,
  actor_user_id BIGINT NULL,             -- NULL = system
  action        VARCHAR(40) NOT NULL,
  from_status   VARCHAR(40) NOT NULL,
  to_status     VARCHAR(40) NOT NULL,
  reason        TEXT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_booking (booking_id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id)
);

CREATE TABLE outbox (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  kind              ENUM('push','calendar') NOT NULL,
  recipient_user_id BIGINT NOT NULL,
  template_key      VARCHAR(60) NOT NULL,
  payload           JSON NOT NULL,
  run_after         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  attempts          INT NOT NULL DEFAULT 0,
  sent_at           DATETIME(3) NULL,
  last_error        TEXT NULL,
  KEY idx_due (sent_at, run_after)
);

CREATE TABLE device_tokens (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  expo_token VARCHAR(255) NOT NULL UNIQUE,
  platform   VARCHAR(10) NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE entitlements (
  user_id    BIGINT PRIMARY KEY,
  plan       ENUM('free','pro') NOT NULL DEFAULT 'free',
  expires_at DATETIME(3) NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
