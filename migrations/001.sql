CREATE TABLE documents (
 id text PRIMARY KEY,
 workspace text NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
 status text NOT NULL DEFAULT 'PENDING_UPLOAD' CHECK(status IN ('PENDING_UPLOAD','QUEUED','PROCESSING','INDEXED','FAILED')),
 updated timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX unique_title ON documents(workspace, lower(title));
CREATE INDEX feed ON documents(workspace,updated DESC,id);
