"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function CodeBlock({
  inline,
  className,
  children,
}: {
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const raw = String(children ?? "");
  const text = raw.replace(/\n$/, "");
  const lang = /language-(\w+)/.exec(className ?? "")?.[1];

  if (inline) {
    return (
      <code className="rounded-md bg-muted/70 px-1.5 py-0.5 font-mono text-[0.9em] text-foreground">
        {text}
      </code>
    );
  }

  return (
    <div className="group relative my-3 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <div className="truncate text-xs text-muted-foreground">{lang ? lang : "code"}</div>
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(text)}
          className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Copy
        </button>
      </div>
      <pre className="overflow-auto p-3 text-sm leading-relaxed">
        <code className="font-mono">{text}</code>
      </pre>
    </div>
  );
}

export function Markdown({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code: ({ className, children, ...props }) => {
          const inline = !className;
          return (
            <CodeBlock inline={inline} className={className}>
              {children}
            </CodeBlock>
          );
        },
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-muted-foreground/60 underline-offset-4 hover:decoration-foreground"
          >
            {children}
          </a>
        ),
        ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-6">{children}</ul>,
        ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-6">{children}</ol>,
        h1: ({ children }) => <h1 className="my-3 text-lg font-semibold">{children}</h1>,
        h2: ({ children }) => <h2 className="my-3 text-base font-semibold">{children}</h2>,
        h3: ({ children }) => <h3 className="my-3 text-sm font-semibold">{children}</h3>,
        p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
        blockquote: ({ children }) => (
          <blockquote className="my-3 border-l-2 border-border pl-4 text-muted-foreground">
            {children}
          </blockquote>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
