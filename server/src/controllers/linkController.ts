import type { Request, Response } from "express";
import { Link } from "../models/Link";
import { getNextSequence } from "../utils/getNextSequence";
import { encodeBase62 } from "../utils/base62";
import {
  RESERVED,
  ALLOWED_PROTOCOLS,
  MAX_ATTEMPTS,
  MAX_EXPIRY_MINUTES,
  MAX_URL_LENGTH,
} from "../config/constants";

interface ShortenBody {
  url?: unknown;
  expiresInMinutes?: unknown;
  alias?: unknown;
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

//Post path for link shortener
export async function shorten(req: Request, res: Response) {
  const body: ShortenBody = req.body ?? {};

  //URL check for validation
  const url = body.url;
  if (typeof url !== "string" || !url.trim()) {
    return res.status(400).json({ error: "url must be a non-empty string" });
  }
  if (url.length > MAX_URL_LENGTH) {
    return res
      .status(400)
      .json({ error: `URL must be at most ${MAX_URL_LENGTH} characters` });
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch (error) {
    return res.status(400).json({ error: "Please enter a valid url" });
  }
  if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
    return res
      .status(400)
      .json({ error: "Only http and https links are allowed" });
  }

  //expiry logic
  let expiresAt: Date | undefined;
  const minutes = body.expiresInMinutes;
  if (minutes !== undefined && minutes !== null) {
    if (
      typeof minutes !== "number" ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > MAX_EXPIRY_MINUTES
    ) {
      return res.status(400).json({
        error: `expiresInMinutes must be an integer between 1 and ${MAX_EXPIRY_MINUTES}`,
      });
    }
    expiresAt = new Date(Date.now() + minutes * 60 * 1000);
  }

  //Custom Alias check
  const alias = body.alias;
  if (alias) {
    if (typeof alias !== "string") {
      return res
        .status(400)
        .json({ error: "Custom alias can only be a string" });
    }
    if (!/^[a-zA-Z0-9-]{5,15}$/.test(alias)) {
      return res.status(400).json({
        error: "Alias must be 5-15 characters: letters, numbers, hyphens",
      });
    }
    if (RESERVED.includes(alias.toLowerCase())) {
      return res.status(400).json({ error: "That alias is reserved" });
    }
    try {
      await Link.create({ code: alias, url, expiresAt });
      return res.status(201).json({ code: alias, expiresAt });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        return res.status(409).json({ error: "That alias is already taken" });
      }
      console.error(error);
      return res
        .status(500)
        .json({ error: "Something went wrong on the server" });
    }
  }

  // Generated code path
  try {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const counter = await getNextSequence();
      const code = encodeBase62(counter);
      if (RESERVED.includes(code.toLowerCase())) continue;
      try {
        await Link.create({ code, url, expiresAt });
        return res.status(201).json({ code, expiresAt });
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
      }
    }
    return res
      .status(500)
      .json({ error: "Could not generate a free code, please try again" });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ error: "Something went wrong on the server" });
  }
}

// stats path
export async function getStats(req: Request<{ code: string }>, res: Response) {
  const code = req.params.code;
  try {
    const link = await Link.findOne({ code });
    if (!link) {
      return res.status(404).json({ error: "Short link not found" });
    }
    return res.status(200).json({
      code,
      url: link.url,
      clicks: link.clicks,
      createdAt: link.createdAt,
      expiresAt: link.expiresAt ?? null,
    });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ error: "Something went wrong on server side" });
  }
}

//redirect get path
export async function redirect(req: Request<{ code: string }>, res: Response) {
  const code = req.params.code;
  try {
    const link = await Link.findOne({ code });
    if (!link) return res.status(404).json({ error: "Short link not found" });
    if (link.expiresAt && link.expiresAt < new Date()) {
      return res.status(410).json({ error: "This link has expired" });
    }
    await Link.updateOne({ code }, { $inc: { clicks: 1 } });
    return res.redirect(302, link.url);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ error: "Something went wrong on server side" });
  }
}
