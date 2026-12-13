import DataLoader from "dataloader";
import type { Request } from "express";
import { Types } from "mongoose";

import { readAccessToken } from "../auth/token.js";
import { unauthenticated } from "../errors.js";
import { CommentModel, VoteModel } from "../database/models/index.js";

export interface GraphQLContext {
  request: Request;
  userId: Types.ObjectId | null;
  voteCountByFeedbackId: DataLoader<string, number>;
  commentCountByFeedbackId: DataLoader<string, number>;
  viewerVotesByFeedbackId: DataLoader<string, boolean>;
}

export async function createContext(request: Request): Promise<GraphQLContext> {
  const authorization = request.header("authorization");
  if (!authorization) {
    return createAnonymousContext(request);
  }

  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) {
    unauthenticated();
  }

  const userId = await readAccessToken(match[1]);
  if (!userId || !Types.ObjectId.isValid(userId)) {
    unauthenticated();
  }

  return createLoaders(request, new Types.ObjectId(userId));
}

export function requireUser(context: GraphQLContext): Types.ObjectId {
  if (!context.userId) {
    unauthenticated();
  }
  return context.userId;
}

function createLoaders(request: Request, userId: Types.ObjectId | null): GraphQLContext {
  const countByFeedbackId = (
    model: typeof VoteModel | typeof CommentModel,
  ): DataLoader<string, number> =>
    new DataLoader(async (feedbackIds) => {
      const counts = await model.aggregate<{ _id: Types.ObjectId; count: number }>([
        { $match: { feedbackId: { $in: feedbackIds.map((id) => new Types.ObjectId(id)) } } },
        { $group: { _id: "$feedbackId", count: { $sum: 1 } } },
      ]);
      const countById = new Map(counts.map(({ _id, count }) => [_id.toString(), count]));
      return feedbackIds.map((id) => countById.get(id) ?? 0);
    });

  return {
    request,
    userId,
    voteCountByFeedbackId: countByFeedbackId(VoteModel),
    commentCountByFeedbackId: countByFeedbackId(CommentModel),
    viewerVotesByFeedbackId: new DataLoader(async (feedbackIds) => {
      if (!userId) return feedbackIds.map(() => false);
      const votes = await VoteModel.find({
        feedbackId: { $in: feedbackIds.map((id) => new Types.ObjectId(id)) },
        userId,
      }).select("feedbackId").lean();
      const votedIds = new Set(votes.map(({ feedbackId }) => feedbackId.toString()));
      return feedbackIds.map((id) => votedIds.has(id));
    }),
  };
}

export function createAnonymousContext(request: Request): GraphQLContext {
  return createLoaders(request, null);
}
