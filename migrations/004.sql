ALTER TABLE documents ADD COLUMN attempts int DEFAULT 0 NOT NULL,
 ADD COLUMN due timestamptz DEFAULT now() NOT NULL, ADD COLUMN content text;
CREATE INDEX runnable ON documents(due) WHERE status IN ('QUEUED','PROCESSING');
