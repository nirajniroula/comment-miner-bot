// The bot takes the topic it has used least recently. `app: true` marks topics where udharo or
// orders are the real point, so ThokBook may appear at the end of some of those videos.
export const TOPICS = [
  { id: 'cash-stuck', app: true, text: 'Cash stuck in udharo while the supplier wants payment' },
  { id: 'early-payment', app: false, text: 'A small discount for paying early instead of a big discount on credit' },
  { id: 'old-stock', app: false, text: 'Old stock taking up space and money' },
  { id: 'overbuying', app: false, text: 'Buying too much because the supplier gave a bulk discount' },
  { id: 'test-import', app: false, text: 'Testing a small lot before importing a full container' },
  { id: 'price-war', app: false, text: 'A price war with the shop next door' },
  { id: 'one-customer', app: true, text: 'Depending on one very big customer' },
  { id: 'half-empty-truck', app: false, text: 'Delivery trucks leaving half empty' },
  { id: 'festival-rush', app: false, text: 'Buying before the festival rush instead of during it' },
  { id: 'factory-waste', app: false, text: 'Factory waste that another business would pay for' },
  { id: 'maintenance', app: false, text: 'Small machine maintenance skipped until the machine stops' },
  { id: 'packaging', app: false, text: 'Packaging that causes damage, or sells more' },
  { id: 'minimum-order', app: false, text: 'Minimum order quantity and many tiny orders' },
  { id: 'owner-alone', app: false, text: 'An owner who does everything alone' },
  { id: 'credit-limit', app: true, text: 'No udharo limit for a shop that keeps ordering more' },
  { id: 'order-mixups', app: true, text: 'Orders taken by memory and sent wrong' },
  { id: 'fast-movers', app: false, text: 'Running out of the few items that sell the most' },
  { id: 'due-date', app: true, text: 'Udharo given without agreeing on a payment date' },
  { id: 'bundles', app: false, text: 'Selling slow goods together with fast goods, honestly labelled' },
  { id: 'token-queue', app: false, text: 'Crowded counter compared with a simple token or time slot' },
];

export const BUSINESSES = [
  'grocery wholesaler', 'cloth importer', 'shoe factory', 'plastic goods factory', 'hardware wholesaler',
  'cosmetics importer', 'noodle and snack wholesaler', 'stationery wholesaler', 'kitchenware importer', 'beverage wholesaler',
];

export function pickTopic(posted, { topicId = '', now = new Date() } = {}) {
  const forced = TOPICS.find((t) => t.id === topicId);
  if (topicId && !forced) throw new Error(`Unknown TOPIC "${topicId}". Use one of: ${TOPICS.map((t) => t.id).join(', ')}`);
  const age = (topic) => {
    const i = posted.findIndex((p) => p.topicId === topic.id); // newest first
    return i === -1 ? Infinity : i;
  };
  const oldest = Math.max(...TOPICS.map(age));
  const pool = TOPICS.filter((t) => age(t) === oldest);
  const day = Math.floor(now.getTime() / 86_400_000);
  const topic = forced ?? pool[day % pool.length];
  // About one video in four may mention ThokBook, and only when the topic fits.
  const mentionApp = topic.app && !posted.slice(0, 3).some((p) => p.mentionApp);
  return { topic, business: BUSINESSES[(day * 3 + posted.length) % BUSINESSES.length], mentionApp };
}
