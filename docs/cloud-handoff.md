# 雲端 Claude Code 交接文件

- 更新日期：2026-12-31
- 接手起點：Sprint 8 的 US-27；Sprint 9（US-35 配色、US-36 分解和弦、US-37 匯入基底、US-38 32 小節、US-39 基底的異常處理）已開發完成，等 Product Owner 試用；Sprint 6 已開發完成；Sprint 7（US-33 輸入自己的段落、US-34 參考段落產生新曲）已開發完成，等 Product Owner 試用；Sprint 5 已開發完成，等 Product Owner 試聽音量（US-29）、旋律（US-31）與 16 小節（US-32）並驗收；MVP（Sprint 1 至 4）已於 2026-12-31 以數拍練習為目的驗收通過

第 1 節給 Product Owner（你），第 2 節以後給接手的 Claude Code。

## 1. 給 Product Owner：怎麼開始

1. 開啟 [claude.ai/code](https://claude.ai/code)，選擇 `guitar-exercise-melody` 這個 repo 與 `main` 分支。
2. 環境用預設值即可，不需要加密鑰、環境變數或 setup script。
3. 貼上這段話：

   ```text
   請先讀 CLAUDE.md 和 docs/cloud-handoff.md，再讀 docs/design.md 與 docs/backlog.md。
   我已確認 backlog 的順序與驗收條件，請開始 Sprint 8 的 US-27。
   依照 TDD 進行，只做這一個 Story。完成後推到分支，用繁體中文告訴我做了什麼、怎麼驗收。
   ```

   第二句代表你同意 [backlog](backlog.md) 的內容。還沒看過的話，請先看完再貼。

4. 完成後 Claude 會建立 PR，CI 通過就合併，不必等你操作。合併後從 `main` 下載試用。
5. 想從新的對話繼續時，把 `US-27` 換成下一個編號。

### 試用後要修改

在 GitHub 開 issue，寫下看到什麼、原本期待什麼、怎樣算修好。新功能不用 issue，加進 [backlog](backlog.md)。

Claude 正在對話中時，直接告訴它 issue 編號即可。要從新的對話處理，貼上這段話，換成實際的編號：

```text
請先讀 CLAUDE.md 和 docs/cloud-handoff.md，再處理 GitHub issue #編號。
先重現問題、找出原因，再依照 TDD 修正；逐項完成 issue 的驗收條件，不要順便做別的事。
CI 通過後合併，用繁體中文告訴我原因、改了什麼、怎麼驗收。
```

**不需要上傳 skill。** 需要的規則都在 repo 裡，雲端會自動讀到。

有些事只能在電腦上驗收，見第 5 節。

## 2. 目前狀態

| 項目 | 狀態 |
| --- | --- |
| 設計規劃與 backlog | 完成，已 review 一輪 |
| Product Owner 確認 backlog | 以第 1 節的開工訊息為準 |
| 專案骨架、CI、套件設定 | EN-01 完成，指令見 [CLAUDE.md](../CLAUDE.md) |
| 固定曲子顯示並播放 | EN-02 完成，已於 2026-12-29 驗收 |
| 產生練習曲 | US-01 至 US-06 完成，旋律已於 2026-12-29 試聽通過 |
| 練習播放 | US-07 循環、US-08 分軌靜音與音量、US-09 預備拍、US-10 節拍器模式、US-11 數拍字幕完成，已於 2026-12-30 驗收 |
| 藍調 | US-12 的 12 小節和弦完成；US-13 的藍調旋律、US-14 的搖擺率滑桿與搖擺鈸、US-15 的自動搖擺率完成 |
| 爵士 | US-16 的初階 ii–V–I 完成 |
| 中階 | US-17 的節奏、跳進與速度完成 |
| 練習目標 | US-18 的和弦按法與色彩、US-19 的把位完成；US-20 的旋律目標、US-21 的停用說明與更改提示完成 |
| 更像歌、能練讀譜 | US-29 的音量平衡等試聽；US-30 的簡譜與譜面開關完成；US-31 有樂句的旋律與 US-32 的 16 小節等試聽 |
| AlphaTab 可行性 | 顯示、播放與游標已在瀏覽器驗證；改寫節拍器、搖擺游標、隱藏鼓軌、分軌控制與循環已由 SP-01 至 SP-03 確認 |

已經決定、不需要再問的事：

- MVP 做流行、藍調、爵士；電腦為主，平板橫放可用。
- User Story 放在 `docs/backlog.md`；錯誤與修改要求用 GitHub Issue。
- 純前端靜態網站，沒有後端。不使用 Tone.js、LLM 或 Vercel 服務。
- 程式碼與文件都走分支與 PR。CI 通過後由雲端 Claude 合併（Product Owner 於 2026-12-29 決定）。
- 電腦上的 Claude 每半小時拉下 `main` 測試，問題用 issue 回報。所以 `main` 要隨時能執行。

## 3. 工作規則

1. 一個 Story 或一個 issue 用一個分支、一個 PR，不混在一起。處理 issue 的 PR，說明要寫 `Closes #編號`，合併後 issue 會自動關閉，所以合併前要重新讀一次 issue 的留言，確認沒有新的補充。同一個對話可以接著做下一個，未處理的 issue 優先。
2. 依 [backlog 的 TDD 步驟與 Definition of Done](backlog.md#1-scrum-運作方式) 進行。不得為了讓測試通過而刪除或跳過測試。
3. 開工時把 Story 標為 🔄，完成時標為 ✅，與程式碼放在同一個 PR。
4. 不直接推到 `main`。CI 通過、可以乾淨合併時，自行合併 PR；CI 沒過不合併。
   PR 說明寫清楚要在電腦上驗證什麼。需要試聽或人工判斷的 Story，合併後仍維持 🔄，Product Owner 確認後才標 ✅。
5. 設計有改變時，在同一個 PR 更新 `design.md` 並說明原因。
6. 不修改 `數拍練習.md`。
7. repo 是公開的，不可放入個人資訊、密鑰或有版權的樂譜與音檔。
8. 回覆 Product Owner 用繁體中文，少用術語，先講結果與下一步。

## 4. 雲端環境

依[官方文件](https://code.claude.com/docs/en/cloud-environments) 2026-12-29 的內容：

| 項目 | 說明 | 對本專案的影響 |
| --- | --- | --- |
| Node | 預設 22，另有 24 | CI 使用 24；套件版本見下方「EN-01 注意事項」 |
| 瀏覽器 | 內建 `/usr/bin/google-chrome` | Playwright 直接用它 |
| 網路 | 預設可連 npm 與 GitHub；`cdn.playwright.dev`、`cdn.jsdelivr.net` 不在允許清單 | 不下載 Playwright 自帶的瀏覽器；查 AlphaTab 型別請看 `node_modules` |
| GitHub | `gh pr`、`gh issue` 會被擋（403） | 建立、合併 PR 與查詢都用內建 GitHub 工具或 `gh api` |
| 設定 | 讀得到 repo 內的檔案，讀不到本機的 `~/.claude` | 規則要寫進 repo |

### EN-01 注意事項

以下組合在 2026-12-29 實際解析過相依關係，沒有衝突：

| 套件 | 版本 | 套件 | 版本 |
| --- | --- | --- | --- |
| `typescript` | **6.0.3** | `@coderline/alphatab` | 1.10.0 |
| `react`、`react-dom` | 19.3.1 | `@coderline/alphatab-vite` | 1.10.0 |
| `vite` | 8.4.6 | `@vitejs/plugin-react` | 6.4.0 |
| `vitest` | 5.1.2 | `@testing-library/react` | 16.3.3 |
| `eslint` | 10.17.0 | `typescript-eslint` | 8.79.0 |
| `@playwright/test` | 1.66.1 | `fast-check` | 5.0.1 |
| `dependency-cruiser` | 18.9.1 | `jsdom` | 29.1.1 |

- **不要用 TypeScript 7**：`typescript-eslint` 8.79.0 只接受低於 6.1.0 的版本，`npm install` 會失敗。
- **`jsdom` 不要直接升到 31**：它需要 Node 22.22.2 以上或 24.15.0 以上。Product Owner 的電腦是 Node 24.14.0。
- **Playwright 設 `channel: 'chrome'`**，安裝時設環境變數 `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`。
- **AlphaTab 鎖定確切版本**，不要用 `^`。
- `@coderline/alphatab-vite` 會把字型與音色檔複製到 `public/font/` 與 `public/soundfont/`，兩者都要加進 `.gitignore`。
- 若推送 `.github/workflows/` 被 GitHub 拒絕，是授權缺少 `workflow` 權限。請 Product Owner 在電腦執行 `gh auth refresh -s workflow`，再到 Claude Code 執行 `/web-setup`。

## 5. 雲端做不到的事

雲端可以用無頭 Chrome 截圖與跑端對端測試，但聽不到聲音，目前查到的官方文件也沒有提到可以直接預覽執行中的網站。以下要由 Product Owner 在電腦上確認：

- 實際聽起來的音色、節奏與音量（EN-02，以及之後有聲音的 Story）
- 搖擺時游標看起來是否順、是否和聲音一起到（US-14）
- 每個 Sprint 的人工試聽項目

遇到這些 Story 時，先完成能自動測試的部分，再列出「在電腦上怎麼開、要聽什麼、怎樣算通過」，不要自行宣告通過。

電腦上的步驟：

```bash
git switch main
git pull
npm ci
npm run dev
```

以終端機顯示的 `Local:` 網址為準，不一定是 `localhost:5173`。這個埠被其他專案占用時，Vite 會自動改用 5174 等其他埠，照習慣開 5173 會看到別的網站。

## 6. 容易踩錯的地方

完整清單在 [CLAUDE.md](../CLAUDE.md)，已實測的 AlphaTab 行為在[設計規劃 7.1](design.md#71-已實測的行為)。最重要的一點：

**AlphaTab 官方文件說 MIDI 不含節拍器事件，1.10.0 實際上有。** 節拍器各種模式都靠改寫這些事件；如果全部刪光，它會自動補回整排節拍聲。

完整的契約測試在 `src/adapters/alphatab/alphaTabBehavior.test.ts`。下面的程式不需要瀏覽器就能單獨重現這一點。在裝好 `@coderline/alphatab` 的目錄存成 `probe.mjs`，用 `node probe.mjs` 執行：

```js
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as alphaTab from '@coderline/alphatab';

const dist = path.dirname(createRequire(import.meta.url).resolve('@coderline/alphatab'));
const soundFont = new Uint8Array(fs.readFileSync(path.join(dist, 'soundfont/default.sf3')));

const settings = new alphaTab.Settings();
const importer = new alphaTab.importer.AlphaTexImporter();
importer.initFromString('\\tempo 120 \\ts (4 4) 0.2.4 3.2.4 0.2.4 3.2.4 | 0.2.4 3.2.4 0.2.4 3.2.4', settings);
const score = importer.readScore();

// keep(beat) 決定第幾拍（從 0 起算）的節拍器聲要留下；音樂本身靜音，只聽節拍器
function audibleBeats(keep) {
  const midi = new alphaTab.midi.MidiFile();
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midi);
  new alphaTab.midi.MidiFileGenerator(score, settings, handler).generate();
  for (const track of midi.tracks) {
    for (let i = track.events.length - 1; i >= 0; i--) {
      const event = track.events[i];
      if (event.isMetronome && !keep(event.tick / 960)) track.events.splice(i, 1);
    }
  }

  const options = new alphaTab.synth.AudioExportOptions();
  options.soundFonts = [soundFont];
  options.sampleRate = 44100;
  options.masterVolume = 1;
  options.metronomeVolume = 1;
  for (let channel = 0; channel < 16; channel++) options.trackVolume.set(channel, 0);

  const exporter = new alphaTab.synth.AlphaSynthAudioExporter(options);
  exporter.loadSoundFont(soundFont);
  exporter.loadMidiFile(midi);
  exporter.setup();
  const left = [];
  for (let chunk; (chunk = exporter.render(500)); ) {
    for (let i = 0; i < chunk.samples.length; i += 2) left.push(chunk.samples[i]);
  }

  const samplesPerBeat = 44100 * 0.5; // 120 BPM
  return Array.from({ length: 8 }, (_, beat) => {
    const start = Math.round(beat * samplesPerBeat);
    const energy = left.slice(start, start + 4410).reduce((sum, x) => sum + x * x, 0);
    return energy > 1e-3 ? 'X' : '.';
  }).join('');
}

console.log('每拍      ', audibleBeats(() => true));            // XXXXXXXX
console.log('只響 2、4 ', audibleBeats((b) => b % 2 === 1));    // .X.X.X.X
console.log('響 1 靜 1 ', audibleBeats((b) => b < 4));          // XXXX....
console.log('全部刪除  ', audibleBeats(() => false));           // XXXXXXXX ← 自動補回
```
