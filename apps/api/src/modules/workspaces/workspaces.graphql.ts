import { z } from "zod";
import { Types } from "mongoose";

import { MembershipModel, WorkspaceModel } from "../../shared/database/models/index.js";
import { requireUser, type GraphQLContext } from "../../shared/graphql/context.js";
import { conflict, notFound, requireValidId, validationError } from "../../shared/errors.js";

const createWorkspaceInput = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(63),
});

const typeDefs = `#graphql
  type Workspace {
    id: ID!
    name: String!
    slug: String!
    createdAt: String!
  }

  extend type Query {
    workspace(slug: String!): Workspace
    workspaces: [Workspace!]!
  }

  extend type Mutation {
    createWorkspace(name: String!, slug: String!): Workspace!
  }
`;

const resolvers = {
  Query: {
    workspace: async (_parent: unknown, args: { slug: string }) =>
      WorkspaceModel.findOne({ slug: args.slug.trim().toLowerCase() }).exec(),
    workspaces: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      const userId = requireUser(context);
      const memberships = await MembershipModel.find({ userId }).select("workspaceId").lean();
      const workspaceIds = memberships.map(({ workspaceId }) => workspaceId);
      return WorkspaceModel.find({ _id: { $in: workspaceIds } }).sort({ name: 1 });
    },
  },
  Mutation: {
    createWorkspace: async (
      _parent: unknown,
      args: { name: string; slug: string },
      context: GraphQLContext,
    ) => {
      const userId = requireUser(context);
      const input = createWorkspaceInput.safeParse(args);
      if (!input.success) {
        validationError(input.error.issues[0]?.message ?? "Invalid workspace details");
      }

      let workspace;
      try {
        workspace = await WorkspaceModel.create({ ...input.data, createdBy: userId });
        await MembershipModel.create({
          workspaceId: workspace._id,
          userId,
          role: "owner",
        });
      } catch (error) {
        if (workspace) {
          await WorkspaceModel.deleteOne({ _id: workspace._id });
        }
        if (isDuplicateKeyError(error)) {
          conflict("A workspace with this slug already exists");
        }
        throw error;
      }
      return workspace;
    },
  },
  Workspace: {
    id: (workspace: { _id: Types.ObjectId }) => workspace._id.toString(),
    createdAt: (workspace: { createdAt: Date }) => workspace.createdAt.toISOString(),
  },
};

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export const workspacesModule = { typeDefs, resolvers };
