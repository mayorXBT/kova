import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Info,
  Lightbulb,
  Link2,
} from "lucide-react";
import {
  getAdjacentDocPages,
  type DocBlock,
  type DocCalloutVariant,
  type DocPage,
} from "@/lib/docsContent";
import { DocsCodeBlock } from "./DocsCodeBlock";

interface DocsArticleProps {
  page: DocPage;
}

function renderInlineText(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\[([^\]]+)\]\(([^)]+)\))|(`([^`]+)`)/g;
  let lastIndex = 0;
  let match = regex.exec(text);
  let keyIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const [, linkFull, linkLabel, linkHref, codeFull, codeBody] = match;
    if (linkFull && linkLabel && linkHref) {
      const isInternal = linkHref.startsWith("/");
      if (isInternal) {
        parts.push(
          <Link
            key={`inline-${keyIdx++}`}
            href={linkHref}
            className="font-medium text-[#F5F5F7] underline decoration-[#3F3F46] underline-offset-4 transition-colors hover:decoration-[#F5F5F7]"
          >
            {linkLabel}
          </Link>
        );
      } else {
        parts.push(
          <a
            key={`inline-${keyIdx++}`}
            href={linkHref}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[#F5F5F7] underline decoration-[#3F3F46] underline-offset-4 transition-colors hover:decoration-[#F5F5F7]"
          >
            {linkLabel}
          </a>
        );
      }
    } else if (codeFull && codeBody) {
      parts.push(
        <code
          key={`inline-${keyIdx++}`}
          className="rounded-md border border-[#242428] bg-[#171718] px-1.5 py-0.5 font-mono text-[12.5px] text-[#E4E4E7]"
        >
          {codeBody}
        </code>
      );
    }

    lastIndex = match.index + match[0].length;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function renderTableCell(cell: string): React.ReactNode {
  if (cell === "Critical") {
    return (
      <span className="inline-flex items-center rounded-md border border-[#3F3F46] bg-[#1E1E22] px-2 py-0.5 font-mono text-[11px] font-medium text-[#F5F5F7]">
        Critical
      </span>
    );
  }
  if (cell === "High") {
    return (
      <span className="inline-flex items-center rounded-md border border-[#2C2C32] bg-[#171718] px-2 py-0.5 font-mono text-[11px] font-medium text-[#D4D4D8]">
        High
      </span>
    );
  }
  if (cell === "Medium") {
    return (
      <span className="inline-flex items-center rounded-md border border-[#242428] bg-[#141414] px-2 py-0.5 font-mono text-[11px] font-medium text-[#8E8E93]">
        Medium
      </span>
    );
  }
  return renderInlineText(cell);
}

function CalloutCard({
  variant,
  title,
  body,
}: {
  variant: DocCalloutVariant;
  title: string;
  body: string;
}) {
  const styles: Record<
    DocCalloutVariant,
    {
      bar: string;
      iconClass: string;
      label: string;
      Icon: typeof Info;
    }
  > = {
    note: {
      bar: "bg-[#F5F5F7]/70",
      iconClass: "text-[#D4D4D8]",
      label: "Note",
      Icon: Info,
    },
    warning: {
      bar: "bg-[#8E8E93]",
      iconClass: "text-[#D4D4D8]",
      label: "Warning",
      Icon: AlertTriangle,
    },
    tip: {
      bar: "bg-[#34D399]",
      iconClass: "text-[#34D399]",
      label: "Tip",
      Icon: Lightbulb,
    },
  };

  const config = styles[variant];
  const IconComponent = config.Icon;

  return (
    <div className="relative my-6 overflow-hidden rounded-xl border border-[#242428] bg-[#141414] px-4 py-3.5 pl-5">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-0 bottom-0 w-[3px] ${config.bar}`}
      />
      <div className="flex items-start gap-3">
        <IconComponent
          className={`mt-0.5 h-4 w-4 shrink-0 ${config.iconClass}`}
        />
        <div className="min-w-0 space-y-1">
          <p className="text-[13.5px] font-medium text-[#F5F5F7]">
            <span className="mr-2 font-mono text-[10.5px] uppercase tracking-wider text-[#8E8E93]">
              {config.label}
            </span>
            {title}
          </p>
          <p className="text-[13.5px] leading-[1.65] text-[#A1A1AA]">
            {renderInlineText(body)}
          </p>
        </div>
      </div>
    </div>
  );
}

function renderBlock(block: DocBlock, index: number): React.ReactNode {
  switch (block.kind) {
    case "paragraph":
      return (
        <p
          key={index}
          className="my-4 text-[15px] leading-[1.75] text-[#C8C8CE]"
        >
          {renderInlineText(block.text)}
        </p>
      );

    case "heading":
      if (block.level === 2) {
        return (
          <h2
            key={index}
            id={block.id}
            className="group mt-10 mb-3 scroll-mt-24 border-b border-[#242428]/70 pb-2 text-[20px] font-semibold tracking-[-0.02em] text-[#F5F5F7]"
          >
            <a
              href={`#${block.id}`}
              className="inline-flex items-center gap-2 hover:text-white"
            >
              <span>{block.text}</span>
              <Link2 className="h-3.5 w-3.5 text-[#6E6E73] opacity-0 transition-opacity group-hover:opacity-100" />
            </a>
          </h2>
        );
      }
      return (
        <h3
          key={index}
          id={block.id}
          className="group mt-7 mb-2.5 scroll-mt-24 text-[16.5px] font-semibold tracking-[-0.015em] text-[#F5F5F7]"
        >
          <a
            href={`#${block.id}`}
            className="inline-flex items-center gap-1.5 hover:text-white"
          >
            <span>{block.text}</span>
            <Link2 className="h-3 w-3 text-[#6E6E73] opacity-0 transition-opacity group-hover:opacity-100" />
          </a>
        </h3>
      );

    case "callout":
      return (
        <CalloutCard
          key={index}
          variant={block.variant}
          title={block.title}
          body={block.body}
        />
      );

    case "code":
      return (
        <DocsCodeBlock
          key={index}
          code={block.code}
          language={block.language}
          filename={block.filename}
        />
      );

    case "table":
      return (
        <div
          key={index}
          className="my-6 overflow-hidden rounded-xl border border-[#242428] bg-[#141414]"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#242428] bg-[#171718]">
                  {block.headers.map((header, hIdx) => (
                    <th
                      key={hIdx}
                      className="px-4 py-2.5 text-[12px] font-medium text-[#F5F5F7] whitespace-nowrap"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242428]/80">
                {block.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="transition-colors hover:bg-[#171718]/60"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 align-top leading-[1.6] ${
                          cIdx === 0
                            ? "font-medium text-[#F5F5F7]"
                            : "text-[#B4B4BC]"
                        }`}
                      >
                        {renderTableCell(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.caption && (
            <div className="border-t border-[#242428] bg-[#111113] px-4 py-2 text-[12px] text-[#8E8E93]">
              {block.caption}
            </div>
          )}
        </div>
      );

    case "steps":
      return (
        <ol key={index} className="my-6 space-y-6 border-l border-[#242428] pl-6">
          {block.items.map((step, sIdx) => (
            <li key={sIdx} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[35px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-[#242428] bg-[#141414] font-mono text-[11px] font-medium text-[#F5F5F7]"
              >
                {sIdx + 1}
              </span>
              <h3 className="text-[15px] font-semibold text-[#F5F5F7]">
                {step.title}
              </h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.7] text-[#B4B4BC]">
                {renderInlineText(step.body)}
              </p>
              {step.code && (
                <div className="mt-3">
                  <DocsCodeBlock code={step.code} language="bash" />
                </div>
              )}
            </li>
          ))}
        </ol>
      );

    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag
          key={index}
          className={`my-4 space-y-2.5 pl-5 text-[14.5px] leading-[1.7] text-[#C8C8CE] ${
            block.ordered ? "list-decimal" : "list-disc"
          } marker:text-[#6E6E73]`}
        >
          {block.items.map((item, iIdx) => (
            <li key={iIdx} className="pl-1">
              {renderInlineText(item)}
            </li>
          ))}
        </ListTag>
      );
    }

    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}

export function DocsArticle({ page }: DocsArticleProps) {
  const { prev, next } = getAdjacentDocPages(page.slug);

  return (
    <article className="mx-auto w-full max-w-[760px] px-5 py-9 sm:px-8 lg:px-10 lg:py-12">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#8E8E93]"
      >
        <Link href="/docs" className="transition-colors hover:text-[#F5F5F7]">
          Docs
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[#52525B]" />
        <span>{page.groupLabel}</span>
        <ChevronRight className="h-3.5 w-3.5 text-[#52525B]" />
        <span className="font-medium text-[#F5F5F7]">{page.shortTitle}</span>
      </nav>

      {/* Header */}
      <header className="border-b border-[#242428] pb-7">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#F5F5F7] sm:text-[34px]">
          {page.title}
        </h1>
        <p className="mt-3 text-[16px] leading-[1.65] text-[#8E8E93]">
          {page.description}
        </p>
      </header>

      {/* Body */}
      <div className="mt-6">
        {page.blocks.map((block, idx) => renderBlock(block, idx))}
      </div>

      {/* Prev / Next Navigation Cards (Fumadocs footer pattern) */}
      <footer className="mt-14 border-t border-[#242428] pt-8">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {prev ? (
            <Link
              href={prev.href}
              className="group flex flex-col justify-between rounded-xl border border-[#242428] bg-[#141414] p-4 transition-colors hover:border-[#3A3A40] hover:bg-[#171718]"
            >
              <span className="inline-flex items-center gap-1 text-[12px] text-[#8E8E93]">
                <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>Previous</span>
              </span>
              <span className="mt-1.5 text-[14.5px] font-medium text-[#F5F5F7]">
                {prev.title}
              </span>
              <span className="mt-1 line-clamp-1 text-[12.5px] text-[#8E8E93]">
                {prev.description}
              </span>
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}

          {next ? (
            <Link
              href={next.href}
              className="group flex flex-col items-end justify-between rounded-xl border border-[#242428] bg-[#141414] p-4 text-right transition-colors hover:border-[#3A3A40] hover:bg-[#171718]"
            >
              <span className="inline-flex items-center gap-1 text-[12px] text-[#8E8E93]">
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-1.5 text-[14.5px] font-medium text-[#F5F5F7]">
                {next.title}
              </span>
              <span className="mt-1 line-clamp-1 text-[12.5px] text-[#8E8E93]">
                {next.description}
              </span>
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}
        </div>
      </footer>
    </article>
  );
}
