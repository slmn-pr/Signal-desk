import { SignJWT, jwtVerify } from "jose";
import { Types } from "mongoose";

import { env } from "../../config/env.js";

const secret = new TextEncoder().encode(env.JWT_SECRET);

export async function createAccessToken(userId: Types.ObjectId): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId.toString())
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function readAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
