import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildDeckTimeframeWhere,
  DECK_TIMEFRAMES,
  DEFAULT_DECK_TIMEFRAME,
  getDeckTimeframeCutoff,
  getDeckTimeframeLabel,
  normalizeDeckTimeframe,
} from "./timeframe";

const NOW = new Date("2026-06-15T12:00:00.000Z");

describe("deck timeframe", () => {
  it("defaults to the last 30 days", () => {
    assert.equal(
      DEFAULT_DECK_TIMEFRAME,
      "30d"
    );

    assert.equal(
      normalizeDeckTimeframe(undefined),
      "30d"
    );

    assert.equal(
      normalizeDeckTimeframe(""),
      "30d"
    );

    assert.equal(
      normalizeDeckTimeframe("unknown"),
      "30d"
    );
  });

  it("accepts the supported timeframe values", () => {
    for (const value of DECK_TIMEFRAMES) {
      assert.equal(
        normalizeDeckTimeframe(value),
        value
      );
    }

    assert.equal(
      normalizeDeckTimeframe(" ALL "),
      "all"
    );
  });

  it("computes cutoffs for 30 and 90 days", () => {
    const day = 24 * 60 * 60 * 1000;

    assert.equal(
      getDeckTimeframeCutoff(
        "30d",
        NOW
      )?.getTime(),
      NOW.getTime() - 30 * day
    );

    assert.equal(
      getDeckTimeframeCutoff(
        "90d",
        NOW
      )?.getTime(),
      NOW.getTime() - 90 * day
    );

    assert.equal(
      getDeckTimeframeCutoff("all", NOW),
      null
    );
  });

  it("builds a createdAt filter only for bounded timeframes", () => {
    const where30 = buildDeckTimeframeWhere(
      "30d",
      NOW
    );

    assert.ok(where30.createdAt);

    assert.deepEqual(
      buildDeckTimeframeWhere("all", NOW),
      {}
    );
  });

  it("returns readable labels", () => {
    assert.equal(
      getDeckTimeframeLabel("30d"),
      "Last 30 Days"
    );

    assert.equal(
      getDeckTimeframeLabel("90d"),
      "Last 90 Days"
    );

    assert.equal(
      getDeckTimeframeLabel("all"),
      "All Time"
    );
  });
});
