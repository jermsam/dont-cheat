import {secureRandom} from './deck.js?v=2';
import {createMatch} from './match-rules.js?v=13';

export const randomHex = size => Array.from(crypto.getRandomValues(new Uint8Array(size)),
  value => value.toString(16).padStart(2,'0')).join('');

export function readRoom(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

export function saveRoom(key, value) {
  try { localStorage.setItem(key,JSON.stringify(value)); }
  catch { return false; }
  return true;
}

export function restoreFriendMatch(key, journal) {
  let cursor=0;
  const match=createMatch(key,[0,1],max=>{
    if (cursor===journal.random.length) journal.random.push(secureRandom(max));
    return journal.random[cursor++];
  });
  for (const {seat,serial,action} of journal.moves) {
    if (!match.move(seat,{serial,action})) throw new Error('Saved match cannot be replayed');
  }
  if (journal.time) match.restore(journal.time,journal.result);
  return match;
}
