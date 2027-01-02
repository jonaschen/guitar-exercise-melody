import { model, type Settings } from '@coderline/alphatab';
import type { Theme } from '../../application/theme';

/** 樂譜是 AlphaTab 畫的圖，不會跟著網頁的 CSS 換色。[音符與文字, 次要聲部, 譜線, 小節線, 小節編號] */
const COLORS: Record<Theme, readonly [string, string, string, string, string]> = {
  dark: ['#ece8df', '#989ca8', '#5b6070', '#989ca8', '#e5a95a'],
  light: ['#232220', '#686258', '#a59e92', '#686258', '#b86f18'],
};

/** 設定之後要重新繪譜才看得到。 */
export function applyColors({ display: { resources } }: Settings, theme: Theme): void {
  const [main, secondary, staffLine, barLine, barNumber] = COLORS[theme].map((color) => model.Color.fromJson(color)!);
  Object.assign(resources, {
    mainGlyphColor: main,
    secondaryGlyphColor: secondary,
    scoreInfoColor: main,
    staffLineColor: staffLine,
    barSeparatorColor: barLine,
    barNumberColor: barNumber,
  });
}
