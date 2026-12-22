import mongoose, { Schema, type Model } from "mongoose";

export type AccessStatus = "approved" | "pending" | "blocked";
export type AccessRole = "owner" | "staff";

export interface AccessUser {
  email: string;
  name?: string;
  image?: string;
  status: AccessStatus;
  role: AccessRole;
  requestedAt: string;
  lastLoginAt?: string;
}

export interface AccessUserDoc {
  _id: string; // normalized lowercase email
  email: string;
  name?: string;
  image?: string;
  status: AccessStatus;
  role: AccessRole;
  requestedAt: Date;
  lastLoginAt?: Date;
}

const AccessUserSchema = new Schema(
  {
    _id: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String },
    image: { type: String },
    status: {
      type: String,
      enum: ["approved", "pending", "blocked"],
      default: "pending",
      index: true,
    },
    role: { type: String, enum: ["owner", "staff"], default: "staff" },
    requestedAt: { type: Date, default: Date.now },
    lastLoginAt: { type: Date },
  },
  { versionKey: false }
);

export const AccessUserModel: Model<AccessUserDoc> =
  (mongoose.models.AccessUser as Model<AccessUserDoc>) ||
  mongoose.model<AccessUserDoc>("AccessUser", AccessUserSchema);
