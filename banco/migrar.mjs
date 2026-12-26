// Roda na publicação do site: aplica, em ordem e uma vez só, os arquivos .sql desta pasta.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (process.env.VERCEL && process.env.VERCEL_ENV !== "production") {
  console.log("prévia: o banco não é mexido");
  process.exit(0);
}
if (!url) throw new Error("sem DATABASE_URL");
console.log("região do banco:", (/\.([a-z]+-[a-z]+-\d)\./.exec(new URL(url).hostname) || [])[1] || "local");
const c = new pg.Client({ connectionString: url.replace("sslmode=require", "sslmode=verify-full") });
await c.connect();
try {
  await c.query("select pg_advisory_lock(3003)");
  await c.query("create table if not exists pr_migracoes (nome text primary key, quando timestamptz not null default now())");
  await c.query("alter table pr_migracoes enable row level security");
  const feitas = new Set((await c.query("select nome from pr_migracoes")).rows.map(r => r.nome));
  for (const nome of (await readdir(import.meta.dirname)).filter(n => /^\d+_.*\.sql$/.test(n)).sort()) {
    if (feitas.has(nome)) continue;
    await c.query("begin");
    try {
      await c.query(await readFile(new URL(nome, import.meta.url), "utf8"));
      await c.query("insert into pr_migracoes (nome) values ($1)", [nome]);
      await c.query("commit");
      console.log("aplicado:", nome);
    } catch (e) {
      await c.query("rollback");
      throw e;
    }
  }
} finally {
  await c.end();
}
