CREATE INDEX terms ON documents USING gin(to_tsvector('english', content));
