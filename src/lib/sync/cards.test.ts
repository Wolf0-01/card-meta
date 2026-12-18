import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { selectRepresentatives } from "./cards";

function baseRow(
  name: string,
  konamiID: string
) {
  return {
    _id: `base-${konamiID}`,
    name,
    konamiID,
    type: "Monster",
    monsterType: ["Effect"],
    rarity: "UR",
    description: "Base row",
    release: "2018-12-31T00:00:00.000Z",
    alternateArt: false,
  };
}

function alternateArtRow(
  name: string,
  konamiID: string,
  banStatus: string
) {
  return {
    _id: `alt-${konamiID}`,
    name,
    konamiID,
    type: "Monster",
    monsterType: ["Effect"],
    alternateArt: true,
    banStatus,
  };
}

describe("selectRepresentatives y banlistStatus", () => {
  it("propaga banStatus de una variante alternateArt a la fila base", () => {
    const cases: {
      name: string;
      konamiID: string;
    }[] = [
      {
        name: "Exodia the Forbidden One",
        konamiID: "33396948",
      },
      {
        name: "Foolish Burial",
        konamiID: "81439174",
      },
      {
        name: "Harpie's Feather Duster",
        konamiID: "18144507",
      },
      {
        name: "One for One",
        konamiID: "2295440",
      },
    ];

    for (const card of cases) {
      const representatives =
        selectRepresentatives([
          baseRow(card.name, card.konamiID),
          alternateArtRow(
            card.name,
            card.konamiID,
            "Limited 1"
          ),
        ]);

      assert.equal(representatives.length, 1);
      assert.equal(
        representatives[0]?.name,
        card.name
      );
      assert.equal(
        representatives[0]?.alternateArt,
        false
      );
      assert.equal(
        representatives[0]?.banlistStatus,
        "limited1",
        `${card.name} debe conservar Limited 1`
      );
    }
  });

  it("respeta el banStatus de la fila base si ya existe", () => {
    const [representative] =
      selectRepresentatives([
        {
          ...baseRow("Pot of Greed", "55144522"),
          banStatus: "Forbidden",
        },
        alternateArtRow(
          "Pot of Greed",
          "55144522",
          "Limited 1"
        ),
      ]);

    assert.equal(
      representative?.banlistStatus,
      "forbidden"
    );
  });

  it("mantiene null si ninguna variante trae banStatus", () => {
    const [representative] =
      selectRepresentatives([
        baseRow("Miracle Fusion", "45906428"),
        alternateArtRow(
          "Miracle Fusion",
          "45906428",
          ""
        ),
      ]);

    assert.equal(
      representative?.name,
      "Miracle Fusion"
    );
    assert.equal(
      representative?.banlistStatus,
      null
    );
  });
});
