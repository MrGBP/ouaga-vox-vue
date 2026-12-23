import { Fragment } from 'react';

/** Gras entre **…** ; tout le reste est affiché comme du texte, jamais comme du HTML. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
      : <Fragment key={i}>{part}</Fragment>);
}

/** Mise en forme simple des pages : « ## Titre », « - élément », **gras**, paragraphes séparés par une ligne vide. */
export default function RichText({ content }: { content: string }) {
  const blocks = content.replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground break-words">
      {blocks.map((block, i) => {
        const lines = block.split('\n');
        if (lines.every(l => /^[-•]\s+/.test(l)))
          return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^[-•]\s+/, ''))}</li>)}</ul>;
        if (/^##\s+/.test(lines[0]))
          return (
            <Fragment key={i}>
              <h2 className="pt-2 text-lg font-bold text-foreground">{lines[0].replace(/^##\s+/, '')}</h2>
              {lines.length > 1 && <p className="whitespace-pre-line">{inline(lines.slice(1).join('\n'))}</p>}
            </Fragment>
          );
        return <p key={i} className="whitespace-pre-line">{inline(block)}</p>;
      })}
    </div>
  );
}
