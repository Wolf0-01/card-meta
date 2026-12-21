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

describe("selectRepresentatives y cartas anunciadas", () => {
  it("importa una carta anunciada sin rareza como no lanzada", () => {
    const [representative] =
      selectRepresentatives([
        {
          _id: "announced-1",
          name: "Indigo-Eyes Silver Dragon",
          konamiID: "16699558",
          type: "Monster",
          monsterType: ["Xyz", "Effect"],
          obtain: [],
          alternateArt: false,
        },
      ]);

    assert.equal(
      representative?.name,
      "Indigo-Eyes Silver Dragon"
    );
    assert.equal(representative?.isReleased, false);
    assert.equal(representative?.rarity, null);
  });

  it("prefiere la fila lanzada sobre una fila base anunciada", () => {
    const [representative] =
      selectRepresentatives([
        {
          _id: "announced-base",
          name: "Sky Striker Ace = Zero",
          konamiID: "76072561",
          type: "Monster",
          monsterType: ["Link", "Effect"],
          description: "Announced row",
          obtain: [],
          alternateArt: false,
        },
        {
          _id: "released-row",
          name: "Sky Striker Ace = Zero",
          konamiID: "76072561",
          type: "Monster",
          monsterType: ["Link", "Effect"],
          description: "Released row",
          rarity: "UR",
          obtain: [],
          release: "2025-11-07T08:01:00.000Z",
          alternateArt: false,
        },
      ]);

    assert.equal(representative?.dlmId, "released-row");
    assert.equal(representative?.isReleased, true);
    assert.equal(representative?.rarity, "UR");
    assert.equal(
      representative?.releasedAt?.toISOString(),
      "2025-11-07T08:01:00.000Z"
    );
  });

  it("propaga la rareza de una variante lanzada si falta en la representativa", () => {
    const [representative] =
      selectRepresentatives([
        {
          _id: "released-base",
          name: "Dragon Master Magia",
          konamiID: "12381100",
          type: "Monster",
          monsterType: ["Fusion", "Effect"],
          release: "2025-01-01T00:00:00.000Z",
          obtain: [],
          alternateArt: false,
        },
        {
          _id: "released-alt",
          name: "Dragon Master Magia",
          konamiID: "12381100",
          type: "Monster",
          monsterType: ["Fusion", "Effect"],
          rarity: "UR",
          alternateArt: true,
        },
      ]);

    assert.equal(representative?.dlmId, "released-base");
    assert.equal(representative?.isReleased, true);
    assert.equal(representative?.rarity, "UR");
  });

  it("trata las filas Rush como lanzadas aunque no traigan rareza", () => {
    const [representative] =
      selectRepresentatives([
        {
          _id: "rush-1",
          name: "Dragon Master Magia",
          konamiID: "12381100",
          type: "Monster",
          monsterType: ["Fusion", "Effect"],
          rush: true,
          obtain: [],
          alternateArt: false,
        },
      ]);

    assert.equal(representative?.isReleased, true);
    assert.equal(representative?.rarity, null);
  });
});
