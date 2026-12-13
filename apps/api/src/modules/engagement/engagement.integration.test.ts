import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../app.js";
import { createAccessToken } from "../../shared/auth/token.js";
import { connectToDatabase, disconnectFromDatabase } from "../../shared/database/connection.js";
import {
  CommentModel,
  FeedbackModel,
  MembershipModel,
  UserModel,
  VoteModel,
  WorkspaceModel,
} from "../../shared/database/models/index.js";

const mongoUri = process.env.TEST_MONGODB_URI;

describe.skipIf(!mongoUri)("feedback engagement GraphQL API", () => {
  let app: Awaited<ReturnType<typeof createApp>>["app"];
  let token: string;
  let workspaceSlug: string;
  let feedbackId: string;

  beforeAll(async () => {
    await connectToDatabase(mongoUri);
    await Promise.all([
      CommentModel.deleteMany({}),
      VoteModel.deleteMany({}),
      FeedbackModel.deleteMany({}),
      MembershipModel.deleteMany({}),
      WorkspaceModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
    app = (await createApp()).app;
    const user = await UserModel.create({
      name: "Member",
      email: `engagement-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    token = await createAccessToken(user._id);
    const workspace = await WorkspaceModel.create({
      name: "Engagement",
      slug: `engagement-${Date.now()}`,
      createdBy: user._id,
    });
    workspaceSlug = workspace.slug;
    await MembershipModel.create({ workspaceId: workspace._id, userId: user._id, role: "owner" });
    const feedback = await FeedbackModel.create({
      workspaceId: workspace._id,
      authorId: user._id,
      title: "Improve notifications",
      description: "Add useful notifications",
      category: "Productivity",
    });
    feedbackId = feedback._id.toString();
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  it("toggles unique votes and creates comments", async () => {
    const voteMutation = `mutation { toggleVote(workspaceSlug: "${workspaceSlug}", feedbackId: "${feedbackId}") { hasVoted voteCount } }`;
    const firstVote = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({ query: voteMutation });
    expect(firstVote.body.data.toggleVote).toEqual({ hasVoted: true, voteCount: 1 });

    const secondVote = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({ query: voteMutation });
    expect(secondVote.body.data.toggleVote).toEqual({ hasVoted: false, voteCount: 0 });

    const comment = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({
        query: `mutation { createComment(workspaceSlug: "${workspaceSlug}", feedbackId: "${feedbackId}", body: "Please prioritize this") { body } }`,
      });
    expect(comment.body.data.createComment.body).toBe("Please prioritize this");
  });
});
