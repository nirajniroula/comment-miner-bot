export const MINER_TYPES = [
  {
    id: 'constructive',
    label: 'Constructive Critic',
    badge: 'Top Constructive Feedback',
    scoreLabel: 'Value Score',
    hookPhrase: 'most brutally honest constructive feedback',
    instructions:
      'Select ONLY the highest-quality constructive criticisms that offer genuine, actionable feedback (audio, pacing, factual corrections, or deep structural critiques).',
  },
  {
    id: 'roast',
    label: 'Roast Miner',
    badge: 'Top Savage Roasts',
    scoreLabel: 'Burn Score',
    hookPhrase: 'most savage roasts',
    instructions:
      'Select ONLY the funniest, most savage roast comments. Look for clever wordplay and brutal humor without hate speech.',
  },
  {
    id: 'prediction',
    label: 'Prediction Miner',
    badge: 'Top Predictions',
    scoreLabel: 'Accuracy Score',
    hookPhrase: 'wildest viewer predictions',
    instructions:
      'Select ONLY comments where the viewer predicts something specific about what happens next, the creator, or the topic.',
  },
  {
    id: 'plot_twist',
    label: 'Plot Twist Miner',
    badge: 'Top Eagle Eyes',
    scoreLabel: 'Observation Score',
    hookPhrase: 'hidden details nobody noticed',
    instructions:
      'Select ONLY comments where viewers caught a hidden detail, easter egg, or foreshadowing nobody else noticed.',
  },
  {
    id: 'simp',
    label: 'Simp Miner',
    badge: 'Top Admirers',
    scoreLabel: 'Simp Level',
    hookPhrase: 'most over-the-top fanboy moments',
    instructions:
      'Select ONLY the most over-the-top, deeply admiring, and hilariously devoted fan comments.',
  },
  {
    id: 'debate',
    label: 'Debate Miner',
    badge: 'Top Arguments',
    scoreLabel: 'Debate Heat',
    hookPhrase: 'hottest debates in the comments',
    instructions:
      'Select the sharpest opposing arguments or controversial hot takes sparking discussion in the comments.',
  },
  {
    id: 'heartbreak',
    label: 'Heartbreak Miner',
    badge: 'Deepest Emotions',
    scoreLabel: 'Emotion Score',
    hookPhrase: 'most emotional comments',
    instructions:
      'Select ONLY the most emotionally raw, genuine, and deeply resonant personal stories or comments.',
  },
  {
    id: 'og_fan',
    label: 'OG Fan Miner',
    badge: 'Top Day-One Fans',
    scoreLabel: 'Loyalty Score',
    hookPhrase: 'most wholesome day-one fan comments',
    instructions:
      'Select ONLY comments from longtime fans who discovered the creator early and reflect on their journey.',
  },
  {
    id: 'reality_check',
    label: 'Reality Check Miner',
    badge: 'Top Corrections',
    scoreLabel: 'Reality Check Score',
    hookPhrase: 'sharpest reality checks',
    instructions:
      'Select ONLY comments that politely called out the creator, corrected a factual claim, or delivered a grounded reality check.',
  },
];

export function getMinerById(id) {
  return MINER_TYPES.find((m) => m.id === id) || MINER_TYPES[0];
}
