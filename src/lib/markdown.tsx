/**
 * Renderer Markdown mini untuk konten CMS (tanpa dependensi eksternal).
 * Mendukung: ## heading, **bold**, daftar bernomor/titik, paragraf.
 * Input dari admin terotentikasi; output React (bukan dangerouslySetInnerHTML)
 * sehingga aman dari XSS.
 */
import { createElement, type ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**")
      ? createElement("strong", { key: i }, p.slice(2, -2))
      : createElement("span", { key: i }, p)
  );
}

export function renderMiniMarkdown(md: string): ReactNode {
  const lines = md.split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push(createElement("p", { key: blocks.length, className: "my-3 leading-relaxed" }, ...inline(para.join(" "))));
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const Tag = list.ordered ? "ol" : "ul";
      blocks.push(
        createElement(
          Tag,
          { key: blocks.length, className: list.ordered ? "my-3 list-decimal pl-6 space-y-1.5" : "my-3 list-disc pl-6 space-y-1.5" },
          list.items.map((it, i) => createElement("li", { key: i }, ...inline(it)))
        )
      );
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushPara();
      flushList();
      blocks.push(createElement("h2", { key: blocks.length, className: "mt-6 mb-3 font-serif text-xl font-bold text-primary" }, ...inline(line.slice(3))));
      continue;
    }
    if (line.startsWith("### ")) {
      flushPara();
      flushList();
      blocks.push(createElement("h3", { key: blocks.length, className: "mt-5 mb-2 font-bold text-charcoal" }, ...inline(line.slice(4))));
      continue;
    }
    const ol = line.match(/^\d+\.\s+(.*)$/);
    const ul = line.match(/^[-*]\s+(.*)$/);
    if (ol || ul) {
      flushPara();
      const item = (ol ? ol[1] : ul![1]) ?? "";
      if (!list || list.ordered !== Boolean(ol)) {
        flushList();
        list = { ordered: Boolean(ol), items: [] };
      }
      list.items.push(item);
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return blocks;
}
