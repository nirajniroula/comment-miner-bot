// The bot takes the topic it has used least recently, and looks at it from a different angle each day.
export const TOPICS = [
  // buying and importing
  { id: 'test-import', text: 'Testing a small lot before importing a full container' },
  { id: 'overbuying', text: 'Buying too much because the supplier gave a bulk discount' },
  { id: 'one-supplier', text: 'Depending on one supplier for the main product' },
  { id: 'shared-container', text: 'A small importer who cannot fill a container alone' },
  { id: 'festival-rush', text: 'Preparing for the festival rush before everyone else does' },
  { id: 'supplier-talks', text: 'Asking a supplier for something more useful than a lower price' },
  { id: 'landed-cost', text: 'A cheap purchase price that becomes expensive after transport, damage and waiting' },
  // stock and space
  { id: 'old-stock', text: 'Old stock taking up space and money' },
  { id: 'fast-movers', text: 'Running out of the few items that sell the most' },
  { id: 'too-many-items', text: 'Stocking too many varieties, so nothing sells in volume' },
  { id: 'godown-layout', text: 'Time lost searching in a messy godown' },
  { id: 'empty-space', text: 'Shop or godown space that earns nothing' },
  // selling and pricing
  { id: 'price-war', text: 'A price war with the shop next door' },
  { id: 'bundles', text: 'Selling goods together as a ready set for retailers' },
  { id: 'minimum-order', text: 'Minimum order quantity and many tiny orders' },
  { id: 'samples', text: 'Retailers who are afraid to try a new product' },
  { id: 'busiest-item', text: 'The best-selling item that brings almost no profit' },
  { id: 'quiet-hours', text: 'Quiet days and hours when the shop earns nothing' },
  { id: 'new-product', text: 'Launching a new product that nobody asks for' },
  { id: 'display', text: 'Helping retailers sell faster, so they order again sooner' },
  // customers
  { id: 'one-customer', text: 'Depending on one very big customer' },
  { id: 'lost-customers', text: 'Old customers who quietly stopped buying' },
  { id: 'complaints', text: 'Treating a complaint as trouble instead of free advice' },
  { id: 'token-queue', text: 'A crowded counter and impatient customers' },
  { id: 'referrals', text: 'Getting new retailers through the ones you already have' },
  { id: 'small-shops', text: 'Ignoring small shops that could grow into big customers' },
  // delivery
  { id: 'half-empty-truck', text: 'Delivery trucks leaving half empty' },
  { id: 'empty-return', text: 'Trucks that come back empty after a delivery' },
  { id: 'delivery-days', text: 'Delivering everywhere every day, or one area on each day' },
  { id: 'packaging', text: 'Packaging that causes damage, or helps the goods sell' },
  { id: 'order-mixups', text: 'Orders taken by memory and sent wrong' },
  // factory
  { id: 'factory-waste', text: 'Factory waste that another business would pay for' },
  { id: 'maintenance', text: 'Small machine maintenance skipped until the machine stops' },
  { id: 'idle-machine', text: 'A machine that stands idle for half the day' },
  { id: 'make-to-order', text: 'Producing first and hoping, or taking orders first' },
  // people and habits
  { id: 'owner-alone', text: 'An owner who does everything alone' },
  { id: 'staff-ideas', text: 'Staff who see problems that the owner does not' },
  { id: 'counting-profit', text: 'Counting sales every evening but never counting profit' },
  // money and udharo: kept to a small share on purpose
  { id: 'early-payment', text: 'A reward for paying early instead of a big discount on credit' },
  { id: 'cash-stuck', text: 'Cash stuck in udharo while the supplier wants payment' },
  { id: 'due-date', text: 'Udharo given without agreeing on a payment date or a limit' },
];

// A different way of thinking each day, so that the same topic does not lead to the same idea.
export const ANGLES = [
  'do the exact opposite of what every shop in the market does',
  'borrow a trick from a completely different business, such as an airline, a hotel, a farm, a cinema or a tea shop',
  'turn a cost, a waste or a problem into something people pay for',
  'sell less, or to fewer people, and earn more',
  'change WHEN something happens, not what happens',
  'let the customer do part of the work, and like it',
  'join with a neighbour or even a rival in an honest way that helps both',
  'give something small away to win something bigger',
  'use something the owner already has but does not notice',
  'make a limit or a rule that customers are happy about',
  'solve the problem of the customer\'s customer',
];

export const BUSINESSES = [
  'grocery wholesaler', 'cloth importer', 'shoe factory', 'plastic goods factory', 'hardware wholesaler',
  'cosmetics importer', 'noodle and snack wholesaler', 'stationery wholesaler', 'kitchenware importer', 'beverage wholesaler',
  'toy importer', 'furniture factory', 'electrical goods importer',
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
  // The step of 17 jumps around the list, so two days in a row are rarely about the same area.
  return { topic: forced ?? pool[(day * 17) % pool.length], angle: ANGLES[day % ANGLES.length], business: BUSINESSES[(day * 3) % BUSINESSES.length] };
}
