export type GlobalArticleKind =
  | "guide"
  | "news";

export interface GlobalArticleResult {
  id: string;

  kind: GlobalArticleKind;

  slug: string;

  title: string;

  summary: string;

  coverUrl: string;

  author: string;

  /** Fecha de publicación en formato ISO. */
  publishedAt: string;

  /** Etiqueta legible: "Guide", "Boxes", "Banlist"... */
  category: string;
}

export type GlobalSetKind =
  | "set"
  | "tournament";

export interface GlobalSetResult {
  id: string;

  kind: GlobalSetKind;

  slug: string;

  name: string;

  /** Tipo de caja o nombre del organizador. */
  subtitle: string | null;

  bannerUrl: string | null;

  /** Fecha de lanzamiento o celebración en formato ISO. */
  date: string | null;

  /** Dato secundario: número de cartas o de jugadores. */
  detail: string | null;
}
