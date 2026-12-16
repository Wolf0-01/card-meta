import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatStandingRank,
  formatTournamentRank,
  getRankOrder,
  getTournamentRankingMode,
  isGlobalRankingTournament,
} from "./rankings";

describe("formatStandingRank (Standard Top Cut)", () => {
  it("formats podium places", () => {
    assert.equal(formatStandingRank(1), "1st Place");
    assert.equal(formatStandingRank(2), "2nd Place");
  });

  it("groups 3rd/4th as Top 4 and 5th-8th as Top 8", () => {
    assert.equal(formatStandingRank(3), "Top 4");
    assert.equal(formatStandingRank(4), "Top 4");

    for (const rank of [5, 6, 7, 8]) {
      assert.equal(
        formatStandingRank(rank),
        "Top 8"
      );
    }
  });

  it("groups Top 16 and Top 32", () => {
    for (const rank of [9, 12, 16]) {
      assert.equal(
        formatStandingRank(rank),
        "Top 16"
      );
    }

    for (const rank of [17, 24, 32]) {
      assert.equal(
        formatStandingRank(rank),
        "Top 32"
      );
    }
  });
});

describe("formatStandingRank (Global Rank)", () => {
  it("shows exact global positions without grouping", () => {
    assert.equal(
      formatStandingRank(1, "global"),
      "Global Rank: 1"
    );
    assert.equal(
      formatStandingRank(2, "global"),
      "Global Rank: 2"
    );
    assert.equal(
      formatStandingRank(3, "global"),
      "Global Rank: 3"
    );
    assert.equal(
      formatStandingRank(8, "global"),
      "Global Rank: 8"
    );
  });

  it("accepts options object", () => {
    assert.equal(
      formatTournamentRank(5, {
        rankingMode: "global",
      }),
      "Global Rank: 5"
    );
  });
});

describe("explicit rank text", () => {
  it("respects explicit labels in both modes", () => {
    assert.equal(
      formatStandingRank("Top 8"),
      "Top 8"
    );
    assert.equal(
      formatStandingRank(
        "Global Rank: 1",
        "standard"
      ),
      "Global Rank: 1"
    );
  });

  it("formats numeric strings", () => {
    assert.equal(formatStandingRank("5"), "Top 8");
    assert.equal(
      formatStandingRank("5", "global"),
      "Global Rank: 5"
    );
  });
});

describe("global ranking tournament detection", () => {
  it("detects KC Cup, KC Grand, Goha Rush Festival and GR Festival", () => {
    assert.equal(
      isGlobalRankingTournament({
        name: "KC Cup Nov 2026",
      }),
      true
    );
    assert.equal(
      isGlobalRankingTournament({
        name: "KC Grand Championship",
      }),
      true
    );
    assert.equal(
      isGlobalRankingTournament({
        name: "Goha Rush Festival",
      }),
      true
    );
    assert.equal(
      isGlobalRankingTournament({
        format: "GR Festival",
      }),
      true
    );
  });

  it("supports explicit rankingMode selection", () => {
    assert.equal(
      isGlobalRankingTournament({
        name: "Community Clash",
        rankingMode: "global",
      }),
      true
    );
    assert.equal(
      getTournamentRankingMode({
        name: "Community Clash",
      }),
      "standard"
    );
  });

  it("detects explicit Global Rank labels in standings", () => {
    assert.equal(
      isGlobalRankingTournament({
        name: "Community Clash",
        standings: [
          { rank: "Global Rank: 1", player: "A" },
        ],
      }),
      true
    );
  });
});

describe("getRankOrder", () => {
  it("orders numeric and explicit labels", () => {
    assert.equal(getRankOrder("Global Rank: 3"), 3);
    assert.equal(getRankOrder("Top 8"), 8);
    assert.equal(getRankOrder(4), 4);
  });
});
