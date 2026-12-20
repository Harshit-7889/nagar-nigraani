import { COMPLAINT_TAXONOMY } from "@nagar/contracts/taxonomy";

const categories = COMPLAINT_TAXONOMY.map(item => item.category);
const score = { type: "NUMBER", minimum: 0, maximum: 100 };
const rationaleShort = { type: "STRING" };
const category = { type: "STRING", enum: categories };
const schemas = {
  vision: {
    issueDetected: { type: "BOOLEAN" }, categoryFromImage: category,
    severityFromImage: score, textImageConsistency: score, evidenceQuality: score,
    manipulationRisk: score, rationaleShort,
  },
  text: {
    category, severity: { type: "STRING", enum: ["Low", "Medium", "High", "Critical"] },
    confidence: { type: "NUMBER", minimum: 0, maximum: 1 }, rationaleShort,
  },
};

export function responseSchema(kind) {
  const properties = schemas[kind];
  return { type: "OBJECT", properties, required: Object.keys(properties) };
}

export function parseAssessment(raw, kind) {
  const result = JSON.parse(raw);
  const { properties, required } = responseSchema(kind);
  if (!result || Object.keys(result).length !== required.length) throw new Error("Unexpected fields");
  for (const key of required) {
    const value = result[key];
    const rule = properties[key];
    if (typeof value !== rule.type.toLowerCase() ||
        (rule.enum && !rule.enum.includes(value)) ||
        (rule.type === "NUMBER" && (!Number.isFinite(value) || value < rule.minimum || value > rule.maximum)) ||
        (key === "rationaleShort" && (!value.trim() || value.length > 180))) {
      throw new Error("Invalid assessment field: " + key);
    }
  }
  return result;
}
