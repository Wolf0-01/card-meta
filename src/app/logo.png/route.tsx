import { ImageResponse } from "next/og";

export const runtime = "nodejs";

const SIZE = 512;
const BACKGROUND = "#070D1F";
const CARD_BACKGROUND = "#020617";
const CARD_BORDER = "#38BDF8";
const STAR_COLOR = "#7DD3FC";

const STAR_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path
    d="M32 4l8.2 17.9 19.6 2.2-14.6 13.3 4 19.3L32 46.9 14.8 56.7l4-19.3L4.2 24.1l19.6-2.2z"
    fill="${STAR_COLOR}"
    fill-opacity="0.85"
    stroke="#BAE6FD"
    stroke-width="2"
    stroke-linejoin="round"
  />
</svg>
`;

const STAR_DATA_URL = `data:image/svg+xml;base64,${Buffer.from(
  STAR_SVG
).toString("base64")}`;

const cardStyle = {
  position: "absolute" as const,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 150,
  height: 205,
  borderRadius: 16,
  backgroundColor: CARD_BACKGROUND,
  border: `5px solid ${CARD_BORDER}`,
  boxShadow:
    "0 0 28px rgba(56,189,248,0.55), 0 0 8px rgba(56,189,248,0.75)",
};

const innerBorderStyle = {
  position: "absolute" as const,
  top: 9,
  left: 9,
  right: 9,
  bottom: 9,
  borderRadius: 9,
  border: "2px solid rgba(14,165,233,0.85)",
};

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: BACKGROUND,
          color: "#FFFFFF",
          gap: 20,
        }}
      >
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 330,
            height: 290,
          }}
        >
          <div
            style={{
              ...cardStyle,
              left: 44,
              top: 48,
              transform: "rotate(-11deg)",
            }}
          >
            <div style={innerBorderStyle} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={STAR_DATA_URL}
              alt=""
              width={68}
              height={68}
            />
          </div>

          <div
            style={{
              ...cardStyle,
              left: 136,
              top: 30,
              transform: "rotate(5deg)",
            }}
          >
            <div style={innerBorderStyle} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={STAR_DATA_URL}
              alt=""
              width={76}
              height={76}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 54,
            fontWeight: 900,
            letterSpacing: 2,
            lineHeight: 1,
          }}
        >
          <span style={{ display: "flex", color: "#FFFFFF" }}>
            CARD
          </span>
          <span
            style={{
              display: "flex",
              color: CARD_BORDER,
              marginLeft: 12,
            }}
          >
            META
          </span>
        </div>
      </div>
    ),
    {
      width: SIZE,
      height: SIZE,
    }
  );
}
