import { z } from "zod";
import { Types } from "mongoose";

import { requireMembership } from "../../shared/database/access.js";
import { MembershipModel, UserModel, WorkspaceModel } from "../../shared/database/models/index.js";
import { forbidden, notFound, requireValidId, validationError } from "../../shared/errors.js";
import { requireUser, type GraphQLContext } from "../../shared/graphql/context.js";

const roleSchema = z.enum(["admin", "member"]);

const typeDefs = `#graphql
  type WorkspaceMember {
    user: User!
    role: String!
    joinedAt: String!
  }

  extend type Query {
    workspaceMembers(workspaceSlug: String!): [WorkspaceMember!]!
  }

  extend type Mutation {
    updateMemberRole(workspaceSlug: String!, userId: ID!, role: String!): WorkspaceMember!
    removeMember(workspaceSlug: String!, userId: ID!): Boolean!
  }
`;

const resolvers = {
  Query: {
    workspaceMembers: async (
      _parent: unknown,
      args: { workspaceSlug: string },
      context: GraphQLContext,
    ) => {
      const requesterId = requireUser(context);
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) notFound("Workspace");
      await requireMembership(workspace._id.toString(), requesterId.toString(), ["owner", "admin"]);
      const memberships = await MembershipModel.find({ workspaceId: workspace._id })
        .sort({ createdAt: 1 })
        .lean();
      const userIds = memberships.map(({ userId }) => userId);
      const users = await UserModel.find({ _id: { $in: userIds } });
      const usersById = new Map(users.map((user) => [user._id.toString(), user]));
      return memberships.flatMap((membership) => {
        const user = usersById.get(membership.userId.toString());
        return user ? [{ membership, user }] : [];
      });
    },
  },
  Mutation: {
    updateMemberRole: async (
      _parent: unknown,
      args: { workspaceSlug: string; userId: string; role: string },
      context: GraphQLContext,
    ) => {
      const requesterId = requireUser(context);
      requireValidId(args.userId);
      const role = roleSchema.safeParse(args.role);
      if (!role.success) validationError("Role must be admin or member");
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) notFound("Workspace");
      await requireMembership(workspace._id.toString(), requesterId.toString(), ["owner"]);
      if (requesterId.toString() === args.userId) {
        forbidden();
      }
      const membership = await MembershipModel.findOneAndUpdate(
        { workspaceId: workspace._id, userId: args.userId, role: { $ne: "owner" } },
        { $set: { role: role.data } },
        { new: true },
      );
      if (!membership) notFound("Workspace member");
      const user = await UserModel.findById(args.userId);
      if (!user) notFound("User");
      return { membership, user };
    },
    removeMember: async (
      _parent: unknown,
      args: { workspaceSlug: string; userId: string },
      context: GraphQLContext,
    ) => {
      const requesterId = requireUser(context);
      requireValidId(args.userId);
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id createdBy");
      if (!workspace) notFound("Workspace");
      const membership = await MembershipModel.findOne({
        workspaceId: workspace._id,
        userId: requesterId,
        role: { $in: ["owner", "admin"] },
      });
      if (!membership) {
        await requireMembership(workspace._id.toString(), requesterId.toString(), ["owner", "admin"]);
      }
      if (args.userId === workspace.createdBy.toString()) {
        forbidden();
      }
      const target = await MembershipModel.findOneAndDelete({
        workspaceId: workspace._id,
        userId: args.userId,
        role: { $ne: "owner" },
      });
      if (!target) notFound("Workspace member");
      return true;
    },
  },
  WorkspaceMember: {
    user: (member: { user: unknown }) => member.user,
    role: (member: { membership: { role: string } }) => member.membership.role,
    joinedAt: (member: { membership: { createdAt: Date } }) =>
      member.membership.createdAt.toISOString(),
  },
  User: {
    id: (user: { _id: Types.ObjectId }) => user._id.toString(),
    createdAt: (user: { createdAt: Date }) => user.createdAt.toISOString(),
  },
};

export const membershipsModule = { typeDefs, resolvers };
