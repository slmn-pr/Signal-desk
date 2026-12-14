import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../app.js";
import { createAccessToken } from "../../shared/auth/token.js";
import { connectToDatabase, disconnectFromDatabase } from "../../shared/database/connection.js";
import { MembershipModel, UserModel, WorkspaceModel } from "../../shared/database/models/index.js";

const mongoUri = process.env.TEST_MONGODB_URI;

describe.skipIf(!mongoUri)("workspaces GraphQL API", () => {
  let app: Awaited<ReturnType<typeof createApp>>["app"];
  let token: string;
  let workspaceSlug: string;

  beforeAll(async () => {
    await connectToDatabase(mongoUri);
    await Promise.all([
      MembershipModel.deleteMany({}),
      WorkspaceModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
    app = (await createApp()).app;
    const user = await UserModel.create({
      name: "Owner",
      email: `owner-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    token = await createAccessToken(user._id);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  it("creates a workspace and makes the creator its owner", async () => {
    workspaceSlug = `acme-${Date.now()}`;
    const response = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({
        query: `mutation { createWorkspace(name: "Acme", slug: "${workspaceSlug}") { id slug } }`,
      });

    expect(response.body.errors).toBeUndefined();
    const workspaceId = response.body.data.createWorkspace.id;
    expect(await MembershipModel.exists({ workspaceId, role: "owner" })).toBeTruthy();
  });

  it("loads a workspace from its public slug", async () => {
    const response = await request(app)
      .post("/graphql")
      .send({
        query: `query { workspace(slug: "${workspaceSlug}") { id name slug createdAt } }`,
      });

    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.workspace.slug).toBe(workspaceSlug);
    expect(response.body.data.workspace.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
