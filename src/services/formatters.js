export function formatINR(amount) {
  const num = Number(amount || 0);
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function formatINRCompact(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${Math.round(abs / 1000).toLocaleString('en-IN')}k`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}
