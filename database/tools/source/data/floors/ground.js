// GROUND FLOOR - digitised from the senior-prepared drawing (coordinates = drawing pixels).
// shapes: [type,label,x,y,w,h,doorKey] | [type,label,[points],lx,ly,doorKey] | [type,label,"svg path",lx,ly,doorKey]
// nodes : key:[x,y,(name)]   paths: "A-B-C" chains of walkable segments (distance = measured on drawing x mpu)
export default {
  id: "G", name: "Ground floor", short: "G", w: 710, h: 590, fs: 12, mpu: 0.085, dept: "Administration",
  shapes: [
    ["hall", "Entry Hall", [[195,152],[480,152],[480,240],[432,240],[430,350],[66,350],[66,228],[150,227]], 270, 275],
    ["corridor", "Corridor 3", 317, 17, 34, 135],
    ["room", "Office", 351, 17, 129, 135, "OFF"],
    ["room", "Placement Room", 352, 17, 63, 38, "PLC"],
    ["room", "Seminar Hall", 481, 17, 173, 135, "SEM"],
    ["washroom", "Girls Washroom 1", 655, 17, 29, 163, "GW1"],
    ["corridor", "Corridor 2", 485, 152, 169, 28],
    ["stairs", "Staircase 2", 482, 181, 111, 57, "S2"],
    ["lift", "Lift", 432, 240, 32, 37, "LIFT"],
    ["room", "Transport Room", 5, 228, 61, 62, "TRANS"],
    ["room", "CEO Office", 5, 290, 61, 62, "CEO"],
    ["room", "Medical Room", 5, 352, 100, 62, "MED"],
    ["room", "Dean Room", 108, 352, 82, 62, "DEAN"],
    ["room", "Principal Room", 192, 352, 78, 62, "PRIN"],
    ["room", "Board Room", 272, 352, 61, 121, "BRD"],
    ["corridor", "Corridor 1", 335, 350, 32, 188],
    ["stairs", "Staircase 1", 369, 352, 62, 110, "S1"],
    ["room", "Incubation Room", 272, 475, 61, 63, "INC"],
    ["washroom", "Boys Washroom 1", 272, 540, 96, 36, "BW1"],
  ],
  nodes: {
    ENT: [180,195,"Main Entrance"], EN2: [170,240], HA: [250,200], HB: [334,200], HM: [334,258], HC: [334,318],
    T1: [110,262], P1: [85,318], P2: [148,318], P3: [231,318], HL: [400,258],
    C3a: [334,36], C3b: [334,100], C3c: [334,166], HD: [470,166],
    C2a: [500,166], C2s: [540,166], C2m: [570,166], C2e: [645,166],
    C1a: [351,356], C1b: [351,410], C1c: [351,505], C1d: [351,538],
    OFF: [351,100], PLC: [352,36], SEM: [570,152], GW1: [655,166], S2: [540,200], LIFT: [448,258],
    TRANS: [66,259], CEO: [66,321], MED: [85,352], DEAN: [148,352], PRIN: [231,352],
    BRD: [333,410], S1: [400,410], INC: [333,505], BW1: [351,545],
  },
  paths: [
    "ENT-HA-HB-HM-HC", "ENT-EN2-T1-P1", "T1-TRANS", "P1-CEO", "HC-P3-P2-P1", "P1-MED", "P2-DEAN", "P3-PRIN",
    "HB-C3c-C3b-C3a", "C3a-PLC", "C3b-OFF", "C3c-HD-C2a-C2s-C2m-C2e-GW1", "C2s-S2", "C2m-SEM",
    "HM-HL-LIFT", "HC-C1a-C1b-C1c-C1d-BW1", "C1b-BRD", "C1b-S1", "C1c-INC",
  ],
};
