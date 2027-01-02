// The bot takes the topic it has used least recently.
export const TOPICS = [
  { id: 'cash-stuck', text: 'Cash stuck in udharo while the supplier wants payment' },
  { id: 'early-payment', text: 'A small discount for paying early instead of a big discount on credit' },
  { id: 'old-stock', text: 'Old stock taking up space and money' },
  { id: 'overbuying', text: 'Buying too much because the supplier gave a bulk discount' },
  { id: 'test-import', text: 'Testing a small lot before importing a full container' },
  { id: 'price-war', text: 'A price war with the shop next door' },
  { id: 'one-customer', text: 'Depending on one very big customer' },
  { id: 'half-empty-truck', text: 'Delivery trucks leaving half empty' },
  { id: 'festival-rush', text: 'Buying before the festival rush instead of during it' },
  { id: 'factory-waste', text: 'Factory waste that another business would pay for' },
  { id: 'maintenance', text: 'Small machine maintenance skipped until the machine stops' },
  { id: 'packaging', text: 'Packaging that causes damage, or sells more' },
  { id: 'minimum-order', text: 'Minimum order quantity and many tiny orders' },
  { id: 'owner-alone', text: 'An owner who does everything alone' },
  { id: 'credit-limit', text: 'No udharo limit for a shop that keeps ordering more' },
  { id: 'order-mixups', text: 'Orders taken by memory and sent wrong' },
  { id: 'fast-movers', text: 'Running out of the few items that sell the most' },
  { id: 'due-date', text: 'Udharo given without agreeing on a payment date' },
  { id: 'bundles', text: 'Selling slow goods together with fast goods, honestly labelled' },
  { id: 'token-queue', text: 'Crowded counter compared with a simple token or time slot' },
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
  return { topic, business: BUSINESSES[(day * 3 + posted.length) % BUSINESSES.length] };
}
