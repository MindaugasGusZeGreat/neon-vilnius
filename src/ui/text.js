// Player-facing wording for skills, intents and enemies. Generated from the
// data files so the text can never disagree with the actual numbers.
import { CONFIG } from '../../data/config.js';
import { RESOURCE } from '../../data/gear.js';
import { TIER_INFO } from '../../data/enemies.js';

export const SLOT_NAME = { arms: 'Melee', gun: 'Guns', head: 'Hacking' };
const STATUS_NAME = { burn: 'Burn', freeze: 'Freeze', poison: 'Poison', stun: 'Stun' };
const STATUS_HELP = {
  burn: (n) => `takes ${CONFIG.status.burnDamage} damage per turn for ${n} turns`,
  freeze: (n) => `can't move for ${n > 1 ? n + ' turns' : 'its next turn'}`,
  poison: (n) => `loses ${n} HP next turn, then 1 less each turn`,
  stun: (n) => `skips its next ${n > 1 ? n + ' actions' : 'action'}`,
};
const DIR_NAMES = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' };

function effShort(e) {
  switch (e.op) {
    case 'damage': return `${e.amount}${e.hits > 1 ? '×' + e.hits : ''} dmg`;
    case 'splash': return e.amount > 0 ? `+${e.amount} splash${e.radius > 1 ? ' R' + e.radius : ''}` : `spreads ${STATUS_NAME[e.status]} ${e.statusAmount}`;
    case 'around': return `all around: ${e.effects.map(effShort).join(', ')}`;
    case 'push': return 'knockback';
    case 'dash': return 'dash';
    case 'block': return `+${e.amount} block`;
    case 'status': return `${STATUS_NAME[e.status]} ${e.amount}`;
    case 'move': return `+${e.amount} move`;
    case 'vanish': return 'Vanish';
    default: return '';
  }
}

function effLong(e) {
  switch (e.op) {
    case 'damage': return `Deal ${e.amount} damage${e.hits > 1 ? ` ${e.hits} times` : ''}`;
    case 'splash': return e.amount > 0
      ? `Enemies ${e.radius > 1 ? `within ${e.radius} squares of` : 'next to'} the target take ${e.amount}`
      : `Enemies next to the target get ${STATUS_NAME[e.status]} ${e.statusAmount}`;
    case 'around': return `Every enemy next to you (diagonals too): ${e.effects.map(effLong).join(', ').toLowerCase()}`;
    case 'push': return 'Knock it back 1 square (into a wall: +4 damage)';
    case 'dash': return 'Dash to a free square beside the target first';
    case 'block': return `Gain ${e.amount} block`;
    case 'status': return `${STATUS_NAME[e.status]} ${e.amount}: target ${STATUS_HELP[e.status](e.amount)}`;
    case 'move': return `+${e.amount} movement this turn`;
    case 'vanish': return 'Enemies with no clear view of you lose track of you';
    default: return '';
  }
}

/** Compact text printed on the skill button. */
export function skillShort(def) {
  return def.effects.filter((e) => e.op !== 'dash').map(effShort).join(', ');
}

/** Full rules text shown in the info bar. */
export function skillLong(def) {
  return def.effects.map(effLong).join('. ') + '.';
}

export function costText(def, resource) {
  return `${def.cost} ${RESOURCE[resource].short}`;
}

/** Range / noise line on the button. */
export function skillMeta(def) {
  if (def.target === 'self') return def.noise === 'loud' ? 'self · LOUD' : 'self';
  return `R${def.range} · ${def.type === 'hack' ? 'hack' : def.noise === 'loud' ? 'LOUD' : 'quiet'}`;
}

export function skillMetaLong(def) {
  if (def.target === 'self') return def.noise === 'loud' ? 'Around you · LOUD (alerts enemies nearby)' : 'Targets yourself or around you';
  const bits = [`Range ${def.range}`, def.noise === 'loud' ? 'LOUD (alerts enemies nearby)' : 'quiet'];
  bits.push(def.los ? 'needs line of sight' : 'works through walls, ignores cover');
  return bits.join(' · ');
}

export function intentText(u) {
  const it = u.intent || {};
  switch (it.type) {
    case 'attack': return `Attack for ${it.damage}${it.hits > 1 ? ` TWICE (frenzy)` : ''} (${it.kind === 'melee' ? 'melee' : 'range ' + it.range})` +
      (u.def.attack.falloff ? `, -${u.def.attack.falloff} per square past the first` : '') +
      (it.ambush ? `. AMBUSH: its first hit does +${Math.round((u.def.ambush - 1) * 100)}%` : '');
    case 'vanish': return 'Vanish: slips out of your sight to another side. Her next hit is an AMBUSH';
    case 'slam': return it.shape === 'cone'
      ? `SHOCKWAVE for ${it.damage} in a cone in front of it. Step out of the red squares`
      : it.shape === 'vent'
      ? `VENT DIVE: bursts out next to you for ${it.damage} on the red squares. Step out of them`
      : `GROUND SLAM for ${it.damage} on every square around it. Get 3+ squares away`;
    case 'advance': return 'Advancing: walks closer, no attack this turn';
    case 'cover': return `Take cover (+${it.block} block)`;
    case 'heal': return `Heal an ally (+${it.amount} HP)`;
    case 'buff': return `Close in and power up (+${it.amount} damage)`;
    case 'call': return 'Call for backup';
    case 'patrol': return 'Patrolling (yellow dots = where it walks next)';
    case 'investigate': return 'Investigating the hack: walking toward where it came from (orange dots)';
    case 'scan': return `Scanning (will turn ${DIR_NAMES[it.facing] || 'around'})`;
    case 'react': return 'Alerted: will close in, no attack yet';
    case 'stunned': return 'Stunned: skips its action';
    default: return 'Unknown';
  }
}

export function tierTag(u) {
  const t = TIER_INFO[u.tier] || TIER_INFO.basic;
  return `<span style="color:${t.color}">${t.label}</span>`;
}

export function enemyInfo(u) {
  const st = Object.entries(u.status).filter(([, v]) => v > 0).map(([k, v]) => `${STATUS_NAME[k]} ${v}`);
  const imm = u.def.immune ? ` · immune to ${u.def.immune.map((s) => (s === 'push' ? 'knockback' : s)).join(', ')}` : '';
  return `${tierTag(u)} <b>${u.name}</b> ${u.hp}/${u.maxHp} HP · move ${u.def.move + (u.moveBonus || 0)}` +
    (u.block ? ` · ${u.block} block` : '') +
    (u.armor ? ` · <span class="t-yellow">${u.armor} armour</span> (stuns and hacks crack it)` : '') +
    (u.dmgBonus ? ` · +${u.dmgBonus} dmg` : '') +
    (u.frenzy ? ` · <span class="t-red">FRENZY</span> (hits twice, takes +${u.takenPct}% damage)` : '') +
    (u.def.lurk && !u.aware ? ' · lurking: waits in hiding' : '') +
    ` · ${u.aware ? '<span class="t-red">ALERT</span>' : '<span class="t-yellow">UNAWARE (+50% dmg to it)</span>'}` +
    (st.length ? ` · ${st.join(', ')}` : '') + imm +
    `<br>Next: ${intentText(u)}.` +
    (u.intent?.type === 'attack' ? ' Red line = it can hit you where you stand.' : '');
}
