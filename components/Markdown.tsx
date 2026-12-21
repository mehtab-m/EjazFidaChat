"use client";

import { memo, useRef, type ComponentProps, type ReactElement } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import { CopyButton } from "./CopyButton";

function CodeBlock({ children }: ComponentProps<"pre">) {
  const pre = useRef<HTMLPreElement>(null);
  const className = (children as ReactElement<{ className?: string }> | undefined)?.props?.className ?? "";
  const language = /language-(\S+)/.exec(className)?.[1] ?? "text";
  return (
    <div className="code-block">
      <div className="code-bar">
        <span>{language}</span>
        <CopyButton label="Copy code" getText={() => pre.current?.textContent ?? ""} />
      </div>
      <pre ref={pre} tabIndex={0}>{children}</pre>
    </div>
  );
}

const components: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
  ),
  table: ({ children }) => (
    <div className="table-scroll" tabIndex={0}><table>{children}</table></div>
  ),
};

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
});
