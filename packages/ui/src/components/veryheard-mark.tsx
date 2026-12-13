// The Veryheard mark, as the Figma component `Logo/Veryheard` (node 44:389): a dark square with a white "V".
// Figma calls it a sample logo for mock-ups; it stands in until the real mark exists (Gordon, 2026-12-14, M0.6b).
// No token holds its 96 px box or its 56 px glyph, so those two values are written as Figma has them.

/** The square mark. Decorative: the page names Veryheard in its heading. */
export function VeryheardMark() {
  return (
    <div
      aria-hidden="true"
      className="flex size-[96px] shrink-0 items-center justify-center bg-bg-inverse font-bricolage-grotesque text-[56px] leading-[normal] font-[700] text-text-inverse"
    >
      V
    </div>
  );
}
