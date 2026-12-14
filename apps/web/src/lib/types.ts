export type FeedbackStatus =
  | "open"
  | "under_review"
  | "planned"
  | "in_progress"
  | "completed"
  | "declined";

export interface Feedback {
  id: string;
  workspaceId: string;
  authorId: string;
  title: string;
  description: string;
  category: string;
  status: FeedbackStatus;
  voteCount: number;
  commentCount: number;
  viewerHasVoted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthPayload {
  token: string;
  user: User;
}

export interface Comment {
  id: string;
  workspaceId: string;
  feedbackId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}