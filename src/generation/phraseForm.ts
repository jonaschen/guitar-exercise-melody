/** 一小節在整首中的角色。 */
export interface BarPlan {
  /** 節奏的代號，相同代號的小節用同一個節奏 */
  rhythm: string;
  /** 照著第幾小節的走向再唱一次，由 0 起算 */
  echoes?: number;
  /** 重複時整句移高，而不是停在原來的高度 */
  isRaised?: boolean;
  /** 一句的最後一小節：問句聽起來還沒說完，答句則說完了 */
  ending?: 'question' | 'answer';
  /** 整首的最高點在這一小節 */
  isPeak?: boolean;
  /** AABA 的 B 段，和弦與主題不同 */
  isBridge?: boolean;
}

const motif: BarPlan = { rhythm: 'a' };
const question: BarPlan = { rhythm: 'b', ending: 'question' };
const answer = (rhythm: string): BarPlan => ({ rhythm, ending: 'answer' });
const inBridge = (plan: BarPlan): BarPlan => ({ ...plan, isBridge: true });
const echo = (source: number, plan: BarPlan): BarPlan => ({ ...plan, echoes: source });

/** 照唱 32 小節的 A 段，結尾另外安排。 */
const THEME = [motif, question, motif, answer('c'), motif, question, { rhythm: 'd' }].map((plan, bar) => echo(bar, plan));

/**
 * 各種長度的樂句安排。開頭 2 小節是整首的主題，之後重複、變化，再收尾。
 * 好記的關鍵是重複，所以有一半以上的小節直接來自主題。
 */
export const PHRASE_FORMS: Readonly<Record<number, readonly BarPlan[]>> = {
  // 問、答：答句以移高的主題開始
  4: [motif, question, { ...echo(0, motif), isRaised: true, isPeak: true }, answer('c')],
  // 前 4 小節唱一次，後 4 小節由主題開始，再帶到最高點
  8: [motif, question, echo(0, motif), answer('c'), echo(0, motif), echo(1, question), { rhythm: 'd', isPeak: true }, answer('e')],
  // 藍調的 A A B：同一句唱兩次，第三句回應
  12: [
    motif, question, echo(0, motif), answer('c'),
    echo(0, motif), echo(1, question), echo(2, motif), echo(3, answer('c')),
    { rhythm: 'd', isPeak: true }, echo(8, { rhythm: 'd' }), echo(0, motif), answer('e'),
  ],
  // A A B A：主題唱兩次，換一段，再回到主題
  16: [
    motif, question, echo(0, motif), answer('c'),
    echo(0, motif), echo(1, question), echo(2, motif), echo(3, answer('c')),
    inBridge({ rhythm: 'd' }), inBridge({ rhythm: 'e', ending: 'question' }),
    inBridge({ ...echo(8, { rhythm: 'd' }), isRaised: true, isPeak: true }), inBridge({ rhythm: 'e', ending: 'question' }),
    echo(0, motif), echo(1, question), echo(2, motif), answer('f'),
  ],
  // 每段 8 小節的 A A B A：第一次 A 停在問句，第二次才說完
  32: [
    motif, question, echo(0, motif), answer('c'), echo(0, motif), echo(1, question), { rhythm: 'd' }, { rhythm: 'e', ending: 'question' },
    ...THEME, answer('f'),
    inBridge({ rhythm: 'g' }), inBridge({ rhythm: 'h', ending: 'question' }),
    inBridge(echo(16, { rhythm: 'g' })), inBridge({ rhythm: 'h', ending: 'question' }),
    inBridge(echo(16, { rhythm: 'g' })), inBridge(echo(17, { rhythm: 'h', ending: 'question' })),
    inBridge({ ...echo(16, { rhythm: 'g' }), isRaised: true, isPeak: true }), inBridge({ rhythm: 'h', ending: 'question' }),
    ...THEME, answer('i'),
  ],
};
