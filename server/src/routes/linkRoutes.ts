import { Router } from "express";
import { shortenLimiter, readLimiter } from "../middleware/rateLimiter";
import { shorten, getStats } from "../controllers/linkController";

export const linkRoutes = Router();

linkRoutes.post("/shorten", shortenLimiter, shorten);
linkRoutes.get("/stats/:code", readLimiter, getStats);
