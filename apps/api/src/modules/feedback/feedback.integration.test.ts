import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { Types } from "mongoose";

import { createApp } from "../../app.js";
import { createAccessToken } from "../../shared/auth/token.js";
import { connectToDatabase, disconnectFromDatabase } from "../../shared/database/connection.js";
import {
  FeedbackModel,
  MembershipModel,
  UserModel,
  WorkspaceModel,
} from "../../shared/database/models/index.js";

const mongoUri = process.env.TEST_MONGODB_URI;

describe.skipIf(!mongoUri)("feedback GraphQL API", () => {
  let app: Awaited<ReturnType<typeof createApp>>["app"];
  let token: string;
  let workspaceSlug: string;

  beforeAll(async () => {
    await connectToDatabase(mongoUri);
    await Promise.all([
      FeedbackModel.deleteMany({}),
      MembershipModel.deleteMany({}),
      WorkspaceModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
    app = (await createApp()).app;
    const user = await UserModel.create({
      name: "Author",
      email: `author-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    token = await createAccessToken(user._id);
    const workspace = await WorkspaceModel.create({
      name: "Feedback test",
      slug: `feedback-${Date.now()}`,
      createdBy: user._id,
    });
    workspaceSlug = workspace.slug;
    await MembershipModel.create({ workspaceId: workspace._id, userId: user._id, role: "owner" });
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  it("creates feedback and filters feedback by status and text", async () => {
    const created = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({
        query: `mutation { createFeedback(workspaceSlug: "${workspaceSlug}", title: "Add exports", description: "Export reports to CSV", category: "Reporting") { id status voteCount commentCount createdAt updatedAt } }`,
      });

    expect(created.body.errors).toBeUndefined();
    const feedbackId = created.body.data.createFeedback.id;
    expect(created.body.data.createFeedback.status).toBe("open");
    expect(created.body.data.createFeedback.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(created.body.data.createFeedback.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const listed = await request(app).post("/graphql").send({
      query: `query { feedbacks(workspaceSlug: "${workspaceSlug}", status: open, search: "exports") { id title } }`,
    });
    expect(listed.body.data.feedbacks).toEqual([{ id: feedbackId, title: "Add exports" }]);
  });

  it("does not allow a member to update feedback status", async () => {
    const member = await UserModel.create({
      name: "Member",
      email: `member-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    const workspace = await WorkspaceModel.findOne({ slug: workspaceSlug });
    await MembershipModel.create({
      workspaceId: workspace!._id,
      userId: member._id,
      role: "member",
    });
    const memberToken = await createAccessToken(member._id);
    const feedback = await FeedbackModel.create({
      workspaceId: workspace!._id,
      authorId: member._id,
      title: "Status request",
      description: "Cannot change status",
      category: "Other",
    });
    expect(Types.ObjectId.isValid(feedback._id)).toBe(true);

    const response = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        query: `mutation { updateFeedback(workspaceSlug: "${workspaceSlug}", id: "${feedback._id}", status: planned) { id } }`,
      });
    expect(response.body.errors[0].extensions.code).toBe("FORBIDDEN");
  });
});
