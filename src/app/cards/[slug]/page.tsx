import {
  notFound,
  redirect,
} from "next/navigation";

import Link from "next/link";

import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CircleDot,
  Package,
  Shield,
  Sparkles,
  Swords,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { prisma } from "@/lib/prisma";

import { getBanlistLabel } from "@/lib/banlist";

import {
  formatSetType,
  slugifySetName,
} from "@/lib/setSlug";

import {
  mapPrismaCard,
  mapPrismaCardPreview,
} from "@/lib/mappers/cardMapper";

import CardDetailImage from "@/components/cards/CardDetailImage";
import CardRelated from "@/components/cards/CardRelated";
import BanlistBadge from "@/components/cards/BanlistBadge";
import RarityBadge from "@/components/cards/RarityBadge";
import AttributeOrb, {
  getAttributeIcon,
} from "@/components/cards/AttributeOrb";
import { CardArtworkProvider } from "@/components/cards/CardArtworkContext";
import CardArtworkGallery from "@/components/cards/CardArtworkGallery";

import {
  normalizeRarity,
  RARITY_STYLES,
} from "@/components/cards/cardRarity";

import type {
  CardPreviewData,
} from "@/types/CardPreviewData";

interface CardPageProps {
  params: Promise<{
    slug: string;
  }>;

  searchParams: Promise<{
    art?: string | string[];
  }>;
}

const ATTRIBUTE_CLASSES: Record<string, string> = {
  DARK:
    "border-violet-500/40 bg-violet-500/10 text-violet-300",

  LIGHT:
    "border-amber-400/40 bg-amber-400/10 text-amber-300",

  EARTH:
    "border-amber-700/50 bg-amber-700/15 text-amber-400",

  WATER:
    "border-sky-500/40 bg-sky-500/10 text-sky-300",

  FIRE:
    "border-red-500/40 bg-red-500/10 text-red-300",

  WIND:
    "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",

  DIVINE:
    "border-orange-500/40 bg-orange-500/10 text-orange-300",
};

const DATE_FORMATTER =
  new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",

    month: "short",

    year: "numeric",
  });

function formatStat(
  value: number | null
): string {
  return value === null
    ? "?"
    : String(value);
}

export default async function CardDetailPage({
  params,
  searchParams,
}: CardPageProps) {
  const [{ slug }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  const requestedArtId =
    typeof query.art === "string"
      ? query.art
      : null;

  let prismaCard =
    await prisma.card.findUnique({
      where: {
        slug,
      },
    });

  /*
   * Compatibilidad con enlaces antiguos basados en el ID
   * numérico: se resuelven y se redirigen al slug canónico.
   */
  if (
    !prismaCard &&
    /^\d+$/.test(slug)
  ) {
    prismaCard =
      await prisma.card.findUnique({
        where: {
          id: Number(slug),
        },
      });

    if (prismaCard) {
      redirect(`/cards/${prismaCard.slug}`);
    }
  }

  /*
   * Compatibilidad con URLs en minúsculas como
   * `/cards/dark-magician`. Los slugs se guardan con
   * mayúsculas, así que se hace una búsqueda sin distinguir
   * mayúsculas antes de devolver 404.
   */
  if (!prismaCard) {
    prismaCard = await prisma.card.findFirst({
      where: {
        slug: {
          equals: slug,
          mode: "insensitive",
        },
      },
    });
  }

  if (!prismaCard) {
    notFound();
  }

  const card =
    mapPrismaCard(prismaCard);

  const altArts =
    await prisma.cardAltArt.findMany({
      where: {
        cardId: prismaCard.id,
      },

      orderBy: [
        { isDefault: "desc" },
        { createdAt: "asc" },
      ],

      select: {
        id: true,
        dlmId: true,
        image: true,
        isDefault: true,
      },
    });

  const related: CardPreviewData[] =
    card.archetype
      ? (
          await prisma.card.findMany({
            where: {
              archetype:
                card.archetype,

              format: card.format,

              ...(card.format === "speed"
                ? { isReleased: true }
                : {}),

              NOT: {
                id: card.id,
              },
            },

            select: {
              id: true,

              ygoproId: true,

              name: true,

              slug: true,

              format: true,

              image: true,

              type: true,

              frameType: true,

              attribute: true,

              race: true,

              rarity: true,

              banlistStatus: true,

              archetype: true,

              level: true,

              linkRating: true,

              linkMarkers: true,

              scale: true,

              attack: true,

              defense: true,

              description: true,
            },

            take: 12,

            orderBy: {
              name: "asc",
            },
          })
        ).map(mapPrismaCardPreview)
      : [];

  const rarity = normalizeRarity(
    card.rarity
  );

  const rarityStyle =
    RARITY_STYLES[rarity];

  const type = card.type ?? "";

  const lowerType = type.toLowerCase();

  const isMonster =
    lowerType.includes("monster") ||
    lowerType.includes("token");

  const isSpell =
    lowerType.includes("spell");

  const isTrap =
    lowerType.includes("trap");

  const isSkill =
    lowerType.includes("skill");

  const isLink =
    card.linkRating !== null ||
    lowerType.includes("link");

  const isXyz =
    lowerType.includes("xyz");

  const isPendulum =
    lowerType.includes("pendulum") ||
    card.scale !== null;

  const attributeKey =
    card.attribute?.toUpperCase() ??
    null;

  const TypeIcon: LucideIcon = isSkill
    ? Zap
    : CircleDot;

  const propertyClasses =
    (attributeKey
      ? ATTRIBUTE_CLASSES[attributeKey]
      : null) ??
    (isSpell
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : isTrap
        ? "border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300"
        : isSkill
          ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
          : "border-slate-600/50 bg-slate-700/30 text-slate-300");

  const propertyLabel =
    attributeKey ??
    (isSpell
      ? "SPELL"
      : isTrap
        ? "TRAP"
        : isSkill
          ? "SKILL"
          : "CARD");

  const propertyIcon =
    getAttributeIcon(propertyLabel);

  const kindParts = [
    card.race,
    card.type,
  ].filter(
    (value): value is string =>
      Boolean(value)
  );

  const kindLabel =
    kindParts.length > 0
      ? `[${kindParts.join(" / ")}]`
      : "[Unclassified]";

  const levelLabel = isLink
    ? "LINK"
    : isXyz
      ? "RANK"
      : "LEVEL";

  const levelValue = isLink
    ? card.linkRating
    : card.level;

  return (
    <main
      className="
        min-h-screen
        bg-zinc-950
        px-4
        py-8
        text-slate-100
        sm:px-6
        sm:py-10
      "
    >
      <CardArtworkProvider
        defaultImage={card.image}
        altArts={altArts}
        initialArtId={requestedArtId}
      >
      <div
        className="
          mx-auto
          w-full
          max-w-4xl
          space-y-6
        "
      >
        <Link
          href="/cards"
          className="
            inline-flex
            items-center
            gap-1.5
            text-[11px]
            font-bold
            uppercase
            tracking-[0.16em]
            text-slate-500
            transition-colors
            hover:text-blue-300
          "
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to catalog
        </Link>

        <h1
          className="
            text-center
            text-3xl
            font-black
            leading-tight
            tracking-tight
            text-white
          "
        >
          {card.name}
        </h1>

        {!card.isReleased && (
          <p
            className="
              -mt-4
              text-center
              text-[10px]
              font-black
              uppercase
              tracking-[0.18em]
              text-amber-300
            "
          >
            Not released in Duel Links
          </p>
        )}

        <article
          className="
            rounded-2xl
            border
            border-slate-700/60
            bg-[#0B132B]
            p-5
            shadow-[0_30px_80px_-40px_rgba(0,0,0,0.95)]
            sm:p-6
          "
        >
          <div
            className="
              grid
              gap-6
              md:grid-cols-[auto_1fr]
            "
          >
            {/* Columna izquierda: imagen + rareza */}
            <div
              className="
                relative
                mx-auto
                w-[240px]
                max-w-full
                pt-3
                md:mx-0
              "
            >
              <div className="relative">
                <div
                  className="
                    relative
                    overflow-hidden
                    rounded-xl
                    border
                    border-slate-600/70
                    bg-slate-900
                    shadow-[0_18px_45px_-20px_rgba(0,0,0,0.9)]
                  "
                >
                  <span
                    aria-hidden
                    className={`
                      pointer-events-none
                      absolute
                      inset-x-0
                      top-0
                      z-10
                      h-[3px]
                      ${rarityStyle.strip}
                      ${rarityStyle.glow}
                    `}
                  />

                  <CardDetailImage
                    ygoproId={card.ygoproId}
                    image={card.image}
                    name={card.name}
                  />

                  {card.banlistStatus && (
                    <span className="absolute left-1.5 top-1.5 z-20 flex">
                      <BanlistBadge
                        status={card.banlistStatus}
                        size="lg"
                      />
                    </span>
                  )}
                </div>

                <RarityBadge
                  rarity={card.rarity}
                  size="lg"
                  className="absolute -top-3 right-0 z-20"
                />
              </div>
            </div>

            {/* Right column: card details and effect */}
            <div
              className="
                flex
                min-w-0
                flex-col
                gap-4
              "
            >
              <div className="flex flex-col gap-1.5">
                <div
                  className="
                    flex
                    flex-wrap
                    items-center
                    gap-x-3
                    gap-y-2
                  "
                >
                  <span
                    className={`
                      inline-flex
                      h-9
                      w-9
                      shrink-0
                      items-center
                      justify-center
                      rounded-lg
                      border
                      ${propertyClasses}
                    `}
                  >
                    {propertyIcon ? (
                      <AttributeOrb
                        attribute={propertyLabel}
                        size={30}
                      />
                    ) : (
                      <TypeIcon className="h-4 w-4" />
                    )}
                  </span>

                  <span
                    className="
                      text-[11px]
                      font-black
                      uppercase
                      tracking-[0.18em]
                      text-slate-300
                    "
                  >
                    {propertyLabel}
                  </span>
                </div>

                {isMonster &&
                  levelValue !== null && (
                  <div className="flex items-center gap-2">
                    <span
                      className="
                        text-[10px]
                        font-black
                        uppercase
                        tracking-[0.16em]
                        text-slate-500
                      "
                    >
                      {levelLabel}
                    </span>

                    <span
                      className="
                        text-lg
                        font-black
                        leading-none
                        tabular-nums
                        text-white
                      "
                    >
                      {levelValue}
                    </span>
                  </div>
                )}

                <span
                  className="
                    text-sm
                    font-medium
                    text-slate-400
                  "
                >
                  {kindLabel}
                </span>
              </div>

              <p
                className="
                  whitespace-pre-line
                  text-sm
                  leading-6
                  text-slate-300
                "
              >
                {card.description ??
                  "This card has no registered description."}
              </p>

              {isMonster && (
                <div
                  className="
                    flex
                    flex-wrap
                    items-center
                    gap-x-6
                    gap-y-3
                    border-t
                    border-slate-700/50
                    pt-4
                  "
                >
                  <span className="inline-flex items-baseline gap-1.5">
                    <Swords className="h-3.5 w-3.5 self-center text-rose-300/80" />

                    <span
                      className="
                        text-[10px]
                        font-black
                        uppercase
                        tracking-[0.16em]
                        text-slate-500
                      "
                    >
                      ATK
                    </span>

                    <span
                      className="
                        text-lg
                        font-black
                        leading-none
                        tabular-nums
                        text-white
                      "
                    >
                      / {formatStat(card.attack)}
                    </span>
                  </span>

                  {!isLink && (
                    <span className="inline-flex items-baseline gap-1.5">
                      <Shield className="h-3.5 w-3.5 self-center text-sky-300/80" />

                      <span
                        className="
                          text-[10px]
                          font-black
                          uppercase
                          tracking-[0.16em]
                          text-slate-500
                        "
                      >
                        DEF
                      </span>

                      <span
                        className="
                          text-lg
                          font-black
                          leading-none
                          tabular-nums
                          text-white
                        "
                      >
                        / {formatStat(card.defense)}
                      </span>
                    </span>
                  )}

                  {isPendulum &&
                    card.scale !== null && (
                    <span className="inline-flex items-baseline gap-1.5">
                      <span
                        className="
                          text-[10px]
                          font-black
                          uppercase
                          tracking-[0.16em]
                          text-slate-500
                        "
                      >
                        SCALE
                      </span>

                      <span
                        className="
                          text-lg
                          font-black
                          leading-none
                          tabular-nums
                          text-white
                        "
                      >
                        / {card.scale}
                      </span>
                    </span>
                  )}
                </div>
              )}

              <div
                className="
                  mt-auto
                  rounded-xl
                  border
                  border-slate-700/50
                  bg-[#070D1F]/80
                  px-4
                  py-3
                "
              >
                <p
                  className="
                    flex
                    items-center
                    gap-1.5
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-500
                  "
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  How to Obtain
                </p>

                {card.obtain &&
                card.obtain.length > 0 ? (
                  <ul
                    className="
                      mt-2
                      flex
                      flex-wrap
                      gap-1.5
                    "
                  >
                    {card.obtain.map((entry, index) => {
                      const isSet =
                        entry.category === "sets";

                      const badge =
                        entry.subSource ??
                        (entry.type
                          ? formatSetType(entry.type)
                          : entry.category === "characters"
                            ? "Character"
                            : entry.category ===
                                "otherSources"
                              ? "Other source"
                              : null);

                      const chipContent = (
                        <>
                          <span className="truncate">
                            {entry.name}
                          </span>

                          {badge && (
                            <span
                              className="
                                shrink-0
                                text-[8px]
                                font-black
                                uppercase
                                tracking-[0.1em]
                                text-slate-500
                                transition-colors
                                group-hover:text-blue-200
                              "
                            >
                              {badge}
                            </span>
                          )}

                          {entry.amount !== null &&
                            entry.amount > 0 && (
                            <span
                              className="
                                shrink-0
                                rounded bg-slate-700/70
                                px-1
                                text-[8px]
                                font-black
                                tabular-nums
                                text-slate-300
                              "
                            >
                              ×{entry.amount}
                            </span>
                          )}
                        </>
                      );

                      const chipClasses = `
                        group
                        inline-flex
                        max-w-full
                        items-center
                        gap-1.5
                        rounded-md
                        border
                        border-slate-700/60
                        bg-[#0B132B]
                        px-2
                        py-1
                        text-[11px]
                        font-semibold
                        text-slate-200
                        transition-colors
                        hover:border-blue-400/70
                        hover:bg-blue-500/10
                        hover:text-white
                      `;

                      return (
                        <li
                          key={`${entry.category ?? "source"}-${entry.type ?? "type"}-${entry.name}-${index}`}
                          className="max-w-full"
                        >
                          {isSet ? (
                            <Link
                              href={`/articles/sets/${slugifySetName(entry.name)}`}
                              title={`View the cards in ${entry.name}`}
                              className={chipClasses}
                            >
                              {chipContent}
                            </Link>
                          ) : (
                            <span className={chipClasses}>
                              {chipContent}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p
                    className="
                      mt-2
                      inline-flex
                      items-center
                      gap-1.5
                      text-xs
                      text-slate-300
                    "
                  >
                    <Package className="h-3.5 w-3.5 text-blue-300" />
                    Yu-Gi-Oh! Duel Links
                  </p>
                )}

                <div
                  className="
                    mt-2.5
                    flex
                    flex-wrap
                    items-center
                    gap-x-4
                    gap-y-1.5
                    border-t
                    border-slate-700/40
                    pt-2
                    text-[11px]
                    text-slate-400
                  "
                >
                  {card.archetype && (
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                      Arquetipo: {card.archetype}
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-rose-300" />
                    Banlist:{" "}
                    {card.banlistStatus
                      ? getBanlistLabel(
                          card.banlistStatus
                        )
                      : "Unlimited"}
                  </span>

                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-amber-300" />
                    {card.releasedAt
                      ? `Released ${DATE_FORMATTER.format(
                          card.releasedAt
                        )}`
                      : "Unknown release date"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </article>

        <CardArtworkGallery cardName={card.name} />

        <CardRelated
          title="Related cards"
          cards={related}
        />
      </div>
      </CardArtworkProvider>
    </main>
  );
}
