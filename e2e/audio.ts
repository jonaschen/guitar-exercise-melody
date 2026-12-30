import type { Page } from '@playwright/test';

/** 一小段（約 6 毫秒）聲音的最大振幅，與它在音訊時鐘上的時間（秒）。 */
interface Sound {
  time: number;
  peak: number;
}

declare global {
  interface Window {
    /** 送往喇叭的聲音，依時間排列，中間沒有遺漏。 */
    heard: Sound[];
    speaker?: BaseAudioContext;
  }
}

/** 低於這個振幅視為沒有聲音。 */
export const SILENCE = 0.002;

/**
 * 在送往喇叭的地方多接一個記錄器，連續記錄實際聽到的聲音。要在開啟網頁之前呼叫。
 *
 * 記錄器在音訊執行緒執行，再用訊息送回來，所以網頁或電腦忙碌時也不會漏掉不到 15 毫秒的節拍聲。
 */
export const listen = (page: Page) =>
  page.addInitScript(() => {
    window.heard = [];
    const recorder = `registerProcessor('recorder', class extends AudioWorkletProcessor {
      peak = 0;
      odd = false;
      process([channels]) {
        for (const channel of channels) for (const sample of channel) this.peak = Math.max(this.peak, Math.abs(sample));
        if (this.odd) {
          this.port.postMessage({ time: currentTime, peak: this.peak });
          this.peak = 0;
        }
        this.odd = !this.odd;
        return true;
      }
    });`;
    const recorderUrl = URL.createObjectURL(new Blob([recorder], { type: 'text/javascript' }));

    // AlphaTab 載入自己的音訊模組時，一起載入記錄器；它接上喇叭時就能立刻使用
    const worklets = Worklet.prototype as unknown as { addModule: (...args: unknown[]) => Promise<void> };
    worklets.addModule = new Proxy(worklets.addModule, {
      async apply(addModule, worklet: Worklet, args: unknown[]) {
        await Reflect.apply(addModule, worklet, [recorderUrl]);
        await Reflect.apply(addModule, worklet, args);
      },
    });
    const prototype = AudioNode.prototype as unknown as { connect: (...args: unknown[]) => AudioNode };
    prototype.connect = new Proxy(prototype.connect, {
      apply(connect, node: AudioNode, args: unknown[]) {
        if (args[0] instanceof AudioDestinationNode) {
          window.speaker = node.context;
          const tap = new AudioWorkletNode(node.context, 'recorder', { numberOfOutputs: 0 });
          tap.port.onmessage = ({ data }: MessageEvent<Sound>) => window.heard.push(data);
          Reflect.apply(connect, node, [tap]);
        }
        return Reflect.apply(connect, node, args);
      },
    });
  });

/**
 * 記錄一段時間的聲音。
 * @param action 開始記錄後要做的事。要量開頭的聲音時，在這裡按播放才不會漏掉
 */
export async function record(page: Page, milliseconds: number, action?: () => Promise<unknown>): Promise<Sound[]> {
  const from = await page.evaluate(() => window.speaker?.currentTime ?? 0);
  await action?.();
  await page.waitForTimeout(milliseconds);
  return page.evaluate((from) => window.heard.filter(({ time }) => time >= from), from);
}

/** 一段時間內聽到的最大振幅。 */
export const loudest = async (page: Page, milliseconds = 1600, action?: () => Promise<unknown>) =>
  Math.max(0, ...(await record(page, milliseconds, action)).map(({ peak }) => peak));

/** 聽到幾聲：安靜至少 60 毫秒後再變大聲，算新的一聲。 */
export function countSounds(sounds: Sound[]): number {
  const loud = sounds.filter(({ peak }) => peak > SILENCE);
  return loud.filter(({ time }, index) => index === 0 || time - loud[index - 1]!.time > 0.06).length;
}

/** 最長連續幾毫秒沒有聲音。 */
export function longestSilence(sounds: Sound[]): number {
  let longest = 0;
  let quietFrom: number | undefined;
  for (const { time, peak } of sounds) {
    if (peak > SILENCE) quietFrom = undefined;
    else longest = Math.max(longest, time - (quietFrom ??= time));
  }
  return longest * 1000;
}
