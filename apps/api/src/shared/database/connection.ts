import mongoose from "mongoose";

import { env } from "../../config/env.js";
import {
  CommentModel,
  FeedbackModel,
  MembershipModel,
  UserModel,
  VoteModel,
  WorkspaceModel,
} from "./models/index.js";

const databaseModels = [
  UserModel,
  WorkspaceModel,
  MembershipModel,
  FeedbackModel,
  VoteModel,
  CommentModel,
];

export async function connectToDatabase(uri = env.MONGODB_URI): Promise<void> {
  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
  } else if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(uri);
  }

  await Promise.all(databaseModels.map((databaseModel) => databaseModel.init()));
}

export async function disconnectFromDatabase(): Promise<void> {
  await mongoose.disconnect();
}
