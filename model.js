const training = {
  "positive": [
    "Excellent quality and fast delivery",
    "The product works perfectly and is easy to use",
    "Friendly and helpful customer service",
    "Great value for the price",
    "I love this product and would buy it again",
    "The package arrived quickly and in perfect condition",
    "The packaging was secure and the item was well made",
    "The item was exactly as described and highly recommended",
    "A great purchase and I am very happy with it",
    "The support team solved my problem quickly",
    "The setup was simple and the instructions were clear",
    "Good quality and reliable performance",
    "The product is durable and comfortable",
    "I am satisfied with the service",
    "My refund was processed promptly"
  ],
  "negative": [
    "Poor quality and slow delivery",
    "The product stopped working after one day",
    "Unhelpful and rude customer service",
    "A waste of money and overpriced for the quality",
    "I regret buying this product",
    "The package arrived late and the item was damaged",
    "The packaging was flimsy and the item broke",
    "The item was misleading and I would not recommend it",
    "Very disappointed with the purchase",
    "The support team ignored my problem",
    "The setup was confusing and the instructions were unclear",
    "Bad quality and unreliable performance",
    "The product is fragile and uncomfortable",
    "I am unhappy with the service",
    "My refund was delayed for weeks",
    "The battery dies quickly and the screen is faulty"
  ]
};

const commonWords = new Set('a an the this that it they and but however or is was were very with for to my i in of on after than from as item product package purchase order quality service customer support team'.split(' '));

function tokenize(text) {
  const words = text.toLowerCase().replaceAll('’', "'").match(/[a-z]+(?:'[a-z]+)?|[.!?,;:]/g) ?? [];
  const tokens = [];
  let negated = false;
  for (const word of words) {
    if (/^[.!?,;:]$/.test(word) || ['and', 'but', 'however', 'or'].includes(word)) {
      negated = false;
    } else if (['no', 'never', 'not'].includes(word) || word.endsWith("n't")) {
      negated = true;
    } else if (!commonWords.has(word)) {
      tokens.push({ word, negated });
      negated = false;
    }
  }
  return tokens;
}

function train(reviews) {
  const counts = new Map();
  let total = 0;
  for (const review of reviews) {
    for (const {word} of tokenize(review)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
      total++;
    }
  }
  return { counts, total };
}

const positiveModel = train(training.positive);
const negativeModel = train(training.negative);
const vocabulary = new Set([...positiveModel.counts.keys(), ...negativeModel.counts.keys()]);

function probability(model, word) {
  return ((model.counts.get(word) ?? 0) + 1) / (model.total + vocabulary.size);
}

function analyze(review) {
  const positive = new Set();
  const negative = new Set();
  for (const {word, negated} of tokenize(review)) {
    if (!vocabulary.has(word)) continue;
    const score = Math.log(probability(positiveModel, word) / probability(negativeModel, word));
    const cue = negated ? 'not ' + word : word;
    const evidence = negated ? -score : score;
    if (evidence > 0.4) positive.add(cue);
    if (evidence < -0.4) negative.add(cue);
  }
  let sentiment = 'Unclear';
  if (positive.size && negative.size) sentiment = 'Mixed';
  else if (positive.size) sentiment = 'Positive';
  else if (negative.size) sentiment = 'Negative';
  return { review, sentiment, positive: [...positive], negative: [...negative] };
}
