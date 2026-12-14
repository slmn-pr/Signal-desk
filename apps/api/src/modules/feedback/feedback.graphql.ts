import { z } from "zod";
import { Types } from "mongoose";

import { feedbackStatuses, FeedbackModel, WorkspaceModel } from "../../shared/database/models/index.js";
import { requireMembership } from "../../shared/database/access.js";
import { notFound, requireValidId, validationError } from "../../shared/errors.js";
import { requireUser, type GraphQLContext } from "../../shared/graphql/context.js";

const createFeedbackInput = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(10_000),
  category: z.string().trim().min(1).max(80),
});

const updateFeedbackInput = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(10_000).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  status: z.enum(feedbackStatuses).optional(),
}).refine((values) => Object.keys(values).length > 0, "Provide at least one field to update");

const typeDefs = `#graphql
  enum FeedbackStatus {
    open
    under_review
    planned
    in_progress
    completed
    declined
  }

  type Feedback {
    id: ID!
    workspaceId: ID!
    authorId: ID!
    title: String!
    description: String!
    category: String!
    status: FeedbackStatus!
    voteCount: Int!
    commentCount: Int!
    viewerHasVoted: Boolean!
    createdAt: String!
    updatedAt: String!
  }

  extend type Query {
    feedbacks(workspaceSlug: String!, status: FeedbackStatus, category: String, search: String, limit: Int, offset: Int): [Feedback!]!
    feedback(workspaceSlug: String!, id: ID!): Feedback
    roadmap(workspaceSlug: String!): [Feedback!]!
  }

  extend type Mutation {
    createFeedback(workspaceSlug: String!, title: String!, description: String!, category: String!): Feedback!
    updateFeedback(workspaceSlug: String!, id: ID!, title: String, description: String, category: String, status: FeedbackStatus): Feedback!
  }
`;

const resolvers = {
  Query: {
    feedbacks: async (
      _parent: unknown,
      args: {
        workspaceSlug: string;
        status?: (typeof feedbackStatuses)[number];
        category?: string;
        search?: string;
        limit?: number;
        offset?: number;
      },
    ) => {
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) {
        notFound("Workspace");
      }

      const filter: Record<string, unknown> = { workspaceId: workspace._id };
      if (args.status) filter.status = args.status;
      if (args.category) filter.category = args.category.trim();
      if (args.search?.trim()) filter.$text = { $search: args.search.trim() };

      const limit = args.limit ?? 20;
      const offset = args.offset ?? 0;
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        validationError("limit must be an integer from 1 to 100");
      }
      if (!Number.isInteger(offset) || offset < 0 || offset > 10_000) {
        validationError("offset must be a non-negative integer no greater than 10000");
      }

      const query = FeedbackModel.find(filter);
      if (args.search?.trim()) {
        query.sort({ score: { $meta: "textScore" }, createdAt: -1 });
      } else {
        query.sort({ createdAt: -1 });
      }
      return query.skip(offset).limit(limit);
    },
    feedback: async (_parent: unknown, args: { workspaceSlug: string; id: string }) => {
      requireValidId(args.id);
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) {
        notFound("Workspace");
      }
      return FeedbackModel.findOne({ _id: args.id, workspaceId: workspace._id });
    },
    roadmap: async (_parent: unknown, args: { workspaceSlug: string }) => {
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) {
        notFound("Workspace");
      }
      return FeedbackModel.find({
        workspaceId: workspace._id,
        status: { $in: ["planned", "in_progress", "completed"] },
      }).sort({ status: 1, updatedAt: -1 });
    },
  },
  Mutation: {
    createFeedback: async (
      _parent: unknown,
      args: { workspaceSlug: string; title: string; description: string; category: string },
      context: GraphQLContext,
    ) => {
      const userId = requireUser(context);
      const input = createFeedbackInput.safeParse(args);
      if (!input.success) {
        validationError(input.error.issues[0]?.message ?? "Invalid feedback details");
      }
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) {
        notFound("Workspace");
      }
      await requireMembership(workspace._id.toString(), userId.toString());
      return FeedbackModel.create({
        ...input.data,
        workspaceId: workspace._id,
        authorId: userId,
      });
    },
    updateFeedback: async (
      _parent: unknown,
      args: {
        workspaceSlug: string;
        id: string;
        title?: string;
        description?: string;
        category?: string;
        status?: (typeof feedbackStatuses)[number];
      },
      context: GraphQLContext,
    ) => {
      const userId = requireUser(context);
      requireValidId(args.id);
      const input = updateFeedbackInput.safeParse({
        title: args.title,
        description: args.description,
        category: args.category,
        status: args.status,
      });
      if (!input.success) {
        validationError(input.error.issues[0]?.message ?? "Invalid feedback update");
      }
      const workspace = await WorkspaceModel.findOne({ slug: args.workspaceSlug }).select("_id");
      if (!workspace) {
        notFound("Workspace");
      }
      await requireMembership(workspace._id.toString(), userId.toString(), ["owner", "admin"]);
      const feedback = await FeedbackModel.findOneAndUpdate(
        { _id: args.id, workspaceId: workspace._id },
        { $set: input.data },
        { new: true, runValidators: true },
      );
      if (!feedback) {
        notFound("Feedback");
      }
      return feedback;
    },
  },
  Feedback: {
    id: (feedback: { _id: Types.ObjectId }) => feedback._id.toString(),
    workspaceId: (feedback: { workspaceId: Types.ObjectId }) => feedback.workspaceId.toString(),
    authorId: (feedback: { authorId: Types.ObjectId }) => feedback.authorId.toString(),
    voteCount: (feedback: { _id: Types.ObjectId }, _args: unknown, context: GraphQLContext) =>
      context.voteCountByFeedbackId.load(feedback._id.toString()),
    commentCount: (feedback: { _id: Types.ObjectId }, _args: unknown, context: GraphQLContext) =>
      context.commentCountByFeedbackId.load(feedback._id.toString()),
    viewerHasVoted: (feedback: { _id: Types.ObjectId }, _args: unknown, context: GraphQLContext) =>
      context.viewerVotesByFeedbackId.load(feedback._id.toString()),
    createdAt: (feedback: { createdAt: Date }) => feedback.createdAt.toISOString(),
    updatedAt: (feedback: { updatedAt: Date }) => feedback.updatedAt.toISOString(),
  },
};

export const feedbackModule = { typeDefs, resolvers };
