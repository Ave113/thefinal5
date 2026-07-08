import type { Express } from "express";
import { registerInterpretRoute } from "./interpret";
import { registerChatRoute } from "./chat";
import { registerCompatRoute } from "./compat";

export const registerRoutes = (app: Express) => {
  registerInterpretRoute(app);
  registerChatRoute(app);
  registerCompatRoute(app);
};