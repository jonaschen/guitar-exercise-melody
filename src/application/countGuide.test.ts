import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../domain/exercise';
import type { CountLabel } from '../domain/playback';
import { generateExercise } from '../generation/generateExercise';
import { CountGuide } from './countGuide';
import type { ScoreView, TransportState } from './ports';

/** 初階最快只有 90 BPM，到不了精簡的門檻，所以產生後直接改速度。 */
function exerciseAt(tempo: number): Exercise {
  const result = generateExercise({
    genre: 'pop', level: 'beginner', key: 'G', tempo: 80, barCount: 4, seed: 77,
    chordVoicing: 'open', accompaniment: 'strum', chordColor: 'triad', position: 'open', melodyGoal: 'none',
  });
  if (!result.ok) throw new Error(result.reason);
  return { ...result.exercise, request: { ...result.exercise.request, tempo } };
}

function setUp() {
  let state: TransportState = { status: 'paused' };
  let notify = () => {};
  const view = { show: vi.fn<ScoreView['show']>(), setLabels: vi.fn<ScoreView['setLabels']>() };
  const guide = new CountGuide(view, {
    getState: () => state,
    onStateChange: (listener) => {
      notify = listener;
      return () => {};
    },
  });
  const become = (status: 'playing' | 'paused') => {
    state = { status };
    notify();
  };
  return { guide, view, become };
}
const texts = (labels: readonly CountLabel[] | undefined) => labels?.map(({ text }) => text);

describe('CountGuide', () => {
  let { guide, view, become } = setUp();
  beforeEach(() => ({ guide, view, become } = setUp()));
  const latest = () => texts(view.setLabels.mock.lastCall?.[0]);

  it('一開始用傳統數法，和曲子一起顯示', () => {
    guide.show(exerciseAt(80));
    expect(texts(view.show.mock.lastCall![1])!.slice(0, 8)).toEqual(['1', '2', '3', '4', '1', '2', '&', '3']);
    expect(view.setLabels).not.toHaveBeenCalled();
  });

  it('切換數法與關閉立即生效，播放中也一樣；換曲後保留', () => {
    guide.show(exerciseAt(80));
    become('playing');
    guide.setStyle('takadimi');
    expect(latest()!.slice(4, 8)).toEqual(['Ta', 'Ta', 'di', 'Ta']);
    guide.setStyle('off');
    expect(latest()).toEqual([]);
    guide.show(exerciseAt(80));
    expect(view.show.mock.lastCall![1]).toEqual([]);
  });

  it('依實際播放的速度精簡；字幕沒變就不重新繪譜', () => {
    guide.show(exerciseAt(150));
    guide.setSpeed(1.05); // 158 BPM
    expect(view.setLabels).not.toHaveBeenCalled();
    guide.setSpeed(1.1); // 165 BPM
    expect(latest()).not.toContain('&');
    guide.setSpeed(1);
    expect(latest()).toContain('&');
    expect(view.setLabels).toHaveBeenCalledTimes(2);
  });

  it('以畫面顯示的整數 BPM 判斷門檻', () => {
    guide.show(exerciseAt(145));
    guide.setSpeed(1.1); // 159.5，顯示為 160 BPM
    expect(latest()).not.toContain('&');
  });

  it('播放中調速跨過門檻時，停下來才更新', () => {
    guide.show(exerciseAt(150));
    become('playing');
    guide.setSpeed(1.2);
    expect(view.setLabels).not.toHaveBeenCalled();
    become('paused');
    expect(latest()).not.toContain('&');
    become('playing');
    become('paused');
    expect(view.setLabels).toHaveBeenCalledOnce();
  });
});
