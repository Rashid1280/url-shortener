import type { RowDataPacket } from "mysql2";
import { pool } from "../config/mysql";

export interface Link {
  id: number;
  code: string;
  url: string;
  clicks: number;
  createdAt: Date;
  expiresAt: Date | null;
}

// What we need to know to create a link.
export interface NewLink {
  code: string;
  url: string;
  expiresAt?: Date;
}

//Row returned by MySQL has both the properties of our Link interface and the RowDataPacket type required by mysql2
interface LinkRow extends RowDataPacket, Link {}

export async function createLink({
  code,
  url,
  expiresAt,
}: NewLink): Promise<void> {
  await pool.execute(
    "INSERT INTO links (code, url, expires_at) VALUES (?, ?, ?)",
    [code, url.trim(), expiresAt ?? null],
  );
}

export async function findLinkByCode(code: string): Promise<Link | null> {
  const [rows] = await pool.execute<LinkRow[]>(
    `SELECT id, code, url, clicks,
            created_at AS createdAt, expires_at AS expiresAt
       FROM links
      WHERE code = ?
      LIMIT 1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function incrementClicks(code: string): Promise<void> {
  await pool.execute("UPDATE links SET clicks = clicks + 1 WHERE code = ?", [
    code,
  ]);
}

// MySQL reports "this value already exists in a unique index" as ER_DUP_ENTRY (number 1062).
export function isDuplicateEntryError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  );
}
