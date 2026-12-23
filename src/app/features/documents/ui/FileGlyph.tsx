/** Folded page with a short format label, shared by the queue and document lists. */
export function FileGlyph({ name }: { name: string }) {
  const suffix = name.split(".").pop()?.toLowerCase();
  const label =
    suffix === "markdown" ? "md" : suffix === "docx" ? "doc" : suffix;
  return (
    <span aria-hidden="true" className="file-glyph" data-type={label}>
      <svg viewBox="0 0 30 34" fill="none" stroke="currentColor">
        <path
          d="M5 4Q5 1 8 1H19L28 10V30Q28 33 25 33H8Q5 33 5 30Z"
          fill="currentColor"
          fillOpacity=".07"
        />
        <path d="M19 1V8Q19 10 21 10H28" />
      </svg>
      <span>{label?.slice(0, 3)}</span>
    </span>
  );
}
