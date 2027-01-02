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
  for (const click of clicks) {
    const { tick, accent } = click;
    midi.addEvent(new alphaMidi.AlphaTabMetronomeEvent(0, tick, accent ? ACCENT : NORMAL, lengthOf(click), 0));
  }
}

const lengthOf = ({ tick, accent }: Click): Tick =>
  (BAR_TICKS + (tick % BAR_TICKS)) / (BAR_TICKS / TICKS_PER_QUARTER + (accent ? ACCENT : NORMAL));

const barOf = (tick: Tick) => Math.floor(tick / BAR_TICKS);

/**
 * 分解和弦的音會一直延續到同一條弦再撥，可能跨過小節線；這時左手已經換和弦，聲音應該停下來。
 * 靜音的小節也才會真的安靜。提早 1 tick，才不會切掉同一個音高在下一小節的起音。
 */
export function endAtBarLines(midi: alphaMidi.MidiFile): void {
  for (const { events } of midi.tracks) {
    const sounding = new Map<string, Tick>();
    for (const event of events) {
      if (!(event instanceof alphaMidi.NoteEvent)) continue;
      const key = `${event.channel}-${event.noteKey}`;
      if (event instanceof alphaMidi.NoteOnEvent) {
        sounding.set(key, event.tick);
        continue;
      }
      const start = sounding.get(key);
      if (start !== undefined) event.tick = Math.min(event.tick, (barOf(start) + 1) * BAR_TICKS - 1);
    }
    events.sort((a, b) => a.tick - b.tick);
  }
}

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
 * AlphaTab 只看距離在一個事件長度內的節拍器聲；附近的都靜音時，它不知道是第幾拍，只會數一小節，
 * 所以改從小節的開頭開始。
 */
export function countableStart(tick: Tick, clicks: readonly Click[]): Tick {
  const beat = tick - (tick % TICKS_PER_QUARTER);
  const next = clicks.find((click) => click.tick >= beat);
  return next && next.tick - beat < lengthOf(next) ? beat : tick - (tick % BAR_TICKS);
}
