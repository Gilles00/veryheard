// The page each app shows until its M0.11 shell (D-215): the mark, a title and one line, centred. Figma: customer
// 556:2185 / 556:2192, workspace 557:23965 / 557:23972, console 557:43528. Content is at most 480 px wide, as in
// Figma; no token holds that width. Each app passes its strings from its message catalogue (D-031).
import { VeryheardMark } from './veryheard-mark.tsx';

export interface PlaceholderProps {
  title: string;
  line: string;
}

export function Placeholder({ title, line }: PlaceholderProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-bg-default px-20">
      <div className="flex w-full max-w-[480px] flex-col items-center gap-12">
        <VeryheardMark />
        <div className="flex w-full flex-col gap-8 text-center">
          <h1 className="type-title text-text-primary">{title}</h1>
          <p className="type-body text-text-secondary">{line}</p>
        </div>
      </div>
    </main>
  );
}
