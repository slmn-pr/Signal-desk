import { z } from "zod";
import { Types } from "mongoose";

import { env } from "../../config/env.js";
import { createAccessToken } from "../../shared/auth/token.js";
import { hashPassword, verifyPassword } from "../../shared/auth/password.js";
import { requireUser, type GraphQLContext } from "../../shared/graphql/context.js";
import { conflict, notFound, validationError } from "../../shared/errors.js";
import { MembershipModel, UserModel, WorkspaceModel } from "../../shared/database/models/index.js";

const registerInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().trim().toLowerCase().max(254),
  password: z.string().min(12).max(128),
  workspaceSlug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
});

const loginInput = z.object({
  email: z.email().trim().toLowerCase().max(254),
  password: z.string().min(1).max(128),
});

const typeDefs = `#graphql
  type User {
    id: ID!
    name: String!
    email: String!
    createdAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  extend type Query {
    me: User
  }

  extend type Mutation {
    register(name: String!, email: String!, password: String!, workspaceSlug: String): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
  }
`;

const resolvers = {
  Query: {
    me: async (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      const userId = requireUser(context);
      return UserModel.findById(userId);
    },
  },
  Mutation: {
    register: async (
      _parent: unknown,
      args: { name: string; email: string; password: string; workspaceSlug?: string },
    ) => {
      const input = registerInput.safeParse(args);
      if (!input.success) {
        validationError(input.error.issues[0]?.message ?? "Invalid registration details");
      }

      const workspace = input.data.workspaceSlug
        ? await WorkspaceModel.findOne({ slug: input.data.workspaceSlug }).select("_id")
        : null;
      if (input.data.workspaceSlug && !workspace) {
        notFound("Workspace");
      }

      try {
        const user = await UserModel.create({
          name: input.data.name,
          email: input.data.email,
          passwordHash: await hashPassword(input.data.password),
        });
        if (workspace) {
          await MembershipModel.create({
            workspaceId: workspace._id,
            userId: user._id,
            role: "member",
          });
        }

        return { token: await createAccessToken(user._id), user };
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          conflict("An account with this email already exists");
        }
        throw error;
      }
    },
    login: async (_parent: unknown, args: { email: string; password: string }) => {
      const input = loginInput.safeParse(args);
      if (!input.success) {
        validationError(input.error.issues[0]?.message ?? "Invalid login details");
      }

      const user = await UserModel.findOne({ email: input.data.email }).select("+passwordHash");
      if (!user || !(await verifyPassword(input.data.password, user.passwordHash))) {
        notFound("Email or password");
      }

      return { token: await createAccessToken(user._id), user };
    },
  },
  User: {
    id: (user: { _id: Types.ObjectId }) => user._id.toString(),
  },
};

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export const authModule = { typeDefs, resolvers };
