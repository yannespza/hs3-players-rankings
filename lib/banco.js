import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";

let pool;
export function banco() {
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL.replace("sslmode=require", "sslmode=verify-full"), max: 5 });
    attachDatabasePool(pool);
  }
  return pool;
}
export const q = async (sql, p = []) => (await banco().query(sql, p)).rows;
