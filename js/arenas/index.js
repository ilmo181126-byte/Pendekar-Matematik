// Arena registry. To add an arena: create a file exporting { id, nameKey, preview, build() } and add one line here.
import padang from './padang.js';
import kampung from './kampung.js';
import malam from './malam.js';

export const ARENAS = [padang, kampung, malam];
export const getArena = (id) => ARENAS.find((a) => a.id === id) || padang;
