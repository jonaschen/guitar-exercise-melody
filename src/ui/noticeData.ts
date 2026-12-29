export interface ThirdPartyNotice {
  name: string;
  usage: string;
  copyright: string;
  projectUrl: string;
  license: string;
  licenseUrl: string;
}

/** 隨網站一起發布的檔案。font/ 與 soundfont/ 的授權檔由 alphaTab 的 Vite 外掛複製。 */
const bundled = (path: string) => `${import.meta.env.BASE_URL}${path}`;

export const thirdPartyNotices: ThirdPartyNotice[] = [
  {
    name: 'alphaTab',
    usage: '樂譜顯示與播放',
    copyright: 'Copyright © 2026, Daniel Kuschny and Contributors',
    projectUrl: 'https://github.com/CoderLine/alphaTab',
    license: 'MPL-2.0',
    licenseUrl: 'https://www.mozilla.org/MPL/2.0/',
  },
  {
    name: 'GeneralUser GS',
    usage: '樂器音色',
    copyright: 'Copyright © 1997-2025 S. Christian Collins',
    projectUrl: 'https://www.schristiancollins.com/generaluser.php',
    license: 'GeneralUser GS License v2.0',
    licenseUrl: bundled('soundfont/default-LICENSE.txt'),
  },
  {
    name: 'Bravura',
    usage: '樂譜字型',
    copyright: 'Copyright © 2015, Steinberg Media Technologies GmbH',
    projectUrl: 'https://github.com/steinbergmedia/bravura',
    license: 'SIL OFL 1.1',
    licenseUrl: bundled('font/Bravura-OFL.txt'),
  },
  {
    name: 'React',
    usage: '操作介面',
    copyright: 'Copyright © Meta Platforms, Inc. and affiliates',
    projectUrl: 'https://react.dev',
    license: 'MIT',
    licenseUrl: bundled('licenses/react-MIT.txt'),
  },
];
