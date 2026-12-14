export function parseCsv(csv) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let quoteClosed = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        quoteClosed = true;
      } else {
        field += char;
      }
    } else if (quoteClosed) {
      if (char === ",") {
        row.push(field);
        field = "";
        quoteClosed = false;
      } else if (char === "\n") {
        row.push(field);
        if (row.some((cell) => cell.length)) rows.push(row);
        row = [];
        field = "";
        quoteClosed = false;
      } else if (char === "\r" && csv[i + 1] === "\n") {
        continue;
      } else {
        throw new Error("CSV contains characters after a closing quote.");
      }
    } else if (char === '"') {
      if (field.length) throw new Error("CSV contains a quote inside an unquoted field.");
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      if (row.some((cell) => cell.length)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field.length || row.length || quoteClosed) {
    row.push(field.replace(/\r$/, ""));
    if (row.some((cell) => cell.length)) rows.push(row);
  }
  if (!rows.length) return [];

  const headers = rows.shift().map((header) => header.trim());
  if (headers.some((header) => !header) || new Set(headers).size !== headers.length) {
    throw new Error("CSV headers must be non-empty and unique.");
  }
  return rows.map((cells, index) => {
    if (cells.length !== headers.length) throw new Error(`CSV row ${index + 2} has the wrong number of columns.`);
    return Object.fromEntries(headers.map((header, i) => [header, cells[i]]));
  });
}
