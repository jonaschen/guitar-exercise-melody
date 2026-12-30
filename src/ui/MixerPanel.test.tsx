import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mixer } from '../application/mixer';
import { MixerPanel } from './MixerPanel';

afterEach(cleanup);

function setUp() {
  const mixer = { setMuted: vi.fn(), setVolume: vi.fn() } satisfies Mixer;
  render(<MixerPanel mixer={mixer} />);
  return mixer;
}
const audible = (part: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: part });
const volume = (part: string) => screen.getByRole<HTMLInputElement>('slider', { name: `${part}音量` });

describe('MixerPanel', () => {
  it('一開始旋律、和弦、鼓有聲，節拍器靜音，音量都是 100%', () => {
    const mixer = setUp();
    expect(['旋律', '和弦', '鼓', '節拍器'].map((part) => audible(part).checked)).toEqual([true, true, true, false]);
    for (const part of ['旋律', '和弦', '鼓', '節拍器']) {
      expect([volume(part).min, volume(part).max, volume(part).value]).toEqual(['0', '100', '100']);
    }
    expect(mixer.setMuted).not.toHaveBeenCalled();
  });

  it.each([
    ['旋律', 'melody'],
    ['和弦', 'chords'],
    ['鼓', 'drums'],
  ])('取消勾選%s就靜音，再勾選恢復', (label, part) => {
    const mixer = setUp();
    fireEvent.click(audible(label));
    expect(mixer.setMuted).toHaveBeenLastCalledWith(part, true);
    expect(audible(label).checked).toBe(false);
    fireEvent.click(audible(label));
    expect(mixer.setMuted).toHaveBeenLastCalledWith(part, false);
  });

  it('勾選節拍器就有聲', () => {
    const mixer = setUp();
    fireEvent.click(audible('節拍器'));
    expect(mixer.setMuted).toHaveBeenCalledExactlyOnceWith('metronome', false);
  });

  it('各自調整音量，不影響靜音與其他聲部', () => {
    const mixer = setUp();
    fireEvent.change(volume('和弦'), { target: { value: '40' } });
    expect(mixer.setVolume).toHaveBeenCalledExactlyOnceWith('chords', 0.4);
    expect(volume('和弦').value).toBe('40');
    expect(volume('旋律').value).toBe('100');
    expect(mixer.setMuted).not.toHaveBeenCalled();
  });
});
