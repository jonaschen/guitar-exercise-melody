import { useEffect, useRef } from 'react';

const TYPING = 'textarea, select, [contenteditable], input:not([type=range], [type=radio], [type=checkbox])';
const PRESSED_BY_SPACE = 'button, summary, a, input:not([type=range])';

/**
 * 整頁有效的快速鍵，對應 `KeyboardEvent.key`。
 *
 * 輸入文字時不觸發。空白鍵也用來按下按鈕：用 Tab 移到按鈕上的人需要這個行為，所以保留；
 * 用滑鼠點過按鈕的人則會預期空白鍵是快速鍵，不是再按一次那個按鈕。
 */
export function useHotkeys(actions: Readonly<Record<string, () => void>>): void {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    let movedByTab = false;
    let handledSpace = false;

    const onPointerDown = () => {
      movedByTab = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') movedByTab = true;
      const action = Object.hasOwn(latest.current, event.key) ? latest.current[event.key] : undefined;
      if (!action || event.ctrlKey || event.altKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : document.body;
      if (target.closest(TYPING)) return;
      if (event.key === ' ') {
        if (movedByTab && target.closest(PRESSED_BY_SPACE)) return;
        handledSpace = true;
      }
      event.preventDefault();
      if (!event.repeat) action();
    };
    // Firefox 在放開空白鍵時才按下按鈕，所以放開時也要攔下
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== ' ' || !handledSpace) return;
      handledSpace = false;
      event.preventDefault();
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);
}
