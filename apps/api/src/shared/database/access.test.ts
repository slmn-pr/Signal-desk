import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectToDatabase, disconnectFromDatabase } from "./connection.js";
import { requireMembership } from "./access.js";
import { MembershipModel, UserModel, WorkspaceModel } from "./models/index.js";
import { GraphQLError } from "graphql";

const mongoUri = process.env.TEST_MONGODB_URI;

describe.skipIf(!mongoUri)("workspace access", () => {
  beforeAll(async () => {
    await connectToDatabase(mongoUri);
    await Promise.all([
      MembershipModel.deleteMany({}),
      WorkspaceModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  it("rejects users who are not members of the requested workspace", async () => {
    const user = await UserModel.create({
      name: "Workspace User",
      email: `workspace-${Date.now()}@example.com`,
      passwordHash: "test",
    });
    const workspace = await WorkspaceModel.create({
      name: "Private workspace",
      slug: `private-${Date.now()}`,
      createdBy: user._id,
    });

    await expect(
      requireMembership(workspace._id.toString(), new UserModel()._id.toString()),
    ).rejects.toMatchObject<Partial<GraphQLError>>({
      extensions: { code: "NOT_FOUND" },
    });
  });
});
