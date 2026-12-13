import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../app.js";
import { createAccessToken } from "../../shared/auth/token.js";
import { connectToDatabase, disconnectFromDatabase } from "../../shared/database/connection.js";
import { MembershipModel, UserModel, WorkspaceModel } from "../../shared/database/models/index.js";

const mongoUri = process.env.TEST_MONGODB_URI;

describe.skipIf(!mongoUri)("workspace membership GraphQL API", () => {
  let app: Awaited<ReturnType<typeof createApp>>["app"];
  let ownerToken: string;
  let memberId: string;
  let workspaceSlug: string;

  beforeAll(async () => {
    await connectToDatabase(mongoUri);
    await Promise.all([
      MembershipModel.deleteMany({}),
      WorkspaceModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
    app = (await createApp()).app;
    const owner = await UserModel.create({
      name: "Owner",
      email: `workspace-owner-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    ownerToken = await createAccessToken(owner._id);
    const member = await UserModel.create({
      name: "Member",
      email: `workspace-member-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    memberId = member._id.toString();
    const workspace = await WorkspaceModel.create({
      name: "Membership",
      slug: `membership-${Date.now()}`,
      createdBy: owner._id,
    });
    workspaceSlug = workspace.slug;
    await MembershipModel.create([
      { workspaceId: workspace._id, userId: owner._id, role: "owner" },
      { workspaceId: workspace._id, userId: member._id, role: "member" },
    ]);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  it("lets owners change and remove non-owner members", async () => {
    const roleChange = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        query: `mutation { updateMemberRole(workspaceSlug: "${workspaceSlug}", userId: "${memberId}", role: "admin") { role } }`,
      });
    expect(roleChange.body.data.updateMemberRole.role).toBe("admin");

    const removal = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        query: `mutation { removeMember(workspaceSlug: "${workspaceSlug}", userId: "${memberId}") }`,
      });
    expect(removal.body.data.removeMember).toBe(true);
  });
});
