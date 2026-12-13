import { ApolloServer } from "@apollo/server";

import { authModule } from "../../modules/auth/auth.graphql.js";
import { engagementModule } from "../../modules/engagement/engagement.graphql.js";
import { feedbackModule } from "../../modules/feedback/feedback.graphql.js";
import { membershipsModule } from "../../modules/memberships/memberships.graphql.js";
import { workspacesModule } from "../../modules/workspaces/workspaces.graphql.js";
import type { GraphQLContext } from "./context.js";

const modules = [
  authModule,
  workspacesModule,
  feedbackModule,
  engagementModule,
  membershipsModule,
];

const baseTypeDefs = `#graphql
  type Query {
    _health: Boolean!
  }

  type Mutation {
    _empty: Boolean
  }
`;

const resolvers = modules.reduce<Record<string, Record<string, unknown>>>(
  (merged, module) => {
    for (const [typeName, typeResolvers] of Object.entries(module.resolvers)) {
      merged[typeName] ??= {};
      Object.assign(merged[typeName], typeResolvers);
    }
    return merged;
  },
  { Query: { _health: () => true }, Mutation: { _empty: () => null } },
);

export function createGraphQLServer(): ApolloServer<GraphQLContext> {
  return new ApolloServer<GraphQLContext>({
    typeDefs: [baseTypeDefs, ...modules.map((module) => module.typeDefs)],
    resolvers: resolvers as never,
    introspection: true,
  });
}
