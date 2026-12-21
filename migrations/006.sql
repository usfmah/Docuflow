CREATE TABLE deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace text NOT NULL,
 document text UNIQUE NOT NULL, attempts int NOT NULL DEFAULT 0,
 due timestamptz DEFAULT now(), sent timestamptz
);
CREATE FUNCTION queue_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO deliveries(workspace,document) VALUES(NEW.workspace,NEW.id) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER indexed AFTER UPDATE ON documents FOR EACH ROW
 WHEN(NEW.status='INDEXED' AND OLD.status<>'INDEXED') EXECUTE FUNCTION queue_event();
