// The level we want. It is shown to the AI as an example and used by the tests. It is never posted.
export const EXAMPLE = {
  title: 'छुट कसलाई दिने?',
  lesson: 'Sales that do not bring in cash can leave you unable to restock.',
  suits: 'Owners with fast-moving goods and suppliers who want cash.',
  notFor: 'Shops whose customers can only buy on udharo. There, set a limit and a due date.',
  setting: 'bazaar',
  goods: 'cartons',
  start: { goods: 'some', cash: 'none' },
  oldIdea: {
    sign: 'उधारोमा 10% छुट',
    beats: [
      { event: 'show_sign', line: 'धेरै बेच्न उधारोमा छुट दिए' },
      { event: 'sell_udharo', line: '' },
      { event: 'truck_unpaid', line: 'तर नयाँ माल किन्ने पैसै आएन' },
    ],
  },
  newIdea: {
    sign: 'नगदमा 2% छुट',
    beats: [
      { event: 'show_sign', line: 'त्यसपछि नगदमा मात्र छुट दिए' },
      { event: 'sell_cash', line: '' },
      { event: 'truck_delivers', line: 'अब नयाँ माल किन्न पैसा छ' },
    ],
  },
  numbers: [
    { value: 10, meaning: 'percent discount on udharo', formula: '' },
    { value: 2, meaning: 'percent discount for cash', formula: '' },
  ],
  post: {
    hook: 'पसलमा भीड छ, तर दराजमा पैसा किन छैन?',
    body: 'धेरै बिक्री भयो भन्दैमा नयाँ माल किन्ने पैसा आउँछ भन्ने हुँदैन। नगदमा सानो छुट दिँदा पैसा छिटो फर्किन सक्छ।',
    checklist: ['यो हप्ताको नगद र उधारो बिक्री छुट्टाछुट्टै लेख्नुस्', 'छिटो बिक्ने एउटा सामानमा नगद छुट राखेर हेर्नुस्', 'उधारो दिँदा तिर्ने मिति पहिल्यै तोक्नुस्'],
    question: 'तपाईं नगदमा छुट दिनुहुन्छ कि उधारोमा?',
    hashtags: ['#थोकव्यापार', '#उधारो', '#नगद', '#NepaliBusiness'],
  },
};
