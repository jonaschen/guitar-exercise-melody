import { build } from 'vite';

export const VALIDATOR = '.agents/skills/guitar-exercise-base/scripts/validate.mjs';

/** 把檢查工具打包成一個檔案，技能複製到別處也能執行。 */
export async function buildValidator() {
  const { output } = await build({
    configFile: false,
    logLevel: 'silent',
    publicDir: false,
    build: {
      ssr: 'tools/validateBase.ts',
      write: false,
      minify: false,
      target: 'node22',
      rollupOptions: { output: { format: 'es' } },
    },
  });
  return `// 由 npm run skill 產生，請勿直接修改。原始碼在 tools/validateBase.ts\n${output[0].code}`;
}
