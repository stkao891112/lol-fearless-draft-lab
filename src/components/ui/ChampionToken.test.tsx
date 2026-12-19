// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TAG_GLYPH } from "./constants";
import { ChampionToken } from "./ChampionToken";

afterEach(() => { cleanup(); });

const JARVAN_URL = "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/JarvanIV.png";

describe("ChampionToken", () => {
  it("預設 img 模式：src 完全等於 Data Dragon URL、data-token-mode=img、且有 .token-svg-print", () => {
    const { container } = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" />);
    const span = container.querySelector<HTMLElement>("span.champion-token");
    expect(span?.getAttribute("data-token-mode")).toBe("img");
    expect(span?.getAttribute("title")).toBe("Jarvan IV");
    expect(span?.style.width).toBe("28px");
    expect(span?.style.height).toBe("28px");

    const img = container.querySelector("img.token-img");
    expect(img?.getAttribute("src")).toBe(JARVAN_URL);
    expect(img?.getAttribute("alt")).toBe("");
    expect(img?.getAttribute("aria-hidden")).toBe("true");
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("width")).toBe("28");
    expect(img?.getAttribute("height")).toBe("28");

    const printSvg = container.querySelector("svg.token-svg-print");
    expect(printSvg).toBeTruthy();
    expect(printSvg?.getAttribute("class")).toContain("hidden");
  });

  it("img onError 後切到 svg：沒有 img、mode=svg、aria-label=Jarvan IV、文字 JAR", () => {
    const { container } = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" />);
    const img = container.querySelector("img.token-img");
    expect(img).toBeTruthy();
    if (img) fireEvent.error(img);

    expect(container.querySelector("img")).toBeNull();
    const span = container.querySelector("span.champion-token");
    expect(span?.getAttribute("data-token-mode")).toBe("svg");

    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe("Jarvan IV");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 32 32");
    expect(svg?.getAttribute("width")).toBe("28");
    expect(svg?.getAttribute("height")).toBe("28");
    expect(container.querySelector("svg.token-svg-print")).toBeNull();

    const abbr = svg?.querySelector("text");
    expect(abbr?.textContent).toBe("JAR");
    expect(abbr?.getAttribute("fill")).toBe("#FFFFFF");
    expect(abbr?.getAttribute("font-size")).toBe("10");
    expect(abbr?.getAttribute("font-weight")).toBe("700");
    expect(abbr?.getAttribute("text-anchor")).toBe("middle");
  });

  it("forceSvg：一開始就沒有 img", () => {
    const { container } = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" forceSvg />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("span.champion-token")?.getAttribute("data-token-mode")).toBe("svg");
    expect(container.querySelector("svg")).toBeTruthy();
  });

  it("role=MID 外環 stroke 為 #3B82F6；無 role 為 #64748B", () => {
    const mid = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" role="MID" forceSvg />);
    const midRing = mid.container.querySelectorAll("svg circle")[1];
    expect(midRing?.getAttribute("stroke")).toBe("#3B82F6");
    expect(midRing?.getAttribute("stroke-width")).toBe("3");
    expect(midRing?.getAttribute("fill")).toBe("none");
    cleanup();

    const none = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" forceSvg />);
    const noneRing = none.container.querySelectorAll("svg circle")[1];
    expect(noneRing?.getAttribute("stroke")).toBe("#64748B");
    expect(noneRing?.getAttribute("stroke-width")).toBe("3");
  });

  it("底色圓 fill 為 #0F172A", () => {
    const { container } = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" forceSvg />);
    const base = container.querySelectorAll("svg circle")[0];
    expect(base?.getAttribute("fill")).toBe("#0F172A");
    expect(base?.getAttribute("r")).toBe("16");
  });

  it("primaryTag=ENGAGE 出現 ⚔；沒給 primaryTag 不出現任何 TAG_GLYPH 字元", () => {
    const withTag = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" primaryTag="ENGAGE" forceSvg />);
    expect(withTag.container.querySelector("svg")?.textContent).toContain("⚔");
    cleanup();

    const noTag = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" forceSvg />);
    const text = noTag.container.querySelector("svg")?.textContent ?? "";
    for (const glyph of Object.values(TAG_GLYPH)) {
      expect(text.includes(glyph)).toBe(false);
    }
  });

  it("K'Sante → KSA；size=40 時 svg width 為 40", () => {
    const { container } = render(<ChampionToken championId="KSante" name="K'Sante" size={40} forceSvg />);
    const svg = container.querySelector("svg");
    expect(svg?.querySelector("text")?.textContent).toBe("KSA");
    expect(svg?.getAttribute("width")).toBe("40");
    expect(svg?.getAttribute("height")).toBe("40");
    const span = container.querySelector<HTMLElement>("span.champion-token");
    expect(span?.style.width).toBe("40px");
    expect(span?.style.height).toBe("40px");
  });

  it("渲染列印 style 字串包含 @media print 與切換規則", () => {
    const { container } = render(<ChampionToken championId="JarvanIV" name="Jarvan IV" />);
    const styleText = container.querySelector("style")?.textContent ?? "";
    expect(styleText).toContain("@media print");
    expect(styleText).toContain(".champion-token .token-img{display:none!important}");
    expect(styleText).toContain(".champion-token .token-svg-print{display:block!important}");
  });

  it("onError 不 throw、不呼叫 console.error", () => {
    const spy = { count: 0 };
    const original = console.error;
    console.error = () => { spy.count += 1; };
    try {
      const { container } = render(<ChampionToken championId="Nope" name="Nope" />);
      const img = container.querySelector("img.token-img");
      expect(() => { if (img) fireEvent.error(img); }).not.toThrow();
    } finally {
      console.error = original;
    }
    expect(spy.count).toBe(0);
  });
});
