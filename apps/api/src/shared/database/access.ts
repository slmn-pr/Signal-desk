import { MembershipModel } from "./models/index.js";
import type { MembershipRole } from "./models/enums.js";
import { forbidden, notFound } from "../errors.js";

export async function requireMembership(
  workspaceId: string,
  userId: string,
  allowedRoles?: MembershipRole[],
): Promise<void> {
  const membership = await MembershipModel.findOne({ workspaceId, userId });
  if (!membership) {
    notFound("Workspace");
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    forbidden();
  }
}
