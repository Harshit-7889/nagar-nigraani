import { services as backendServices } from "@nagar/runtime/config/services.js";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const backend = fileURLToPath(new URL("../server/", import.meta.url));

export function startProject(frontendArgs = []) {
  const services = [
    ...Object.keys(backendServices).map(name => ({
      name, cwd: backend, args: ["../services/" + name + "/src/main.js"],
    })),
    { name: "API gateway", cwd: backend, args: ["src/gateway.js"] },
    {
      name: "Frontend",
      cwd: fileURLToPath(new URL("../apps/web/", import.meta.url)),
      args: [root + "node_modules/vite/bin/vite.js", "--strictPort", ...frontendArgs],
    },
  ];
  const children = [];
  let stopping = false;

  function stop(exitCode = 0) {
    if (stopping) return;
    stopping = true;
    process.exitCode = exitCode;
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    }
  }

  for (const { name, cwd, args } of services) {
    console.log(`Starting ${name}`);
    const optional = name === "ai" || name === "notifications";
    const stdio = optional ? ["inherit", "inherit", "inherit", "ipc"] : "inherit";
    const child = spawn(process.execPath, args, { cwd, stdio });
    let ready = false;
    if (optional) child.once("message", message => { ready = message === "ready"; });
    children.push(child);
    child.once("error", (error) => {
      if (stopping) return;
      console.error(`${name} failed to start: ${error.message}`);
      stop(1);
    });
    child.once("exit", (code, signal) => {
      if (stopping) return;
      if (ready) {
        console.error(name + " stopped. Other services will continue running.");
        return;
      }
      console.error(`${name} exited unexpectedly (${code ?? signal}). Stopping the project.`);
      stop(code || 1);
    });
  }
  return stop;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stop = startProject(process.argv.slice(2));
  process.once("SIGINT", () => stop(130));
  process.once("SIGTERM", () => stop(143));
}
