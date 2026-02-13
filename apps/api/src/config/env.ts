import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  POLL_INTERVAL_MINUTES: z.coerce.number().int().positive().default(60),
  REPLACEMENT_JUMP_THRESHOLD: z.coerce.number().min(5).max(95).default(15)
});

export const env = envSchema.parse(process.env);
