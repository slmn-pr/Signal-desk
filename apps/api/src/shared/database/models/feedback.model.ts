import mongoose, { type InferSchemaType } from "mongoose";

import { feedbackStatuses } from "./enums.js";

const { model, models, Schema } = mongoose;

const feedbackSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 10000 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    status: {
      type: String,
      enum: feedbackStatuses,
      required: true,
      default: "open",
    },
  },
  { timestamps: true, versionKey: false },
);

feedbackSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });
feedbackSchema.index({ workspaceId: 1, category: 1, createdAt: -1 });
feedbackSchema.index({ workspaceId: 1, title: "text", description: "text" });

export type Feedback = InferSchemaType<typeof feedbackSchema>;
export const FeedbackModel = models.Feedback ?? model("Feedback", feedbackSchema);
