function average(values) {
  const validValues = values.filter(value => typeof value === 'number' && Number.isFinite(value));
  if (!validValues.length) return null;
  return validValues.reduce((sum, value) => sum + value, 0) / validValues.length;
}

function scoreFromDuration(durationMs, baseline) {
  if (!Number.isFinite(durationMs) || durationMs <= 0 ||
      !Number.isFinite(baseline) || baseline <= 0) return null;
  return Math.max(1, Math.round(baseline / durationMs));
}

function variationPercent(values) {
  const validValues = values.filter(value => typeof value === 'number' && Number.isFinite(value));
  const mean = average(validValues);
  if (validValues.length < 2 || mean == null || mean <= 0) return null;
  return Number((((Math.max(...validValues) - Math.min(...validValues)) / mean) * 100).toFixed(2));
}

function benchmarkPhaseProgress(round, phase, roundCount) {
  const phasesPerRound = 3;
  return 40 + Math.round(((round * phasesPerRound + phase + 1) / (roundCount * phasesPerRound)) * 60);
}

module.exports = { average, scoreFromDuration, variationPercent, benchmarkPhaseProgress };
