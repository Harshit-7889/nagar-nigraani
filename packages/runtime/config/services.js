// Internal listeners bind to loopback by default. An explicit URL supports a remote gateway target.
export const services = {
  auth: { port: 5101, paths: ["/api/auth", "/api/users"] },
  complaints: { port: 5102, paths: ["/api/complaints", "/api/ai/review-queue"] },
  ai: { port: 5103, paths: ["/api/ai/classify-complaint"] },
  notifications: { port: 5104, paths: ["/api/notifications"] },
};

export function servicePort(name) {
  const port = Number(process.env[name.toUpperCase() + "_PORT"] || services[name].port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid port for " + name);
  return port;
}

export function serviceUrl(name) {
  return process.env[name.toUpperCase() + "_URL"] || "http://127.0.0.1:" + servicePort(name);
}
