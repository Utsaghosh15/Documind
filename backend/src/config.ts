import { z } from "zod";

const EnvSchema = z.object({
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  CHROMA_HOST: z.string().min(1, "CHROMA_HOST is required"),
  CHROMA_PORT: z.coerce.number().int().positive("CHROMA_PORT must be a positive integer"),
  EVALUATION_SERVICE_URL: z.string().url("EVALUATION_SERVICE_URL must be a valid URL"),
  NODE_ENV: z.string().optional().default("development")
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(raw: NodeJS.ProcessEnv): AppEnv {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment variables: ${message}`);
  }
  return parsed.data;
}

