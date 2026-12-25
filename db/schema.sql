-- جداول رحلة الرياضيات. تُنفَّذ مرة واحدة في Neon (SQL Editor أو: npm run db:init)

CREATE TABLE IF NOT EXISTS students (
  id            SERIAL PRIMARY KEY,
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  class_name    TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS progress (
  student_id INT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
