import { midi as alphaMidi } from '@coderline/alphatab';
import type { Click } from '../../domain/playback';
import { BAR_TICKS, TICKS_PER_QUARTER, type Tick } from '../../domain/time';

/** AlphaTab 把小節內的第 0 拍當作重音，其餘都一樣。 */
const ACCENT = 0;
const NORMAL = 1;

/**
 * 移除 AlphaTab 產生的節拍器事件，換成指定的位置。
 *
 * AlphaTab 也用這些事件推算預備拍要數多久：（每小節拍數 + 事件的拍號）× 事件長度，再減去到這一下的距離。
 * 拍號已用來表示重音，所以由長度補足，讓任何模式都數一小節，再加上這一下在小節內的位置。
 */
export function replaceClicks(midi: alphaMidi.MidiFile, clicks: readonly Click[]): void {
  for (const track of midi.tracks) {
    const others = track.events.filter((event) => !(event instanceof alphaMidi.AlphaTabMetronomeEvent));
    track.events.splice(0, track.events.length, ...others);
  }
  for (const { tick, accent } of clicks) {
    const counter = accent ? ACCENT : NORMAL;
    const duration = (BAR_TICKS + (tick % BAR_TICKS)) / (BAR_TICKS / TICKS_PER_QUARTER + counter);
    midi.addEvent(new alphaMidi.AlphaTabMetronomeEvent(0, tick, counter, duration, 0));
  }
}

const barOf = (tick: Tick) => Math.floor(tick / BAR_TICKS);

/** 讓這幾小節（由 0 起算）的旋律、和弦與鼓都不響。只移除起音，曲長與游標不變。 */
export function silenceBars(midi: alphaMidi.MidiFile, bars: readonly number[]): void {
  if (bars.length === 0) return;
  for (const track of midi.tracks) {
    const kept = track.events.filter(
      (event) => !(event instanceof alphaMidi.NoteOnEvent && bars.includes(barOf(event.tick))),
    );
    track.events.splice(0, track.events.length, ...kept);
  }
}

/**
 * 要數拍時從哪裡開始。一律從整拍開始，否則暫停在反拍後，數的拍子和曲子會對不上。
 * 節拍器整小節不響時，AlphaTab 找不到事件來推算，只會數一小節，所以從那一小節的開頭開始。
 */
export function countableStart(tick: Tick, clicks: readonly Click[]): Tick {
  const isSilentBar = !clicks.some((click) => barOf(click.tick) === barOf(tick));
  return tick - (tick % (isSilentBar ? BAR_TICKS : TICKS_PER_QUARTER));
}
