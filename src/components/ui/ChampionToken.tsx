// Block 08 T3：英雄 Token —— Data Dragon 頭像，失敗／列印／forceSvg 時無聲改畫 SVG Tactical Token。
// 合約常數一律 import ./constants，不得修改。
import { useState } from "react";
import type { FunctionTag, Role } from "../../data/schema";
import { ddragonSquareUrl, ROLE_RING, TAG_GLYPH, tokenAbbr } from "./constants";
import type { ChampionTokenProps } from "./constants";

const PRINT_STYLE =
  "@media print { .champion-token .token-img{display:none!important} .champion-token .token-svg-print{display:block!important} }";

const NO_ROLE_RING = "#64748B";

function ringColor(role: Role | undefined): string {
  return role ? ROLE_RING[role] : NO_ROLE_RING;
}

function TokenSvg({
  name, role, primaryTag, size, className,
}: {
  name: string;
  role: Role | undefined;
  primaryTag: FunctionTag | undefined;
  size: number;
  className?: string;
}) {
  const glyph = primaryTag ? TAG_GLYPH[primaryTag] : undefined;
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role="img"
      aria-label={name}
      className={className}
    >
      <circle cx={16} cy={16} r={16} fill="#0F172A" />
      <circle cx={16} cy={16} r={13.5} fill="none" stroke={ringColor(role)} strokeWidth={3} />
      <text
        x={16}
        y={16}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FFFFFF"
        fontSize={10}
        fontWeight={700}
      >
        {tokenAbbr(name)}
      </text>
      {glyph !== undefined && (
        <>
          <circle cx={25} cy={25} r={5.5} fill="#0F172A" stroke={ringColor(role)} strokeWidth={1} />
          <text
            x={25}
            y={25}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FFFFFF"
            fontSize={7}
            fontWeight={700}
          >
            {glyph}
          </text>
        </>
      )}
    </svg>
  );
}

/**
 * 英雄 Token：預設顯示 Data Dragon 方形頭像；img onError、列印或 forceSvg 時改畫 SVG。
 * 任何失敗都不 throw、不 console.error。
 */
export function ChampionToken({
  championId, name, role, primaryTag, size = 28, forceSvg = false,
}: ChampionTokenProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const svgMode = forceSvg || imgFailed;

  return (
    <span
      className="champion-token relative inline-block shrink-0"
      style={{ width: size, height: size }}
      data-token-mode={svgMode ? "svg" : "img"}
      title={name}
    >
      <style>{PRINT_STYLE}</style>
      {svgMode ? (
        <TokenSvg name={name} role={role} primaryTag={primaryTag} size={size} />
      ) : (
        <>
          <img
            src={ddragonSquareUrl(championId)}
            alt=""
            aria-hidden
            width={size}
            height={size}
            loading="lazy"
            className="token-img block h-full w-full rounded-full object-cover"
            onError={() => { setImgFailed(true); }}
          />
          <TokenSvg
            name={name}
            role={role}
            primaryTag={primaryTag}
            size={size}
            className="token-svg-print hidden"
          />
        </>
      )}
    </span>
  );
}
