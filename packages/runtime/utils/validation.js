import { ApiError } from "./apiError.js";

export function requireInput(condition, message) {
  if (!condition) throw new ApiError(400, message);
}

export function field(value, name, max) {
  requireInput(typeof value === "string" && value.trim() && value.trim().length <= max,
    `${name} must contain 1 to ${max} characters`);
  return value.trim();
}

export function credentials(body, registering = false) {
  const email = field(body.email, "Email", 254).toLowerCase();
  requireInput(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email");
  const { password } = body;
  requireInput(typeof password === "string" && password.trim(), "Password is required");
  if (registering) {
    requireInput(password.length >= 8 && Buffer.byteLength(password) <= 72,
      "Use at least 8 characters and at most 72 bytes for the password");
  }
  return { email, password };
}

export function mediaUrl(value) {
  const url = field(value, "Image URL", 2048);
  requireInput(URL.canParse(url) && new URL(url).protocol === "https:", "Use an HTTPS image URL");
  return url;
}
