-- Optional class credits per pairing (NULL = the coach doesn't track them),
-- with a ledger so both sides can see why the number changed.
ALTER TABLE pairings ADD COLUMN credits_left INT NULL;

CREATE TABLE credit_entries (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  pairing_id    BIGINT NOT NULL,
  kind          ENUM('set','adjust','class','off') NOT NULL,
  delta         INT NOT NULL,
  balance       INT NULL,
  note          VARCHAR(200) NULL,
  booking_id    BIGINT NULL,
  actor_user_id BIGINT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_pairing (pairing_id, id),
  FOREIGN KEY (pairing_id) REFERENCES pairings(id)
);

-- The one-hour reminder is sent once per booking.
ALTER TABLE bookings ADD COLUMN reminded_at DATETIME(3) NULL;
