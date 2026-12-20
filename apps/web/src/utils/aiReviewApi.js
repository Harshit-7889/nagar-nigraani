import { apiClient } from "./apiClient";

export const fetchAIReviewQueue = async ({ page = 0 } = {}) => {
  const response = await apiClient.get("/ai/review-queue", {
    params: { page },
  });
  return {
    entries: response?.data?.entries || [],
    pendingCount: response?.data?.pendingCount || 0,
  };
};

export const reviewAIAssessment = async ({ id, ...review }) => {
  const response = await apiClient.patch(`/ai/review-queue/${id}/review`, {
    ...review,
  });
  return response?.data?.complaint || null;
};
