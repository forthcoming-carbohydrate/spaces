import { tz } from "@date-fns/tz";
import { format, formatDistanceToNowStrict } from "date-fns";

export function timeAgo(timestamp: number) {
  if (Math.abs(Date.now() - timestamp) < 60_000) {
    return "just now";
  }
  return formatDistanceToNowStrict(timestamp, { addSuffix: true });
}

export const fullTime = (timestamp: number) =>
  format(timestamp, "EEE d MMM yyyy, h:mm:ss a");

// The server doesn't know the owner's time zone, so the agent gets UTC
// labelled as such, plus how long ago, which needs no zone.
export const agentTime = (timestamp: number) =>
  `${format(timestamp, "EEE d MMM yyyy, HH:mm:ss 'UTC'", { in: tz("UTC") })} (${timeAgo(timestamp)})`;
