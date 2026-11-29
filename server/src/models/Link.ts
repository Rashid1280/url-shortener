import { Schema, model } from "mongoose";

export interface ILink {
  url: string;
  code: string;
  createdAt: Date;
  clicks: number;
  expiresAt?: Date;
}

const linkSchema = new Schema<ILink>({
  url: { type: String, required: true, trim: true },
  code: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  clicks: { type: Number, default: 0 },
  expiresAt: { type: Date },
});

export const Link = model<ILink>("Link", linkSchema);
