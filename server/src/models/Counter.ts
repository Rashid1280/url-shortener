import { Schema, model } from "mongoose";

interface ICounter {
  name: string;
  seq?: number;
}

const counterSchema = new Schema<ICounter>({
  name: { type: String, required: true, unique: true },
  seq: { type: Number },
});

export const Counter = model<ICounter>("Counter", counterSchema);
