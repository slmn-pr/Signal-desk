import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      maxlength: 63,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

workspaceSchema.index({ slug: 1 }, { unique: true });

export type Workspace = InferSchemaType<typeof workspaceSchema>;
export const WorkspaceModel = models.Workspace ?? model("Workspace", workspaceSchema);
