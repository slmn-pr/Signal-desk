import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;

const commentSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    feedbackId: { type: Schema.Types.ObjectId, ref: "Feedback", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { timestamps: true, versionKey: false },
);

commentSchema.index({ workspaceId: 1, feedbackId: 1, createdAt: 1 });

export type Comment = InferSchemaType<typeof commentSchema>;
export const CommentModel = models.Comment ?? model("Comment", commentSchema);
