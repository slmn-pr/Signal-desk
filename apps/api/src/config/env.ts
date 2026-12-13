import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../../.env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  JWT_SECRET: z.string().min(32).default("development-only-secret-change-before-deploy"),
  CORS_ORIGIN: z.string().default("*"),
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(?:\+srv)?:\/\//, "MONGODB_URI must be a MongoDB connection string"),
}).superRefine((values, context) => {
  if (
    values.NODE_ENV === "production" &&
    values.JWT_SECRET === "development-only-secret-change-before-deploy"
  ) {
    context.addIssue({
      code: "custom",
      path: ["JWT_SECRET"],
      message: "JWT_SECRET must be explicitly configured in production",
    });
  }
});

export const env = envSchema.parse(process.env);
