import rawTsv from '../../quotes.tsv?raw';

export default function loadTsvToSession(storageKey = 'parsedTsvData') {
  const lines = rawTsv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('TSV file must contain at least a metadata row and a header row.');
  }
  const firstRowValue = lines[0].split('\t')[0];
  const headers = lines[1].split('\t');
  const records = lines.slice(2).map((line) => {
    const values = line.split('\t');
    const rowObj = {};
    headers.forEach((header, index) => {
      rowObj[header] = values[index] ?? null;
    });
    if (values.length > headers.length) {
      rowObj.extra = values.slice(headers.length);
    }

    return rowObj;
  });
  sessionStorage.setItem(`${storageKey}_salt`, JSON.stringify(firstRowValue));
  sessionStorage.setItem(storageKey, JSON.stringify(records));
  return { meta: firstRowValue, records };
}