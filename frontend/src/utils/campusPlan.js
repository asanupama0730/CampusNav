// Presentation-only pixel traces on campus-overview.jpeg. These are road
// approaches, not survey points. Keep the team's original anchors untouched.
const frontage = {
  O_GATE1: [380, 690],
  O_GATE2: [733, 690],
  O_G1R: [378, 610],
  O_G2R: [721, 609],
  O_J1: [540, 526],
  O_J3: [647, 553],
  O_ADMIN: [537, 455],
  O_J2: [367, 411],
  O_MECH: [260, 290],
  O_ECE: [352, 427],
  O_EAST: [748, 347],
  O_NE: [739, 272],
  O_NORTH: [514, 184],
  O_NW: [390, 210],
  O_LIBRARY: [664, 198],
  O_CANTEEN: [784, 355],
  O_TEMPLE: [475, 521],
  O_PARKING: [333, 608],
  O_HOSTEL: [833, 114],
  O_NIRAMAYA: [362, 219],
  O_WORKSHOP: [483, 136],
  O_POWER: [442, 121],
};
const via = {
  "O_G1R O_J1": [
    [405, 570],
    [460, 540],
  ],
  "O_J3 O_G2R": [[683, 572]],
  "O_ADMIN O_J2": [
    [460, 449],
    [388, 422],
  ],
  "O_J2 O_MECH": [
    [338, 390],
    [307, 346],
    [304, 295],
  ],
  "O_J2 O_NW": [
    [338, 390],
    [307, 346],
    [304, 295],
    [327, 251],
  ],
  "O_NW O_NORTH": [[450, 191]],
  "O_NORTH O_NE": [
    [589, 188],
    [650, 210],
    [704, 242],
  ],
  "O_NE O_EAST": [[747, 304]],
  "O_EAST O_J1": [
    [720, 393],
    [661, 431],
    [604, 448],
    [537, 455],
  ],
  "O_NE O_LIBRARY": [
    [692, 237],
    [654, 211],
  ],
  "O_NORTH O_WORKSHOP": [
    [411, 201],
    [383, 164],
    [409, 140],
    [449, 129],
  ],
  "O_NW O_POWER": [
    [381, 165],
    [408, 141],
  ],
  "O_G2R O_HOSTEL": [
    [683, 572],
    [647, 553],
    [540, 526],
    [537, 455],
    [604, 448],
    [661, 431],
    [720, 393],
    [748, 347],
    [739, 272],
    [873, 270],
    [898, 254],
    [887, 216],
    [847, 158],
    [813, 132],
  ],
};
export function planNode(node) {
  const [x, y] = frontage[node.id] || [node.x, node.y];
  return { ...node, x, y };
}
export function traceRoads(nodes) {
  return nodes
    .flatMap((node, i) => {
      const a = nodes[i - 1]?.id,
        b = node.id;
      const bends = via[a + " " + b] || (via[b + " " + a] || []).slice().reverse();
      return [...bends, [node.x, node.y]];
    })
    .map((p) => p.join(","))
    .join(" ");
}
