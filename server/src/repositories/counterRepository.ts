import type { ResultSetHeader } from "mysql2";
import { pool } from "../config/mysql";

export async function getNextSequence(): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    "UPDATE counters SET seq = LAST_INSERT_ID(seq + 1) WHERE name = ?",
    ["counter"],
  );

  if (result.affectedRows === 0) {
    throw new Error('The "counter" row is missing. Run sql/schema.sql first.');
  }
  return result.insertId;
}
