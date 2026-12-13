import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import { createAccessToken, readAccessToken } from "./token.js";

describe("access tokens", () => {
  it("round-trips a user id and rejects malformed tokens", async () => {
    const userId = new Types.ObjectId();
    const token = await createAccessToken(userId);

    expect(await readAccessToken(token)).toBe(userId.toString());
    expect(await readAccessToken("not-a-token")).toBeNull();
  });
});
