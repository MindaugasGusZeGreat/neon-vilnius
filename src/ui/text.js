// Player-facing wording for cards, intents and enemies. Generated from the
// data files so the text can never disagree with the actual numbers.
import { CONFIG } from '../../data/config.js';

export const DIR_NAME = { chrome: 'Chrome', ballistics: 'Ballistics', netrunner: 'Netrunner', neutral: 'Skeleton' };
const STATUS_NAME = { burn: 'Burn', freeze: 'Freeze', poison: 'Poison', stun: 'Stun' };
const STATUS_HELP = {
  burn: (n) => `takes ${CONFIG.status.burnDamage} damage per turn for ${n} turns`,
  freeze: (n) => `can't move for ${n > 1 ? n + ' turns' : 'its next turn'}`,
  poison: (n) => `loses ${n} HP next turn, then 1 less each turn`,
  stun: (n) => `skips its next ${n > 1 ? n + ' actions' : 'action'}`,
};
const DIR_NAMES = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' };

/** Compact text printed on the card itself. */
export function cardShort(def) {
  return def.effects.map((e) => {
    switch (e.op) {
      case 'damage': return `${e.amount}${e.hits > 1 ? '×' + e.hits : ''} dmg`;
      case 'block': return `+${e.amount} block`;
      case 'status': return `${STATUS_NAME[e.status]} ${e.amount}`;
      case 'move': return `+${e.amount} move`;
      case 'vanish': return 'Vanish';
      default: return '';
    }
  }).join(', ');
}

/** Full rules text shown in the info bar. */
export function cardLong(def) {
  const parts = def.effects.map((e) => {
    switch (e.op) {
      case 'damage': return `Deal ${e.amount} damage${e.hits > 1 ? ` ${e.hits} times` : ''}`;
      case 'block': return `Gain ${e.amount} block${e.coverBonus ? ` (+${e.coverBonus} if beside cover)` : ''}`;
      case 'status': return `${STATUS_NAME[e.status]} ${e.amount}: target ${STATUS_HELP[e.status](e.amount)}`;
      case 'move': return `+${e.amount} movement this turn`;
      case 'vanish': return 'Enemies with no clear view of you lose track of you';
      default: return '';
    }
  });
  return parts.join('. ') + '.';
}

/** Range / noise line on the card. */
export function cardMeta(def) {
  if (def.target === 'self') return def.noise === 'loud' ? 'self · LOUD' : 'self';
  // Hacks are always quiet and go through walls; the full text says so.
  return `R${def.range} · ${def.type === 'hack' ? 'hack' : def.noise === 'loud' ? 'LOUD' : 'quiet'}`;
}

export function cardMetaLong(def) {
  if (def.target === 'self') return 'Targets yourself';
  const bits = [`Range ${def.range}`, def.noise === 'loud' ? 'LOUD (alerts enemies nearby)' : 'quiet'];
  bits.push(def.los ? 'needs line of sight' : 'works through walls, ignores cover');
  return bits.join(' · ');
}

export function intentText(u) {
  const it = u.intent || {};
  switch (it.type) {
    case 'attack': return `Attack for ${it.damage} (${it.kind === 'melee' ? 'melee' : 'range ' + it.range})`;
    case 'cover': return `Take cover (+${it.block} block)`;
    case 'heal': return `Heal an ally (+${it.amount} HP)`;
    case 'buff': return `Close in and power up (+${it.amount} damage)`;
    case 'call': return 'Call for backup';
    case 'patrol': return 'Patrolling (yellow dots = where it walks next)';
    case 'scan': return `Scanning (will turn ${DIR_NAMES[it.facing] || 'around'})`;
    case 'react': return 'Alerted: will close in, no attack yet';
    case 'stunned': return 'Stunned: skips its action';
    default: return 'Unknown';
  }
}

export function enemyInfo(u) {
  const st = Object.entries(u.status).filter(([, v]) => v > 0).map(([k, v]) => `${STATUS_NAME[k]} ${v}`);
  return `<b>${u.name}</b> ${u.hp}/${u.maxHp} HP` +
    (u.block ? ` · ${u.block} block` : '') +
    (u.dmgBonus ? ` · +${u.dmgBonus} dmg` : '') +
    ` · ${u.aware ? '<span class="t-red">ALERT</span>' : '<span class="t-yellow">UNAWARE (+50% dmg to it)</span>'}` +
    (st.length ? ` · ${st.join(', ')}` : '') +
    `<br>Next: ${intentText(u)}.` +
    (u.intent?.type === 'attack' ? ' Red line = it can hit you where you stand.' : '');
}
