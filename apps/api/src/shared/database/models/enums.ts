export const membershipRoles = ["owner", "admin", "member"] as const;
export type MembershipRole = (typeof membershipRoles)[number];

export const feedbackStatuses = [
  "open",
  "under_review",
  "planned",
  "in_progress",
  "completed",
  "declined",
] as const;
export type FeedbackStatus = (typeof feedbackStatuses)[number];
