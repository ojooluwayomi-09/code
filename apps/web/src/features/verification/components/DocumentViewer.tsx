/** Shows an uploaded document: images inline, PDFs embedded with a fallback link. Links expire after 10 minutes. */
export function DocumentViewer({ url, mime, title }: { url: string | null; mime: string | null; title: string }) {
  if (!url) return <p className="text-sm text-ink-muted">No document attached.</p>;
  return (
    <div className="flex flex-col gap-2">
      {mime === 'application/pdf'
        ? <iframe src={url} title={title} className="h-[70vh] w-full rounded-control border border-line bg-surface" />
        : <img src={url} alt={title} className="max-h-[70vh] w-full rounded-control border border-line object-contain" />}
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-brand underline">Open in a new tab</a>
      <p className="text-xs text-ink-subtle">This link expires in 10 minutes. Opening this page is recorded.</p>
    </div>
  );
}
