import express from "express";
import type { NextFunction, Request, Response } from "express";
import cors from "cors";
import mongoose from "mongoose";
import { linkRoutes } from "./routes/linkRoutes";
import { redirectRoutes } from "./routes/redirectRoutes";

export const app = express();
app.set("trust proxy", 3);
app.use(express.json());

app.get("/health", (req, res) => {
  const dbUp = mongoose.connection.readyState === 1; // 0 off, 1 connected, 2 connecting, 3 disconnecting
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "db down" });
});

app.use(
  "/api",
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    exposedHeaders: ["Retry-After"],
  }),
);

app.use("/api", linkRoutes);

app.use("/", redirectRoutes);

function isBodyParseError(error: unknown): error is { type: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.parse.failed"
  );
}

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (isBodyParseError(err)) {
    return res.status(400).json({ error: "Invalid JSON body" });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server" });
});
