// The level we want. It is shown to the AI as an example and used by the tests. It is never posted.
const side = (sign, mood, action, stock, cash, slips, customers, badge = '', thought = 'none') =>
  ({ sign, mood, action, stock, cash, slips, customers, badge, thought });

export const EXAMPLE = {
  title: 'छुट कसले दियो?',
  lesson: 'Sales that do not bring in cash can leave you unable to restock.',
  suits: 'Owners with fast-moving goods and suppliers who want cash.',
  notFor: 'Shops whose customers can only buy on udharo. There, set a limit and a due date.',
  setting: 'bazaar',
  goods: 'cartons',
  numbers: [
    { value: 10, meaning: 'percent discount on udharo', formula: '' },
    { value: 2, meaning: 'percent discount for cash', formula: '' },
  ],
  beats: [
    { seconds: 4.5, caption: 'एउटा उधारोमा छुट, अर्को नगदमा छुट', focus: 'both', music: 'uneasy', truck: { at: 'none', wants: 'none' },
      usual: side('उधारोमा 10% छुट!', 'proud', 'wave', 12, 1, 0, 2), creative: side('नगदमा 2% छुट', 'calm', 'idle', 8, 4, 0, 1) },
    { seconds: 5, caption: 'उधारो पसलमा ग्राहकको भीड लाग्यो', focus: 'usual', music: 'bright', truck: { at: 'none', wants: 'none' },
      usual: side('उधारोमा 10% छुट!', 'happy', 'laugh', 2, 1, 6, 3), creative: side('नगदमा 2% छुट', 'calm', 'idle', 8, 4, 0, 1) },
    { seconds: 5.5, caption: 'माल सकियो, तर पैसा आएन', focus: 'usual', music: 'hush', truck: { at: 'usual', wants: 'cash' },
      usual: side('उधारोमा 10% छुट!', 'shocked', 'count', 0, 0, 6, 0, '', 'cash'), creative: side('नगदमा 2% छुट', 'calm', 'idle', 8, 4, 0, 1) },
    { seconds: 5.5, caption: 'नगद पसलसँग माल किन्ने पैसा छ', focus: 'creative', music: 'bright', truck: { at: 'creative', wants: 'none' },
      usual: side('उधारोमा 10% छुट!', 'worried', 'think', 0, 0, 6, 0), creative: side('नगदमा 2% छुट', 'happy', 'count', 12, 2, 0, 1) },
    { seconds: 5, caption: 'अब ग्राहक नगद पसलमा आए', focus: 'creative', music: 'bright', truck: { at: 'none', wants: 'none' },
      usual: side('उधारोमा 10% छुट!', 'worried', 'shrug', 0, 0, 6, 0), creative: side('नगदमा 2% छुट', 'happy', 'serve', 7, 6, 0, 4) },
    { seconds: 4.5, caption: 'नगद आए मात्र व्यापार चल्छ', focus: 'both', music: 'bright', truck: { at: 'none', wants: 'none' },
      usual: side('उधारोमा 10% छुट!', 'sad', 'idle', 0, 0, 6, 0), creative: side('नगदमा 2% छुट', 'proud', 'cheer', 7, 6, 0, 4) },
  ],
  post: {
    hook: 'पसलमा भीड छ, तर दराजमा पैसा किन छैन?',
    body: 'धेरै बिक्री भयो भन्दैमा नयाँ माल किन्ने पैसा आउँछ भन्ने हुँदैन। नगदमा सानो छुट दिँदा पैसा छिटो फर्किन सक्छ।',
    checklist: ['यो हप्ताको नगद र उधारो बिक्री छुट्टाछुट्टै लेख्नुस्', 'छिटो बिक्ने एउटा सामानमा नगद छुट राखेर हेर्नुस्', 'उधारो दिँदा तिर्ने मिति पहिल्यै तोक्नुस्'],
    question: 'तपाईं नगदमा छुट दिनुहुन्छ कि उधारोमा?',
    hashtags: ['#थोकव्यापार', '#उधारो', '#नगद', '#NepaliBusiness'],
  },
};
