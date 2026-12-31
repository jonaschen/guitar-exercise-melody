# 吉他練習曲產生器

選好曲風、程度與練習目標，立刻產生一首吉他練習曲，附五線譜、簡譜與和弦圖，並能播放、調速、循環，邊看譜邊練。

> **目前狀態：第一個可用版本（MVP）已完成並通過驗收；之後改善了旋律與音量，加入簡譜與 16 小節，正在試用。**
> 進度以 [docs/backlog.md](docs/backlog.md) 為準。

## 功能

- **曲風**：流行、藍調、爵士；4、8、16 小節，藍調為 12 小節
- **程度**：初階、中階
- **練習目標**：開放或封閉和弦、七和弦、把位、交替撥弦、圓滑音
- **看譜**：五線譜、簡譜、六線譜（可各自開關）、和弦圖、播放游標、數拍字幕（`1 e & a` 或 Takadimi）
- **練習播放**：調速、A-B 循環、旋律與和弦分軌靜音、2/4 反拍節拍器、搖擺率

預計之後加入：Gap Click 與隨機靜音、漸進升速、互動指板、收藏、匯出 MIDI 與 Guitar Pro。

以電腦瀏覽器為主，平板橫放可用。練習曲直接在瀏覽器內產生，不需要帳號或伺服器。

## 文件

| 文件 | 內容 |
| --- | --- |
| [設計規劃](docs/design.md) | 架構、資料模型、產生流程、播放設計、測試策略 |
| [Product Backlog](docs/backlog.md) | User Story、驗收條件、Sprint 規劃 |
| [雲端交接](docs/cloud-handoff.md) | 在雲端 Claude Code 接手開發的說明 |
| [數拍練習的自我鍛鍊指引](數拍練習.md) | 節拍器、搖擺率與數拍字幕功能的依據，也可以單獨閱讀 |
| [CLAUDE.md](CLAUDE.md) | 給 Claude Code 的專案說明 |

## 安裝與執行

需要 Node 22.13 以上或 24，以及 Google Chrome（端對端測試用）。

```bash
npm ci
npm run dev
```

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器。請開終端機顯示的 `Local:` 網址，埠號不一定是 5173 |
| `npm run check` | 一次跑完型別檢查、lint、分層檢查、單元測試與端對端測試，和 CI 相同 |
| `npm run test:watch` | 改檔案時自動重跑單元測試 |
| `npm run build` | 建置到 `dist/`，可用 `npm run preview` 檢視 |

## 開發方式

- **Scrum**：以可展示的成果劃分 Sprint。
- **TDD**：先把驗收條件寫成會失敗的測試，再寫程式。
- **SOLID**：核心邏輯不依賴 React 或 AlphaTab，分層規則由工具自動檢查。

技術：React、TypeScript、Vite，樂譜顯示與播放使用 [AlphaTab](https://alphatab.net)。

## 授權

本專案尚未選定授權條款。第三方元件各有授權，列在網站頁尾的「第三方授權」，說明見[設計規劃第 11 節](docs/design.md#11-風險)。
