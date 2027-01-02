// The level we want. Both are shown to the AI as examples and used by the tests. They are never posted.
export const EXAMPLE = {
  title: 'छुट कसलाई दिने?',
  lesson: 'Sales that do not bring in cash can leave you unable to restock.',
  suits: 'Owners with fast-moving goods and suppliers who want cash.',
  notFor: 'Shops whose customers can only buy on udharo. There, set a limit and a due date.',
  setting: 'bazaar',
  goods: 'cartons',
  oldIdea: {
    sign: 'उधारोमा 10% छुट',
    beats: [
      { event: 'show_sign', line: 'धेरै बेच्न उधारोमा छुट दिएँ' },
      { event: 'sell_udharo', line: '' },
      { event: 'truck_unpaid', line: 'तर नयाँ माल किन्ने पैसै आएन' },
    ],
  },
  newIdea: {
    sign: 'नगदमा 2% छुट',
    beats: [
      { event: 'show_sign', line: 'त्यसपछि नगदमा मात्र छुट दिएँ' },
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

export const IMPORT_EXAMPLE = {
  title: 'पहिले बेच्ने कि किन्ने?',
  lesson: 'Let retailers try a new product first, then import only what they ask for.',
  suits: 'Importers and wholesalers who bring in new products.',
  notFor: 'Everyday goods that already sell well and only need refilling.',
  setting: 'port',
  goods: 'tins',
  oldIdea: {
    sign: 'नयाँ माल, ठूलो लट',
    beats: [
      { event: 'show_sign', line: 'सस्तो पर्छ भनेर ठूलो लट रोजेँ' },
      { event: 'overbuy', line: '' },
      { event: 'goods_unsold', line: 'तर यो सामान कसैले खोजेन' },
    ],
  },
  newIdea: {
    sign: 'पहिले चाख्नुस्',
    beats: [
      { event: 'show_sign', line: 'त्यसपछि किन्नुअघि नमुना राखेँ' },
      { event: 'gives_sample', line: '' },
      { event: 'more_customers', line: 'मन पराउनेले साथी पनि ल्याए' },
      { event: 'sell_cash', line: 'अब मागेको सामान मात्र ल्याउँछु' },
    ],
  },
  numbers: [],
  post: {
    hook: 'नयाँ सामान बिक्छ कि बिक्दैन, किन्नुअघि कसरी थाहा पाउने?',
    body: 'ठूलो लट सस्तो देखिन्छ, तर नबिके त्यही सबैभन्दा महँगो हुन्छ। थोरै नमुना पसलेलाई दिनुस् र उनीहरूले के माग्छन् हेर्नुस्।',
    checklist: ['नयाँ सामानको थोरै नमुना मात्र मगाउनुस्', 'भरपर्दा केही पसलेलाई चलाउन दिनुस्', 'फेरि मागेको सामानको मात्र ठूलो अर्डर गर्नुस्'],
    question: 'तपाईंले किनेर नबिकेको सामान कुन हो?',
    hashtags: ['#आयात', '#थोकव्यापार', '#नयाँसामान', '#NepaliBusiness'],
  },
};
export const EXAMPLES = [IMPORT_EXAMPLE, EXAMPLE];
