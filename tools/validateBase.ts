import { readFileSync } from 'node:fs';
import { argv, exit, stdout } from 'node:process';
import { readBases } from '../src/application/baseFile';
import { adviceFor, trialProblems } from '../src/application/baseReview';

/** 技能附的檢查工具，規則和網站匯入時是同一份程式。用 `npm run skill` 打包。 */
const files = argv.slice(2);
const print = (line: string) => stdout.write(`${line}\n`);
let isValid = files.length > 0;
if (files.length === 0) print('用法：node validate.mjs <基底檔案.json>…');
for (const file of files) {
  const result = readBases(readFileSync(file, 'utf8'));
  const problems = result.ok
    ? result.bases.flatMap((base) => trialProblems(base).map((problem) => `「${base.name}」${problem}`))
    : result.problems;
  isValid &&= problems.length === 0;
  print(`${file}：${problems.length === 0 ? '合格，可以匯入' : '不合格'}`);
  problems.forEach((problem) => print(`  錯誤：${problem}`));
  if (result.ok) result.bases.forEach((base) => adviceFor(base).forEach((advice) => print(`  建議：「${base.name}」${advice}`)));
}
exit(isValid ? 0 : 1);
