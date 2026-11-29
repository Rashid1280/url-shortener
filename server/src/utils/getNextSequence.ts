import { Counter } from "../models/Counter";

export async function getNextSequence(): Promise<number> {
  const doc = await Counter.findOneAndUpdate(
    { name: "counter" },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );

  if (doc.seq === undefined) {
    throw new Error("Counter update did not return a sequence number");
  }
  return doc.seq;
}
