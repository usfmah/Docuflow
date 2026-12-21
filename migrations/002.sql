CREATE TABLE users (login text PRIMARY KEY, salt text NOT NULL, verifier bytea NOT NULL);
CREATE TABLE members (login text REFERENCES users,workspace text,role text NOT NULL CHECK(role IN ('reader','writer')),PRIMARY KEY(login,workspace));
CREATE TABLE sessions (digest text PRIMARY KEY,login text REFERENCES users,expires timestamptz NOT NULL);
