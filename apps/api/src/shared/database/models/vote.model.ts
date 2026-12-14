import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;

const voteSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    feedbackId: { type: Schema.Types.ObjectId, ref: "Feedback", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

voteSchema.index({ workspaceId: 1, feedbackId: 1, userId: 1 }, { unique: true });
voteSchema.index({ workspaceId: 1, feedbackId: 1 });

export type Vote = InferSchemaType<typeof voteSchema>;
export const VoteModel = models.Vote ?? model("Vote", voteSchema);
