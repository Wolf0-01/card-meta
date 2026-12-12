import Link from "next/link";

interface LogoProps {
  className?: string;
  wrapperClassName?: string;
  onClick?: () => void;
}

export default function Logo({
  className = "h-10 w-auto",
  wrapperClassName = "inline-flex",
  onClick,
}: LogoProps) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={`group items-center focus:outline-none ${wrapperClassName}`}
      aria-label="Card Meta Home"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 365 72"
        fill="none"
        className={`${className} transition-transform duration-200 group-hover:scale-[1.02]`}
      >
        <defs>
          <filter
            id="cm-card-glow"
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
          >
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter
            id="cm-star-glow"
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
          >
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Carta trasera */}
        <g transform="translate(8, 6)" filter="url(#cm-card-glow)">
          <g transform="rotate(-11 22 30)">
            {/* Borde exterior */}
            <rect
              x="4"
              y="4"
              width="36"
              height="52"
              rx="4.5"
              className="fill-slate-950 stroke-sky-400"
              strokeWidth="2.4"
            />
            {/* Doble borde interior */}
            <rect
              x="8.2"
              y="8.2"
              width="27.6"
              height="43.6"
              rx="2.2"
              className="stroke-sky-500/85"
              strokeWidth="1.25"
            />
            <polygon
              points="22,16 25,24 34,24 27,29 30,37 22,32 14,37 17,29 10,24 19,24"
              className="fill-sky-400/30 stroke-sky-300"
              strokeWidth="1.6"
              strokeLinejoin="round"
              filter="url(#cm-star-glow)"
            />
          </g>

          {/* Carta delantera */}
          <g transform="translate(15, 2) rotate(5 22 30)">
            {/* Borde exterior */}
            <rect
              x="4"
              y="4"
              width="36"
              height="52"
              rx="4.5"
              className="fill-slate-950 stroke-sky-400"
              strokeWidth="2.5"
            />
            {/* Doble borde interior */}
            <rect
              x="8.2"
              y="8.2"
              width="27.6"
              height="43.6"
              rx="2.2"
              className="stroke-sky-500/90"
              strokeWidth="1.25"
            />
            <polygon
              points="22,15 25,23 33,20 28,28 35,33 27,35 28,43 22,37 16,43 17,35 9,33 16,28 11,20 19,23"
              className="fill-sky-300/45 stroke-sky-200"
              strokeWidth="1.7"
              strokeLinejoin="round"
              filter="url(#cm-star-glow)"
            />
          </g>
        </g>

        {/* Tipografía */}
        <text
          x="82"
          y="50"
          fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
          fontWeight="900"
          fontSize="40"
          letterSpacing="1.5"
        >
          <tspan className="fill-white">CARD</tspan>
          <tspan className="fill-sky-500" dx="8">
            META
          </tspan>
        </text>
      </svg>
    </Link>
  );
}
