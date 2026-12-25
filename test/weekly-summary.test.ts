import { describe, expect, it } from "vitest";
import type { Config } from "../src/config.js";
import { buildWeeklySummaryBody, planWeeklySummary, type WeeklySummaryInput } from "../src/features/weekly-summary.js";
import type { Reader } from "../src/github.js";

const enabledConfig = {
  weekly_summary: { enabled: true },
} as unknown as Config;

const disabledConfig = {
  weekly_summary: { enabled: false },
} as unknown as Config;

const reader = {} as Reader;

function makeInput(overrides: Partial<WeeklySummaryInput> = {}): WeeklySummaryInput {
  return {
    now: new Date("2026-12-25T00:00:00Z"),
    botLogin: "repoherd[bot]",
    prsWaitingForReview: [12, 18],
    prsWaitingForAuthor: [21],
    claimedIssuesWithoutPr: [7],
    openBotIssues: [],
    ...overrides,
  };
}

describe("weekly-summary", () => {
  it("returns no actions when disabled", async () => {
    const actions = await planWeeklySummary(disabledConfig, reader, makeInput());
    expect(actions).toEqual([]);
  });

  it("formats normal week lists without @mentions and handles empty lists", () => {
    const body = buildWeeklySummaryBody(makeInput({ prsWaitingForAuthor: [] }));
    expect(body).toContain("## PRs waiting for review\n- #12\n- #18");
    expect(body).toContain("## PRs waiting for their author\n- None");
    expect(body).toContain("## Claimed issues without a PR\n- #7");
    expect(body).not.toMatch(/@[a-zA-Z0-9_-]+/);
  });

  it("truncates sections after 20 items with 'and N more'", () => {
    const prs = Array.from({ length: 35 }, (_, i) => i + 1);
    const body = buildWeeklySummaryBody(
      makeInput({
        prsWaitingForReview: prs,
        prsWaitingForAuthor: [],
      }),
    );
    expect(body).toContain("- #20");
    expect(body).not.toContain("- #21");
    expect(body).toContain("and 15 more");
  });

  it("creates a new issue on first run", async () => {
    const actions = await planWeeklySummary(enabledConfig, reader, makeInput());
    expect(actions).toHaveLength(1);
    expect(actions[0]?.type).toBe("createIssue");
  });

  it("skips when the last update in an open bot issue is less than 7 days old", async () => {
    const actions = await planWeeklySummary(
      enabledConfig,
      reader,
      makeInput({
        openBotIssues: [
          {
            number: 50,
            author: "repoherd[bot]",
            title: "Weekly summary",
            body: "<!-- repoherd:weekly-summary: 2026-12-20 -->",
          },
        ],
      }),
    );
    expect(actions).toEqual([]);
  });

  it("edits the existing open bot issue when at least 7 days have passed", async () => {
    const actions = await planWeeklySummary(
      enabledConfig,
      reader,
      makeInput({
        openBotIssues: [
          {
            number: 50,
            author: "repoherd[bot]",
            title: "Weekly summary",
            body: "<!-- repoherd:weekly-summary: 2026-12-10 -->",
          },
        ],
      }),
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]?.type).toBe("editIssue");
  });

  it("ignores markers in non-bot issues and creates a new issue", async () => {
    const actions = await planWeeklySummary(
      enabledConfig,
      reader,
      makeInput({
        openBotIssues: [
          {
            number: 99,
            author: "random-user",
            title: "Fake",
            body: "<!-- repoherd:weekly-summary: 2026-12-24 -->",
          },
        ],
      }),
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]?.type).toBe("createIssue");
  });
});
