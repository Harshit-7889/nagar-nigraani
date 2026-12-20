import { Statuses } from "./enums.js";

function normalizeWorkflowStatus(status) {
  return String(status || "Open").trim().toLowerCase();
}

export function mapBackendStatusToLegacy(status, citizenRating) {
  const normalized = normalizeWorkflowStatus(status);

  if (normalized === "rejected") return Statuses.rejected;
  if (normalized === "closed") return Statuses.solved;
  if (normalized === "resolved") return citizenRating ? Statuses.solved : Statuses.pending_rating;
  return Statuses.inProgress;
}

