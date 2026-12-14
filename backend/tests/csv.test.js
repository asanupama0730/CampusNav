import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "../src/utils/csv.js";

test("CSV parser handles quoted commas, escaped quotes, CRLF, and embedded newlines", () => {
  const parsed = parseCsv('name,notes\r\n"Canteen, north","says ""open""\nall day"\r\n');
  assert.deepEqual(parsed, [{ name: "Canteen, north", notes: 'says "open"\nall day' }]);
});

test("CSV parser rejects malformed quoted fields and inconsistent rows", () => {
  assert.throws(() => parseCsv('name,notes\n"unfinished,value'), /unclosed quoted field/);
  assert.throws(() => parseCsv('name,notes\n"closed"extra,value'), /characters after a closing quote/);
  assert.throws(() => parseCsv('name,notes\nun"quoted,value'), /quote inside an unquoted field/);
  assert.throws(() => parseCsv("name,notes\nonly-one"), /wrong number of columns/);
});
