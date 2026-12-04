
const moneyFormat = new Intl.NumberFormat('ro-RO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(amount) {
  return `${moneyFormat.format(amount)} RON`;
}

export function toDateString(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function today() {
  return toDateString(new Date());
}

export function formatDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' });
}

export function formatDateTime(isoString) {
  return new Date(isoString).toLocaleString('ro-RO', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' });
}

export function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split('-').map(Number);
  return toDateString(new Date(year, monthNumber - 1 + delta, 1)).slice(0, 7);
}

export function plural(count, one, many) {
  if (count === 1) {
    return `1 ${one}`;
  }
  const lastTwoDigits = count % 100;
  const needsDe = count >= 20 && (lastTwoDigits === 0 || lastTwoDigits >= 20);
  return `${count} ${needsDe ? 'de ' : ''}${many}`;
}
