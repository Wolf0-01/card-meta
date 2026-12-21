import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { CardPreviewData } from "@/types/CardPreviewData";
import type { DeckZone } from "@/types/deck";
import type { DraftCard } from "@/types/deck-draft";

import {
  getBanlistMaxCopies,
  normalizeBanlistStatus,
  type BanlistStatus,
} from "@/lib/banlist";

import {
  addDraftCard,
  getDraftAddIssue,
  validateDraft,
} from "./draft";
import { DeckError } from "./errors";
import {
  sortDeckCards,
  type SortDeckCardsOptions,
} from "./rarityOrder";
import { suggestArchetypeName } from "./archetypeSuggestion";
import { DECK_RULES } from "./rules";
import {
  deckZoneSchema,
  validateDeckCards,
  type NormalizedDeckCard,
} from "./validation";

function draftCards(
  zone: DeckZone,
  count: number,
  startId = 1
): DraftCard[] {
  return Array.from({ length: count }, (_, index) => ({
    id: startId + index,
    quantity: 1,
    zone,
    card: {
      id: startId + index,
    } as unknown as CardPreviewData,
  }));
}

function normalizedCards(
  zone: DeckZone,
  count: number,
  startId = 1
): NormalizedDeckCard[] {
  return Array.from({ length: count }, (_, index) => ({
    cardId: startId + index,
    quantity: 1,
    zone,
  }));
}

function expectDeckError(
  action: () => void,
  expectedText: string
) {
  assert.throws(action, (error) => {
    if (!(error instanceof DeckError)) {
      return false;
    }

    return error.issues.some((issue) =>
      issue.message.includes(expectedText)
    );
  });
}

function previewCard(
  id: number,
  banlistStatus?: BanlistStatus | null
): CardPreviewData {
  return {
    id,
    name: `Card ${id}`,
    banlistStatus,
  } as unknown as CardPreviewData;
}

describe("DECK_RULES (Duel Links)", () => {
  it("usa los límites de Duel Links", () => {
    assert.deepEqual(DECK_RULES, {
      mainMin: 20,
      mainMax: 30,
      extraMax: 9,
      maxCopies: 3,
    });
  });

  it("no acepta la zona side (retirada de Duel Links)", () => {
    assert.equal(
      deckZoneSchema.safeParse("side")
        .success,
      false
    );

    assert.equal(
      deckZoneSchema.safeParse("main")
        .success,
      true
    );
  });
});

describe("banlist (Duel Links)", () => {
  it("normaliza los estados que devuelve la API de DLM", () => {
    assert.equal(
      normalizeBanlistStatus("Forbidden"),
      "forbidden"
    );

    assert.equal(
      normalizeBanlistStatus("Limited 1"),
      "limited1"
    );

    assert.equal(
      normalizeBanlistStatus("Limited 2"),
      "limited2"
    );

    assert.equal(
      normalizeBanlistStatus("Limited 3"),
      "limited3"
    );

    assert.equal(
      normalizeBanlistStatus(null),
      null
    );
  });

  it("traduce el estado a un máximo de copias", () => {
    assert.equal(getBanlistMaxCopies(null), 3);
    assert.equal(getBanlistMaxCopies("forbidden"), 0);
    assert.equal(getBanlistMaxCopies("limited1"), 1);
    assert.equal(getBanlistMaxCopies("limited2"), 2);
    assert.equal(getBanlistMaxCopies("limited3"), 3);
  });
});

describe("validateDraft", () => {
  it("permite guardar un borrador con 19 cartas pero no publicarlo", () => {
    const result = validateDraft(
      draftCards("main", 19)
    );

    assert.equal(result.canSave, true);
    assert.equal(result.canPublish, false);
    assert.ok(
      result.publishIssues.some((issue) =>
        issue.message.includes("20")
      )
    );
  });

  it("permite publicar con 20 cartas en el Main Deck", () => {
    const result = validateDraft(
      draftCards("main", 20)
    );

    assert.equal(result.canSave, true);
    assert.equal(result.canPublish, true);
    assert.equal(result.issues.length, 0);
  });

  it("rechaza más de 30 cartas en el Main Deck", () => {
    const result = validateDraft(
      draftCards("main", 31)
    );

    assert.equal(result.canSave, false);
    assert.equal(result.canPublish, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes("30")
      )
    );
  });

  it("acepta 9 cartas en el Extra Deck y rechaza 10", () => {
    assert.equal(
      validateDraft(draftCards("extra", 9))
        .canSave,
      true
    );

    const result = validateDraft(
      draftCards("extra", 10)
    );

    assert.equal(result.canSave, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes("9")
      )
    );
  });

  it("cuenta las copias entre zonas", () => {
    const cards: DraftCard[] = [
      ...draftCards("main", 1, 900).map((card) => ({
        ...card,
        quantity: 3,
      })),
      ...draftCards("extra", 1, 900),
    ];

    const result = validateDraft(cards);

    assert.equal(result.canSave, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes("3")
      )
    );
  });

  it("cuenta las copias por nombre entre artes alternativos", () => {
    const alternate = (
      id: number
    ): CardPreviewData => ({
      ...previewCard(id),

      name: "I:P Masquerena",
    });

    const result = validateDraft([
      {
        id: 1,
        quantity: 3,
        zone: "main",
        card: alternate(1),
      },
      {
        id: 2,
        quantity: 1,
        zone: "main",
        card: alternate(2),
      },
    ]);

    assert.equal(result.canSave, false);

    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes(
          "I:P Masquerena"
        )
      )
    );
  });

  it("rechaza cartas Forbidden y Limited 1 en el borrador", () => {
    const forbidden = validateDraft([
      {
        id: 700,
        quantity: 1,
        zone: "main",
        card: {
          id: 700,
          banlistStatus: "forbidden",
        } as unknown as CardPreviewData,
      },
    ]);

    assert.equal(forbidden.canSave, false);
    assert.ok(
      forbidden.issues.some((issue) =>
        issue.message.includes("Forbidden")
      )
    );

    const limited = validateDraft([
      {
        id: 701,
        quantity: 2,
        zone: "main",
        card: {
          id: 701,
          banlistStatus: "limited1",
        } as unknown as CardPreviewData,
      },
    ]);

    assert.equal(limited.canSave, false);
    assert.ok(
      limited.issues.some((issue) =>
        issue.message.includes("Limited 1")
      )
    );
  });
});

describe("modo No limits", () => {
  it("permite 3 copias de una carta Forbidden y bloquea la cuarta", () => {
    let cards: DraftCard[] = [];

    for (let copy = 0; copy < 3; copy += 1) {
      cards = addDraftCard(
        cards,
        previewCard(9, "forbidden"),
        "main",
        "speed",
        true
      );
    }

    assert.equal(cards.length, 1);
    assert.equal(cards[0]?.quantity, 3);

    const issue = getDraftAddIssue(
      cards,
      previewCard(9, "forbidden"),
      "main",
      "speed",
      true
    );

    assert.ok(issue?.includes("more than 3"));
  });

  it("permite Limited 1 y Limited 2 hasta 3 copias ignorando el cupo de grupo", () => {
    const cards: DraftCard[] = [
      {
        id: 1,
        quantity: 3,
        zone: "main",
        card: previewCard(1, "limited1"),
      },
      {
        id: 2,
        quantity: 3,
        zone: "extra",
        card: previewCard(2, "limited2"),
      },
    ];

    const result = validateDraft(
      cards,
      "speed",
      true
    );

    assert.equal(result.issues.length, 0);
    assert.equal(result.canSave, true);
  });

  it("mantiene los límites de tamaño del mazo", () => {
    const result = validateDraft(
      draftCards("main", 31),
      "speed",
      true
    );

    assert.equal(result.canSave, false);
    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes("30")
      )
    );
  });

  it("el servidor ignora la banlist y conserva el máximo de 3 copias", () => {
    const counts = validateDeckCards(
      [
        {
          cardId: 1,
          quantity: 3,
          zone: "main",
          banlistStatus: "forbidden",
        },
      ],
      false,
      "speed",
      true
    );

    assert.equal(counts.main, 3);

    expectDeckError(
      () =>
        validateDeckCards(
          [
            {
              cardId: 1,
              quantity: 3,
              zone: "main",
              banlistStatus: "forbidden",
            },
          ],
          false,
          "speed",
          false
        ),
      "Forbidden"
    );
  });
});

describe("validateDeckCards", () => {
  it("acepta un mazo público de 20 Main y 9 Extra", () => {
    const cards = [
      ...normalizedCards("main", 20),
      ...normalizedCards("extra", 9, 1000),
    ];

    const counts = validateDeckCards(
      cards,
      true
    );

    assert.deepEqual(counts, {
      main: 20,
      extra: 9,
      total: 29,
    });
  });

  it("permite borradores privados incompletos", () => {
    const counts = validateDeckCards(
      normalizedCards("main", 19),
      false
    );

    assert.equal(counts.main, 19);
  });

  it("exige 20 cartas en el Main para publicar", () => {
    expectDeckError(
      () =>
        validateDeckCards(
          normalizedCards("main", 19),
          true
        ),
      "at least 20"
    );
  });

  it("rechaza 31 cartas en el Main Deck", () => {
    expectDeckError(
      () =>
        validateDeckCards(
          normalizedCards("main", 31),
          false
        ),
      "30"
    );
  });

  it("rechaza 10 cartas en el Extra Deck", () => {
    expectDeckError(
      () =>
        validateDeckCards(
          normalizedCards("extra", 10),
          false
        ),
      "9"
    );
  });

  it("rechaza más de 3 copias entre zonas", () => {
    const cards: NormalizedDeckCard[] = [
      {
        cardId: 900,
        quantity: 3,
        zone: "main",
      },
      {
        cardId: 900,
        quantity: 1,
        zone: "extra",
      },
    ];

    expectDeckError(
      () => validateDeckCards(cards, false),
      "3 copies"
    );
  });

  it("rechaza más de 3 copias del mismo nombre entre artes alternativos", () => {
    const cards: NormalizedDeckCard[] = [
      {
        cardId: 900,
        quantity: 3,
        zone: "main",
        name: "I:P Masquerena",
      },
      {
        cardId: 901,
        quantity: 1,
        zone: "main",
        name: "I:P Masquerena",
      },
    ];

    expectDeckError(
      () => validateDeckCards(cards, false),
      "3 copies"
    );
  });

  it("rechaza una carta Forbidden en el mazo", () => {
    const cards: NormalizedDeckCard[] = [
      ...normalizedCards("main", 19),
      {
        cardId: 500,
        quantity: 1,
        zone: "main",
        banlistStatus: "forbidden",
      },
    ];

    expectDeckError(
      () => validateDeckCards(cards, false),
      "Forbidden"
    );
  });

  it("rechaza 2 copias de una carta Limited 1", () => {
    const cards: NormalizedDeckCard[] = [
      ...normalizedCards("main", 18),
      {
        cardId: 500,
        quantity: 2,
        zone: "main",
        banlistStatus: "limited1",
      },
    ];

    expectDeckError(
      () => validateDeckCards(cards, false),
      "Limited 1"
    );
  });

  it("permite 2 copias de una carta Limited 2", () => {
    const cards: NormalizedDeckCard[] = [
      ...normalizedCards("main", 18),
      {
        cardId: 500,
        quantity: 2,
        zone: "main",
        banlistStatus: "limited2",
      },
    ];

    const counts = validateDeckCards(
      cards,
      false
    );

    assert.equal(counts.main, 20);
  });
});

describe("cartas no lanzadas", () => {
  it("permite guardar un borrador privado con cartas no lanzadas", () => {
    const cards = normalizedCards("main", 20);

    cards[0] = { ...cards[0], isReleased: false };

    const counts = validateDeckCards(cards, false);

    assert.equal(counts.main, 20);
  });

  it("bloquea publicar un mazo con cartas no lanzadas", () => {
    const cards = normalizedCards("main", 20);

    cards[0] = { ...cards[0], isReleased: false };

    expectDeckError(
      () => validateDeckCards(cards, true),
      "not been released"
    );
  });

  it("permite guardar el borrador pero no publicarlo", () => {
    const cards: DraftCard[] = draftCards("main", 20).map(
      (item, index) =>
        index === 0
          ? {
              ...item,
              card: { ...item.card, isReleased: false },
            }
          : item
    );

    const result = validateDraft(cards);

    assert.equal(result.canSave, true);
    assert.equal(result.canPublish, false);
    assert.equal(result.issues.length, 0);
    assert.ok(
      result.publishIssues.some((issue) =>
        issue.message.includes("not been released")
      )
    );
  });
});

describe("banlist compartida por grupo", () => {
  it("suma las copias Limited 1 de Main y Extra", () => {
    const result = validateDraft([
      {
        id: 1,
        quantity: 1,
        zone: "main",
        card: previewCard(1, "limited1"),
      },
      {
        id: 2,
        quantity: 1,
        zone: "extra",
        card: previewCard(2, "limited1"),
      },
    ]);

    assert.equal(result.canSave, false);

    assert.ok(
      result.issues.some((issue) =>
        issue.message.includes(
          "only 1 card total from the Limited 1 list"
        )
      )
    );
  });

  it("permite completar el cupo Limited 2 y bloquea el exceso", () => {
    const allowed = validateDraft([
      {
        id: 1,
        quantity: 1,
        zone: "main",
        card: previewCard(1, "limited2"),
      },
      {
        id: 2,
        quantity: 1,
        zone: "extra",
        card: previewCard(2, "limited2"),
      },
    ]);

    assert.equal(allowed.canSave, true);

    const exceeded = validateDraft([
      {
        id: 1,
        quantity: 1,
        zone: "main",
        card: previewCard(1, "limited2"),
      },
      {
        id: 2,
        quantity: 1,
        zone: "extra",
        card: previewCard(2, "limited2"),
      },
      {
        id: 3,
        quantity: 1,
        zone: "main",
        card: previewCard(3, "limited2"),
      },
    ]);

    assert.equal(exceeded.canSave, false);

    assert.ok(
      exceeded.issues.some((issue) =>
        issue.message.includes(
          "only 2 cards total from the Limited 2 list"
        )
      )
    );
  });

  it("bloquea añadir Limited 1 cuando el cupo compartido está lleno", () => {
    const cards = addDraftCard(
      [],
      previewCard(1, "limited1"),
      "main"
    );

    assert.equal(cards.length, 1);

    const issue = getDraftAddIssue(
      cards,
      previewCard(2, "limited1"),
      "extra"
    );

    assert.ok(
      issue?.includes(
        "only 1 card total from the Limited 1 list"
      )
    );

    assert.deepEqual(
      addDraftCard(
        cards,
        previewCard(2, "limited1"),
        "extra"
      ),
      cards
    );
  });

  it("permite añadir dos Limited 2 distintas y bloquea la tercera", () => {
    const first = addDraftCard(
      [],
      previewCard(1, "limited2"),
      "main"
    );

    const second = addDraftCard(
      first,
      previewCard(2, "limited2"),
      "extra"
    );

    assert.equal(second.length, 2);

    const issue = getDraftAddIssue(
      second,
      previewCard(3, "limited2"),
      "main"
    );

    assert.ok(
      issue?.includes(
        "only 2 cards total from the Limited 2 list"
      )
    );
  });

  it("bloquea añadir una carta Forbidden", () => {
    const issue = getDraftAddIssue(
      [],
      previewCard(9, "forbidden"),
      "main"
    );

    assert.ok(issue?.includes("Forbidden"));

    assert.equal(
      addDraftCard(
        [],
        previewCard(9, "forbidden"),
        "main"
      ).length,
      0
    );
  });

  it("aplica el cupo compartido en el servidor", () => {
    expectDeckError(
      () =>
        validateDeckCards(
          [
            {
              cardId: 1,
              quantity: 1,
              zone: "main",
              banlistStatus: "limited1",
            },
            {
              cardId: 2,
              quantity: 1,
              zone: "extra",
              banlistStatus: "limited1",
            },
          ],
          false
        ),
      "only 1 card total from the Limited 1 list"
    );
  });
});

interface TestSortableCard {
  quantity: number;

  zone: DeckZone;

  card: {
    name: string;

    type: string;

    rarity: string | null;

    race: string | null;

    frameType: string | null;

    level: number | null;

    linkRating: number | null;

    attack?: number | null;

    description?: string | null;

    legend?: boolean | null;

    banlist?: string | null;

    banlistStatus?: string | null;

    format?: string | null;
  };
}

function sortableCard(
  name: string,
  type: string,
  rarity: string | null,
  quantity = 1,
  options: {
    zone?: DeckZone;

    race?: string | null;

    frameType?: string | null;

    level?: number | null;

    linkRating?: number | null;

    attack?: number | null;

    description?: string | null;

    legend?: boolean | null;

    banlist?: string | null;

    banlistStatus?: string | null;

    format?: string | null;
  } = {}
): TestSortableCard {
  return {
    quantity,
    zone: options.zone ?? "main",
    card: {
      name,
      type,
      rarity,
      race: options.race ?? null,
      frameType: options.frameType ?? null,
      level: options.level ?? null,
      linkRating: options.linkRating ?? null,
      attack: options.attack ?? null,
      description: options.description ?? null,
      legend: options.legend ?? null,
      banlist: options.banlist ?? null,
      banlistStatus: options.banlistStatus ?? null,
      format: options.format ?? null,
    },
  };
}

function sortedNames(
  cards: TestSortableCard[],
  options?: SortDeckCardsOptions
): string[] {
  return sortDeckCards(cards, options).map(
    (entry) => entry.card.name
  );
}

describe("sortDeckCards (Duel Links Meta)", () => {
  it("ordena el Main Deck Monsters → Spells → Traps", () => {
    const cards = [
      sortableCard(
        "Trap Normal",
        "Trap Card",
        "UR"
      ),
      sortableCard(
        "Spell Normal",
        "Spell Card",
        "UR"
      ),
      sortableCard(
        "Monster Level 4",
        "Normal Monster",
        "UR"
      ),
      sortableCard(
        "Monster Level 8",
        "Effect Monster",
        "UR"
      ),
    ];

    assert.deepEqual(sortedNames(cards), [
      "Monster Level 8",
      "Monster Level 4",
      "Spell Normal",
      "Trap Normal",
    ]);
  });

  it("ordena monstruos por subtipo Ritual → Effect → Normal", () => {
    const cards = [
      sortableCard(
        "Zeta Normal",
        "Normal Monster",
        "UR"
      ),
      sortableCard(
        "Alpha Effect",
        "Effect Monster",
        "N"
      ),
      sortableCard(
        "Ritual Monster",
        "Ritual Monster",
        "SR"
      ),
    ];

    assert.deepEqual(sortedNames(cards), [
      "Ritual Monster",
      "Alpha Effect",
      "Zeta Normal",
    ]);
  });

  it("ordena mágicas y trampas por rareza y nombre sin separar subtipos", () => {
    const cards = [
      sortableCard(
        "Field Spell",
        "Spell Card",
        "UR",
        1,
        { race: "Field" }
      ),
      sortableCard(
        "Equip Spell",
        "Spell Card",
        "N",
        1,
        { race: "Equip" }
      ),
      sortableCard(
        "Continuous Spell",
        "Spell Card",
        "SR",
        1,
        { race: "Continuous" }
      ),
      sortableCard(
        "Quick Spell",
        "Spell Card",
        "UR",
        3,
        { race: "Quick-Play" }
      ),
      sortableCard(
        "Normal Spell",
        "Spell Card",
        "SR",
        2,
        { race: "Normal" }
      ),
      sortableCard(
        "Counter Trap",
        "Trap Card",
        "UR",
        3,
        { race: "Counter" }
      ),
      sortableCard(
        "Continuous Trap",
        "Trap Card",
        "SR",
        1,
        { race: "Continuous" }
      ),
      sortableCard(
        "Normal Trap",
        "Trap Card",
        "UR",
        1,
        { race: "Normal" }
      ),
    ];

    assert.deepEqual(sortedNames(cards), [
      "Field Spell",
      "Quick Spell",
      "Continuous Spell",
      "Normal Spell",
      "Equip Spell",
      "Counter Trap",
      "Normal Trap",
      "Continuous Trap",
    ]);
  });

  it("aplica rareza, nivel descendente y nombre sin agrupar copias", () => {
    const cards = [
      sortableCard(
        "Alpha",
        "Effect Monster",
        "N",
        3,
        { level: 4 }
      ),
      sortableCard(
        "Bravo",
        "Effect Monster",
        "UR",
        1,
        { level: 4 }
      ),
      sortableCard(
        "Charlie",
        "Effect Monster",
        "UR",
        3,
        { level: 8 }
      ),
      sortableCard(
        "Delta",
        "Effect Monster",
        "UR",
        2,
        { level: 4 }
      ),
      sortableCard(
        "Echo",
        "Effect Monster",
        "UR",
        2,
        { level: 4 }
      ),
      sortableCard(
        "Foxtrot",
        "Effect Monster",
        "SR",
        1,
        { level: 6 }
      ),
    ];

    assert.deepEqual(sortedNames(cards), [
      "Charlie",
      "Bravo",
      "Delta",
      "Echo",
      "Foxtrot",
      "Alpha",
    ]);
  });

  it("ordena el Extra Deck Fusion → Synchro → Xyz → Link y luego rareza y nivel", () => {
    const cards = [
      sortableCard(
        "Link 3",
        "Link Monster",
        "UR",
        1,
        {
          zone: "extra",
          frameType: "Link",
          linkRating: 3,
        }
      ),
      sortableCard(
        "Xyz 4",
        "Xyz Monster",
        "UR",
        1,
        {
          zone: "extra",
          frameType: "Xyz",
          level: 4,
        }
      ),
      sortableCard(
        "Synchro SR",
        "Synchro Monster",
        "SR",
        1,
        {
          zone: "extra",
          frameType: "Synchro",
          level: 8,
        }
      ),
      sortableCard(
        "Synchro UR",
        "Synchro Monster",
        "UR",
        1,
        {
          zone: "extra",
          frameType: "Synchro",
          level: 8,
        }
      ),
      sortableCard(
        "Fusion 4",
        "Fusion Monster",
        "UR",
        1,
        {
          zone: "extra",
          frameType: "Fusion",
          level: 4,
        }
      ),
    ];

    assert.deepEqual(sortedNames(cards), [
      "Fusion 4",
      "Synchro UR",
      "Synchro SR",
      "Xyz 4",
      "Link 3",
    ]);
  });
});

describe("sortDeckCards (Rush Duel)", () => {
  it("ordena Maximum → Effect → Ritual → Normal → Legend Spell → Spell → Legend Trap → Trap como Duel Links Meta", () => {
    const cards = [
      sortableCard(
        "Alpha Trap",
        "Trap Card",
        "UR"
      ),
      sortableCard(
        "Beta Trap",
        "Trap Card",
        "N",
        1,
        { legend: true }
      ),
      sortableCard(
        "Compulsory Evacuation Device",
        "Trap Card",
        "UR",
        1,
        { banlistStatus: "LIMITED_1" }
      ),
      sortableCard(
        "Alpha Spell",
        "Spell Card",
        "N"
      ),
      sortableCard(
        "Beta Spell",
        "Spell Card",
        "UR"
      ),
      sortableCard(
        "Legend Spell Tail",
        "Spell Card",
        "SR",
        1,
        {
          description:
            "This card is treated as a Legend Card while in the hand or Graveyard.",
        }
      ),
      sortableCard(
        "Pot of Greed",
        "Spell Card",
        "UR",
        1,
        { banlistStatus: "limited1" }
      ),
      sortableCard(
        "Normal N",
        "Normal Monster",
        "N",
        1,
        { level: 4, attack: 2000 }
      ),
      sortableCard(
        "Normal SR Lv8",
        "Normal Monster",
        "SR",
        1,
        { level: 8, attack: 3000 }
      ),
      sortableCard(
        "Red-Eyes Black Dragon",
        "Normal Monster",
        "UR",
        1,
        { level: 7, attack: 2400 }
      ),
      sortableCard(
        "Ritual SR High Level",
        "Ritual Monster",
        "SR",
        1,
        { level: 10, attack: 3300 }
      ),
      sortableCard(
        "Magician of Black Chaos",
        "Ritual Monster",
        "UR",
        1,
        { level: 8, attack: 2800 }
      ),
      sortableCard(
        "Effect UR Atk 1800",
        "Effect Monster",
        "UR",
        1,
        { level: 4, attack: 1800 }
      ),
      sortableCard(
        "Effect UR Atk 1500",
        "Effect Monster",
        "UR",
        1,
        { level: 4, attack: 1500 }
      ),
      sortableCard(
        "Effect UR Lv3",
        "Effect Monster",
        "UR",
        1,
        { level: 3, attack: 2000 }
      ),
      sortableCard(
        "Chaos Winged Dragon",
        "Effect Monster",
        "SR",
        1,
        { level: 4, attack: 1400 }
      ),
      sortableCard(
        "Effect N",
        "Effect Monster",
        "N",
        1,
        { level: 7, attack: 2500 }
      ),
      sortableCard(
        "Magnum Overlord [R]",
        "Maximum Monster",
        "UR",
        1,
        {
          level: 3,
          attack: 1500,
          frameType: "Maximum",
        }
      ),
      sortableCard(
        "Magnum Overlord [L]",
        "Maximum Monster",
        "UR",
        1,
        {
          level: 3,
          attack: 1500,
          frameType: "Maximum",
        }
      ),
      sortableCard(
        "Magnum Overlord",
        "Maximum Monster",
        "UR",
        1,
        {
          level: 3,
          attack: 1500,
          frameType: "Maximum",
        }
      ),
    ];

    assert.deepEqual(
      sortedNames(cards, { format: "rush" }),
      [
        "Magnum Overlord [L]",
        "Magnum Overlord",
        "Magnum Overlord [R]",
        "Effect UR Atk 1800",
        "Effect UR Atk 1500",
        "Effect UR Lv3",
        "Chaos Winged Dragon",
        "Effect N",
        "Magician of Black Chaos",
        "Ritual SR High Level",
        "Red-Eyes Black Dragon",
        "Normal SR Lv8",
        "Normal N",
        "Pot of Greed",
        "Legend Spell Tail",
        "Beta Spell",
        "Alpha Spell",
        "Compulsory Evacuation Device",
        "Beta Trap",
        "Alpha Trap",
      ]
    );
  });

  it("detecta Maximum y Ritual por type, race o frameType y respeta Nivel y piezas", () => {
    const cards = [
      sortableCard(
        "Effect Monster",
        "Effect Monster",
        "UR",
        1,
        { level: 8, attack: 3000 }
      ),
      sortableCard(
        "Normal Monster",
        "Normal Monster",
        "UR",
        1,
        { level: 8, attack: 3000 }
      ),
      sortableCard(
        "Ritual By Type",
        "Ritual Monster",
        "UR",
        1,
        { level: 8, attack: 2800 }
      ),
      sortableCard(
        "Ritual By Frame",
        "Monster",
        "SR",
        1,
        { level: 6, attack: 2400, frameType: "Ritual" }
      ),
      sortableCard(
        "Ritual By Race",
        "Effect Monster",
        "R",
        1,
        { level: 4, attack: 1600, race: "Ritual" }
      ),
      sortableCard(
        "Rare Maximum",
        "Effect Monster",
        "SR",
        1,
        {
          level: 3,
          attack: 1000,
          description:
            "A Maximum Monster piece.",
        }
      ),
      sortableCard(
        "Maximum Race",
        "Effect Monster",
        "R",
        1,
        {
          level: 4,
          attack: 1200,
          race: "Maximum",
        }
      ),
      sortableCard(
        "Low Max (R)",
        "Maximum Monster",
        "N",
        1,
        { level: 2, attack: 800 }
      ),
      sortableCard(
        "Low Max (L)",
        "Maximum Monster",
        "N",
        1,
        { level: 2, attack: 800 }
      ),
    ];

    assert.deepEqual(
      sortedNames(cards, { format: "rush" }),
      [
        "Maximum Race",
        "Rare Maximum",
        "Low Max (L)",
        "Low Max (R)",
        "Effect Monster",
        "Ritual By Type",
        "Ritual By Frame",
        "Ritual By Race",
        "Normal Monster",
      ]
    );
  });

  it("detecta cartas Legend por rareza, tipo, descripción y banlist", () => {
    const cards = [
      sortableCard(
        "Rarity Legend Spell",
        "Spell Card",
        "Legend"
      ),
      sortableCard(
        "Banlist Spell",
        "Spell Card",
        "N",
        1,
        { banlistStatus: "LIMITED_1" }
      ),
      sortableCard(
        "Description Legend Spell",
        "Spell Card",
        "N",
        1,
        {
          description:
            "This card is treated as a Legend Card while in the hand.",
        }
      ),
      sortableCard(
        "Alpha Spell UR",
        "Spell Card",
        "UR"
      ),
      sortableCard(
        "Type Legend Trap",
        "Legend Trap",
        "N"
      ),
      sortableCard(
        "Alpha Trap UR",
        "Trap Card",
        "UR"
      ),
    ];

    assert.deepEqual(
      sortedNames(cards, { format: "rush" }),
      [
        "Banlist Spell",
        "Description Legend Spell",
        "Rarity Legend Spell",
        "Alpha Spell UR",
        "Type Legend Trap",
        "Alpha Trap UR",
      ]
    );
  });

  it("mantiene intacto el orden de Speed Duel con format speed", () => {
    const cards = [
      sortableCard(
        "Rush Legend Spell",
        "Spell Card",
        "N",
        1,
        { legend: true }
      ),
      sortableCard(
        "UR Spell",
        "Spell Card",
        "UR"
      ),
      sortableCard(
        "Alpha Effect",
        "Effect Monster",
        "N",
        1,
        { level: 4, attack: 1000 }
      ),
      sortableCard(
        "Zeta Normal",
        "Normal Monster",
        "UR",
        1,
        { level: 4, attack: 3000 }
      ),
    ];

    assert.deepEqual(
      sortedNames(cards, { format: "speed" }),
      [
        "Alpha Effect",
        "Zeta Normal",
        "UR Spell",
        "Rush Legend Spell",
      ]
    );

    assert.deepEqual(
      sortedNames(cards, { format: "speed" }),
      sortedNames(cards)
    );
  });
});

describe("suggestArchetypeName", () => {
  function archetypeCard(
    archetype: string,
    quantity: number,
    zone: DeckZone = "main"
  ) {
    return {
      quantity,
      zone,
      card: { archetype },
    };
  }

  it("prioriza el arquetipo mencionado en el t�tulo", () => {
    const cards = [
      archetypeCard("Centur-Ion", 4),
      archetypeCard("Stardust", 4),
      archetypeCard("Centur-Ion", 1, "extra"),
    ];

    assert.equal(
      suggestArchetypeName({
        name: "Stardust / Synchron",
        skill: "",
        cards,
      }),
      "Stardust"
    );
  });

  it("usa la Skill cuando el t�tulo no menciona el arquetipo", () => {
    const cards = [
      archetypeCard("Stardust", 2),
      archetypeCard("Centur-Ion", 3),
    ];

    assert.equal(
      suggestArchetypeName({
        name: "Synchro combo",
        skill: "Bonds of the Stardust",
        cards,
      }),
      "Stardust"
    );
  });

  it("pondera las copias del Main Deck antes que el Extra Deck", () => {
    const cards = [
      archetypeCard("Stardust", 2),
      archetypeCard("Centur-Ion", 1),
      archetypeCard("Centur-Ion", 3, "extra"),
    ];

    assert.equal(
      suggestArchetypeName({
        name: "Deck",
        skill: "",
        cards,
      }),
      "Stardust"
    );
  });
});
