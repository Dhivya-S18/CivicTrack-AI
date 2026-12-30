const categoryTerms = {
  'Road damage': ['road', 'pothole', 'street', 'highway', 'footpath', 'tar', 'crater'],
  'Water supply': ['water', 'pipe', 'tap', 'supply', 'sewer', 'leak'],
  'Waste management': ['garbage', 'trash', 'waste', 'dump', 'bin', 'rubbish'],
  'Streetlight failure': ['streetlight', 'light', 'lamp', 'pole', 'dark'],
  'Drainage and sanitation': ['drain', 'sewage', 'flood', 'sanitation', 'clog', 'overflow'],
  'Electricity': ['electric', 'power', 'wire', 'transformer', 'voltage', 'outage'],
  'Public safety': ['accident', 'unsafe', 'danger', 'crime', 'fire', 'harassment', 'traffic'],
};

function classify(text) {
  const normalized = text.toLowerCase();
  let best = { category: 'Other civic issues', score: 0, matches: [] };
  for (const [category, terms] of Object.entries(categoryTerms)) {
    const matches = terms.filter(term => normalized.includes(term));
    if (matches.length > best.score) best = { category, score: matches.length, matches };
  }
  return best;
}

function summarize(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 180) return clean;
  const first = clean.slice(0, 177);
  const boundary = first.lastIndexOf('. ');
  return `${boundary > 80 ? first.slice(0, boundary + 1) : first.trim()}...`;
}

function priority(text, relatedCount = 0) {
  const normalized = text.toLowerCase();
  let score = 1;
  if (/critical|urgent|emergency|injury|fire|collapse/.test(normalized)) score += 4;
  if (/accident|danger|unsafe|electrical|child|hospital|school|traffic/.test(normalized)) score += 2;
  if (/many|hundreds|public|residents|daily|major/.test(normalized)) score += 1;
  score += Math.min(3, relatedCount);
  if (score >= 7) return 'Critical';
  if (score >= 5) return 'High';
  if (score >= 3) return 'Medium';
  return 'Low';
}

function tokenSet(text) {
  return new Set(text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
}

function textSimilarity(a, b) {
  const aa = tokenSet(a);
  const bb = tokenSet(b);
  if (!aa.size || !bb.size) return 0;
  let intersection = 0;
  for (const token of aa) if (bb.has(token)) intersection++;
  return intersection / new Set([...aa, ...bb]).size;
}

function distanceKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return Infinity;
  const rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

module.exports = { classify, summarize, priority, textSimilarity, distanceKm };
