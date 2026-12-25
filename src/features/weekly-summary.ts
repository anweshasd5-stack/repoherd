import type { PlannedAction } from "../actions.js";
import type { Config } from "../config.js";
import type { Reader } from "../github.js";

const MARKER_PREFIX = "<!-- repoherd:weekly-summary:";
const MAX_ITEMS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WeeklySummaryInput {
  now: Date;
  botLogin: string;
  prsWaitingForReview: number[]; // oldest first
  prsWaitingForAuthor: number[]; // shared with #48 when ready
  claimedIssuesWithoutPr: number[];
  openBotIssues: Array<{ number: number; author: string; title: string; body: string }>;
}

function formatMarker(date: Date): string {
  return `${MARKER_PREFIX} ${date.toISOString().slice(0, 10)} -->`;
}

function parseMarkerDate(body: string): Date | null {
  const match = body.match(/<!--\s*repoherd:weekly-summary:\s*(\d{4}-\d{2}-\d{2})\s*-->/);
  if (!match) return null;
  const parsed = new Date(`${match[1]}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatListSection(heading: string, items: number[]): string[] {
  if (items.length === 0) return [`## ${heading}`, "- None"];
  const visible = items.slice(0, MAX_ITEMS).map((n) => `- #${n}`);
  const extra = items.length - MAX_ITEMS;
  if (extra > 0) visible.push(`and ${extra} more`);
  return [`## ${heading}`, ...visible];
}

export function buildWeeklySummaryBody(input: WeeklySummaryInput): string {
  const lines = [
    "# Weekly summary",
    "",
    ...formatListSection("PRs waiting for review", input.prsWaitingForReview),
    "",
    ...formatListSection("PRs waiting for their author", input.prsWaitingForAuthor),
    "",
    ...formatListSection("Claimed issues without a PR", input.claimedIssuesWithoutPr),
    "",
    formatMarker(input.now),
  ];
  return lines.join("\n");
}

export async function planWeeklySummary(
  config: Config,
  _reader: Reader,
  input: WeeklySummaryInput,
): Promise<PlannedAction[]> {
  if (!config.weekly_summary.enabled) return [];

  const botLower = input.botLogin.toLowerCase();
  const existing = input.openBotIssues.find(
    (issue) => issue.author.toLowerCase() === botLower && parseMarkerDate(issue.body) !== null,
  );

  if (existing) {
    const lastDate = parseMarkerDate(existing.body);
    if (lastDate && input.now.getTime() - lastDate.getTime() < 7 * DAY_MS) {
      return [];
    }
    return [
      {
        type: "editIssue",
        issue: existing.number,
        title: "Weekly summary",
        body: buildWeeklySummaryBody(input),
      },
    ];
  }

  return [
    {
      type: "createIssue",
      title: "Weekly summary",
      body: buildWeeklySummaryBody(input),
    },
  ];
}
