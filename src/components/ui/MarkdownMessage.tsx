import React from 'react';

type InlinePart = string | React.ReactElement;

function inlineMarkdown(text: string): InlinePart[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-inherit">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="rounded bg-black/30 px-1 py-0.5 font-mono text-[0.9em]">{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

interface MarkdownMessageProps {
  content: string;
  className?: string;
}

export default function MarkdownMessage({ content, className = '' }: MarkdownMessageProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactElement[] = [];
  let paragraph: string[] = [];
  let listItems: Array<{ text: string; ordered: boolean }> = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const text = paragraph.join(' ').trim();
    if (text) blocks.push(<p key={`p-${blocks.length}`}>{inlineMarkdown(text)}</p>);
    paragraph = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    const ordered = listItems[0].ordered;
    const Tag = ordered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`list-${blocks.length}`}
        className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-1 pl-5 marker:text-current/60`}
      >
        {listItems.map((item, index) => <li key={index}>{inlineMarkdown(item.text)}</li>)}
      </Tag>
    );
    listItems = [];
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      return;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    const boldHeading = line.match(/^\*\*(.+?)\*\*:?$/);
    const unordered = line.match(/^[-*]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    const quote = line.match(/^>\s?(.+)$/);

    if (heading || boldHeading || quote) {
      flushParagraph();
      flushList();
    }

    if (heading) {
      const level = heading[1].length;
      const classes =
        level === 1
          ? 'text-base'
          : level === 2
            ? 'text-sm'
            : level === 3
              ? 'text-[0.95em]'
              : 'text-[0.9em]';
      blocks.push(
        <h3 key={`h-${blocks.length}`} className={`${classes} font-semibold leading-snug text-inherit`}>
          {inlineMarkdown(heading[2])}
        </h3>
      );
    } else if (boldHeading) {
      blocks.push(
        <h4 key={`h-${blocks.length}`} className="pt-0.5 text-[0.95em] font-semibold leading-snug text-inherit">
          {inlineMarkdown(boldHeading[1])}
        </h4>
      );
    } else if (unordered || ordered) {
      flushParagraph();
      const isOrdered = Boolean(ordered);
      if (listItems.length && listItems[0].ordered !== isOrdered) flushList();
      listItems.push({ text: (ordered ?? unordered)![1], ordered: isOrdered });
    } else if (quote) {
      blocks.push(
        <blockquote key={`q-${blocks.length}`} className="border-l-2 border-current/30 pl-3 italic opacity-80">
          {inlineMarkdown(quote[1])}
        </blockquote>
      );
    } else {
      flushList();
      paragraph.push(line);
    }
  });

  flushParagraph();
  flushList();

  return <div className={`space-y-2 break-words ${className}`}>{blocks}</div>;
}
