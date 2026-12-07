import mysql from "mysql2/promise";

// Read a required setting from the environment, or stop with a clear message.
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set. Add it to your .env file.`);
    process.exit(1);
  }
  return value;
}

export const pool = mysql.createPool({
  host: requireEnv("DB_HOST"),
  port: Number(process.env.DB_PORT) || 3306,
  user: requireEnv("DB_USER"),
  password: requireEnv("DB_PASSWORD"),
  database: requireEnv("DB_NAME"),
  waitForConnections: true,
  connectionLimit: 10,
  timezone: "Z",
  ssl:
    process.env.DB_SSL === "true"
      ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
      : undefined,
});

// Check once at startup that the database answers; stop with a clear message if not.
export async function connectDB(): Promise<void> {
  try {
    await pool.query("SELECT 1");
    console.log("MySQL Connected");
  } catch (error) {
    console.error("error connecting MySQL: ", error);
    process.exit(1);
  }
}
