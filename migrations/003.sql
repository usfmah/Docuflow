ALTER TABLE documents ADD COLUMN object_key text, ADD COLUMN bytes integer CHECK(bytes BETWEEN 1 AND 65536);
