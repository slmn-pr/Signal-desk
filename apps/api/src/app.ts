import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";

import { env } from "./config/env.js";
import { createContext } from "./shared/graphql/context.js";
import { createGraphQLServer } from "./shared/graphql/schema.js";

export async function createApp(): Promise<{
  app: Express;
  apollo: ApolloServer<Awaited<ReturnType<typeof createContext>>>;
}> {
  const app = express();
  const apollo = createGraphQLServer();
  await apollo.start();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN.split(",") }));
  app.get("/health/live", (_request, response) => response.json({ status: "ok" }));
  app.use("/graphql", express.json({ limit: "1mb" }), expressMiddleware(apollo, {
    context: async ({ req }) => createContext(req),
  }));
  return { app, apollo };
}
