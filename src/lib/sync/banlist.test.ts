import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addBanlistRow,
  resolveBanlistStatus,
  type BanlistIndex,
} from "./banlist";

function createEmptyIndex(): BanlistIndex {
  return {
    speedByKonamiId: new Map(),

    speedByName: new Map(),

    rushByKonamiId: new Map(),

    rushByName: new Map(),
  };
}

function buildCurrentBanlistIndex(): BanlistIndex {
  const index = createEmptyIndex();

  /*
   * Entradas Rush que colisionan por nombre con cartas Speed.
   * La API de DLM las devuelve mezcladas en ?banStatus=...
   */
  const rushEntries: {
    name: string;
    konamiID: string;
    status: "limited1" | "limited2" | "limited3";
  }[] = [
    {
      name: "Burst Stream of Destruction",
      konamiID: "160421028",
      status: "limited1",
    },
    {
      name: "Call of the Earthbound",
      konamiID: "160001047",
      status: "limited2",
    },
    {
      name: "Card Trooper",
      konamiID: "",
      status: "limited1",
    },
    {
      name: "Compulsory Evacuation Device",
      konamiID: "",
      status: "limited1",
    },
    {
      name: "Harpie Lady Sisters",
      konamiID: "160208002",
      status: "limited3",
    },
    {
      name: "Miracle Fusion",
      konamiID: "",
      status: "limited1",
    },
    {
      name: "Negate Attack",
      konamiID: "",
      status: "limited1",
    },
    {
      name: "Pot of Greed",
      konamiID: "160411003",
      status: "limited1",
    },
    {
      name: "Thousand Knives",
      konamiID: "160002040",
      status: "limited2",
    },
  ];

  for (const entry of rushEntries) {
    addBanlistRow(
      index,
      {
        name: entry.name,
        konamiID: entry.konamiID,
        rush: true,
      },
      entry.status
    );
  }

  /*
   * Filas Speed que la fichas alternateArt del catálogo sí
   * traen como limitadas.
   */
  const speedEntries: {
    name: string;
    konamiID: string;
    status: "limited1";
  }[] = [
    {
      name: "Exodia the Forbidden One",
      konamiID: "33396948",
      status: "limited1",
    },
    {
      name: "Foolish Burial",
      konamiID: "81439174",
      status: "limited1",
    },
    {
      name: "Harpie's Feather Duster",
      konamiID: "18144507",
      status: "limited1",
    },
    {
      name: "One for One",
      konamiID: "2295440",
      status: "limited1",
    },
  ];

  for (const entry of speedEntries) {
    addBanlistRow(
      index,
      {
        name: entry.name,
        konamiID: entry.konamiID,
      },
      entry.status
    );
  }

  return index;
}

describe("banlist por formato", () => {
  it("deja Miracle Fusion Speed ilimitada y Rush Limited 1", () => {
    const index = buildCurrentBanlistIndex();

    assert.equal(
      resolveBanlistStatus(index, {
        format: "speed",
        name: "Miracle Fusion",
        ygoproId: 45906428,
      }),
      null
    );

    assert.equal(
      resolveBanlistStatus(index, {
        format: "rush",
        name: "Miracle Fusion",
        ygoproId: null,
      }),
      "limited1"
    );
  });

  it("no aplica entradas Rush a cartas Speed con el mismo nombre", () => {
    const index = buildCurrentBanlistIndex();

    const collisions: {
      name: string;
      ygoproId: number;
      rush: "limited1" | "limited2" | "limited3";
    }[] = [
      {
        name: "Burst Stream of Destruction",
        ygoproId: 17655904,
        rush: "limited1",
      },
      {
        name: "Call of the Earthbound",
        ygoproId: 65743242,
        rush: "limited2",
      },
      {
        name: "Card Trooper",
        ygoproId: 85087012,
        rush: "limited1",
      },
      {
        name: "Compulsory Evacuation Device",
        ygoproId: 94192409,
        rush: "limited1",
      },
      {
        name: "Harpie Lady Sisters",
        ygoproId: 12206212,
        rush: "limited3",
      },
      {
        name: "Miracle Fusion",
        ygoproId: 45906428,
        rush: "limited1",
      },
      {
        name: "Negate Attack",
        ygoproId: 14315573,
        rush: "limited1",
      },
      {
        name: "Pot of Greed",
        ygoproId: 55144522,
        rush: "limited1",
      },
      {
        name: "Thousand Knives",
        ygoproId: 63391643,
        rush: "limited2",
      },
    ];

    for (const card of collisions) {
      assert.equal(
        resolveBanlistStatus(index, {
          format: "speed",
          name: card.name,
          ygoproId: card.ygoproId,
        }),
        null,
        `${card.name} Speed no debe heredar la banlist Rush`
      );

      assert.equal(
        resolveBanlistStatus(index, {
          format: "rush",
          name: card.name,
          ygoproId: null,
        }),
        card.rush,
        `${card.name} Rush debe conservar su limitación`
      );
    }
  });

  it("resuelve como Limited 1 las cuatro cartas Speed faltantes", () => {
    const index = buildCurrentBanlistIndex();

    const missingSpeed: {
      name: string;
      ygoproId: number;
    }[] = [
      {
        name: "Exodia the Forbidden One",
        ygoproId: 33396948,
      },
      {
        name: "Foolish Burial",
        ygoproId: 81439174,
      },
      {
        name: "Harpie's Feather Duster",
        ygoproId: 18144507,
      },
      {
        name: "One for One",
        ygoproId: 2295440,
      },
    ];

    for (const card of missingSpeed) {
      assert.equal(
        resolveBanlistStatus(index, {
          format: "speed",
          name: card.name,
          ygoproId: card.ygoproId,
        }),
        "limited1"
      );
    }
  });
});
