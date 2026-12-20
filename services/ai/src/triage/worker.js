import { logger } from "@nagar/runtime/utils/logger.js";
import { reserveCall } from "./aiBudget.js";
import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { assessPhoto } from "./analysis.js";

export async function processNext(analyze = assessPhoto) {
  const c = await Complaint.findOneAndUpdate(
    { status: "Pending Review", triageState: "queued", nextAttempt: { $lte: new Date() } },
    { $inc: { attempts: 1 }, $set: { nextAttempt: new Date(Date.now() + 60000) } },
    { new: true, sort: { urgent: -1, createdAt: 1 } },
  ).select("attempts title description category createdBy createdAt zone evidenceHash urgent +evidence");
  if (!c) return;
  const filter = {
    _id: c._id,
    status: "Pending Review", triageState: "queued",
    attempts: c.attempts,
    evidenceHash: c.evidenceHash,
  };
  const duplicate = c.evidenceHash && await Complaint.exists({ evidenceHash: c.evidenceHash, _id: { $ne: c._id } });
  if (duplicate || !c.evidence || c.attempts > 2 || process.env.GEMINI_ENABLED !== "true" || !process.env.GEMINI_API_KEY) {
    return Complaint.updateOne(filter, {
      triageState: "review",
      analysis: { reasons: [duplicate ? "reused_photo" : "analysis_unavailable"] },
    });
  }
  if (!(await reserveCall(c.createdBy)))
    return Complaint.updateOne(filter, {
      triageState: "review",
      analysis: { reasons: ["quota_unavailable"] },
    });
  const context = {
    zone: c.zone,
    submittedAt: c.createdAt,
    city: "Pune",
    locationSource: "resident supplied",
  };
  const result = await analyze({
    title: c.title,
    description: c.description,
    category: c.category,
    imageData: c.evidence,
    imageMimeType: "image/jpeg",
    context,
  });
  if (result.aiSource === "vision-unavailable") {
    return Complaint.updateOne(filter, { triageState: "review", analysis: {
      aiSource: result.aiSource, reasons: ["analysis_unavailable"]
    } });
  }
  const analysis = { ...result, context, model: process.env.GEMINI_MODEL || "gemini-2.5-flash-lite" };
  return Complaint.updateOne(filter, {
    analysis,
    urgent: c.urgent || result.finalSeverityScore >= 65,
    triageState: "review",
  });
}

// Wait for the in-flight job on shutdown. An interrupted process leaves its
// lease to expire so another worker can retry it.
export function startWorker({ keepAlive = false } = {}) {
  let running;
  const poll = () => {
    if (running) return;
    running = processNext()
      .catch(() => logger.error("Triage job failed. Retrying after lease."))
      .finally(() => { running = undefined; });
  };
  const timer = setInterval(poll, 10000);
  if (!keepAlive) timer.unref();
  poll();

  return async function stopWorker() {
    clearInterval(timer);
    await running;
  };
}
