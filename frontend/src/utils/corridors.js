// Pixel waypoints traced on the supplied Civil plans. Stop at the nearest
// supported approach when the drawing does not show a doorway (C107).
const approaches = {
  MC1_CENTER: [570, 199],
  MC1_TOP_L: [370, 190],
  MC1_TOP_R: [660, 200],
  MC1_ENT: [690, 200],
  MC1_MID: [595, 380],
  MC1_SOUTH: [600, 560],
  MC1_C107: [352, 88],
  MC1_C106: [352, 112],
  MC1_CIVHOD: [372, 87],
  MC1_C104: [374, 643],
  MC1_C103: [441, 620],
  MC1_MC1GW: [538, 588],
};
const bends = {
  "MCG_C1C MCG_TUT1": [[610, 400]],
  "MCG_C1C MCG_C004": [[610, 300]],
  "MC1_CENTER MC1_CIVHOD": [[370, 190]],
  "MC1_CENTER MC1_MC1STF1": [[478, 190]],
  "MC1_TOP_L MC1_C106": [[370, 112]],
  "MC1_TOP_L MC1_C107": [[370, 88]],
  "MC1_SOUTH MC1_S1": [[675, 530]],
};
export function traceCorridors(nodes) {
  return nodes.flatMap((node, i) => {
    const prev = nodes[i - 1]?.id;
    const via = bends[prev + " " + node.id] || (bends[node.id + " " + prev] || []).slice().reverse();
    const [x, y] = approaches[node.id] || [node.x, node.y];
    return [...via.map(([x, y]) => ({ x, y })), { ...node, x, y }];
  });
}
