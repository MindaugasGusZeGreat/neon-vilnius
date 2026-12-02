// Draw pile, hand and discard pile. Cards are small objects {uid, id}:
// `id` points into data/cards.js, `uid` tells two copies of a card apart.

let nextUid = 1;

export function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createDeck(cardIds, rng) {
  const cards = cardIds.map((id) => ({ uid: nextUid++, id }));
  return { draw: shuffle(cards, rng), hand: [], discard: [] };
}

/** Draws n cards; when the draw pile runs out, the discard pile is reshuffled into it. */
export function drawCards(deck, n, rng) {
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (!deck.draw.length) {
      if (!deck.discard.length) break;
      deck.draw = shuffle(deck.discard, rng);
      deck.discard = [];
    }
    const c = deck.draw.pop();
    deck.hand.push(c);
    drawn.push(c);
  }
  return drawn;
}

export function discardHand(deck) {
  deck.discard.push(...deck.hand);
  deck.hand = [];
}

export function removeFromHand(deck, uid) {
  const i = deck.hand.findIndex((c) => c.uid === uid);
  if (i < 0) return null;
  return deck.hand.splice(i, 1)[0];
}
