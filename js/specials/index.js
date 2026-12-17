// Special-move registry: one file per special. Register a new one with one line.
import tornado from './tornado.js';
import phantom from './phantom.js';
import dragon from './dragon.js';
import thunder from './thunder.js';

export const SPECIALS = { tornado, phantom, dragon, thunder };
export const getSpecial = (id) => SPECIALS[id] || tornado;
