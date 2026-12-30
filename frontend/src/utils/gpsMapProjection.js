export const CAMPUS_ANCHORS = [
  { lat: 13.2541, lng: 74.7845, x: 710, y: 185 },
  { lat: 13.2548, lng: 74.7851, x: 510, y: 430 },
  { lat: 13.2538, lng: 74.7836, x: 880, y: 135 },
];

function solve3x3(matrix, values) {
  const rows = matrix.map((row, index) => [...row, values[index]]);
  for (let column = 0; column < 3; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < 3; row += 1) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    }
    if (Math.abs(rows[pivot][column]) < Number.EPSILON) return null;
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    const divisor = rows[column][column];
    for (let index = column; index < 4; index += 1) rows[column][index] /= divisor;
    for (let row = 0; row < 3; row += 1) {
      if (row === column) continue;
      const factor = rows[row][column];
      for (let index = column; index < 4; index += 1) rows[row][index] -= factor * rows[column][index];
    }
  }
  return rows.map((row) => row[3]);
}

const matrix = CAMPUS_ANCHORS.map(({ lat, lng }) => [lat, lng, 1]);
const xCoefficients = solve3x3(matrix, CAMPUS_ANCHORS.map(({ x }) => x));
const yCoefficients = solve3x3(matrix, CAMPUS_ANCHORS.map(({ y }) => y));

export function projectGpsToMap({ lat, lng }, width, height) {
  if (![lat, lng, width, height].every(Number.isFinite) || !xCoefficients || !yCoefficients) return null;
  const values = [lat, lng, 1];
  const x = xCoefficients.reduce((sum, coefficient, index) => sum + coefficient * values[index], 0);
  const y = yCoefficients.reduce((sum, coefficient, index) => sum + coefficient * values[index], 0);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const margin = 24;
  if (x < -margin || x > width + margin || y < -margin || y > height + margin) return null;
  return { x, y };
}
