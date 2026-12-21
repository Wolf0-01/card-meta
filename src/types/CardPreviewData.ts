import type { DuelFormat } from "@/lib/duelFormat";

import type { BanlistStatus } from "@/lib/banlist";

import type {
LinkMarker,
} from "./card";

export interface CardPreviewAltArt {
id: string;

image: string;

isDefault: boolean;
}

export interface CardPreviewData {
id: number;

ygoproId: number | null;

name: string;

slug: string;

format: DuelFormat;

image: string | null;

type: string;

attribute: string | null;

race: string | null;

rarity: string | null;

/** `false` para cartas anunciadas que aún no se lanzan. */
isReleased?: boolean;

/** Estado en la banlist de Duel Links, si está limitada. */
banlistStatus?: BanlistStatus | null;

archetype: string | null;

level: number | null;

linkRating: number | null;

linkMarkers: LinkMarker[] | null;

scale: number | null;

attack: number | null;

defense: number | null;

frameType: string | null;

description: string | null;

/**
 * Ilustraciones alternativas oficiales. Solo se carga en
 * los resultados del buscador global para poder mostrar
 * todas las variantes de una carta.
 */
altArts?: CardPreviewAltArt[];
}

/**
 * Resultado del buscador global. Cada arte alternativo se
 * devuelve como una fila propia para que la paginación y
 * el contador total reflejen todas las ilustraciones.
 */
export interface CardSearchResultData
  extends CardPreviewData {
  /** ID del arte alternativo; `null` para el arte base. */
  altArtId?: string | null;
}

export type {
LinkMarker,
};
