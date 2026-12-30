import type { Page } from '@playwright/test';

declare global {
  interface Window {
    heard: AnalyserNode[];
  }
}

/** 低於這個振幅視為沒有聲音。 */
export const SILENCE = 0.002;

/** 在送往喇叭的地方多接一個分析器，量測實際聽到的聲音。要在開啟網頁之前呼叫。 */
export const listen = (page: Page) =>
  page.addInitScript(() => {
    window.heard = [];
    const prototype = AudioNode.prototype as unknown as { connect: (...args: unknown[]) => AudioNode };
    prototype.connect = new Proxy(prototype.connect, {
      apply(connect, node: AudioNode, args: unknown[]) {
        if (args[0] instanceof AudioDestinationNode) {
          const analyser = new AnalyserNode(node.context, { fftSize: 2048 });
          window.heard.push(analyser);
          Reflect.apply(connect, node, [analyser]);
        }
        return Reflect.apply(connect, node, args);
      },
    });
  });

/** 一段時間內聽到的最大振幅。 */
export const loudest = (page: Page, milliseconds = 1600) =>
  page.evaluate(async (duration) => {
    const samples = new Float32Array(2048);
    let peak = 0;
    const start = performance.now();
    while (performance.now() - start < duration) {
      for (const analyser of window.heard) {
        analyser.getFloatTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return peak;
  }, milliseconds);
