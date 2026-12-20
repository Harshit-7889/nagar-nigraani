import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

// Only server-produced suggestions can influence review or rewards.
export function issueAssessment(req, suggestion) {
  const { title = "", description = "" } = req.body;
  const assessmentToken = jwt.sign({ title: title.trim(), description: description.trim(), suggestion },
    env.jwtSecret, { subject: req.user.id, audience: "complaint-assessment", expiresIn: "30m" });
  return { suggestion: { ...suggestion, assessmentToken } };
}

export function readAssessment(token, userId, title, description, category, severity) {
  if (!token) return {};
  try {
    const data = jwt.verify(token, env.jwtSecret, {
      subject: userId, audience: "complaint-assessment", algorithms: ["HS256"],
    });
    if (data.title !== title || data.description !== description) return {};
    const suggestion = data.suggestion;
    const accepted = category === suggestion.category && severity === suggestion.severity;
    return { ...suggestion, accepted, overridden: !accepted };
  } catch {
    throw new ApiError(400, "AI suggestion expired or invalid. Run the suggestion again or submit manually.");
  }
}
