import type { ReactNode } from "react";
import { Fragment } from "react";

type ListItemNode = {
  text: string;
  children: string[];
};

type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; lang: string; code: string }
  | { type: "blockquote"; text: string }
  | { type: "list"; ordered: boolean; items: ListItemNode[] }
  | { type: "hr" };

const INLINE_TOKEN_RE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      nodes.push(text.slice(lastIndex, index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold text-foreground">
          {renderInline(token.slice(2, -2))}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key++} className="italic">
          {renderInline(token.slice(1, -1))}
        </em>,
      );
    } else if (token.startsWith("[")) {
      const splitIdx = token.indexOf("](");
      const label = splitIdx > 1 ? token.slice(1, splitIdx) : token;
      const href = match[2];
      if (href) {
        nodes.push(
          <a
            key={key++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2 hover:opacity-85"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function parseMarkdown(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i++;
      }
      if (i < lines.length) {
        i++;
      }
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    if (/^([-*_]){3,}$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const hashes = headingMatch[1] ?? "#";
      const headingText = headingMatch[2] ?? "";
      blocks.push({
        type: "heading",
        level: Math.min(hashes.length, 4) as 1 | 2 | 3 | 4,
        text: headingText.trim(),
      });
      i++;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", text: quoteLines.join(" ") });
      continue;
    }

    const unorderedMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (unorderedMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      const items: ListItemNode[] = [];
      while (i < lines.length) {
        const cur = lines[i] ?? "";
        const curTrimmed = cur.trim();
        if (!curTrimmed) {
          break;
        }
        const indentedChild = /^\s{2,}[-*]\s+(.+)$/.exec(cur);
        if (indentedChild && items.length > 0) {
          items[items.length - 1]?.children.push(indentedChild[1] ?? "");
          i++;
          continue;
        }
        const nextMatch = ordered
          ? /^\d+\.\s+(.+)$/.exec(curTrimmed)
          : /^[-*]\s+(.+)$/.exec(curTrimmed);
        if (!nextMatch) {
          break;
        }
        items.push({ text: nextMatch[1] ?? "", children: [] });
        i++;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i] ?? "";
      const curTrimmed = cur.trim();
      if (
        !curTrimmed ||
        curTrimmed.startsWith("```") ||
        /^(#{1,4})\s+/.test(curTrimmed) ||
        curTrimmed.startsWith(">") ||
        /^[-*]\s+/.test(curTrimmed) ||
        /^\d+\.\s+/.test(curTrimmed) ||
        /^([-*_]){3,}$/.test(curTrimmed)
      ) {
        break;
      }
      paraLines.push(curTrimmed);
      i++;
    }
    blocks.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}

export function MarkdownContent({ content }: { content: string }) {
  const blocks = parseMarkdown(content);

  return (
    <div className="grid gap-3 text-xs leading-relaxed text-foreground">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          if (block.level === 1) {
            return (
              <h3 key={idx} className="text-sm font-semibold tracking-tight text-foreground">
                {renderInline(block.text)}
              </h3>
            );
          }
          if (block.level === 2) {
            return (
              <h4
                key={idx}
                className="border-t border-border pt-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground first:border-t-0 first:pt-0"
              >
                {renderInline(block.text)}
              </h4>
            );
          }
          return (
            <h5 key={idx} className="text-xs font-semibold text-foreground">
              {renderInline(block.text)}
            </h5>
          );
        }

        if (block.type === "code") {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-lg border border-border bg-muted/60 p-3 font-mono text-[11px] leading-relaxed text-foreground"
            >
              <code>{block.code}</code>
            </pre>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-border pl-3 text-xs text-muted-foreground"
            >
              {renderInline(block.text)}
            </blockquote>
          );
        }

        if (block.type === "hr") {
          return <hr key={idx} className="border-border" />;
        }

        if (block.type === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag
              key={idx}
              className={`grid gap-1.5 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="text-xs leading-relaxed text-foreground">
                  <Fragment>{renderInline(item.text)}</Fragment>
                  {item.children.length > 0 ? (
                    <ul className="mt-1 grid list-disc gap-1 pl-4 text-muted-foreground">
                      {item.children.map((child, childIdx) => (
                        <li key={childIdx}>{renderInline(child)}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ListTag>
          );
        }

        return (
          <p key={idx} className="text-xs leading-relaxed text-muted-foreground">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
