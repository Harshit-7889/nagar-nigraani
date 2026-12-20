// Keep operational logs independent of Express so workers can use the same format.
function log(level, message, ...details) {
  const line = JSON.stringify({ timestamp: new Date().toISOString(), level, message, details });
  if (level === "error") console.error(line);
  else console.log(line);
}

export const logger = {
  info: (message, ...details) => log("info", message, ...details),
  error: (message, ...details) => log("error", message, ...details),
};
