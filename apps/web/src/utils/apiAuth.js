import { apiClient, setAuthToken } from "./apiClient";
import { setAuthenticatedUser } from "./authSession";

export async function registerCitizen(payload) {
  const response = await apiClient.post("/auth/register", payload);
  if (response.data.token) {
    setAuthToken(response.data.token);
  }
  setAuthenticatedUser(response.data.user);
  return response.data;
}

export async function loginUser(payload, official = false) {
  const response = await apiClient.post("/auth/login", payload);
  if (official !== (response.data.user.role === "official")) {
    throw new Error(official ? "Please use citizen login." : "Please use official login.");
  }
  if (response.data.token) {
    setAuthToken(response.data.token);
  }
  setAuthenticatedUser(response.data.user);
  return response.data;
}
