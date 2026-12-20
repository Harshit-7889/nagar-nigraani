import { intake } from "./intake.js";
import { field, requireInput, mediaUrl } from "@nagar/runtime/utils/validation.js";
import { readAssessment } from "@nagar/runtime/triage/assessment.js";
import { ComplaintEvent } from "./ComplaintEvent.js";
import { AIAssessment } from "../reviews/AIAssessment.js";
import { COMPLAINT_TAXONOMY, normalizeCategoryInput } from "@nagar/contracts/taxonomy";
import { awardPoints } from "@nagar/runtime/rewards/gamification.js";
import { ApiError } from "@nagar/runtime/utils/apiError.js";

import { SLA_HOURS_BY_SEVERITY } from "@nagar/contracts/rules";
import { isWithinPune } from "@nagar/contracts/pune";
import { getZoneByCoordinates } from "./location.js";
import { insertOnce } from "./complaintRepository.js";

function getSlaHours(severity = "Low") {
  return SLA_HOURS_BY_SEVERITY[severity] || SLA_HOURS_BY_SEVERITY.Low;
}

export async function submitComplaint(body, userId, requestId) {
  const title = field(body.title, "Title", 160);
  const description = field(body.description, "Description", 4000);
  const { category = "Other", severity = "Low", location, mediaUrls = [] } = body;
  requireInput(COMPLAINT_TAXONOMY.some(item => item.category === category || item.aliases.includes(category)),
    "Invalid complaint category");
  requireInput(typeof severity === "string" && Object.hasOwn(SLA_HOURS_BY_SEVERITY, severity), "Invalid severity");
  requireInput(Array.isArray(mediaUrls) && mediaUrls.length <= 4, "Attach at most four images");
  mediaUrls.forEach(mediaUrl);
  requireInput(Array.isArray(location?.coordinates) && location.coordinates.length === 2 &&
    location.coordinates.every(Number.isFinite), "Supply numeric longitude and latitude");
  if (location.address !== undefined && location.address !== "") field(location.address, "Address", 400);
  const [lng, lat] = location.coordinates;
  requireInput(isWithinPune(lat, lng), "Location outside Pune is currently not supported");

  if (requestId) requireInput(/^[a-zA-Z0-9_-]{8,80}$/.test(requestId), "Invalid request key");
  const finalCategory = normalizeCategoryInput(category);
  const finalSeverity = severity;
  const aiSuggestion = readAssessment(body.aiSuggestion?.assessmentToken, userId, title, description, finalCategory, finalSeverity);
  const slaHours = getSlaHours(finalSeverity);
  const dueAt = new Date(Date.now() + slaHours * 60 * 60 * 1000);
  const zone = getZoneByCoordinates(lng, lat);

  const data = {
    requestId,
    title,
    description,
    category: finalCategory,
    severity: finalSeverity,
    ...await intake(body, finalCategory, finalSeverity, aiSuggestion),
    zone,
    slaHours,
    dueAt,
    location: {
      type: "Point",
      coordinates: [lng, lat],
      address: location.address || "",
    },
    mediaUrls: mediaUrls || [],
    createdBy: userId,
    aiSuggestion: {
      category: aiSuggestion?.category || finalCategory || null,
      severity: aiSuggestion?.severity || finalSeverity || null,
      confidence: typeof aiSuggestion?.confidence === "number" ? aiSuggestion.confidence : null,
      finalSeverityScore: typeof aiSuggestion?.finalSeverityScore === "number" ? aiSuggestion.finalSeverityScore : null,
      reliabilityClass: aiSuggestion?.reliabilityClass || null,
      textImageConsistency: typeof aiSuggestion?.textImageConsistency === "number" ? aiSuggestion.textImageConsistency : null,
      manipulationRisk: typeof aiSuggestion?.manipulationRisk === "number" ? aiSuggestion.manipulationRisk : null,
      evidenceQuality: typeof aiSuggestion?.evidenceQuality === "number" ? aiSuggestion.evidenceQuality : null,
      imagePrimary: typeof aiSuggestion?.imagePrimary === "boolean" ? aiSuggestion.imagePrimary : null,
      aiSource: aiSuggestion?.aiSource || null,
      rationale: aiSuggestion?.rationale || null,
      accepted: typeof aiSuggestion?.accepted === "boolean" ? aiSuggestion.accepted : null,
      overridden: typeof aiSuggestion?.overridden === "boolean" ? aiSuggestion.overridden : null,
      selectedCategory: aiSuggestion?.selectedCategory || finalCategory || null,
      selectedSeverity: aiSuggestion?.selectedSeverity || finalSeverity || null,
    },
  };

  const complaint = await insertOnce(data);

  if (complaint.title !== title || complaint.description !== description ||
      (complaint.originalCategory || complaint.category) !== finalCategory || (complaint.originalSeverity || complaint.severity) !== finalSeverity ||
      complaint.evidenceHash !== data.evidenceHash ||
      complaint.location.coordinates[0] !== lng || complaint.location.coordinates[1] !== lat ||
      complaint.location.address !== (location.address || "") ||
      JSON.stringify(complaint.mediaUrls) !== JSON.stringify(mediaUrls)) {
    throw new ApiError(409, "This submission key was already used for another report");
  }
  // Retrying an interrupted submission repairs missing records without replaying rewards.
  const recordOnce = (model, id, values) => model.updateOne(
    { _id: id }, { $setOnInsert: values }, { upsert: true, runValidators: true, timestamps: false }
  );
  const event = values => recordOnce(ComplaintEvent, values.eventType === "Created" ?
    complaint._id : complaint.aiEventId, { ...values, createdAt: complaint.createdAt, updatedAt: complaint.createdAt });

  await event({
    complaintId: complaint._id,
    actorId: userId,
    eventType: "Created",
    toStatus: complaint.status,
    note: "Complaint created by citizen",
  });

  if (typeof complaint?.aiSuggestion?.accepted === "boolean") {
    const aiDecision = complaint.aiSuggestion.accepted ? "accepted" : "overridden";
    await event({
      complaintId: complaint._id,
      actorId: userId,
      eventType: "AIFeedbackCaptured",
      toStatus: complaint.status,
      note: `AI suggestion ${aiDecision} (predicted: ${complaint.aiSuggestion.category || "n/a"}/${complaint.aiSuggestion.severity || "n/a"}, selected: ${complaint.aiSuggestion.selectedCategory || "n/a"}/${complaint.aiSuggestion.selectedSeverity || "n/a"}, confidence: ${complaint.aiSuggestion.confidence ?? "n/a"})`,
    });
  }

  const hasAiAssessment =
    complaint?.aiSuggestion?.aiSource ||
    complaint?.aiSuggestion?.reliabilityClass ||
    complaint?.aiSuggestion?.confidence !== null;

  if (hasAiAssessment) {
    const reliabilityClass = complaint.aiSuggestion.reliabilityClass || "needs_review";
    const reviewStatus = "not_required"; // Preview only. Complaint owns the review workflow.

    await recordOnce(AIAssessment, complaint._id, {
      createdAt: complaint.createdAt, updatedAt: complaint.createdAt,
      complaintId: complaint._id,
      reporterId: userId,
      imageUrl: complaint.mediaUrls?.[0] || "",
      aiSource: complaint.aiSuggestion.aiSource || "heuristic-fallback",
      imagePrimary: Boolean(complaint.aiSuggestion.imagePrimary),
      predictedCategory: complaint.aiSuggestion.category || complaint.category,
      predictedSeverity: complaint.aiSuggestion.severity || complaint.severity,
      finalSeverityScore: typeof complaint.aiSuggestion.finalSeverityScore === "number" ? complaint.aiSuggestion.finalSeverityScore : 0,
      confidence: typeof complaint.aiSuggestion.confidence === "number" ? complaint.aiSuggestion.confidence : 0,
      textImageConsistency: complaint.aiSuggestion.textImageConsistency,
      manipulationRisk: complaint.aiSuggestion.manipulationRisk,
      evidenceQuality: complaint.aiSuggestion.evidenceQuality,
      reliabilityClass,
      rationale: complaint.aiSuggestion.rationale || "",
      selectedCategory: complaint.aiSuggestion.selectedCategory,
      selectedSeverity: complaint.aiSuggestion.selectedSeverity,
      accepted: complaint.aiSuggestion.accepted,
      overridden: complaint.aiSuggestion.overridden,
      reviewStatus,
    });

    // Trust changes belong to human review, not repeated submission attempts.
  }

  await awardPoints({
    userId: userId,
    action: "COMPLAINT_REPORTED",
    complaintId: complaint._id,
    context: {
      severity: finalSeverity,
      description,
      mediaUrls: complaint.mediaUrls,
      aiAccepted: complaint.aiSuggestion?.accepted,
      aiConfidence: complaint.aiSuggestion?.confidence,
    },
  });

  return { ...complaint.toObject(), evidence: undefined };
}
