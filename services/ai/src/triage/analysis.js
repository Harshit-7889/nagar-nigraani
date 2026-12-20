import { getReasonLabelByCategory } from "@nagar/contracts/taxonomy";
import { runGeminiImageAssessment } from "./gemini.js";

function classifyCategory(text) {
  if (/pothole|road crack|broken road|pavement|crater/i.test(text)) return "Road";
  if (/water|logging|drain|leak|sewage|flood/i.test(text)) return "Water";
  if (/street ?light|dark area|no light|lamp post/i.test(text)) return "Streetlight";
  if (/garbage|waste|trash|dump|dirty/i.test(text)) return "Waste";
  if (/traffic|racing|speed|overtake|jam/i.test(text)) return "Traffic";
  if (/helmet|seat ?belt|unsafe|hazard|dangerous crossing/i.test(text)) return "Safety";
  return "Other";
}

function classifySeverity(text, category) {
  if (/accident|injury|collapsed|electrocute|fire|critical|life threat/i.test(text)) {
    return "Critical";
  }

  if (/urgent|immediate|major|severe|danger|huge|deep|overflow/i.test(text)) {
    return "High";
  }

  if (["Water", "Streetlight", "Waste", "Traffic"].includes(category)) {
    return "Medium";
  }

  return "Low";
}

function confidenceFor(category, text) {
  if (category === "Other") return 0.58;
  const strongSignals = /pothole|water|street ?light|garbage|traffic|helmet|seat ?belt/i.test(text);
  return strongSignals ? 0.88 : 0.72;
}

function scoreToSeverity(score) {
  if (score >= 85) return "Critical";
  if (score >= 65) return "High";
  if (score >= 40) return "Medium";
  return "Low";
}

export function severityToScore(severity) {
  const normalized = String(severity || "Low");
  if (normalized === "Critical") return 92;
  if (normalized === "High") return 74;
  if (normalized === "Medium") return 52;
  return 22;
}

function reliabilityClassFromScore(score) {
  if (score < 35) return "likely_mismatch";
  if (score < 62) return "needs_review";
  return "verified_likely";
}

function isInvalidEvidence({ imageAssessment, predictedCategoryFromImage, claimedCategory }) {
  const consistency = Number(imageAssessment?.textImageConsistency || 0);
  const evidenceQuality = Number(imageAssessment?.evidenceQuality || 0);
  const manipulationRisk = Number(imageAssessment?.manipulationRisk || 0);

  // Primary hard-fail: model says no issue detected at all.
  if (imageAssessment?.issueDetected === false) {
    return true;
  }

  // Strong mismatch signals between claim and image.
  if (consistency <= 35 && evidenceQuality <= 55) {
    return true;
  }

  // Image categorized as Other while user claim is specific civic category + weak consistency.
  if (
    claimedCategory &&
    claimedCategory !== "Other" &&
    predictedCategoryFromImage === "Other" &&
    consistency < 45
  ) {
    return true;
  }

  // Manipulation suspicion with weak consistency.
  if (manipulationRisk >= 70 && consistency < 55) {
    return true;
  }

  return false;
}

function isStreetlightSafetyContext(category, text = "") {
  if (category !== "Streetlight") return false;
  return /girl|woman|women|night|dark|unsafe|alone|fear|harass/i.test(String(text));
}

export function buildHeuristicSuggestion(title, description) {
  const combined = `${title || ""} ${description || ""}`.trim();
  const category = classifyCategory(combined);
  const severity = classifySeverity(combined, category);
  const confidence = confidenceFor(category, combined);
  return {
    category,
    reasonLabel: getReasonLabelByCategory(category),
    severity,
    confidence,
    finalSeverityScore: severityToScore(severity),
    textImageConsistency: null,
    manipulationRisk: null,
    evidenceQuality: null,
    reliabilityClass: "needs_review",
    imagePrimary: false,
    aiSource: "heuristic-fallback",
    rationale: "Image-first AI unavailable. Used keyword fallback.",
  };
}

function buildImageFailureSuggestion(title, description) {
  const combined = `${title || ""} ${description || ""}`.trim();
  const hintedCategory = classifyCategory(combined);
  return {
    category: "Other",
    reasonLabel: getReasonLabelByCategory("Other"),
    severity: "Low",
    confidence: 0.32,
    finalSeverityScore: 20,
    textImageConsistency: null,
    manipulationRisk: null,
    evidenceQuality: null,
    reliabilityClass: "needs_review",
    invalidEvidence: null,
    imagePrimary: true,
    aiSource: "vision-unavailable",
    rationale: `Image analysis unavailable. Claim requires manual review. Text hint category: ${hintedCategory}.`,
  };
}

export async function assessPhoto({ title, description, category, imageData, imageMimeType, context }) {
  const heuristic = buildHeuristicSuggestion(title, description);
  const combinedText = title + " " + description;
  try {
    const imageAssessment = await runGeminiImageAssessment({
      title,
      description,
      imageData,
      imageMimeType,
      context,
    });

    const textScore = severityToScore(heuristic.severity);

    // Image-first fusion: text assists but cannot dominate severity.
    let finalSeverityScore = Math.round(0.9 * imageAssessment.severityFromImage + 0.1 * textScore);

    const reliabilityScore = Math.round(
      0.45 * imageAssessment.textImageConsistency +
        0.35 * imageAssessment.evidenceQuality +
        0.2 * (100 - imageAssessment.manipulationRisk),
    );

    let reliabilityClass = reliabilityClassFromScore(reliabilityScore);
    const finalCategory = imageAssessment.categoryFromImage || heuristic.category;

    const invalidEvidence = isInvalidEvidence({
      imageAssessment,
      predictedCategoryFromImage: finalCategory,
      claimedCategory: category || heuristic.category,
    });

    if (invalidEvidence) {
      reliabilityClass = "likely_mismatch";
    }
    // Safety floor for streetlight complaints involving vulnerable/night context.
    if (!invalidEvidence && isStreetlightSafetyContext(finalCategory, combinedText)) {
      finalSeverityScore = Math.max(finalSeverityScore, 65);
    }

    const finalSeverity = scoreToSeverity(finalSeverityScore);

    const adjustedConfidence = invalidEvidence
      ? Number(Math.min(Number((reliabilityScore / 100).toFixed(2)), 0.35).toFixed(2))
      : Number((reliabilityScore / 100).toFixed(2));

    return {
      category: invalidEvidence ? "Other" : finalCategory,
      reasonLabel: getReasonLabelByCategory(invalidEvidence ? "Other" : finalCategory),
      severity: finalSeverity,
      confidence: adjustedConfidence,
      finalSeverityScore,
      textImageConsistency: imageAssessment.textImageConsistency,
      manipulationRisk: imageAssessment.manipulationRisk,
      evidenceQuality: imageAssessment.evidenceQuality,
      reliabilityClass,
      invalidEvidence,
      imagePrimary: true,
      aiSource: "gemini-vision",
      rationale: invalidEvidence
        ? "Image does not sufficiently support the reported civic issue."
        : imageAssessment.rationaleShort || "Image-first assessment completed.",
    };
  } catch (_error) {
    return buildImageFailureSuggestion(title, description);
  }
}
