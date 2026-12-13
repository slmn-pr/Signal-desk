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
    const response = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({
        query: `mutation { createWorkspace(name: "Acme", slug: "acme-${Date.now()}") { id slug } }`,
      });

    expect(response.body.errors).toBeUndefined();
    const workspaceId = response.body.data.createWorkspace.id;
    expect(await MembershipModel.exists({ workspaceId, role: "owner" })).toBeTruthy();
  });
});
