import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../domain/exercise';
import { generateExercise } from '../generation/generateExercise';
import { FeelGuide } from './feelGuide';
import { DEFAULT_FEEL, plannerFor, type FeelSettings, type PracticeFeel } from './practice';

/** 初階最快只有 90 BPM，所以產生後直接改速度。 */
function song(genre: 'pop' | 'blues', tempo = 80): Exercise {
  const result = generateExercise({
    genre, level: 'beginner', key: 'A', tempo: 80, barCount: genre === 'pop' ? 4 : 12, seed: 1,
    chordVoicing: 'open', accompaniment: 'strum', chordColor: genre === 'pop' ? 'triad' : 'seventh', position: 'open', melodyGoal: 'none',
  });
  if (!result.ok) throw new Error(result.reason);
  return { ...result.exercise, request: { ...result.exercise.request, tempo } };
}
const eighths = { mode: 'eighths', accentFirstBeat: true, singleBeat: 1, gap: null, randomMute: null } as const;

describe('plannerFor', () => {
  const plan = (settings: Partial<FeelSettings>, exercise: Exercise) =>
    plannerFor({ ...DEFAULT_FEEL, metronome: eighths, ...settings })(exercise);

  it('搖擺的曲子，譜上的反拍與反拍的節拍器聲一起平移', () => {
    const { clicks, toPlaybackTick } = plan({ swing: 2 }, song('blues'));
    expect(toPlaybackTick(480)).toBe(640);
    expect(clicks.slice(0, 4).map(({ tick }) => tick)).toEqual([0, 640, 960, 1600]);
    expect(clicks).toHaveLength(12 * 8);
  });

  it.each([3, 'auto'] as const)('直拍的曲子不受搖擺率影響（%s）', (swing) => {
    const { clicks, toPlaybackTick } = plan({ swing }, song('pop'));
    expect(toPlaybackTick(480)).toBe(480);
    expect(clicks.slice(0, 4).map(({ tick }) => tick)).toEqual([0, 480, 960, 1440]);
  });

  it('每小節一下在反拍時，依搖擺率平移；在正拍時不動', () => {
    const first = (singleBeat: number, swing: number, genre: 'pop' | 'blues' = 'blues') =>
      plan({ metronome: { ...eighths, mode: 'single', singleBeat }, swing }, song(genre)).clicks[0]!.tick;
    expect([first(2.5, 1), first(2.5, 2), first(2.5, 3)]).toEqual([1440, 1600, 1680]);
    expect(first(2, 3)).toBe(960);
    expect(first(2.5, 3, 'pop')).toBe(1440);
  });

  it('間隙靜音由循環的起點算起；搖擺時，靜的小節不變', () => {
    const gap = { on: 1, off: 1, mutesMusic: true };
    const planner = plannerFor({ ...DEFAULT_FEEL, metronome: { ...eighths, gap }, swing: 3 });
    const soundingBars = (first?: number) => [
      ...new Set(planner(song('blues'), first === undefined ? null : { first, last: 12 }).clicks.map(({ tick }) => Math.floor(tick / 3840))),
    ];
    expect(soundingBars()).toEqual([0, 2, 4, 6, 8, 10]);
    expect(soundingBars(2)).toEqual([1, 3, 5, 7, 9, 11]);
    expect(planner(song('blues'), { first: 2, last: 12 }).mutedBars).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it('預設是自動，依曲子的速度乘上播放倍率決定', () => {
    expect(DEFAULT_FEEL.swing).toBe('auto');
    const offbeat = (tempo: number, speed: number) => plan({ speed }, song('blues', tempo)).toPlaybackTick(480);
    expect(offbeat(80, 1)).toBe(720); // 3.0
    expect(offbeat(180, 1)).toBe(640); // 2.0
    expect(offbeat(150, 1.2)).toBe(640); // 有效速度 180
    expect(offbeat(300, 0.5)).toBe(660); // 有效速度 150，2.2
  });
});

describe('FeelGuide', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function setUp() {
    const player = { apply: vi.fn<PracticeFeel['apply']>() };
    const guide = new FeelGuide(player);
    const latest = (exercise = song('blues')) => player.apply.mock.lastCall![0](exercise);
    return { player, guide, latest };
  }

  it('分別改節拍器、搖擺率與速度時，其他項保留', () => {
    const { guide, latest } = setUp();
    expect(guide.swing).toBe('auto');
    guide.setSwing(2);
    expect(guide.swing).toBe(2);
    guide.setMetronome({ mode: 'backbeat', accentFirstBeat: true, singleBeat: 1, gap: null, randomMute: null });
    expect(latest().toPlaybackTick(480)).toBe(640);
    expect(latest().clicks.slice(0, 2).map(({ tick }) => tick)).toEqual([960, 2880]);
    guide.setSpeed(1.2);
    guide.setSwing('auto');
    vi.runAllTimers();
    expect(latest(song('blues', 150)).toPlaybackTick(480)).toBe(640);
    expect(latest().clicks[0]!.tick).toBe(960);
  });

  it('換節拍器立即套用；拖曳搖擺率或速度時，停下來才套用一次', () => {
    const { player, guide, latest } = setUp();
    guide.setMetronome(eighths);
    expect(player.apply).toHaveBeenCalledTimes(1);
    for (const ratio of [2.1, 2.6, 2]) {
      guide.setSwing(ratio);
      vi.advanceTimersByTime(50);
    }
    guide.setSpeed(0.9);
    expect(player.apply).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    expect(player.apply).toHaveBeenCalledTimes(2);
    expect(latest().toPlaybackTick(480)).toBe(640);
  });

  it('等待期間換了節拍器，就一起套用，不會再套用第二次', () => {
    const { player, guide } = setUp();
    guide.setSwing(2);
    guide.setMetronome(eighths);
    vi.runAllTimers();
    expect(player.apply).toHaveBeenCalledTimes(1);
  });
});
