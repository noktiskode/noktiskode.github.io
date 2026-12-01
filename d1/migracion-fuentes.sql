-- d1/migracion-fuentes.sql
-- Agrega la columna "sources" (fuentes de cada publicación) a la tabla posts que ya existe.
-- Correr UNA sola vez. Si dice "duplicate column name: sources", ya estaba aplicada.
--
-- Opción fácil: Cloudflare > Storage & databases > D1 > bmm-db > Console, pegar la línea y ejecutar.
-- Opción terminal:  npx wrangler d1 execute bmm-db --remote --file=d1/migracion-fuentes.sql

ALTER TABLE posts ADD COLUMN sources TEXT NOT NULL DEFAULT '[]';
