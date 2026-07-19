# KGOS single-user database

`kgos_single_user_schema.sql` is the canonical fresh-install PostgreSQL schema
for this single-user app. It deliberately does not use Clerk, Supabase Auth,
`auth.uid()`, row-level security, or `user_id` on every table.

Apply it to a new database:

```sh
psql "$DATABASE_URL" -f database/kgos_single_user_schema.sql
```

It replaces the overlapping ownership models in the current `prisma/schema.prisma`
and `supabase_schema.sql`; do not apply all three to the same database. The next
implementation step is to regenerate the Prisma schema and refactor the data
adapter to this single canonical model.

Vector search is intentionally optional. `document_chunks.embedding` is stored
as `REAL[]` so the schema works with the existing PostgreSQL 15 Docker image.
If semantic similarity search becomes a production requirement, add pgvector in
a separate migration and convert that column to `vector(1536)`.
