import { promisify } from "node:util";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

const scrypt = promisify(scryptCallback);
const keyLength = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = (await scrypt(password, salt, keyLength)) as Buffer;
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, storedKey] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !storedKey || !/^[a-f\d]{128}$/i.test(storedKey)) {
    return false;
  }

  const candidate = (await scrypt(password, salt, keyLength)) as Buffer;
  return timingSafeEqual(candidate, Buffer.from(storedKey, "hex"));
}
