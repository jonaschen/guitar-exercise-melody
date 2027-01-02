import { expect, test, type Page } from '@playwright/test';
import type { Exercise, ExerciseRequest } from '../src/domain/exercise';
import { durationOf } from '../src/domain/time';
import { generateExercise } from '../src/generation/generateExercise';
import { skipCountIn } from './controls';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const fretboard = (page: Page) => page.getByRole('img', { name: /^指板：/ });

const request: ExerciseRequest = {
  genre: 'pop', level: 'beginner', key: 'G', tempo: 80, barCount: 4, chordVoicing: 'open', accompaniment: 'arpeggio', chordColor: 'triad', position: 'open', melodyGoal: 'none', seed: 77,
};
function songOf(changed: Partial<ExerciseRequest> = {}): Exercise {
  const result = generateExercise({ ...request, ...changed });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}
/** 依序標示的弦格，連續相同的只算一次；休止是空字串。 */
const placesIn = ({ bars }: Exercise) =>
  bars
    .flatMap(({ melody }) => melody.map((event) => (event.kind === 'note' ? `${event.position.string}-${event.position.fret}` : '')))
    .filter((place, index, all) => place !== all[index - 1]);

/** 播放並記下每次標示改變的內容與時間（毫秒），直到停止或時間到。 */
async function watch(page: Page, milliseconds: number) {
  await button(page, '播放').click();
  return page.evaluate(async (duration) => {
    const seen: { place: string; label: string; time: number }[] = [];
    const start = performance.now();
    while (performance.now() - start < duration) {
      const place = document.querySelector<SVGElement>('.fretboard circle.playing')?.dataset['place'] ?? '';
      const label = document.querySelector('.fretboard svg')!.getAttribute('aria-label')!;
      if (place !== seen.at(-1)?.place) seen.push({ place, label, time: performance.now() - start });
      await new Promise(requestAnimationFrame);
    }
    return seen;
  }, milliseconds);
}

test('播放時依序標出每個音的弦格，時間和曲子一致', async ({ page }) => {
  const song = songOf();
  await page.goto('/');
  await expect(button(page, '播放')).toBeEnabled();
  await expect(fretboard(page)).toHaveCount(0);
  await page.getByRole('checkbox', { name: '指板' }).check();
  await expect(fretboard(page)).toHaveAccessibleName(/^指板：G 和弦，第 \d 弦/);
  await skipCountIn(page);
  const seen = await watch(page, 11_700); // 4 小節 12 秒
  expect(seen.map(({ place }) => place)).toEqual(placesIn(song));

  // 每個標示維持的時間，等於音的長度（相鄰的同音合在一起）
  const events = song.bars.flatMap(({ melody }) => melody);
  const lengths: number[] = [];
  let last = '';
  for (const event of events) {
    const place = event.kind === 'note' ? `${event.position.string}-${event.position.fret}` : '';
    const length = (durationOf(event.value) / 960) * 750;
    if (place === last && lengths.length > 0) lengths[lengths.length - 1]! += length;
    else lengths.push(length);
    last = place;
  }
  for (let index = 1; index < seen.length - 1; index++) {
    expect(Math.abs(seen[index + 1]!.time - seen[index]!.time - lengths[index]!), `第 ${index + 1} 個`).toBeLessThan(150);
  }
});

test('搖擺、循環加隨機靜音時，仍標出循環範圍內的音', async ({ page }) => {
  await page.goto('/');
  await expect(button(page, '播放')).toBeEnabled();
  await page.getByRole('radio', { name: '藍調' }).check();
  await button(page, '產生練習曲').click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText('藍調');
  const title = (await page.getByRole('heading', { level: 2 }).textContent())!;
  const [, key, tempo, seed] = /・([A-G]) 調・(\d+) BPM・12 小節・編號 (\d+)$/.exec(title)!;
  const song = songOf({ genre: 'blues', key: key!, tempo: Number(tempo), seed: Number(seed), barCount: 12, chordColor: 'seventh', accompaniment: 'strum' });

  await skipCountIn(page);
  await page.getByRole('checkbox', { name: '指板' }).check();
  await page.getByRole('combobox', { name: '循環起點' }).selectOption('2');
  await page.getByRole('combobox', { name: '循環終點' }).selectOption('2');
  await button(page, '循環').click();
  await page.getByRole('checkbox', { name: '隨機靜音' }).check();
  await expect(button(page, '播放')).toBeEnabled();
  const seen = (await watch(page, 7000)).map(({ place }) => place); // 一小節 3 秒，超過兩輪
  const bar = placesIn({ ...song, bars: [song.bars[1]!] });
  const rounds = [...bar, ...bar, ...bar].filter((place, index, all) => place !== all[index - 1]);
  expect(seen.length).toBeGreaterThan(bar.length);
  expect(seen).toEqual(rounds.slice(0, seen.length));
});
