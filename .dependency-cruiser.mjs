/**
 * 分層規則（設計規劃 3.1）。每一層只列出「可以依賴什麼」，沒列到的一律擋下。
 * 規則本身的測試在 tests/architecture/layers.test.ts。
 */
const layers = {
  domain: { internal: [], packages: [] },
  generation: { internal: ['domain'], packages: [] },
  practice: { internal: ['domain'], packages: [] },
  application: { internal: ['domain', 'generation', 'practice'], packages: [] },
  'adapters/alphatab': { internal: ['application', 'domain'], packages: ['@coderline/alphatab'] },
  'adapters/browser': { internal: ['application', 'domain'], packages: [] },
  ui: { internal: ['application', 'domain'], packages: ['react', 'react-dom'] },
};

const TEST_FILE = '\\.test\\.tsx?$';
const layerPath = (layer) => `^src/${layer}/`;
const packagePath = (name) => `(^|/)node_modules/${name}/`;

const layerRules = Object.entries(layers).flatMap(([layer, { internal, packages }]) => [
  {
    name: `${layer}-internal`,
    comment: `${layer} 只能依賴：${[layer, ...internal].join('、')}`,
    severity: 'error',
    from: { path: layerPath(layer) },
    to: { path: '^src/', pathNot: [layer, ...internal].map(layerPath) },
  },
  {
    name: `${layer}-external`,
    comment: `${layer} 可用的套件：${packages.join('、') || '無'}（測試檔除外）`,
    severity: 'error',
    from: { path: layerPath(layer), pathNot: TEST_FILE },
    to: { pathNot: ['^src/', ...packages.map(packagePath)] },
  },
]);

export default {
  forbidden: [
    ...layerRules,
    {
      name: 'ui-domain-types-only',
      comment: 'ui 只能使用 domain 的型別（import type），邏輯要透過 application',
      severity: 'error',
      from: { path: layerPath('ui'), pathNot: TEST_FILE },
      to: { path: layerPath('domain'), dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'alphatab-only-in-adapter',
      comment: '只有 adapters/alphatab 可以 import AlphaTab，測試檔也一樣',
      severity: 'error',
      from: { path: '^src/', pathNot: layerPath('adapters/alphatab') },
      to: { path: packagePath('@coderline/alphatab') },
    },
    {
      name: 'no-unlisted-directory',
      comment: 'src 底下的程式必須屬於某一層；main.tsx 是唯一例外',
      severity: 'error',
      from: { path: '^src/', pathNot: ['^src/main\\.tsx$', ...Object.keys(layers).map(layerPath)] },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true, // 讓只有型別的 import 也受檢查
  },
};
