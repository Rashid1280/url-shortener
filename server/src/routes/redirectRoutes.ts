import { Router } from "express";
import { readLimiter } from "../middleware/rateLimiter";
import { redirect } from "../controllers/linkController";

export const redirectRoutes = Router();

redirectRoutes.get("/:code", readLimiter, redirect);
