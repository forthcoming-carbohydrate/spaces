// Runs the Hono API (port 3000) and the Vite dev server (port 5173) together.
import process from "node:process";

const procs = [
  Bun.spawn(["bun", "run", "dev:server"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
  Bun.spawn(["bun", "run", "dev:client"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
];

const stop = () => {
  for (const p of procs) {
    p.kill();
  }
  process.exit();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

await Promise.race(procs.map((p) => p.exited));
stop();
