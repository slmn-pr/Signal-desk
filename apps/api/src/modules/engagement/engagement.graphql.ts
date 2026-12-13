import { z } from "zod";
import { Types } from "mongoose";

import { requireMembership } from "../../shared/database/access.js";
import {
  CommentModel,
  FeedbackModel,
  VoteModel,
  WorkspaceModel,
} from "../../shared/database/models/index.js";
import { notFound, requireValidId, validationError } from "../../shared/errors.js";
import { requireUser, type GraphQLContext } from "../../shared/graphql/context.js";

const commentInput = z.object({ body: z.string().trim().min(1).max(5000) });

const typeDefs = `#graphql
  type Comment {
    id: ID!
    workspaceId: ID!
    feedbackId: ID!
    authorId: ID!
    body: String!
    createdAt: String!
    updatedAt: String!
  }

  type VoteResult {
    feedbackId: ID!
    hasVoted: Boolean!
    voteCount: Int!
  }

  extend type Query {
    comments(workspaceSlug: String!, feedbackId: ID!, limit: Int, offset: Int): [Comment!]!
  }

  extend type Mutation {
    toggleVote(workspaceSlug: String!, feedbackId: ID!): VoteResult!
    createComment(workspaceSlug: String!, feedbackId: ID!, body: String!): Comment!
  }
`;

const resolvers = {
  Query: {
    comments: async (
      _parent: unknown,
      args: { workspaceSlug: string; feedbackId: string; limit?: number; offset?: number },
      _context: GraphQLContext,
    ) => {
      requireValidId(args.feedbackId);
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) notFound("Workspace");
      await requireFeedback(workspace._id, args.feedbackId);
      const limit = args.limit ?? 50;
      const offset = args.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        validationError("limit must be an integer from 1 to 100");
      }
      if (!Number.isInteger(offset) || offset < 0 || offset > 10_000) {
        validationError("offset must be a non-negative integer no greater than 10000");
      }
      return CommentModel.find({ workspaceId: workspace._id, feedbackId: args.feedbackId })
        .sort({ createdAt: 1 })
        .skip(offset)
        .limit(limit);
    },
  },
  Mutation: {
    toggleVote: async (
      _parent: unknown,
      args: { workspaceSlug: string; feedbackId: string },
      context: GraphQLContext,
    ) => {
      const userId = requireUser(context);
      requireValidId(args.feedbackId);
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) notFound("Workspace");
      await requireMembership(workspace._id.toString(), userId.toString());
      await requireFeedback(workspace._id, args.feedbackId);

      const existing = await VoteModel.findOne({
        workspaceId: workspace._id,
        feedbackId: args.feedbackId,
        userId,
      }).select("_id");
      let hasVoted: boolean;
      if (existing) {
        await VoteModel.deleteOne({ _id: existing._id });
        hasVoted = false;
      } else {
        try {
          await VoteModel.create({ workspaceId: workspace._id, feedbackId: args.feedbackId, userId });
          hasVoted = true;
        } catch (error) {
          if (!isDuplicateKeyError(error)) throw error;
          hasVoted = true;
        }
      }

      const [voteCount] = await VoteModel.aggregate<{ count: number }>([
        { $match: { workspaceId: workspace._id, feedbackId: new Types.ObjectId(args.feedbackId) } },
        { $count: "count" },
      ]);
      context.voteCountByFeedbackId.clear(args.feedbackId);
      context.viewerVotesByFeedbackId.clear(args.feedbackId);
      return { feedbackId: args.feedbackId, hasVoted, voteCount: voteCount?.count ?? 0 };
    },
    createComment: async (
      _parent: unknown,
      args: { workspaceSlug: string; feedbackId: string; body: string },
      context: GraphQLContext,
    ) => {
      const userId = requireUser(context);
      requireValidId(args.feedbackId);
      const input = commentInput.safeParse({ body: args.body });
      if (!input.success) {
        validationError(input.error.issues[0]?.message ?? "Invalid comment");
      }
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) notFound("Workspace");
      await requireMembership(workspace._id.toString(), userId.toString());
      await requireFeedback(workspace._id, args.feedbackId);
      return CommentModel.create({
        workspaceId: workspace._id,
        feedbackId: args.feedbackId,
        authorId: userId,
        body: input.data.body,
      });
    },
  },
  Comment: {
    id: (comment: { _id: Types.ObjectId }) => comment._id.toString(),
    workspaceId: (comment: { workspaceId: Types.ObjectId }) => comment.workspaceId.toString(),
    feedbackId: (comment: { feedbackId: Types.ObjectId }) => comment.feedbackId.toString(),
    authorId: (comment: { authorId: Types.ObjectId }) => comment.authorId.toString(),
    createdAt: (comment: { createdAt: Date }) => comment.createdAt.toISOString(),
    updatedAt: (comment: { updatedAt: Date }) => comment.updatedAt.toISOString(),
  },
};

async function requireFeedback(workspaceId: Types.ObjectId, feedbackId: string): Promise<void> {
  const found = await FeedbackModel.exists({ _id: feedbackId, workspaceId });
  if (!found) notFound("Feedback");
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export const engagementModule = { typeDefs, resolvers };
