// One-time setup for the Managed Agent behind space chats. Creates the agent
// and its environment on the first run and saves their ids to .env; later runs
// update the agent in place, which gives new sessions a new agent version.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";

const agentConfig = {
  name: "Spaces assistant",
  model: "claude-haiku-5-5",
  system:
    "You are the assistant for a Space: a physical place such as a workshop or a home, with cameras and sensors connected to it. Answer the owner's questions about their space briefly and plainly. Each session starts with a system message describing the space; rely on it, and say so when you don't know something.",
};

const client = new Anthropic();
const saved: Array<string> = [];

let environmentId = process.env.SPACES_ENVIRONMENT_ID;
if (!environmentId) {
  // The agent has no tools, so its container needs no network access.
  const environment = await client.beta.environments.create({
    name: "spaces-assistant",
    config: { type: "cloud", networking: { type: "limited" } },
  });
  environmentId = environment.id;
  saved.push(`SPACES_ENVIRONMENT_ID=${environmentId}`);
}

const agentId = process.env.SPACES_AGENT_ID;
if (agentId) {
  const agent = await client.beta.agents.update(agentId, agentConfig);
  process.stdout.write(
    `Updated agent ${agent.id} (version ${agent.version})\n`,
  );
} else {
  const agent = await client.beta.agents.create(agentConfig);
  saved.push(`SPACES_AGENT_ID=${agent.id}`);
  process.stdout.write(
    `Created agent ${agent.id} (version ${agent.version})\n`,
  );
}

if (saved.length > 0) {
  const existing = existsSync(".env") ? readFileSync(".env", "utf8") : "";
  const separator = existing && !existing.endsWith("\n") ? "\n" : "";
  appendFileSync(".env", `${separator}${saved.join("\n")}\n`);
  process.stdout.write(`Saved to .env: ${saved.join(", ")}\n`);
}
