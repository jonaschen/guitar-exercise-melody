import { readFileSync } from 'node:fs';
import { argv, exit, stdout } from 'node:process';
import { readBases } from '../src/application/baseFile';
import { adviceFor, trialProblems } from '../src/application/baseReview';
import { decodeText } from '../src/application/baseText';

/** 技能附的檢查工具，規則和網站匯入時是同一份程式。用 `npm run skill` 打包。 */
const files = argv.slice(2);
const print = (line: string) => stdout.write(`${line}\n`);
let isValid = files.length > 0;
if (files.length === 0) print('用法：node validate.mjs <基底檔案.json>…');
for (const file of files) isValid = validate(file) && isValid;
exit(isValid ? 0 : 1);

function validate(file: string): boolean {
  const text = contentOf(file);
  if (text === null) {
    print(`${file}：不合格\n  錯誤：讀不到這個檔案，請確認路徑`);
    return false;
  }
  const result = readBases(text);
  const problems = result.ok
    ? result.bases.flatMap((base) => trialProblems(base).map((problem) => `「${base.name}」${problem}`))
    : result.problems;
  print(`${file}：${problems.length === 0 ? '合格，可以匯入' : '不合格'}`);
  problems.forEach((problem) => print(`  錯誤：${problem}`));
  if (result.ok) result.bases.forEach((base) => adviceFor(base).forEach((advice) => print(`  建議：「${base.name}」${advice}`)));
  return problems.length === 0;
}

function contentOf(file: string): string | null {
  try {
    return decodeText(readFileSync(file));
  } catch {
    return null;
  }
}
