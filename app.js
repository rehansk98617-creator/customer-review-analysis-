const labels = ['Positive', 'Negative', 'Mixed', 'Unclear'];
const samples = [
  'The product works perfectly and arrived quickly.',
  'Customer service was rude and ignored my refund request.',
  'The setup was simple and the instructions were clear.',
  'The item arrived damaged and the packaging was flimsy.',
  'The product is comfortable, but delivery was late.',
  'The product is blue.'
];

const get = (id) => document.getElementById(id);
const input = get('reviews');
const message = get('message');
const maxReviews = 500;
let results = [];
let filter = 'All';

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function reviewLines() {
  return input.value.split(/\r\n|\r|\n/).map((line) => line.trim()).filter(Boolean);
}

function updateCount() {
  const count = reviewLines().length;
  get('review-count').textContent = count + (count === 1 ? ' review' : ' reviews') + ' in input';
}

function showCues(container, cues, tone) {
  container.replaceChildren();
  for (const cue of cues) container.append(element('span', 'chip ' + tone, cue));
}

function recurringCues(key) {
  const counts = new Map();
  for (const result of results) {
    for (const cue of result[key]) counts.set(cue, (counts.get(cue) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8).map(([cue, count]) => count > 1 ? cue + ' ×' + count : cue);
}

function renderResults() {
  for (const button of get('filters').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.textContent === filter));
  }
  const container = get('results');
  container.replaceChildren();
  const visible = results.filter((result) => filter === 'All' || result.sentiment === filter);
  if (!visible.length) {
    container.append(element('p', 'hint', results.length ? 'No reviews match this filter.' : 'Analyze reviews to see the breakdown.'));
  }
  for (const [index, result] of visible.entries()) {
    const row = element('article', 'result');
    row.style.setProperty('--row-delay', Math.min(index, 7) * 35 + 'ms');
    const heading = element('div', 'heading');
    heading.append(element('span', 'badge ' + result.sentiment.toLowerCase(), result.sentiment));
    heading.append(element('p', '', result.review));
    row.append(heading);
    const cues = element('div', 'chips');
    for (const cue of result.positive) cues.append(element('span', 'chip positive', '+ ' + cue));
    for (const cue of result.negative) cues.append(element('span', 'chip negative', '− ' + cue));
    if (cues.childElementCount) row.append(cues);
    container.append(row);
  }
}

function renderReport() {
  const counts = Object.fromEntries(labels.map((label) => [label, 0]));
  for (const result of results) counts[result.sentiment]++;
  get('stats').replaceChildren();
  get('distribution').replaceChildren();
  get('report-count').textContent = results.length + ' analyzed';
  for (const label of labels) {
    const count = counts[label];
    const tone = label.toLowerCase();
    const stat = element('div', 'stat ' + tone);
    stat.append(element('strong', '', count), element('span', '', label));
    get('stats').append(stat);
    if (count) {
      const segment = element('span', tone);
      segment.style.flexGrow = count;
      get('distribution').append(segment);
    }
  }
  for (const tone of ['positive', 'negative']) {
    const container = get(tone + '-cues');
    showCues(container, recurringCues(tone), tone);
    if (!container.childElementCount) container.append(element('span', 'hint', results.length ? 'No cues found.' : 'Awaiting analysis.'));
  }
  get('export').disabled = !results.length;
  renderResults();
}

function runAnalysis() {
  const reviews = reviewLines();
  if (!reviews.length || reviews.length > maxReviews) {
    message.textContent = reviews.length ? 'Use up to 500 reviews per batch.' : 'Enter at least one review.';
    input.focus();
    return;
  }
  results = reviews.map(analyze);
  filter = 'All';
  renderReport();
  message.textContent = 'Analysis complete.';
}

function csvCell(value) {
  const safe = /^\s*[=+@\-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

get('export').addEventListener('click', () => {
  const rows = [['Review', 'Sentiment', 'Positive cues', 'Negative cues']];
  for (const result of results) rows.push([result.review, result.sentiment, result.positive.join('; '), result.negative.join('; ')]);
  const blob = new Blob(['\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = element('a', '');
  link.href = url;
  link.download = 'review-lens-results.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

for (const label of ['All', ...labels]) {
  const button = element('button', 'secondary filter', label);
  button.type = 'button';
  button.addEventListener('click', () => {
    filter = label;
    renderResults();
  });
  get('filters').append(button);
}

get('review-form').addEventListener('submit', (event) => {
  event.preventDefault();
  runAnalysis();
});
input.addEventListener('input', () => {
  updateCount();
  message.textContent = results.length ? 'Input changed. Analyze reviews to update the report.' : '';
});
get('samples').addEventListener('click', () => {
  input.value = samples.join('\n');
  updateCount();
  runAnalysis();
});
get('clear').addEventListener('click', () => {
  input.value = '';
  message.textContent = '';
  results = [];
  filter = 'All';
  updateCount();
  renderReport();
  input.focus();
});
get('upload').addEventListener('change', async (event) => {
  const control = event.currentTarget;
  const file = control.files[0];
  if (!file) return;
  control.value = '';
  const previousInput = input.value;
  try {
    if (file.size > 400000) throw new Error('Use a text file under 400 KB.');
    const content = await file.text();
    if (content.length > input.maxLength) throw new Error('Use a file of up to 100,000 characters.');
    if (input.value !== previousInput) return;
    input.value = content;
    updateCount();
    message.textContent = 'File loaded. Select Analyze reviews to update the report.';
  } catch (error) {
    message.textContent = error.message || 'The file could not be read.';
  }
});

input.value = samples.join('\n');
updateCount();
runAnalysis();
message.textContent = '';
