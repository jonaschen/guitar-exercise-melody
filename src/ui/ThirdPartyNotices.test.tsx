import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ThirdPartyNotices } from './ThirdPartyNotices';

afterEach(cleanup);

describe('第三方授權聲明', () => {
  it.each([
    ['alphaTab', 'MPL-2.0'],
    ['GeneralUser GS', 'GeneralUser GS License v2.0'],
    ['Bravura', 'SIL OFL 1.1'],
    ['React', 'MIT'],
  ])('列出 %s、它的授權（%s）、著作權人與原始專案', (name, license) => {
    render(<ThirdPartyNotices />);

    const notices = screen.getByRole('contentinfo', { name: '第三方授權' });
    const item = within(notices)
      .getAllByRole('listitem', { hidden: true })
      .find((li) => within(li).queryByText(name));
    expect(item).toBeDefined();

    const inItem = within(item!);
    expect(inItem.getByText(/^Copyright/)).toBeDefined();
    const links = inItem.getAllByRole<HTMLAnchorElement>('link', { hidden: true });
    expect(links.map((a) => a.textContent)).toEqual([name, license]);
    expect(links.every((a) => a.getAttribute('href'))).toBe(true);
  });
});
