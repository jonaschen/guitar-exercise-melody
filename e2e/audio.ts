import type { Page } from '@playwright/test';

declare global {
  interface Window {
    /** 送往喇叭的聲音，每 5 毫秒一格的最大振幅；漏接的地方是 NaN。 */
    heard: number[];
    /** 把還沒讀的聲音記進 heard。 */
    catchUp: () => void;
  }
}

/** 低於這個振幅視為沒有聲音。 */
export const SILENCE = 0.002;
const BLOCK_MILLISECONDS = 5;

/**
 * 在送往喇叭的地方多接一個分析器，連續記錄實際聽到的聲音。要在開啟網頁之前呼叫。
 *
 * 分析器保留最近約 0.7 秒的取樣，每次依音訊時鐘讀出還沒讀過的部分，
 * 所以網頁忙碌而停頓時，不到 15 毫秒的節拍聲也不會漏掉。
 */
export const listen = (page: Page) =>
  page.addInitScript((blockMilliseconds) => {
    window.heard = [];
    window.catchUp = () => {};
    const prototype = AudioNode.prototype as unknown as { connect: (...args: unknown[]) => AudioNode };
    prototype.connect = new Proxy(prototype.connect, {
      apply(connect, node: AudioNode, args: unknown[]) {
        if (args[0] instanceof AudioDestinationNode) {
          const { context } = node;
          const analyser = new AnalyserNode(context, { fftSize: 32768 });
          const samples = new Float32Array(analyser.fftSize);
          const blockSize = Math.round((context.sampleRate * blockMilliseconds) / 1000);
          let blocksRead = Math.floor((context.currentTime * context.sampleRate) / blockSize);
          window.catchUp = () => {
            const now = Math.round(context.currentTime * context.sampleRate);
            const blocksPlayed = Math.floor(now / blockSize);
            analyser.getFloatTimeDomainData(samples); // 最後一個取樣對應 now
            for (; blocksRead < blocksPlayed; blocksRead++) {
              const from = samples.length - (now - blocksRead * blockSize);
              window.heard.push(
                from < 0 ? NaN : samples.subarray(from, from + blockSize).reduce((peak, x) => Math.max(peak, Math.abs(x)), 0),
              );
            }
          };
          setInterval(() => window.catchUp(), 50);
          Reflect.apply(connect, node, [analyser]);
        }
        return Reflect.apply(connect, node, args);
      },
    });
  }, BLOCK_MILLISECONDS);

/**
 * 記錄一段時間的聲音，每 5 毫秒一格的最大振幅。
 * @param action 開始記錄後要做的事。要量開頭的聲音時，在這裡按播放才不會漏掉
 */
export async function record(page: Page, milliseconds: number, action?: () => Promise<unknown>): Promise<number[]> {
  const read = () =>
    page.evaluate(() => {
      window.catchUp();
      return window.heard.length;
    });
  const from = await read();
  await action?.();
  await page.waitForTimeout(milliseconds);
  const to = await read();
  const peaks = await page.evaluate(([from, to]) => window.heard.slice(from, to), [from, to] as const);
  // NaN 傳回時仍是 NaN
  if (peaks.some(Number.isNaN)) throw new Error('網頁停頓太久，有一段聲音沒有量到');
  return peaks;
}

/** 一段時間內聽到的最大振幅。 */
export const loudest = async (page: Page, milliseconds = 1600, action?: () => Promise<unknown>) =>
  Math.max(0, ...(await record(page, milliseconds, action)));

/** 聽到幾聲：安靜至少 60 毫秒後再變大聲，算新的一聲。 */
export function countSounds(peaks: number[]): number {
  let count = 0;
  let quiet = Infinity;
  for (const peak of peaks) {
    if (peak <= SILENCE) quiet += BLOCK_MILLISECONDS;
    else {
      if (quiet >= 60) count++;
      quiet = 0;
    }
  }
  return count;
}

/** 最長連續幾毫秒沒有聲音。 */
export function longestSilence(peaks: number[]): number {
  let longest = 0;
  let current = 0;
  for (const peak of peaks) {
    current = peak <= SILENCE ? current + BLOCK_MILLISECONDS : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}
