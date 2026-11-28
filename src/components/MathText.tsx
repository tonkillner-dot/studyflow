import React from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
}

function renderInlineFormatting(plain: string, keyPrefix: string): React.ReactNode[] {
  // Split **bold** and __underline__
  const tokens = plain.split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
  return tokens.map((tok, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={key} className="font-bold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("__") && tok.endsWith("__") && tok.length > 4) {
      return (
        <span key={key} className="underline decoration-2 decoration-amber-400 underline-offset-4 font-semibold">
          {tok.slice(2, -2)}
        </span>
      );
    }
    // Preserve line breaks
    const lines = tok.split("\n");
    return (
      <React.Fragment key={key}>
        {lines.map((line, lIdx) => (
          <React.Fragment key={`${key}-l${lIdx}`}>
            {lIdx > 0 && <br />}
            {line}
          </React.Fragment>
        ))}
      </React.Fragment>
    );
  });
}

export const MathText: React.FC<MathTextProps> = ({ text, className = "" }) => {
  if (!text) return null;

  // Split display math $$...$$ or inline math $...$
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const expr = part.slice(2, -2).trim();
          const html = katex.renderToString(expr, {
            displayMode: true,
            throwOnError: false,
            strict: false,
          });
          return (
            <span
              key={`dm-${idx}`}
              className="block my-2 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const expr = part.slice(1, -1).trim();
          const html = katex.renderToString(expr, {
            displayMode: false,
            throwOnError: false,
            strict: false,
          });
          return (
            <span
              key={`im-${idx}`}
              className="inline-block align-baseline mx-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return (
          <React.Fragment key={`tx-${idx}`}>
            {renderInlineFormatting(part, `p${idx}`)}
          </React.Fragment>
        );
      })}
    </span>
  );
};
