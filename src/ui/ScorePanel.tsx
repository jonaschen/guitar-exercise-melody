import { useEffect, useRef } from 'react';

/** 樂譜由外部繪製在 surface 裡，這裡只負責把它放進畫面。 */
export function ScorePanel({ surface }: { surface: HTMLElement }) {
  const container = useRef<HTMLElement>(null);
  useEffect(() => {
    container.current?.append(surface);
    return () => surface.remove();
  }, [surface]);
  return <section ref={container} aria-label="樂譜" />;
}
