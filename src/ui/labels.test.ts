import { describe, expect, it } from 'vitest';
import type { ExerciseRequest } from '../domain/exercise';
import { describeExercise, describePhrase } from './labels';

const request: ExerciseRequest = {
  genre: 'pop',
  level: 'intermediate',
  key: 'G',
  tempo: 80,
  barCount: 4,
  chordVoicing: 'open', accompaniment: 'arpeggio',
  chordColor: 'triad',
  position: 'open',
  melodyGoal: 'none',
  seed: 77,
};

describe('describeExercise', () => {
  it('按法、色彩、把位與旋律目標和預設不同時才寫出來', () => {
    expect(describeExercise(request)).toBe('流行・中階・G 大調・80 BPM・4 小節・編號 77');
    expect(describeExercise({ ...request, chordVoicing: 'barre', chordColor: 'seventh', accompaniment: 'strum', position: 'fret5', melodyGoal: 'legato' })).toBe(
      '流行・中階・封閉和弦・七和弦・刷奏・第 5 把位・圓滑音・G 大調・80 BPM・4 小節・編號 77',
    );
  });

  it('藍調與爵士固定七和弦與刷奏，不必寫出來', () => {
    expect(describeExercise({ ...request, genre: 'jazz', chordColor: 'seventh', accompaniment: 'strum' })).toBe(
      '爵士・中階・G 大調・80 BPM・4 小節・編號 77',
    );
  });

  it('使用者的段落寫出名稱，不寫編號', () => {
    expect(describePhrase('副歌', { ...request, genre: 'blues', key: 'E', barCount: 2 })).toBe('我的段落「副歌」・藍調・E 調・80 BPM・2 小節');
  });

  it('參考段落時，寫出是哪一段與參考的程度，才能找回同一首', () => {
    expect(describeExercise({ ...request, reference: { name: '副歌', notes: [], likeness: 'contour' } })).toContain(
      '4 小節・參考「副歌」（節奏加旋律走向）・編號 77',
    );
  });
});
