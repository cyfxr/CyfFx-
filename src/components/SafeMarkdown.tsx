import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#F3F4F6]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#D1D5DB]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SafeMarkdown: React.FC<{ content: string }> = ({ content }) => {
  const trimmed = (content || '').trim();
  if (!trimmed) {
    return (
      <p className="text-[#8B92A0] text-[15px] leading-relaxed">
        No written explanation has been added to this lesson yet.
      </p>
    );
  }

  const blocks = trimmed.split(/\n{2,}/);

  return (
    <div className="space-y-5 max-w-[70ch]">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trimEnd());
        const firstLine = lines[0]?.trim() || '';

        if (firstLine.startsWith('### ')) {
          return (
            <div key={bIdx} className="pt-2 space-y-3">
              <h3 className="text-lg font-semibold tracking-tight text-[#F3F4F6]">
                {firstLine.slice(4)}
              </h3>
              {lines.length > 1 && (
                <p className="text-[15.5px] leading-[1.7] text-[#C5CBD6]">
                  {renderInline(lines.slice(1).join(' '))}
                </p>
              )}
            </div>
          );
        }

        if (firstLine.startsWith('## ')) {
          return (
            <div key={bIdx} className="pt-3 space-y-3">
              <h2 className="text-[22px] font-semibold tracking-tight text-[#F3F4F6]">
                {firstLine.slice(3)}
              </h2>
              {lines.length > 1 && (
                <p className="text-[15.5px] leading-[1.7] text-[#C5CBD6]">
                  {renderInline(lines.slice(1).join(' '))}
                </p>
              )}
            </div>
          );
        }

        if (firstLine.startsWith('# ')) {
          return (
            <h1 key={bIdx} className="text-2xl font-bold tracking-tight text-[#F3F4F6] pt-2">
              {firstLine.slice(2)}
            </h1>
          );
        }

        if (lines.every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={bIdx} className="space-y-2.5 pl-5 list-disc marker:text-[#C8A96A]">
              {lines.map((line, lIdx) => (
                <li key={lIdx} className="text-[15.5px] leading-[1.65] text-[#C5CBD6]">
                  {renderInline(line.trim().slice(2))}
                </li>
              ))}
            </ul>
          );
        }

        if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
          return (
            <ol key={bIdx} className="space-y-2.5 pl-5 list-decimal marker:text-[#C8A96A] marker:font-mono">
              {lines.map((line, lIdx) => (
                <li key={lIdx} className="text-[15.5px] leading-[1.65] text-[#C5CBD6]">
                  {renderInline(line.trim().replace(/^\d+\.\s+/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bIdx} className="text-[15.5px] leading-[1.72] text-[#C5CBD6]">
            {renderInline(lines.join(' '))}
          </p>
        );
      })}
    </div>
  );
};
