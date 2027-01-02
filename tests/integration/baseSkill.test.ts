import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import nodeProcess from 'node:process';
import { describe, expect, it } from 'vitest';
import { readBases } from '../../src/application/baseFile';
import { adviceFor } from '../../src/application/baseReview';
import { buildValidator, VALIDATOR } from '../../tools/buildSkill.mjs';

const SKILL = '.agents/skills/guitar-exercise-base';
const skill = readFileSync(`${SKILL}/SKILL.md`, 'utf8');
const examples = readdirSync(`${SKILL}/examples`).map((name) => `${SKILL}/examples/${name}`);
const baseIn = (file: string) => {
  const result = readBases(readFileSync(file, 'utf8'));
  if (!result.ok) throw new Error(result.problems.join());
  return result.bases[0]!;
};

describe('產生基底的技能', () => {
  it('附的檢查工具和網站用同一套規則；失敗時執行 npm run skill', async () => {
    expect(readFileSync(VALIDATOR, 'utf8')).toBe(await buildValidator());
  }, 30_000);

  it('開頭有名稱與說明，名稱和資料夾相同', () => {
    const [, header] = /^---\n([\s\S]*?)\n---\n/.exec(skill)!;
    expect(header).toContain('name: guitar-exercise-base');
    expect(/^description: (.+)$/m.exec(header!)![1]!.length).toBeLessThan(1024);
  });

  it.each(examples)('%s：合格，而且沒有聽感方面的建議', (file) => {
    expect(adviceFor(baseIn(file))).toEqual([]);
    expect(execFileSync(nodeProcess.execPath, [VALIDATOR, file], { encoding: 'utf8' })).toContain('合格，可以匯入');
  });

  it('說明文件中的範例也讀得進來', () => {
    expect(readBases(skill).ok).toBe(true);
  });

  it('不合格時指出問題，並以失敗結束', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'base-'));
    const file = path.join(folder, 'bad.json');
    try {
      writeFileSync(file, readFileSync(examples[0]!, 'utf8').replace(':4', ':2'));
      const { status, stdout } = spawnSync(nodeProcess.execPath, [VALIDATOR, file], { encoding: 'utf8' });
      expect(status).toBe(1);
      expect(stdout).toMatch(/不合格[\s\S]*錯誤：第 1 小節/);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it('檔案不存在時說明，不會印出程式錯誤；Windows 的 UTF-16 檔案也讀得到', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'base-'));
    const file = path.join(folder, 'utf16.json');
    try {
      writeFileSync(file, `\ufeff${readFileSync(examples[0]!, 'utf8')}`, 'utf16le');
      const { status, stdout, stderr } = spawnSync(nodeProcess.execPath, [VALIDATOR, path.join(folder, 'none.json'), file], { encoding: 'utf8' });
      expect([status, stderr]).toEqual([1, '']);
      expect(stdout).toMatch(/none\.json：不合格\n {2}錯誤：讀不到這個檔案[\s\S]*utf16\.json：合格/);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it('聽感建議：大跳、不重複、停在不穩定的音、第一個音不在和弦內', () => {
    const base = (melodies: string[], chord = 'G') => {
      const result = readBases(JSON.stringify({
        format: 'guitar-exercise-base', version: 1, name: 'x', genre: 'pop', key: 'G', tempo: 80, accompaniment: 'strum',
        bars: melodies.map((melody) => ({ chord, melody })),
      }));
      if (!result.ok) throw new Error(result.problems.join());
      return adviceFor(result.bases[0]!).join();
    };
    const bad = base(["4:2 4':2", '1,:2. 1,:4', "4':1", '4:4 2:2.']);
    for (const mentioned of ['音域', '大跳', '不好記', '第一個音', '像結束']) expect(bad).toContain(mentioned);
    expect(base(['1:1', '1:1', '1:1', '1:1'])).toContain('單調');
    expect(base(['6:1'], 'Em')).toBe(''); // 小調的感覺
  });
});
