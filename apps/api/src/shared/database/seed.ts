import { randomBytes } from "node:crypto";
import { URL } from "node:url";
import { env } from "../../config/env.js";
import { hashPassword } from "../auth/password.js";
import {
  CommentModel,
  FeedbackModel,
  MembershipModel,
  UserModel,
  VoteModel,
  WorkspaceModel,
  type FeedbackStatus,
} from "./models/index.js";
import { connectToDatabase, disconnectFromDatabase } from "./connection.js";

const workspaceSlug = "signaldesk-demo";
const workspaceName = "SignalDesk Demo (Synthetic Data)";
const ownerEmail = "demo-owner@example.test";
const ownerPassword = "SignalDeskDemo2026!";
const personaEmails = [
  "demo-persona-01@example.test",
  "demo-persona-02@example.test",
  "demo-persona-03@example.test",
  "demo-persona-04@example.test",
];

const feedbackSeeds: Array<{
  title: string;
  description: string;
  category: string;
  status: FeedbackStatus;
  daysAgo: number;
  voters: number[];
  comments: Array<{ authorEmail: string; body: string; daysAgo: number }>;
}> = [
  {
    title: "Group similar feedback automatically",
    description: "Help the team spot duplicate requests and keep related suggestions together.",
    category: "Feedback management",
    status: "open",
    daysAgo: 1,
    voters: [0, 1, 2],
    comments: [
      {
        authorEmail: personaEmails[0],
        body: "This would make it easier to understand which themes matter most.",
        daysAgo: 1,
      },
    ],
  },
  {
    title: "Filter the board by category",
    description: "Let visitors narrow the list to areas such as integrations or usability.",
    category: "Usability",
    status: "under_review",
    daysAgo: 3,
    voters: [0, 1, 3],
    comments: [
      {
        authorEmail: personaEmails[2],
        body: "A quick category filter would help me find relevant requests.",
        daysAgo: 2,
      },
      {
        authorEmail: ownerEmail,
        body: "We are reviewing how this fits alongside status filters.",
        daysAgo: 1,
      },
    ],
  },
  {
    title: "Subscribe to updates on a suggestion",
    description: "Notify interested members when a request moves through the roadmap.",
    category: "Notifications",
    status: "planned",
    daysAgo: 6,
    voters: [0, 1, 2, 3],
    comments: [
      {
        authorEmail: personaEmails[1],
        body: "Following an item would save me from checking back manually.",
        daysAgo: 4,
      },
    ],
  },
  {
    title: "Show recent status changes",
    description: "Make it clear when product feedback was last reviewed or updated.",
    category: "Roadmap",
    status: "in_progress",
    daysAgo: 8,
    voters: [0, 2, 3],
    comments: [],
  },
  {
    title: "Export feedback for a quarterly review",
    description: "Give workspace admins a simple way to download feedback and its current status.",
    category: "Reporting",
    status: "planned",
    daysAgo: 10,
    voters: [0, 1],
    comments: [],
  },
  {
    title: "Add screenshots to a feedback post",
    description: "Allow members to attach an image when describing a visual issue.",
    category: "Integrations",
    status: "open",
    daysAgo: 12,
    voters: [1, 2],
    comments: [
      {
        authorEmail: personaEmails[3],
        body: "A screenshot can provide useful context for a UI issue.",
        daysAgo: 9,
      },
    ],
  },
  {
    title: "Search within a workspace's feedback",
    description: "Find existing requests by matching words in their titles and descriptions.",
    category: "Feedback management",
    status: "completed",
    daysAgo: 18,
    voters: [0, 1, 2, 3],
    comments: [],
  },
  {
    title: "Offer a public roadmap view",
    description: "Let visitors see which ideas are planned, in progress, or completed.",
    category: "Roadmap",
    status: "declined",
    daysAgo: 22,
    voters: [2],
    comments: [],
  },
];

function assertSafeSeedTarget(): void {
  const uri = new URL(env.MONGODB_URI);
  const databaseName = decodeURIComponent(uri.pathname.replace(/^\//, ""));
  const isLocalComposeTarget =
    uri.hostname === "mongodb" && process.env.DEMO_SEED_COMPOSE_TARGET === "true";
  if (
    env.NODE_ENV !== "development" ||
    (!["localhost", "127.0.0.1", "::1"].includes(uri.hostname) && !isLocalComposeTarget) ||
    databaseName !== "signaldesk"
  ) {
    throw new Error(
      "Demo seeding is restricted to the local development signaldesk database.",
    );
  }
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function seedDemoData(): Promise<void> {
  assertSafeSeedTarget();
  await connectToDatabase();

  try {
    const owner = await UserModel.findOneAndUpdate(
      { email: ownerEmail },
      {
        $set: {
          name: "SignalDesk Demo Owner",
          email: ownerEmail,
          passwordHash: await hashPassword(ownerPassword),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    const personas = await Promise.all(
      personaEmails.map(async (email, index) =>
        UserModel.findOneAndUpdate(
          { email },
          {
            $set: {
              name: `Demo Member ${index + 1}`,
              email,
              passwordHash: await hashPassword(randomBytes(24).toString("base64url")),
            },
          },
          { upsert: true, new: true, runValidators: true },
        ),
      ),
    );

    const workspace = await WorkspaceModel.findOneAndUpdate(
      { slug: workspaceSlug },
      {
        $set: { name: workspaceName, slug: workspaceSlug },
        $setOnInsert: { createdBy: owner._id },
      },
      { upsert: true, new: true, runValidators: true },
    );

    const users = [owner, ...personas];
    for (const [index, user] of users.entries()) {
      await MembershipModel.updateOne(
        { workspaceId: workspace._id, userId: user._id },
        { $set: { role: index === 0 ? "owner" : "member" } },
        { upsert: true, runValidators: true },
      );
    }

    const userByEmail = new Map(users.map((user) => [user.email, user]));
    for (const item of feedbackSeeds) {
      const feedback = await FeedbackModel.findOneAndUpdate(
        { workspaceId: workspace._id, title: item.title },
        {
          $set: {
            description: item.description,
            category: item.category,
            status: item.status,
          },
          $setOnInsert: {
            workspaceId: workspace._id,
            authorId: owner._id,
            title: item.title,
          },
        },
        { upsert: true, new: true, runValidators: true },
      );
      if (!feedback) {
        throw new Error(`Could not seed feedback item: ${item.title}`);
      }
      await FeedbackModel.collection.updateOne(
        { _id: feedback._id },
        { $set: { createdAt: daysAgo(item.daysAgo) } },
      );

      for (const personaIndex of item.voters) {
        const voter = personas[personaIndex];
        if (!voter) {
          throw new Error(`Unknown demo voter index: ${personaIndex}`);
        }
        await VoteModel.updateOne(
          { workspaceId: workspace._id, feedbackId: feedback._id, userId: voter._id },
          {
            $setOnInsert: {
              workspaceId: workspace._id,
              feedbackId: feedback._id,
              userId: voter._id,
            },
          },
          { upsert: true },
        );
      }

      for (const comment of item.comments) {
        const author = userByEmail.get(comment.authorEmail);
        if (!author) {
          throw new Error(`Unknown demo comment author: ${comment.authorEmail}`);
        }
        const seededComment = await CommentModel.findOneAndUpdate(
          {
            workspaceId: workspace._id,
            feedbackId: feedback._id,
            authorId: author._id,
            body: comment.body,
          },
          {
            $setOnInsert: {
              workspaceId: workspace._id,
              feedbackId: feedback._id,
              authorId: author._id,
              body: comment.body,
            },
          },
          { upsert: true, new: true, runValidators: true },
        );
        if (!seededComment) {
          throw new Error(`Could not seed demo comment for: ${item.title}`);
        }
        await CommentModel.collection.updateOne(
          { _id: seededComment._id },
          { $set: { createdAt: daysAgo(comment.daysAgo) } },
        );
      }
    }

    console.info(`Seeded ${workspaceName} at /?workspace=${workspaceSlug}`);
    console.info(`Demo owner: ${ownerEmail}`);
    console.info(`Shared demo-owner password: ${ownerPassword}`);
  } finally {
    await disconnectFromDatabase();
  }
}

await seedDemoData();
