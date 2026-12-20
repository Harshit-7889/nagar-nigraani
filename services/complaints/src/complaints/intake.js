import sharp from "sharp";
import { createHash } from "node:crypto";
import { ApiError } from "@nagar/runtime/utils/apiError.js";
import { SLA_HOURS_BY_SEVERITY } from "@nagar/contracts/rules";

export async function intake(body, category, severity, preview) {
  const data = body.photo;
  const urgent =
    ["High", "Critical"].includes(severity) ||
    /danger|injur|collapse|live wire|fire|emergency/i.test(body.title + " " + body.description);
  const base = {
    originalCategory: category,
    originalSeverity: severity,
    urgent,
    triageState: "review",
    department: null,
  };
  if (data === undefined) return base;
  try {
    if (
      typeof data !== "string" ||
      data.length > 4194304 ||
      !data.startsWith("/9j/") ||
      body.mediaUrls?.length
    )
      throw new Error();
    const bytes = await sharp(Buffer.from(data, "base64"), { limitInputPixels: 16000000 })
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 83 })
      .toBuffer();
    base.evidence = bytes.toString("base64");
    base.evidenceHash = createHash("sha256").update(bytes).digest("hex");
  } catch {
    throw new ApiError(400, "Provide one valid JPEG image up to 3 MiB");
  }
  if (preview?.aiSource === "vision-unavailable") {
    return { ...base, analysis: { aiSource: "vision-unavailable", reasons: ["analysis_unavailable"] } };
  }
  if (body.allowAI === true && process.env.GEMINI_ENABLED === "true") {
    base.triageState = "queued";
    base.nextAttempt = new Date();
  }
  return base;
}

export function release(c, department, severity) {
  const slaHours = SLA_HOURS_BY_SEVERITY[severity];
  return {
    triageState: "released",
    status: "Assigned",
    severity,
    department,
    slaHours,
    dueAt: new Date(c.createdAt.getTime() + slaHours * 3600000),
  };
}
