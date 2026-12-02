import { tableGuide } from './table-guides.js';
import { icon } from './icons.js?v=3';
import { masks, maskId } from './masks.js?v=2';
import { jumps, squarePosition } from './snakes.js';
import { diceCategories } from './card-dice-rules.js?v=8';
import { pokerRanks, rankHand } from './match-rules.js?v=13';
import { mountTableObjects } from './table-objects.js?v=14';
import { mountLiveBoard } from './live-board.js?v=3';

const glyph = {p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', k:'♚', m:'●'};
const labels = {p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king', m:'checker'};
const files = 'abcdefgh';
const escape = value => String(value).replace(/[&<>"]/g, character =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[character]);
export const cardName = card => `${'23456789TJQKA'[card % 13]}${'♣♦♥♠'[Math.floor(card / 13)]}`;
const sideName = (board, side) => board.seats[side] < 0 ? `Arena rival ${Math.abs(board.seats[side])}` : board.displayNames?.[board.seats[side]] || `Seat ${board.seats[side] + 1}`;
const mins = time => `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;

function squareName(board, piece, name) {
  if (!piece) return name;
  const color = piece.side === 0 ? 'Light' : 'Dark';
  const type = board.key === 'draughts' && piece.type === 'k' ? 'crowned checker' : labels[piece.type];
  return `${name}, ${color} ${type}`;
}

function grid(board) {
  const pieces = new Map(board.pieces.map(piece => [piece.square, piece]));
  const squares = Array.from({length: 64}, (_, i) => {
    const index = board.side === 1 ? 63 - i : i;
    const row = Math.floor(index / 8), col = index % 8;
    const name = files[col] + (8 - row);
    const piece = pieces.get(name);
    const last = board.last?.from === name || board.last?.to === name;
    return `<button type="button" class="${(row + col) % 2 ? 'dark' : 'light'}${last ? ' last-square' : ''}"
      data-square="${name}" aria-label="${squareName(board, piece, name)}" aria-pressed="false">
      ${piece ? `<span class="piece side-${piece.side}" aria-hidden="true">${board.key === 'draughts' ? (piece.type === 'k' ? icon('crown') : '') : glyph[piece.type]}</span>` : ''}
      ${i % 8 === 0 || i >= 56 ? `<small aria-hidden="true">${name}</small>` : ''}
    </button>`;
  }).join('');
  return `<div class="live-grid ${board.key === 'draughts' ? 'draughts-grid' : ''}" role="group" aria-label="${board.key === 'chess' ? 'Chess' : 'Draughts'} board">${squares}</div>
    <div class="live-3d" hidden></div><div class="board-controls"><button class="quiet icon-tool" type="button" data-view-toggle data-hint aria-label="3D board">${icon('box')}<span aria-hidden="true">3D</span></button>
      <button class="quiet icon-tool" type="button" data-board-turn data-hint aria-label="Rotate view" hidden>${icon('rotate-cw')}</button></div>
    <div class="promotion-picks row" hidden></div>`;
}

function poker(board) {
  if (board.showdown) return board.showdown.map((hand, side) =>
    `<p>${sideName(board, side)} · ${pokerRanks[rankHand(hand)[0]]}</p><p class="poker-cards">${hand.map(cardName).join(' ')}</p>`).join('');
  return `<p>Choose up to three cards to replace, or keep all five. No money or bets.</p>
    ${board.firstDraw === undefined ? '' : `<p>First player drew ${board.firstDraw}.</p>`}
    <div class="draw-hand" data-card-zone="hand">${board.hand.map((card, i) => `<button type="button" data-table-card="${Number(card)}" data-discard="${i}" aria-pressed="false" ${board.legal.length ? '' : 'disabled'}>${cardName(card)}</button>`).join('')}</div>
    ${board.legal.length ? '<button type="button" class="primary" data-draw>Keep all five</button>' : ''}`;
}

const track = [
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0],
];
function ludoPosition(side, token, pos) {
  if (pos === -1) return side ? [10 + Math.floor(token / 2) * 2, 10 + token % 2 * 2] :
    [2 + Math.floor(token / 2) * 2, 2 + token % 2 * 2];
  if (pos > 50) return [7, side ? 64 - pos : pos - 50];
  return track[(pos + side * 26) % track.length];
}
const cell = ([row,col]) => `grid-row:${row + 1};grid-column:${col + 1}`;

const diePips=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
const dieFace=face=>Array.from({length:9},(_,i)=>`<i${diePips[face-1]?.includes(i)?' class="pip"':''}></i>`).join('');

const rolledDie = value => `<div class="ludo-die" data-die="${Number(value)}" aria-hidden="true"><div class="die-cube">
        ${Array.from({length:6},(_,i)=>`<span class="die-face">${dieFace(i+1)}</span>`).join('')}</div>
        <b class="die-face">${dieFace(value)}</b></div>`;

function ludo(board) {
  const finish = board.finish ?? 56;
  const crown = board.last?.to === finish ? board.last : null;
  const where = pos => pos === -1 ? 'Yard' : pos > 50 ? `Home lane ${pos - 50}` : `Track ${pos + 1}`;
  const walls = [];
  const tokens = board.tokens.flatMap((positions, side) => positions.map((pos,i) => {
    const height=pos>=0 && pos<=50 ? positions.filter(value=>value===pos).length : 1;
    const level=height>1 ? positions.slice(0,i).filter(value=>value===pos).length : 0;
    const moved = board.last?.token === i && board.last?.side === side;
    if (pos === finish && !moved) return '';
    const position = pos === finish ? [7,7] : ludoPosition(side,i,pos);
    const origin = moved ? ludoPosition(side,i,board.last.from) : position;
    if(height>1 && level===height-1)walls.push({position,height,side});
    return `<span class="ludo-pawn lane-${side}" style="${cell(position)}" data-crowning="${pos===finish}" data-level="${level}" data-height="${height}"  data-from="${origin.join(',')}" data-to="${position.join(',')}" data-ludo-token="${side},${i}">${i + 1}</span>`;
  })).join('');
  const blocked=board.last?.blocked;
  return `<details class="ludo-rules"><summary>Ludo rules</summary><p>Roll a six to leave the yard or roll again. Crown all four pieces by landing exactly on the center diamond. Two or more pieces form a wall. Roll one consecutive six per piece to cross it. You can only move past a wall, and a failed run resets when your turn ends.</p></details>
    <div class="ludo-roll">
      ${board.legal.some(action => action.roll) ? `<button type="button" ${actionSkin('roll')} data-roll>${tableIcon('roll')}Roll die</button>` : ''}
      ${board.lastRoll ? `${rolledDie(board.lastRoll)}<p role="status">Last roll <strong>${Number(board.lastRoll)}</strong></p>` : ''}
      ${blocked ? `<span class="ludo-wall-progress" role="status">${icon('layers')} Wall ×${Number(blocked.size)} <b>${Number(blocked.sixes)}/${Number(blocked.size)} sixes</b></span>` : ''}
      ${crown ? `<span class="ludo-crowned" role="status">${icon('crown')} ${sideName(board,crown.side)} · Token ${crown.token+1} crowned</span>` : ''}
      ${board.last?.crossed ? '<span class="ludo-wall-progress" role="status">Wall crossed</span>' : ''}
      ${board.die && board.legal.some(move=>move.token!==undefined) ? '<p>Choose a token.</p>' : ''}
    </div>
    <div class="ludo-layout" aria-hidden="true">
      <div class="ludo-yard yard-0"></div><div class="ludo-yard yard-1"></div>
      ${track.map((position,i) => `<span class="ludo-cell ${i === 0 ? 'lane-0' : i === 26 ? 'lane-1' : ''}" style="${cell(position)}"></span>`).join('')}
      ${Array.from({length:6},(_,i) => `<span class="ludo-cell lane-0" style="${cell([7,i+1])}"></span>
        <span class="ludo-cell lane-1" style="${cell([7,13-i])}"></span>`).join('')}
      <span class="ludo-goal" style="${cell([7,7])}">${icon('crown')}</span>
      ${tokens}
      ${walls.map(({position,height,side})=>`<span class="ludo-wall-count lane-${side}" style="${cell(position)}" data-ludo-wall="${position.join(',')}" data-height="${height}">×${height}</span>`).join('')}
    </div>
    <div class="ludo-match">${board.tokens.map((positions, side) => `<section>
      <div class="ludo-tray-heading"><h3>${sideName(board, side)}</h3>
        <div class="ludo-tray lane-${side}" role="img" aria-label="${positions.filter(pos=>pos===finish).length} of 4 pieces crowned">
          <small>${positions.filter(pos=>pos===finish).length}/4</small>
          ${positions.map((pos,i)=>`<span data-crowned="${pos===finish}" title="Token ${i+1}${pos===finish?' crowned':''}">${icon('crown')}</span>`).join('')}
        </div></div><div class="race-tokens">
      ${positions.map((pos, i) => pos === finish ? '' : `<button type="button" class="ludo-token-button lane-${side}" data-token="${i}" data-token-side="${side}" ${side === board.side && board.legal.some(action => action.token === i) ? '' : 'disabled'}>
        <strong>Token ${i + 1}</strong><small>${where(pos)}</small></button>`).join('')}</div></section>`).join('')}</div>
    `;
}

function snakes(board) {
  const {last,positions} = board;
  const describe = !last ? 'Both pawns are at the start.' :
    last.from === last.to ? `Rolled ${Number(last.rolled)}. An exact roll is needed to finish.` :
    last.to === last.landing ? `Rolled ${Number(last.rolled)}. Moved to ${Number(last.to)}.` :
    `Rolled ${Number(last.rolled)}. ${last.to > last.landing ? 'Climbed' : 'Slid'} from ${Number(last.landing)} to ${Number(last.to)}.`;
  const cells = Array.from({length:100}, (_, index) => {
    const n = index + 1, exit = jumps[n];
    const kind = exit ? (exit > n ? 'ladder' : 'snake') : '';
    return `<span class="race-cell ${kind}" style="${cell(squarePosition(n))}">${n}${exit ? `<small>${exit > n ? '↑' : '↓'}${exit}</small>` : ''}</span>`;
  }).join('');
  return `<p>Roll to move. Land at a ladder’s foot to climb or on a snake’s head to slide. Reach 100 exactly to win.</p>
    <div class="race-board" aria-hidden="true">${cells}${positions.map((square,side) => square ?
      `<b class="race-pawn lane-${side}" style="${cell(squarePosition(square))}">${side + 1}</b>` : '').join('')}</div>
    <p>${positions.map((square,side) => `${side === board.side ? 'You' : sideName(board,side)} · ${Number(square) || 'Start'}`).join(' / ')}</p>
    ${last?.rolled ? rolledDie(last.rolled) : ''}<p class="turn-note">${describe}</p>${board.legal.length ? `<button type="button" ${actionSkin('roll')} data-choice-label="Roll">${tableIcon('roll')}Roll</button>` : ''}`;
}

function mweso(board) {
  const own = board.side, other = 1 - own;
  const render = (side, order) => order.map(index => {
    const legal = side === own && board.legal.some(action => action.pit === index);
    return `<button type="button" data-pit="${index}" aria-label="${sideName(board, side)}, pit ${index + 1}, ${Number(board.pits[side][index])} seeds"
      ${legal ? '' : 'disabled'}>${Number(board.pits[side][index])}</button>`;
  }).join('');
  const outer = Array.from({length:8}, (_, i) => i), inner = outer.map(i => 15 - i);
  return `<p>Sow from a pit with at least two seeds. The game handles relays and captures.</p>
    <p>${sideName(board, other)}</p><div class="live-pits" aria-label="Omweso board">
    ${render(other, [...outer].reverse())}${render(other, [...inner].reverse())}${render(own, inner)}${render(own, outer)}</div><p>Your side</p>
    <div class="row sow-choices" hidden></div>`;
}

const suits = ['Clubs','Diamonds','Hearts','Spades'];
const rankName = rank => '23456789TJQKA'[rank-2];
const lineOfCards = (cards = [], zone = 'table') => `<div class="shown-cards" data-card-zone="${zone}">${cards.map(card =>
  `<span class="table-card" data-table-card="${Number(card)}">${cardName(card)}</span>`).join('')}</div>`;
const handCards = cards => cards.map(card => `<span class="table-card" data-table-card="${Number(card)}">${cardName(card)}</span>`).join('');
function pickCard(card) {
  return `<button type="button" class="table-card" data-table-card="${Number(card)}" data-play-card="${Number(card)}" aria-label="Play ${cardName(card)}">${cardName(card)}</button>`;
}
const tableIcon = kind => `<span class="table-action-icon">${icon({roll:'dice-5',pass:'corner-up-right',draw:'layers'}[kind])}</span>`;
const actionSkin = kind => `class="table-action table-action-${kind}"`;

function matatuBeat(board) {
  const move = board.roomAction?.serial === board.serial ? board.roomAction : null;
  const count = board.last?.drawCount;
  const draw = move?.kind === 'draw' && count > 0;
  if (!draw && !board.last?.passed) return '';
  const kind = draw ? 'draw' : 'pass';
  const side = move ? board.seats.indexOf(move.seat) : 1 - board.active;
  const who = side === board.side ? 'You' : sideName(board, side);
  const label = draw ? `${who} drew ${Number(count)}${board.last?.passed ? ' and passed' : ''}` : `${who} passed`;
  return `<div class="table-beat" data-table-beat="${draw && board.last.forced ? 'penalty' : kind}" role="status">${tableIcon(kind)}<strong>${label}</strong></div>`;
}

const stockActions = {gin:'Draw stock', kings:'Draw'};
const options = board => `<div class="row">${board.legal.filter(move=>typeof move.choice==='string'&&move.choice!=='Send three').map(move =>
  `<button type="button" ${stockActions[board.key]===move.choice?'data-stock class="primary"':board.key==='gin'&&move.choice==='Take discard'?'data-discard-pile':''} ${move.choice==='Roll'?actionSkin('roll'):board.key==='matatu'&&move.choice==='Pass'?actionSkin('pass'):''} data-choice-label="${escape(move.choice)}">${move.choice==='Roll'?tableIcon('roll'):board.key==='matatu'&&move.choice==='Pass'?tableIcon('pass'):''}${escape(move.choice)}${['Call','Raise','Bet'].includes(move.choice) ? ` ${board.gap * Number(move.choice!=='Bet') + Number(board.bet) * Number(move.choice!=='Call')}` : ''}</button>`).join('')}</div>`;

function cardDiceMarkup(board) {
  const {key, hand, legal} = board;
  let content;
  if (['president','speed','ratscrew','kings','tenzi','lcr','mexicali'].includes(key)) {
    const dice = values => `<div class="dice-row">${values.map(face=>`<span data-die="${Number(face)}">${'⚀⚁⚂⚃⚄⚅'[face-1]}</span>`).join('')}</div>`;
    if (key==='president' || key==='speed') {
      content = `<p>${key==='president' ? 'Play a higher set of the same size or pass. Twos are high.' :
        'Play one rank above or below either pile. Both players can play at any time.'}</p>
        ${lineOfCards(board.cards ?? board.center)}
        ${board.scores?`<p>Scores ${board.scores.map(Number).join(' / ')}</p>`:''}
        ${board.exchanges?.length?'<p>High and low ranks exchanged cards before this deal.</p>':''}
        <div class="shown-cards" data-card-zone="hand">${hand.map(card=>legal.some(move=>move.card===card)?pickCard(card):handCards([card])).join('')}</div>
        <div class="row suit-picks" hidden></div>${options(board)}`;
    } else if (key==='ratscrew') {
      content=`<p>Flip in turn. Either player can slap a double or a sandwich. Face cards give the opponent one to four chances to answer.</p>
        <p>Cards in stacks ${board.counts.map(Number).join(' / ')}${board.chances?` · Chances ${Number(board.chances)}`:''}</p>${lineOfCards(board.center)}${options(board)}`;
    } else if (key==='kings') {
      const prompts=['Choose someone to tell a joke.','Everyone names a fruit in turn.','Tell a two-sentence story.','Everyone points upward.',
        'Make up a rule for the next draw.','Name a food that starts with your name’s first letter.','Everyone freezes.','Choose a partner to name cities.',
        'Pick a word and take turns rhyming.','Name a category and go round the table.','Ask someone a riddle.',
        'Add a rule to the ring. The fourth King ends the game.','Everyone follows your clap rhythm.'];
      content=`<p>Draw from the ring and do the card’s prompt. ${Number(board.kings)} of 4 Kings drawn.</p>
        ${board.card==null?'':lineOfCards([board.card])+`<p>${prompts[board.card%13]}</p>`}${options(board)}`;
    } else if (key==='tenzi') {
      content=`<p>Tap matching dice to hold them. Race to roll ten of the same number.</p>
        <div class="row">${board.dice.map((face,i)=>`<button type="button" data-die="${Number(face)}" data-tenzi="${i}" aria-pressed="${board.held.includes(i)}" ${legal.length?'':'disabled'}>${Number(face)}</button>`).join('')}</div>${options(board)}`;
    } else if (key==='lcr') {
      content=`<p>Roll up to three dice. 1 passes left, 2 passes right, 3 goes to the center. Keep your chips on 4–6.</p>
        <p>Chips by seat ${board.stacks.map(Number).join(' / ')} · Center ${Number(board.pot)}</p>${dice(board.dice)}${options(board)}`;
    } else {
      const mexico=value=>Number(value)===100?'21 (Mexico)':Number(value)>=81?String(Number(value)-80).repeat(2):Number(value);
      const bids=legal.filter(move=>move.bid!==undefined);
      content=`<p>Roll privately and announce a higher result, or call the previous player’s bluff. 21 beats doubles and other rolls.</p>
        <p>Lives ${board.lives.map(Number).join(' / ')}${board.bid?` · Claim ${mexico(board.bid)}`:''}</p>${dice(board.dice)}
        ${board.reveal?`<p>Challenge revealed ${mexico(board.reveal.found)}.</p>${dice(board.reveal.dice)}`:''}
        ${bids.length?`<label for="trick-bid">Raise the claim</label> <select id="trick-bid">${bids.map(move=>`<option value="${Number(move.bid)}">${mexico(move.bid)}</option>`).join('')}</select>
          <button type="button" data-trick-bid>Make claim</button>`:''}${options(board)}`;
    }
  } else if (['spades','hearts','euchre','gin'].includes(key)) {
    const gin = key === 'gin';
    const passing = legal.some(move=>move.choice==='Send three');
    const bidding = legal.some(move=>move.bid!==undefined);
    const trump = legal.filter(move=>move.trump!==undefined);
    const played = board.trick?.length ? board.trick : board.previous;
    content = `<p>${escape(board.phase ?? board.stage)} · Scores ${board.scores.map(Number).join(' / ')}</p>
      ${key==='spades'||key==='euchre'? `<p>Your partner is ${sideName(board,(board.side+2)%4)}.</p>` : ''}
      ${board.trump==null?'':`<p>Trump · ${suits[board.trump]}</p>`}
      ${board.sittingOut>=0?`<p>${sideName(board,board.sittingOut)} sits out this hand.</p>`:''}
      ${board.up==null || board.phase!=='Trump'?'':lineOfCards([board.up])}
      ${board.bids?.length?`<p>Bids ${Array.from({length:4},(_,i)=>board.bids[i] == null?'—':Number(board.bids[i])).join(' / ')}</p>`:''}
      ${board.taken?`<p>Tricks ${board.taken.map(Number).join(' / ')}</p>`:''}
      ${played?.length ? `<p>${board.trick.length?'Current trick':'Last trick'}</p>
        ${lineOfCards(played.map(entry=>entry.card))}<p class="turn-note">${played.map(entry=>sideName(board,entry.side)).join(' · ')}</p>`:''}
      ${gin?`<p>Discard pile · Stock ${Number(board.stock)} cards</p>${options(board)}${lineOfCards([board.top],'discard')}`:''}
      ${gin&&board.shown?`<p>Knock resolved. Deadwood ${board.shown.dead.map(Number).join(' / ')}.</p>`:''}
      ${bidding?`<label for="trick-bid">Tricks to bid</label> <select id="trick-bid">${legal.map(move=>`<option value="${Number(move.bid)}">${Number(move.bid)||'Nil'}</option>`).join('')}</select>
        <button type="button" data-trick-bid>Bid</button>`:''}
      ${trump.length?`<div class="row">${trump.map(move=>`<button type="button" data-trump="${Number(move.trump)}" data-alone="${Boolean(move.alone)}">${move.alone?'Go alone in':'Name'} ${suits[move.trump]}</button>`).join('')}</div>`:''}
      <p class="table-caption">Your hand</p>
      <div class="shown-cards" data-card-zone="hand">${hand.map(card=>passing?
        `<button type="button" class="table-card" data-table-card="${Number(card)}" data-pass-card="${Number(card)}" aria-pressed="false">${cardName(card)}</button>`:
        legal.some(move=>move.card===card)?pickCard(card):handCards([card])).join('')}</div>
      ${passing?'<button type="button" data-send-three disabled>Pass three cards</button>':gin?'':options(board)}
      <div class="row suit-picks" hidden></div>`;
  } else if (key === 'holdem') {
    content = `<p>Fixed-limit Hold’em · ${['Pre-flop','Flop','Turn','River'][board.street]} · Pot ${Number(board.pot)} chips</p>
      <p>Your stack ${Number(board.stack[board.side])} · Rival ${Number(board.stack[1-board.side])}</p>
      ${lineOfCards(board.community)}<p class="table-caption">Your cards</p>${lineOfCards(hand,'hand')}
      ${board.shown ? `<p>Rival’s cards</p>${lineOfCards(board.shown[1-board.side])}` : ''}${options(board)}`;
  } else if (key === 'matatu' || key === 'carddraft') {
    const draft = key === 'carddraft';
    const canDraw=legal.some(move=>move.take);
    content = `${draft ? '<p>Draft five cards from the shared pool. Best poker hand wins.</p>' :
      `<div class="matatu-state"><span title="Rival’s cards"><i aria-hidden="true">▤</i> ${Number(board.count)} <small>rival cards</small></span>
        <span title="Match ${suits[board.called]}"><i class="suit-${Number(board.called)}" aria-hidden="true">${'♣♦♥♠'[board.called]}</i> <small>Match</small></span>
        ${Number.isInteger(board.openingSuit) ? `<span title="Cut card"><i class="suit-${board.openingSuit}">7${'♣♦♥♠'[board.openingSuit]}</i> <small>Cut</small></span>` : ''}</div>
      ${canDraw ? `<div class="stock-action" data-draw-count="${board.stockEmpty ? 0 : Number(board.penalty || 1)}"><button type="button" ${actionSkin(board.stockEmpty ? 'pass' : board.penalty ? 'penalty' : 'draw')} ${board.stockEmpty ? '' : 'data-stock'} data-take>
        ${tableIcon(board.stockEmpty ? 'pass' : 'draw')}${board.stockEmpty ? 'Pass · stock empty' : `Draw ${board.penalty || 1}`}</button>
        ${board.stockEmpty ? '' : `<small class="stock-stakes">${board.penalty ?
          legal.some(move=>move.card!==undefined) ? 'Pay the penalty or stack a 2.' : 'Pay the penalty. Your turn ends.' :
          'Draw one. If it can’t play, your turn ends.'}</small>`}</div>` : ''}
      ${matatuBeat(board)}
      ${lineOfCards([board.top])}`}
      <p class="table-caption">${draft ? 'Available cards' : 'Your hand'}</p><div class="shown-cards" data-card-zone="${draft ? 'table' : 'hand'}">
        ${(draft ? board.display : hand).map(card=>legal.some(move=>move.card===card) ? pickCard(card) : handCards([card])).join('')}</div>
      ${draft ? `<p>Your picks</p>${lineOfCards(hand,'hand')}` : ''}
      <div class="row suit-picks" hidden></div>
      ${board.drawn != null ? '<p class="turn-note">Play it or pass.</p>' : ''}
      ${options(board)}`;
  } else if (key === 'cheat') {
    const canClaim=legal.some(move=>move.choice==='Claim');
    content=`<p>Rival has ${Number(board.count)} cards · Pile ${Number(board.pile)}</p>
      ${board.claim ? `<p>Claimed ${Number(board.claim.count)} × ${rankName(board.claim.rank)}.</p>`:''}
      ${board.revealed ? `<p>${sideName(board,board.revealed.loser)} picked up the pile.</p>${lineOfCards(board.revealed.cards)}`:''}
      ${canClaim ? `<p>Play up to four cards. You claim they are ${rankName(board.expected)}.</p><div class="shown-cards claim-hand" data-card-zone="hand">
        ${hand.map(card=>`<button class="table-card" type="button" data-claim-card="${Number(card)}" data-table-card="${Number(card)}" aria-pressed="false">${cardName(card)}</button>`).join('')}
        </div><button type="button" class="primary" data-claim disabled>Claim face down</button>` : lineOfCards(hand,'hand')+options(board)}`;
  } else if (key === 'gofish') {
    content = `<p>Your books ${Number(board.books[board.side])} · Rival ${Number(board.books[1-board.side])} · Pond ${Number(board.stock)} cards</p>
      ${board.request ? `<p>Last request ${rankName(board.request.face)} · ${Number(board.request.given)} handed over</p>` : ''}
      ${lineOfCards(hand,'hand')}<div class="row">${legal.map(move=>`<button type="button" data-request="${Number(move.face)}">Ask for ${rankName(move.face)}</button>`).join('')}</div>`;
  } else if (key === 'blackjack') {
    content = `<p>Dealer</p>${lineOfCards(board.dealer)}<p>Your hand · ${Number(board.points)}</p>${lineOfCards(hand,'hand')}${options(board)}`;
  } else {
    const dice = values => `<div class="dice-row">${values.map(face=>`<span data-die="${Number(face)}" aria-label="Rolled ${Number(face)}">${'⚀⚁⚂⚃⚄⚅'[face-1]}</span>`).join('')}</div>`;
    content = `${key==='farkle' ? `<p>Banked ${Number(board.scores[board.side])} to ${Number(board.scores[1-board.side])} · Unbanked ${Number(board.tally)}</p>
      ${board.last?.bust ? `<p>Farkle! Rolled ${board.last.bust.map(Number).join(', ')}. Unbanked points lost.</p>` : ''}`
      : key==='yahtzee' ? `<p>Score ${Number(board.scores[board.side])} to ${Number(board.scores[1-board.side])} · ${3-Number(board.rolls)} rolls left.</p>`
      : key==='ceelo' ? `<p>First to win three rolls · ${Number(board.scores[board.side])} to ${Number(board.scores[1-board.side])}</p>`
      : key==='craps' ? `<p>${board.point?`Point ${Number(board.point)} · Match it before a seven`:'Come-out roll · 7 or 11 wins, 2, 3 or 12 loses'}</p><p>Score ${Number(board.scores[board.side])} to ${Number(board.scores[1-board.side])}</p>`
      : key==='pig' ? `<p>First to 100 · Banked ${Number(board.scores[board.side])} to ${Number(board.scores[1-board.side])} · Unbanked ${Number(board.tally)}</p>` :
      key==='ship' ? `<p>Lock 6, 5, then 4. The remaining dice are your cargo. ${3-Number(board.rolls)} rolls left.</p><p>Score ${Number(board.scores[board.side])} to ${Number(board.scores[1-board.side])} · Next lock ${board.next===3?'Cargo':Number(board.next)}</p>` :
        `<p>Bid on the total showing across both cups. Ones count wild for other faces. Rival has ${Number(board.counts[1-board.side])} dice.</p>
         ${board.bid?`<p>Current bid ${Number(board.bid.quantity)} × ${Number(board.bid.face)}</p>`:''}
         ${board.reveal?`<p>Challenge revealed ${Number(board.reveal.found)} matching dice. ${sideName(board,board.reveal.loser)} lost a die.</p>`:''}`}
      ${dice(key==='farkle' && board.last?.bust ? board.last.bust : board.dice)}${options(board)}
      ${key==='farkle' && legal.some(move=>move.mask) ? `<label for="farkle-keep">Choose scoring dice</label>
      <select id="farkle-keep">${legal.map(move=>`<option value="${Number(move.mask)}">${board.dice.filter((_,i)=>move.mask & 1<<i).map(Number).join(', ')} · ${Number(move.points)} pts</option>`).join('')}</select>
      <button type="button" data-keep>Keep dice</button>` : ''}
      ${key==='yahtzee' && legal.some(move=>move.mask!==undefined) ? `<div class="row">
        ${board.dice.map((face,i)=>`<button type="button" class="quiet" data-hold-die="${i}" aria-pressed="false">Hold ${Number(face)}</button>`).join('')}
        <button type="button" data-reroll>${board.rolls?'Roll unheld dice':'Roll dice'}</button></div>` : ''}
      ${key==='yahtzee' ? `<div class="dice-scorecard">${diceCategories.map((label,index)=>{
        const move=legal.find(item=>item.index===index);
        const posted=board.sheets[board.side][index];
        return `<button class="quiet" type="button" data-score-dice="${index}" ${move?'':'disabled'}>${label} · ${posted===null?(move?Number(move.points):'—'):Number(posted)}</button>`;
      }).join('')}</div>` : ''}
      ${key==='perudo'&&legal.some(move=>move.quantity)?`<label for="dice-bid">Raise the bid</label> <select id="dice-bid">
        ${legal.filter(move=>move.quantity).map(move=>`<option value="${Number(move.quantity)},${Number(move.face)}">${Number(move.quantity)} × ${Number(move.face)}</option>`).join('')}</select>
        <button type="button" data-bid>Bid</button>`:''}`;
  }
  return content;
}

export function matchMarkup(board, wallet, players = []) {
  if (!board) return '<p>Waiting for the tables to finish.</p>';
  board = {...board, displayNames: players.map(player=>escape(player.displayName ?? ''))};
  const active = board.active === board.side;
  const result = board.result;
  const won = result?.winners?.includes(board.side) ?? result?.winner === board.side;
  const headline = result ? result.winner === null ? 'Table drawn' : won ? 'You won this table' : 'You lost this table' :
    board.paused ? 'Match paused' : board.realtime ? 'Play at the same time' : active ? 'Your move' : `${sideName(board, board.active)} to move`;
  const classic = ['poker','ludo','mweso','snakes'].includes(board.key);
  const play = (board.key === 'poker' ? poker(board) : board.key === 'ludo' ? ludo(board) :
    board.key === 'snakes' ? snakes(board) : board.key === 'mweso' ? mweso(board) : board.pieces ? grid(board) : cardDiceMarkup(board));
  return `<h2>${headline}</h2>${board.paused && !result ? '<p class="waiting" role="status">Waiting for your opponent to reconnect.</p>' : ''}${result ? `<p>Scores update when all tables finish.</p>` : ''}
    <div class="match-clocks">${[board.side, ...board.seats.map((_,i)=>i).filter(i=>i!==board.side)].map(side => {
      const seat=board.seats[side];
      const mask=maskId(players[seat]?.mask);
      const avatar=mask ? `<img src="masks/${mask}.jpg" alt="" width="29" height="29">` : '<i aria-hidden="true">✦</i>';
      return `<span data-clock-seat="${seat}" class="${side === board.active && !board.realtime ? 'clock-active' : ''}">${avatar}
        <b class="clock-player">${side === board.side ? 'You' : sideName(board, side)}${mask ? `<small>${escape(masks[mask].title)}</small>` : ''}</b>
        <strong data-match-clock="${side}">${mins(Math.ceil(board.time[side] / 1000))}</strong></span>`;
    }).join('')}</div>
    ${board.check && !result ? '<p class="turn-note">Check</p>' : ''}
    ${active && !result && !board.paused && board.pieces ? '<p class="turn-note">Tap a piece to see where it can move.</p>' : ''}
    ${board.chain ? '<p class="turn-note">Finish the capture with the same piece.</p>' : ''}
    ${board.key==='ludo' ? '' : tableGuide(board.key)}
    ${play}
    ${classic || !board.pieces ? '<div class="table-objects" hidden></div>' : ''}
    <div class="table-tools">
    ${classic || !board.pieces ? `<button type="button" class="quiet icon-tool" data-table-objects aria-label="Show 3D table" data-hint>${icon('box')}<span aria-hidden="true">3D</span></button>` : ''}
    ${!result && active && !board.realtime && !board.boosted && wallet?.time ? `<button type="button" class="quiet icon-tool" data-match-time aria-label="Buy 30s · 1 time token" data-hint>${icon('timer')}<span aria-hidden="true">+30s</span></button>` : ''}
    ${!result ? `<div class="match-resign"><button type="button" class="quiet icon-tool" data-resign aria-label="Resign this table" data-hint>${icon('flag')}</button><button type="button" class="quiet" data-resign-confirm hidden>Confirm resignation</button></div>` : ''}</div>`;
}

export function mountMatch(app, board, send, changedMove) {
  if (!board) return () => {};
  const begin = performance.now();
  const tick = () => app.querySelectorAll('[data-match-clock]').forEach(node => {
    const side = Number(node.dataset.matchClock);
    const remaining = board.time[side] - (!board.result && !board.paused && (board.realtime || side === board.active) ? performance.now() - begin : 0);
    node.textContent = mins(Math.ceil(Math.max(0, remaining) / 1000));
  });
  const action = move => send({type:'match-move', serial:board.serial, action:move});
  let selection;
  const squares = [...app.querySelectorAll('[data-square]')];
  const promotion = app.querySelector('.promotion-picks');
  const direction = app.querySelector('.sow-choices');
  let display;
  function choose(name) {
    const options = board.legal.filter(move => move.from === selection && move.to === name);
    if (options.length === 1) {
      action(options[0]);
      return;
    }
    if (options.length > 1) {
      promotion.replaceChildren(...options.map(option => {
        const button = document.createElement('button');
        button.textContent = `Promote to ${labels[option.promotion]}`;
        button.onclick = () => action(option);
        return button;
      }));
      promotion.hidden = false;
      return;
    }
    promotion.hidden = true;
    selection = board.legal.some(move => move.from === name) && selection !== name ? name : undefined;
    const destinations = board.legal.filter(move => move.from === selection).map(move => move.to);
    squares.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.square === selection));
      button.classList.toggle('legal-target', destinations.includes(button.dataset.square));
    });
    display?.mark(selection, destinations);
  }
  if (squares.length) {
    squares.forEach(button => { button.onclick = () => choose(button.dataset.square); });
    display = mountLiveBoard(app, board, choose);
  }
  let discard = 0;
  const draw = app.querySelector('[data-draw]');
  app.querySelectorAll('[data-discard]').forEach(button => {
    button.onclick = () => {
      const next = discard ^ (1 << Number(button.dataset.discard));
      if (!board.legal.some(move => move.mask === next)) return;
      discard = next;
      button.setAttribute('aria-pressed', String(Boolean(discard & (1 << Number(button.dataset.discard)))));
      draw.textContent = discard ? 'Draw replacement cards' : 'Keep all five';
    };
  });
  if (draw) draw.onclick = () => action({mask:discard});
  app.querySelector('[data-roll]')?.addEventListener('click', () => action({roll:true}));
  app.querySelectorAll('[data-token]:enabled').forEach(button => {
    button.onclick = () => action({token:Number(button.dataset.token)});
  });
  app.querySelectorAll('[data-pit]:enabled').forEach(button => {
    button.onclick = () => {
      const options = board.legal.filter(move => move.pit === Number(button.dataset.pit));
      if (options.length === 1) action(options[0]);
      else {
        direction.replaceChildren(...options.map(option => {
          const move = document.createElement('button');
          move.textContent = option.reverse ? 'Sow in reverse' : 'Sow forward';
          move.onclick = () => action(option);
          return move;
        }));
        direction.hidden = false;
      }
    };
  });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const square = changedMove && app.querySelector('.last-square .piece');
    if (square) globalThis.Motion.animate(square,{scale:[.78,1.12,1]}, {duration:.22});
    if(changedMove && board.toss?.serial===board.serial && !['ludo','snakes'].includes(board.key)){
      const dice=[...app.querySelectorAll('.dice-row [data-die]')];
      if(dice.length)globalThis.Motion.animate(dice,{y:[-8,0],rotate:[-14,0],opacity:[.62,1]},
        {duration:.24,delay:globalThis.Motion.stagger(.025)});
    }
    const played=board.last?.card ?? (board.roomAction?.serial===board.serial ? board.roomAction.card : undefined);
    const card=changedMove && Number.isInteger(played) && [...app.querySelectorAll(`[data-table-card="${played}"]`)]
      .find(node=>!node.closest('[data-card-zone="hand"]'));
    if(card)globalThis.Motion.animate(card,{y:[-6,0],scale:[.94,1]}, {duration:.22});
    const beat = changedMove && app.querySelector('[data-table-beat]');
    if (beat) {
      globalThis.Motion.animate(beat, {opacity:[.3,1],x:[-14,0],scale:[.98,1]}, {type:'spring',stiffness:270,damping:24});
      globalThis.Motion.animate(beat.querySelector('.table-action-icon'), {rotate:[-22,8,0]}, {duration:.4});
    }
    if (changedMove && board.last?.rolled && ['ludo','snakes'].includes(board.key)) {
      app.querySelector('.ludo-die')?.classList.add('rolling');
    }
    const hand = [...app.querySelectorAll('.draw-hand button')];
    hand.forEach((card,i) => globalThis.Motion.animate(card, {
      opacity:[0,1], transform:['translateY(16px) rotate(-8deg)','translateY(0) rotate(0)'],
    }, {duration:.3,delay:i*.055}));
    const track = app.querySelector('.ludo-layout');
    if (track) {
      const size = track.clientWidth / 15;
      track.querySelectorAll('.ludo-pawn').forEach(token => {
        if (token.dataset.crowning==='true' && changedMove) {
          const [fromY,fromX]=token.dataset.from.split(',').map(Number);
          globalThis.Motion.animate(token,{x:[(fromX-7)*size,0,0],y:[(fromY-7)*size,0,-12],scale:[1,1,0],opacity:[1,1,0]},
            {duration:.68,times:[0,.55,1]});
          return;
        }
        if (token.dataset.from === token.dataset.to) return;
        const [fromY,fromX] = token.dataset.from.split(',').map(Number);
        const [toY,toX] = token.dataset.to.split(',').map(Number);
        globalThis.Motion.animate(token,{transform:[`translate(${(fromX-toX)*size}px,${(fromY-toY)*size}px)`,'translate(0,0)']},
          {type:'spring',stiffness:130,damping:18});
      });
    }
  }
  app.querySelectorAll('[data-choice-label]').forEach(button => {
    button.onclick = () => action({choice:button.dataset.choiceLabel});
  });
  app.querySelectorAll('[data-request]').forEach(button => {button.onclick=()=>action({face:Number(button.dataset.request)});});
  app.querySelector('[data-take]')?.addEventListener('click',()=>action({take:true}));
  app.querySelector('[data-bid]')?.addEventListener('click',() => {
    const [quantity,face]=app.querySelector('#dice-bid').value.split(',').map(Number);
    action({quantity,face});
  });
  const picker = app.querySelector('.suit-picks');
  app.querySelectorAll('[data-play-card]').forEach(button => {
    button.onclick = () => {
      const card = Number(button.dataset.playCard);
      const choices = board.legal.filter(move=>move.card===card);
      if (choices.length===1) action(choices[0]);
      else {
        picker.replaceChildren(...choices.map(move => {
          const suit = document.createElement('button');
          suit.textContent = board.key==='gin' ? (move.knock?'Discard and knock':'Discard') :
            board.key==='speed' ? `Play on pile ${move.pile+1}` :
            board.key==='president' ? `Play ${move.amount} card${move.amount===1?'':'s'}` : suits[move.call];
          suit.onclick = () => action(move);
          return suit;
        }));
        picker.hidden = false;
      }
    };
  });
  app.querySelector('[data-trick-bid]')?.addEventListener('click',()=>action({bid:Number(app.querySelector('#trick-bid').value)}));
  app.querySelectorAll('[data-trump]').forEach(button=>{button.onclick=()=>action({trump:Number(button.dataset.trump),alone:button.dataset.alone==='true'});});
  app.querySelectorAll('[data-tenzi]').forEach(button=>{button.onclick=()=>action({die:Number(button.dataset.tenzi)});});
  const passing=app.querySelector('[data-send-three]');
  const passed=new Set();
  app.querySelectorAll('[data-pass-card]').forEach(button=>{
    button.onclick=()=>{
      const card=Number(button.dataset.passCard);
      if(passed.has(card)) passed.delete(card);
      else if(passed.size<3) passed.add(card);
      button.setAttribute('aria-pressed',String(passed.has(card)));
      passing.disabled=passed.size!==3;
    };
  });
  if(passing) passing.onclick=()=>action({choice:'Send three',cards:[...passed]});
  const claim=app.querySelector('[data-claim]');
  const claimed=new Set();
  app.querySelectorAll('[data-claim-card]').forEach(button=>{
    button.onclick=()=>{
      const card=Number(button.dataset.claimCard);
      if (claimed.has(card)) claimed.delete(card);
      else if (claimed.size<4) claimed.add(card);
      button.setAttribute('aria-pressed',String(claimed.has(card)));
      claim.disabled=!claimed.size;
    };
  });
  if (claim) claim.onclick=()=>action({choice:'Claim',cards:[...claimed]});
  app.querySelector('[data-keep]')?.addEventListener('click',()=>{
    const move=board.legal.find(item=>item.mask===Number(app.querySelector('#farkle-keep').value));
    if (move) action(move);
  });
  let held=0;
  app.querySelectorAll('[data-hold-die]').forEach(button=>{
    button.onclick=()=>{
      const bit=1<<Number(button.dataset.holdDie);
      const next=held^bit;
      if (!board.legal.some(move=>move.mask===next)) return;
      held=next;
      button.setAttribute('aria-pressed',String(Boolean(held&bit)));
    };
  });
  app.querySelector('[data-reroll]')?.addEventListener('click',()=>action({mask:held}));
  app.querySelectorAll('[data-score-dice]:enabled').forEach(button=>{
    button.onclick=()=>{
      const move=board.legal.find(item=>item.index===Number(button.dataset.scoreDice));
      if (move) action(move);
    };
  });
  mountTableObjects(app, board, changedMove);
  app.querySelector('[data-match-time]')?.addEventListener('click',()=>send({type:'match-time',serial:board.serial}));
  const confirm = app.querySelector('[data-resign-confirm]');
  app.querySelector('[data-resign]')?.addEventListener('click', () => {
    confirm.hidden = !confirm.hidden;
    if (!confirm.hidden) confirm.focus();
  });
  confirm?.addEventListener('click', () => send({type:'match-resign', serial:board.serial}));
  return tick;
}
