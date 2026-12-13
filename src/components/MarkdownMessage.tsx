import React, { useState } from 'react';
import ReactMarkdown, { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface MarkdownMessageProps {
  content: string;
}

const LANGUAGE_LABELS: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  jsx: 'JSX',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  py: 'Python',
  python: 'Python',
  sh: 'Bash',
  bash: 'Bash',
  zsh: 'Shell',
  shell: 'Shell',
  json: 'JSON',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  md: 'Markdown',
  markdown: 'Markdown',
  yaml: 'YAML',
  yml: 'YAML',
  cpp: 'C++',
  c: 'C',
  java: 'Java',
  go: 'Go',
  rust: 'Rust',
  rs: 'Rust',
};

function isSafeUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;

  try {
    const parsed = new URL(trimmed, 'https://mindstream.local');
    return (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function safeUrlTransform(url: string): string {
  return isSafeUrl(url) ? url : '';
}

function extractNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function extractLanguageFromClassName(className: string | undefined, fallback: string): string {
  if (!className) return fallback;
  const match = className.match(/language-([a-z0-9_+-]+)/i);
  if (!match) return fallback;
  const raw = match[1].toLowerCase();
  return LANGUAGE_LABELS[raw] || raw.toUpperCase();
}

const CodeBlock: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [copied, setCopied] = useState(false);
  const { t } = useLanguage();

  const codeChild = React.Children.toArray(children).find((child) =>
    React.isValidElement<{ className?: string; children?: React.ReactNode }>(child)
  );
  const codeClassName = React.isValidElement<{ className?: string }>(codeChild)
    ? codeChild.props.className
    : undefined;
  const languageLabel = extractLanguageFromClassName(codeClassName, t('markdown.codeFallback'));
  const rawCode = extractNodeText(children).replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(rawCode);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = rawCode;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--ms-border)] bg-[#040813] shadow-lg max-w-full">
      <div className="px-3.5 py-2 bg-[#0b162f]/95 border-b border-[var(--ms-border)] flex items-center justify-between gap-3">
        <span className="text-[11px] font-mono-tabular font-semibold tracking-wider uppercase text-[var(--ms-accent-bright)]">
          {languageLabel}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] font-medium text-[#cbd5e1] hover:text-white transition-colors cursor-pointer"
          title={t('markdown.copyTooltip')}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-300">{t('markdown.copied')}</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>{t('markdown.copyCode')}</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 md:p-4 overflow-x-auto text-xs md:text-[13px] leading-relaxed font-mono-tabular text-[#e2e8f0] m-0 max-w-full">
        {children}
      </pre>
    </div>
  );
};

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="font-display text-lg md:text-xl font-bold text-[var(--ms-text)] mt-4 mb-2 first:mt-0 tracking-tight">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-display text-base md:text-lg font-semibold text-[var(--ms-text)] mt-4 mb-2 first:mt-0 tracking-tight">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-display text-sm md:text-[15px] font-semibold text-[var(--ms-text)] mt-3.5 mb-1.5 first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="font-display text-sm font-semibold text-[var(--ms-text-secondary)] mt-3 mb-1 first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="text-sm leading-relaxed text-[var(--ms-text)] my-2 first:mt-0 last:mb-0 break-words">
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[var(--ms-text)]">{children}</strong>
  ),
  em: ({ children }) => (
    <em className="italic text-[var(--ms-text)]/90">{children}</em>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 my-2.5 space-y-1.5 text-sm leading-relaxed text-[var(--ms-text)] marker:text-[var(--ms-accent-bright)]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 my-2.5 space-y-1.5 text-sm leading-relaxed text-[var(--ms-text)] marker:text-[var(--ms-accent-bright)] marker:font-mono-tabular">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="pl-0.5 leading-relaxed [&>p]:my-0.5 [&>ul]:my-1.5 [&>ol]:my-1.5 break-words">
      {children}
    </li>
  ),
  a: ({ href, children }) => {
    if (!isSafeUrl(href)) {
      return <span className="text-[var(--ms-text-secondary)]">{children}</span>;
    }
    const isExternal = /^https?:\/\//i.test(href || '');
    return (
      <a
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="text-[var(--ms-accent-bright)] hover:text-[#93c5fd] underline decoration-[#3b82f6]/50 underline-offset-2 transition-colors break-words"
      >
        {children}
      </a>
    );
  },
  blockquote: ({ children }) => (
    <blockquote className="my-3 pl-4 pr-3 py-2 border-l-2 border-[#3b82f6] bg-[#2563eb]/[0.08] rounded-r-xl text-sm text-[var(--ms-text-secondary)] italic [&>p]:my-1">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-t border-[var(--ms-border)]" />,
  table: ({ children }) => (
    <div className="my-3 w-full max-w-full overflow-x-auto rounded-xl border border-[var(--ms-border)] bg-slate-900/[0.03] dark:bg-[#060b17]/65">
      <table className="w-full border-collapse text-left text-xs md:text-[13px]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#2563eb]/15 border-b border-[var(--ms-border)]">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-[var(--ms-border)]/60">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="hover:bg-white/[0.03] transition-colors">{children}</tr>
  ),
  th: ({ children }) => (
    <th className="px-3.5 py-2.5 font-display font-semibold text-[var(--ms-text)] whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3.5 py-2.5 text-[var(--ms-text-secondary)] align-top">
      {children}
    </td>
  ),
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ className, children, ...props }) => {
    const isHighlightedBlock = Boolean(
      className && (className.includes('language-') || className.includes('hljs'))
    );
    if (isHighlightedBlock) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#2563eb]/15 border border-[#3b82f6]/25 text-[12px] md:text-[13px] font-mono-tabular text-[#2563eb] dark:text-[#93c5fd] break-words"
        {...props}
      >
        {children}
      </code>
    );
  },
};

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ content }) => {
  return (
    <div className="ms-markdown min-w-0 max-w-full">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          rehypeSanitize,
          [rehypeHighlight, { detect: true, ignoreMissing: true }],
        ]}
        skipHtml={true}
        urlTransform={safeUrlTransform}
        components={MARKDOWN_COMPONENTS}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
