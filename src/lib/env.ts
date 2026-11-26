import { z } from "zod";

const envSchema = z.object({
  VITE_CLERK_PUBLISHABLE_KEY: z.string().min(1, "VITE_CLERK_PUBLISHABLE_KEY is required"),
  VITE_API_BASE_URL: z.url().default("http://localhost:8000/api/v1"),
});

export const env = envSchema.parse({
  VITE_CLERK_PUBLISHABLE_KEY: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
});
