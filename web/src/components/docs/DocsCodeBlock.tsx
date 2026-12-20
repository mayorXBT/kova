"use client";

import React, { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import type { DocCodeLanguage } from "@/lib/docsContent";

interface DocsCodeBlockProps {
  code: string;
  language: DocCodeLanguage;
  filename?: string;
}

const LANGUAGE_LABELS: Record<DocCodeLanguage, string> = {
  solidity: "Solidity",
  bash: "Bash",
  typescript: "TypeScript",
  json: "JSON",
  text: "Spec",
};

interface HighlightToken {
  text: string;
  tone: "plain" | "comment" | "keyword" | "string" | "type" | "number";
}

const KEYWORD_SET = new Set([
  "function",
  "external",
  "public",
  "private",
  "internal",
  "view",
  "pure",
  "returns",
  "return",
  "contract",
  "abstract",
  "interface",
  "enum",
  "event",
  "indexed",
  "if",
  "else",
  "constructor",
  "calldata",
  "memory",
  "storage",
  "constant",
  "immutable",
  "nonReentrant",
  "onlyOwnerOrKeeper",
  "await",
  "const",
  "let",
  "cd",
  "npm",
  "run",
  "install",
  "test",
]);

const TYPE_SET = new Set([
  "euint64",
  "externalEuint64",
  "ebool",
  "uint8",
  "uint64",
  "uint256",
  "bytes",
  "bytes32",
  "address",
  "bool",
  "string",
  "FHE",
  "KovaVault",
  "KovaFHEConfig",
  "IKovaVault",
  "ZamaConfig",
  "VaultEvent",
  "BPS_DENOMINATOR",
  "BigInt",
  "CONTRACT_ADDRESSES",
  "bscTestnet",
]);

function tokenizeLine(
  line: string,
  language: DocCodeLanguage
): HighlightToken[] {
  if (language === "text") {
    return [{ text: line, tone: "plain" }];
  }

  const trimmed = line.trimStart();
  if (trimmed.startsWith("//") || (language === "bash" && trimmed.startsWith("#"))) {
    return [{ text: line, tone: "comment" }];
  }

  const tokens: HighlightToken[] = [];
  const regex =
    /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b0x[0-9a-fA-F]+\b|\b\d[\d_]*\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

  let lastIndex = 0;
  let match = regex.exec(line);
  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        text: line.slice(lastIndex, match.index),
        tone: "plain",
      });
    }

    const [full, commentGroup, stringGroup, numberGroup, wordGroup] = match;
    if (commentGroup) {
      tokens.push({ text: full, tone: "comment" });
    } else if (stringGroup) {
      tokens.push({ text: full, tone: "string" });
    } else if (numberGroup) {
      tokens.push({ text: full, tone: "number" });
    } else if (wordGroup) {
      if (KEYWORD_SET.has(wordGroup)) {
        tokens.push({ text: full, tone: "keyword" });
      } else if (TYPE_SET.has(wordGroup)) {
        tokens.push({ text: full, tone: "type" });
      } else {
        tokens.push({ text: full, tone: "plain" });
      }
    }

    lastIndex = match.index + full.length;
    match = regex.exec(line);
  }

  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex), tone: "plain" });
  }

  return tokens;
}

function getToneClass(tone: HighlightToken["tone"]): string {
  switch (tone) {
    case "comment":
      return "text-[#636369] italic";
    case "keyword":
      return "text-[#F5F5F7] font-medium";
    case "string":
      return "text-[#34D399]";
    case "type":
      return "text-[#D4D4D8]";
    case "number":
      return "text-[#A7F3D0]";
    case "plain":
      return "text-[#B4B4BC]";
    default: {
      const _exhaustive: never = tone;
      return _exhaustive;
    }
  }
}

export function DocsCodeBlock({
  code,
  language,
  filename,
}: DocsCodeBlockProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const lines = code.split("\n");

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-[#242428] bg-[#141414]">
      <div className="flex items-center justify-between border-b border-[#242428] bg-[#171718] px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {language === "bash" && (
            <Terminal className="h-3.5 w-3.5 shrink-0 text-[#8E8E93]" />
          )}
          <span className="truncate font-mono text-[12px] text-[#8E8E93]">
            {filename ?? LANGUAGE_LABELS[language]}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="rounded bg-[#0F0F10] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#6E6E73] border border-[#242428]">
            {LANGUAGE_LABELS[language]}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? "Copied code" : "Copy code"}
            className="inline-flex items-center gap-1 rounded-md border border-transparent px-1.5 py-1 text-[11px] font-medium text-[#8E8E93] transition-colors hover:border-[#242428] hover:bg-[#1E1E22] hover:text-[#F5F5F7] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
                <span className="text-[#34D399]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto px-4 py-3.5">
        <pre className="font-mono text-[13px] leading-[1.65] text-[#D4D4D8]">
          <code>
            {lines.map((line, lineIdx) => {
              const tokens = tokenizeLine(line, language);
              return (
                <span key={lineIdx} className="block min-h-[1.65em]">
                  {tokens.map((tok, tokIdx) => (
                    <span key={tokIdx} className={getToneClass(tok.tone)}>
                      {tok.text}
                    </span>
                  ))}
                </span>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
}
