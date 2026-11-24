-- The feedback inbox: a thread per topic, like letters back and forth.
-- People write from the app (or, for deletion requests, from the public web
-- page); we answer, and the app shows the answer and sends a push.
-- No foreign key on user_id: deletion requests from the web have no user.
CREATE TABLE feedback_threads (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  kind        ENUM('feedback','deletion_request') NOT NULL,
  user_id     BIGINT NULL,          -- the signed-in writer; NULL from the web page
  account     VARCHAR(255) NULL,    -- web page: the Google or LINE account they name
  contact     VARCHAR(255) NULL,    -- web page: where to answer, if they want one
  platform    VARCHAR(10) NULL,
  status      ENUM('open','closed') NOT NULL DEFAULT 'open',
  user_unread BOOLEAN NOT NULL DEFAULT FALSE,  -- we answered and they have not looked yet
  created_at  DATETIME(3) NOT NULL,
  updated_at  DATETIME(3) NOT NULL,
  KEY idx_user (user_id, updated_at),
  KEY idx_status (status, updated_at)
);

CREATE TABLE feedback_messages (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  thread_id  BIGINT NOT NULL,
  from_team  BOOLEAN NOT NULL,
  body       TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_thread (thread_id, id),
  FOREIGN KEY (thread_id) REFERENCES feedback_threads(id)
);
