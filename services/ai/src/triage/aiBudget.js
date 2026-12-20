import mongoose from "mongoose";

const Usage = mongoose.model(
  "AIUsage",
  new mongoose.Schema({
    _id: String,
    calls: Number,
    expires: { type: Date, expires: 0 },
  }),
);

// Count attempts across workers, including failed calls and retries.
async function take(key, limit) {
  if (!Number.isInteger(limit) || limit < 1) return false;
  try {
    const result = await Usage.findOneAndUpdate(
      { _id: key, calls: { $lt: limit } },
      { $inc: { calls: 1 }, $setOnInsert: { expires: new Date(Date.now() + 172800000) } },
      { upsert: true, new: true },
    );
    return Boolean(result);
  } catch {
    // The unique bucket ID prevents upserting a second counter after exhaustion.
    return false;
  }
}

export async function reserveCall(userId) {
  const day = new Date().toISOString().slice(0, 10);
  return (
    (await take(day + "-" + userId, Number(process.env.AI_USER_LIMIT || 4))) &&
    (await take(day, Number(process.env.AI_DAILY_LIMIT || 12)))
  );
}
