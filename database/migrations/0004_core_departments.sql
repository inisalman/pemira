-- Core departments required for fresh production databases without running
-- synthetic dev seeds (database/seed.ts). Idempotent so existing IDs are kept.
INSERT INTO departments (id, code, name)
VALUES
  ('dep-kep', 'KEP', 'Keperawatan'),
  ('dep-keb', 'KEB', 'Kebidanan'),
  ('dep-kg', 'KG', 'Kesehatan Gigi'),
  ('dep-op', 'OP', 'Ortotik Prostetik'),
  ('dep-other', 'OTHER', 'Lainnya')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;
