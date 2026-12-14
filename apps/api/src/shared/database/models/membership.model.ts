import mongoose, { type InferSchemaType } from "mongoose";

import { membershipRoles } from "./enums.js";

const { model, models, Schema } = mongoose;

const membershipSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: membershipRoles, required: true },
  },
  { timestamps: true, versionKey: false },
);

membershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ workspaceId: 1, role: 1 });

export type Membership = InferSchemaType<typeof membershipSchema>;
export const MembershipModel = models.Membership ?? model("Membership", membershipSchema);
