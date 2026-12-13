import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { createApp } from "../../app.js";
import { connectToDatabase, disconnectFromDatabase } from "../../shared/database/connection.js";
import { UserModel } from "../../shared/database/models/index.js";

const mongoUri = process.env.TEST_MONGODB_URI;

describe.skipIf(!mongoUri)("authentication GraphQL API", () => {
  let app: Awaited<ReturnType<typeof createApp>>["app"];

  beforeAll(async () => {
    await connectToDatabase(mongoUri);
    await UserModel.deleteMany({});
    app = (await createApp()).app;
  });

  afterAll(async () => {
    await disconnectFromDatabase();
  });

  it("registers, authenticates, and returns the current user", async () => {
    const email = `auth-${Date.now()}@example.com`;
    const registration = await request(app)
      .post("/graphql")
      .send({
        query: `mutation { register(name: "Test User", email: "${email}", password: "a-secure-password-123") { token user { id email } } }`,
      });

    expect(registration.status).toBe(200);
    expect(registration.body.errors).toBeUndefined();
    const token = registration.body.data.register.token as string;
    expect(registration.body.data.register.user.email).toBe(email);

    const currentUser = await request(app)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send({ query: "{ me { email } }" });
    expect(currentUser.body.data.me.email).toBe(email);

    const login = await request(app)
      .post("/graphql")
      .send({
        query: `mutation { login(email: "${email}", password: "a-secure-password-123") { token } }`,
      });
    expect(login.body.data.login.token).toBeTruthy();
  });

  it("rejects invalid registration input", async () => {
    const response = await request(app)
      .post("/graphql")
      .send({
        query: `mutation { register(name: "", email: "not-an-email", password: "short") { token } }`,
      });

    expect(response.body.errors[0].extensions.code).toBe("BAD_USER_INPUT");
  });
});
