import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * 分層規則本身的測試（設計規劃 3.1）。
 *
 * 在 repo 內建立一個暫時的假專案，每個案例是一個只有一行 import 的檔案，
 * 再用 `npm run arch` 的同一份設定檢查它。假專案放在 repo 內，套件才解析得到。
 */
interface Case {
  file: string;
  code: string;
}

const allowed: Case[] = [
  { file: 'src/domain/ok.ts', code: `import './target';` },
  { file: 'src/generation/ok.ts', code: `import '../domain/target';` },
  { file: 'src/practice/ok.ts', code: `import '../domain/target';` },
  { file: 'src/application/ok-domain.ts', code: `import '../domain/target';` },
  { file: 'src/application/ok-generation.ts', code: `import '../generation/target';` },
  { file: 'src/application/ok-practice.ts', code: `import '../practice/target';` },
  { file: 'src/adapters/alphatab/ok-application.ts', code: `import '../../application/target';` },
  { file: 'src/adapters/alphatab/ok-domain.ts', code: `import '../../domain/target';` },
  { file: 'src/adapters/alphatab/ok-library.ts', code: `import '@coderline/alphatab';` },
  { file: 'src/adapters/browser/ok-domain.ts', code: `import '../../domain/target'; import type {} from '../../application/target';` },
  { file: 'src/ui/ok-application.ts', code: `import '../application/target';` },
  { file: 'src/ui/ok-react.ts', code: `import 'react';` },
  { file: 'src/ui/ok-domain-type.ts', code: `import type { T } from '../domain/target'; export type U = T;` },
  { file: 'src/main.tsx', code: `import './adapters/alphatab/target'; import './ui/target'; import 'react-dom/client';` },
  { file: 'src/domain/ok.test.ts', code: `import 'vitest'; import 'fast-check';` },
];

const forbidden: Case[] = [
  // 核心不得依賴框架、第三方套件或 Node
  { file: 'src/domain/bad-react.ts', code: `import 'react';` },
  { file: 'src/domain/bad-react-type.ts', code: `import type { ReactNode } from 'react'; export type N = ReactNode;` },
  { file: 'src/domain/bad-node.ts', code: `import 'node:fs';` },
  { file: 'src/domain/bad-uninstalled.ts', code: `import 'package-that-is-not-installed';` },
  { file: 'src/generation/bad-react.ts', code: `import 'react';` },
  { file: 'src/practice/bad-react.ts', code: `import 'react';` },
  { file: 'src/application/bad-react.ts', code: `import 'react';` },
  // 依賴只能由外往內
  { file: 'src/domain/bad-generation.ts', code: `import '../generation/target';` },
  { file: 'src/domain/bad-layer.test.ts', code: `import '../generation/target';` },
  { file: 'src/generation/bad-practice.ts', code: `import '../practice/target';` },
  { file: 'src/practice/bad-generation.ts', code: `import '../generation/target';` },
  { file: 'src/application/bad-adapter.ts', code: `import '../adapters/alphatab/target';` },
  { file: 'src/application/bad-ui.ts', code: `import '../ui/target';` },
  { file: 'src/adapters/alphatab/bad-ui.ts', code: `import '../../ui/target';` },
  { file: 'src/adapters/alphatab/bad-generation.ts', code: `import '../../generation/target';` },
  { file: 'src/adapters/alphatab/bad-react.ts', code: `import 'react';` },
  { file: 'src/adapters/browser/bad-alphatab.ts', code: `import '../alphatab/target';` },
  { file: 'src/adapters/browser/bad-generation.ts', code: `import '../../generation/target';` },
  { file: 'src/ui/bad-adapter.ts', code: `import '../adapters/alphatab/target';` },
  { file: 'src/ui/bad-generation.ts', code: `import '../generation/target';` },
  { file: 'src/ui/bad-domain-value.ts', code: `import '../domain/target';` },
  { file: 'src/ui/bad-main.ts', code: `import '../main';` },
  // 只有 adapters/alphatab 可以碰 AlphaTab，測試檔也一樣
  { file: 'src/ui/bad-alphatab.ts', code: `import '@coderline/alphatab';` },
  { file: 'src/ui/bad-alphatab.test.ts', code: `import '@coderline/alphatab';` },
  { file: 'src/application/bad-alphatab-type.ts', code: `import type { Settings } from '@coderline/alphatab'; export type S = Settings;` },
  // 不屬於任何一層的目錄不能成為漏洞
  { file: 'src/utils/bad-unlisted.ts', code: `import 'react';` },
  { file: 'src/domain/bad-utils.ts', code: `import '../utils/target';` },
];

const targets = ['domain', 'generation', 'practice', 'application', 'adapters/alphatab', 'ui', 'utils'].map(
  (layer): Case => ({ file: `src/${layer}/target.ts`, code: 'export type T = number;' }),
);

interface CruiseResult {
  summary: { violations: { from: string; rule: { name: string; severity: string } }[] };
}

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
let fixture: string;
let violations: CruiseResult['summary']['violations'];

beforeAll(async () => {
  fixture = await mkdtemp(path.join(repoRoot, '.arch-fixture-'));
  for (const { file, code } of [...targets, ...allowed, ...forbidden]) {
    const target = path.join(fixture, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, code);
  }
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      path.join(repoRoot, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs'),
      'src',
      '--config',
      path.join(repoRoot, '.dependency-cruiser.mjs'),
      '--output-type',
      'json',
    ],
    { cwd: fixture, maxBuffer: 64 * 1024 * 1024 },
  );
  violations = (JSON.parse(stdout) as CruiseResult).summary.violations;
}, 30_000);

afterAll(async () => {
  await rm(fixture, { recursive: true, force: true });
});

const errorsFrom = (file: string) =>
  violations.filter((v) => v.from === file && v.rule.severity === 'error').map((v) => v.rule.name);

describe('分層檢查', () => {
  it.each(allowed)('允許 $file：$code', ({ file }) => {
    expect(errorsFrom(file)).toEqual([]);
  });

  it.each(forbidden)('擋下 $file：$code', ({ file }) => {
    expect(errorsFrom(file)).not.toEqual([]);
  });
});
