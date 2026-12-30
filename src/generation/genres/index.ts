import type { GenreId } from '../../domain/exercise';
import type { GenreProfile } from '../genreProfile';
import { blues } from './blues';
import { jazz } from './jazz';
import { pop } from './pop';

/** 已完成的曲風。新增曲風時在這裡註冊。 */
export const GENRES: Partial<Record<GenreId, GenreProfile>> = { pop, blues, jazz };
