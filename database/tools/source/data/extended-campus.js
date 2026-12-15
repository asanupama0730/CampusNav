// The scanned plans stay unaltered in the viewer; this geometry backs routing and is pending an on-site survey.
import CAMPUS_MAP from "./floors/campus.js";
import ECG_PLAN from "./floors/electronics-ground.js";
import EC1_PLAN from "./floors/electronics-first.js";
import EC2_PLAN from "./floors/electronics-second.js";
import MC1_PLAN from "./floors/civil-first.js";
import MC2_PLAN from "./floors/civil-second.js";

export const BUILDING_FLOORS = [
  {
    id: "ECG", name: "ECE Ground floor", short: "G", buildingId: "ECE", dept: "ECE",
    w: 920, h: 620, fs: 16, mpu: 0.09, verificationStatus: "provisional",
    shapes: [
      ["hall", "ECE Entrance Hall", [[280,210],[640,210],[640,430],[280,430]], 460, 320],
      ["corridor", "Corridor 1", 280, 210, 360, 70],
      ["corridor", "Corridor 2", 150, 260, 130, 230],
      ["room", "B001", 50, 150, 200, 100, "B001"],
      ["room", "B002", 50, 250, 200, 100, "B002"],
      ["room", "B003", 640, 150, 210, 100, "B003"],
      ["room", "Embedded System Lab", 350, 280, 220, 150, "EMBLAB"],
      ["room", "EC HOD Cabin", 640, 250, 210, 100, "ECHOD"],
      ["room", "Staff Room", 640, 350, 210, 100, "ECSTF"],
      ["room", "Tutorial Room", 640, 450, 210, 100, "ECTUT"],
      ["stairs", "Staircase 1", 250, 480, 100, 90, "S1"],
      ["washroom", "Girls Washroom", 50, 430, 90, 100, "EGW"],
      ["washroom", "Boys Washroom", 150, 430, 90, 100, "EBW"],
    ],
    nodes: {
      ENT:[280,320,"ECE Block Entrance"], C1A:[350,245], C1B:[470,245], C1C:[610,245],
      C2A:[215,300], C2B:[215,400], B001:[150,200], B002:[150,300], B003:[745,200],
      EMBLAB:[460,355], ECHOD:[745,300], ECSTF:[745,400], ECTUT:[745,500],
      EGW:[95,480], EBW:[195,480], S1:[300,525],
    },
    paths: [
      "ENT-C2A-C1A-C1B-C1C-B003","ENT-C2B-C2A","C2A-B001","C2B-B002","C1A-EMBLAB",
      "C1C-ECHOD","ECHOD-ECSTF","ECSTF-ECTUT","C2B-EGW","C2B-EBW","C2B-S1",
    ],
  },
  {
    id: "EC1", name: "ECE First floor", short: "1", buildingId: "ECE", dept: "ECE",
    w: 1000, h: 620, fs: 16, mpu: 0.09, verificationStatus: "provisional",
    shapes: [
      ["hall", "ECE First Floor", [[300,200],[700,200],[700,430],[300,430]], 500, 315],
      ["corridor", "Corridor 3", 300, 200, 400, 70],
      ["corridor", "Corridor 4", 130, 270, 170, 250],
      ["room", "Digital Electronics Lab", 50, 150, 250, 120, "DELAB"],
      ["room", "Communication / Analog Electronics Lab", 50, 270, 250, 150, "ANLAB"],
      ["room", "Digital Signal Processing / Microprocessor Lab", 650, 150, 300, 120, "DSPMP"],
      ["room", "CN Lab / Computer Network Lab", 650, 270, 300, 150, "CNLAB"],
      ["room", "Staff Room", 350, 430, 180, 120, "EC1STF"],
      ["washroom", "Girls Washroom", 130, 520, 130, 75, "EC1GW"],
      ["washroom", "Boys Washroom", 260, 520, 130, 75, "EC1BW"],
      ["stairs", "Staircase 1", 260, 420, 80, 90, "S1"],
      ["stairs", "Staircase 2", 700, 430, 80, 90, "S2"],
    ],
    nodes: {
      C3A:[350,235],C3B:[500,235],C3C:[650,235],C4A:[215,320],C4B:[215,420],
      DELAB:[175,210],ANLAB:[175,345],DSPMP:[800,210],CNLAB:[800,345],EC1STF:[440,490],
      EC1GW:[195,557],EC1BW:[325,557],S1:[300,465],S2:[740,475],
    },
    paths: ["C3A-C3B-C3C-DSPMP","C4A-C4B-C3A","C4A-DELAB","C4B-ANLAB","C3C-CNLAB","C3B-EC1STF","C4B-EC1GW","C4B-EC1BW","C3A-S1","C3C-S2"],
  },
  {
    id: "EC2", name: "ECE Second floor", short: "2", buildingId: "ECE", dept: "ECE",
    w: 920, h: 620, fs: 16, mpu: 0.09, verificationStatus: "provisional",
    shapes: [
      ["hall", "ECE Second Floor", [[280,210],[640,210],[640,430],[280,430]], 460, 320],
      ["corridor", "Corridor 5", 150, 260, 490, 70],
      ["corridor", "Corridor 6", 640, 260, 180, 70],
      ["room", "B201", 50, 150, 200, 100, "B201"],
      ["room", "B202", 50, 250, 200, 100, "B202"],
      ["room", "B203", 50, 350, 200, 100, "B203"],
      ["room", "B204", 640, 150, 230, 100, "B204"],
      ["room", "B205", 640, 250, 230, 100, "B205"],
      ["room", "Project Lab", 350, 330, 220, 150, "PROJECT"],
      ["room", "Staff Room", 640, 350, 230, 100, "EC2STF"],
      ["washroom", "Girls Washroom", 150, 450, 100, 90, "EC2GW"],
      ["washroom", "Boys Washroom", 250, 450, 100, 90, "EC2BW"],
      ["stairs", "Staircase 1", 250, 480, 100, 90, "S1"],
      ["stairs", "Staircase 2", 250, 120, 100, 90, "S2"],
    ],
    nodes: {
      C5A:[215,295],C5B:[350,295],C5C:[500,295],C5D:[640,295],C6A:[700,295],
      B201:[150,200],B202:[150,300],B203:[150,400],B204:[755,200],B205:[755,300],
      PROJECT:[460,405],EC2STF:[755,400],EC2GW:[200,495],EC2BW:[300,495],S1:[300,525],S2:[300,165],
    },
    paths: ["C5A-C5B-C5C-C5D-C6A-B205","C5A-B201","C5A-B202","C5A-B203","C5D-B204","C5C-PROJECT","C6A-EC2STF","C5A-EC2GW","C5A-EC2BW","C5B-S1","C5B-S2"],
  },
];

export const MECHANICAL_FLOORS = [
  {
    id: "MCG", name: "Civil and Mechanical Ground floor", short: "G", buildingId: "MECH", dept: "Civil and Mechanical",
    w: 920, h: 620, fs: 16, mpu: 0.09, verificationStatus: "provisional",
    shapes: [
      ["hall", "Civil and Mechanical Entrance Hall", [[280,210],[640,210],[640,430],[280,430]], 460, 320],
      ["corridor", "Corridor 1", 280, 210, 360, 70],
      ["corridor", "Corridor 2", 150, 260, 130, 230],
      ["room", "Concrete and Highway Material Lab", 50, 120, 260, 120, "CONLAB"],
      ["room", "Geology Lab", 50, 240, 260, 120, "GEOLAB"],
      ["room", "Mechanical HOD Cabin", 640, 150, 210, 100, "MECHHOD"],
      ["room", "C004", 640, 250, 210, 100, "C004"],
      ["room", "Tutorial 1 / Creativity Center", 640, 350, 210, 100, "TUT1"],
      ["room", "Imaginary Gallery", 350, 430, 220, 100, "GALLERY"],
      ["washroom", "Boys Washroom", 150, 480, 130, 90, "MCGW"],
      ["stairs", "Staircase 1", 250, 480, 100, 90, "S1"],
    ],
    nodes: {
      ENT:[280,320,"Civil and Mechanical Block Entrance"], C1A:[350,245],C1B:[470,245],C1C:[610,245],
      C2A:[215,300],C2B:[215,400],CONLAB:[180,180],GEOLAB:[180,300],MECHHOD:[745,200],
      C004:[745,300],TUT1:[745,400],GALLERY:[460,480],MCGW:[215,525],S1:[300,525],
    },
    paths: ["ENT-C2A-C1A-C1B-C1C-MECHHOD","C2A-CONLAB","C2B-C2A","C2B-GEOLAB","C1C-C004","C1C-TUT1","C1B-GALLERY","C2B-MCGW","C2B-S1"],
  },
  {
    id: "MC1", name: "Civil and Mechanical First floor", short: "1", buildingId: "MECH", dept: "Civil",
    w: 920, h: 620, fs: 16, mpu: 0.09, verificationStatus: "provisional",
    shapes: [
      ["hall", "Civil and Mechanical First Floor", [[280,210],[640,210],[640,430],[280,430]], 460, 320],
      ["corridor", "Corridor 3", 280, 210, 360, 70],
      ["corridor", "Corridor 4", 150, 260, 130, 230],
      ["room", "C103", 50, 150, 200, 100, "C103"],
      ["room", "C104", 50, 250, 200, 100, "C104"],
      ["room", "C106", 50, 350, 200, 100, "C106"],
      ["room", "C107", 640, 150, 210, 100, "C107"],
      ["room", "Civil HOD Cabin", 640, 250, 210, 100, "CIVHOD"],
      ["room", "Staff Room 1", 640, 350, 210, 100, "MC1STF1"],
      ["room", "Staff Room 2", 350, 430, 220, 100, "MC1STF2"],
      ["washroom", "Girls Washroom", 150, 480, 130, 90, "MC1GW"],
      ["stairs", "Staircase 1", 250, 480, 100, 90, "S1"],
      ["stairs", "Staircase 2", 700, 430, 100, 90, "S2"],
    ],
    nodes: {
      C3A:[350,245],C3B:[470,245],C3C:[610,245],C4A:[215,300],C4B:[215,400],
      C103:[150,200],C104:[150,300],C106:[150,400],C107:[745,200],CIVHOD:[745,300],
      MC1STF1:[745,400],MC1STF2:[460,480],MC1GW:[215,525],S1:[300,525],S2:[750,475],
    },
    paths: ["C4A-C3A-C3B-C3C-C107","C4A-C103","C4B-C4A","C4B-C104","C4B-C106","C3C-CIVHOD","C3C-MC1STF1","C3B-MC1STF2","C4B-MC1GW","C4B-S1","C3C-S2"],
  },
  {
    id: "MC2", name: "Civil and Mechanical Second floor", short: "2", buildingId: "MECH", dept: "Civil and Mechanical",
    w: 920, h: 620, fs: 16, mpu: 0.09, verificationStatus: "provisional",
    shapes: [
      ["hall", "Civil and Mechanical Second Floor", [[280,210],[640,210],[640,430],[280,430]], 460, 320],
      ["corridor", "Corridor 5", 280, 210, 360, 70],
      ["corridor", "Corridor 6", 150, 260, 130, 230],
      ["room", "Chemistry Lab", 50, 150, 260, 120, "CHEMLAB"],
      ["room", "Design Lab", 50, 270, 260, 120, "DESLAB"],
      ["room", "C204", 640, 150, 210, 100, "C204"],
      ["room", "Staff Room", 640, 250, 210, 100, "MC2STF"],
      ["washroom", "Boys Washroom", 150, 480, 130, 90, "MC2BW"],
      ["stairs", "Staircase 1", 250, 480, 100, 90, "S1"],
      ["stairs", "Staircase 2", 700, 430, 100, 90, "S2"],
    ],
    nodes: {
      C5A:[350,245],C5B:[470,245],C5C:[610,245],C6A:[215,300],C6B:[215,400],
      CHEMLAB:[180,210],DESLAB:[180,330],C204:[745,200],MC2STF:[745,300],
      MC2BW:[215,525],S1:[300,525],S2:[750,475],
    },
    paths: ["C6A-C5A-C5B-C5C-C204","C6A-CHEMLAB","C6B-C6A","C6B-DESLAB","C5C-MC2STF","C6B-MC2BW","C6B-S1","C5C-S2"],
  },
];

function applyPlan(floors, id, plan, aliases = {}) {
  const floor = floors.find((item) => item.id === id);
  const keyFor = (key) => aliases[key] || key;
  const nodes = Object.fromEntries(Object.entries(plan.nodes).map(([key, value]) => [keyFor(key), [...value]]));
  const shapes = plan.shapes.map((raw) => {
    const shape = [...raw];
    const doorIndex = shape.length - 1;
    if (typeof shape[doorIndex] === "string") {
      shape[doorIndex] = keyFor(shape[doorIndex]);
      const node = nodes[shape[doorIndex]];
      if (node && !node[2]) node[2] = shape[1];
    }
    return shape;
  });
  Object.assign(floor, {
    w: plan.w,
    h: plan.h,
    fs: plan.fs,
    mpu: plan.mpu,
    mapImage: plan.mapImage,
    nodes,
    shapes,
    paths: plan.paths.map((path) => path.split("-").map(keyFor).join("-")),
  });
}

applyPlan(BUILDING_FLOORS, "ECG", ECG_PLAN, {
  EC_ENT: "ENT", EMBED: "EMBLAB", HOD: "ECHOD", TUTORIAL: "ECTUT",
  STAFF: "ECSTF", GIRLS: "EGW", BOYS: "EBW",
});
applyPlan(BUILDING_FLOORS, "EC1", EC1_PLAN, {
  ANALOG: "ANLAB", DIGITAL: "DELAB", STAFF_L: "EC1STF", STAFF_R: "EC1STF2",
  GIRLS: "EC1GW", BOYS: "EC1BW", DSP: "DSPMP", CN: "CNLAB",
});
applyPlan(BUILDING_FLOORS, "EC2", EC2_PLAN, {
  STAFF: "EC2STF", GIRLS: "EC2GW", BOYS: "EC2BW",
});
applyPlan(MECHANICAL_FLOORS, "MC1", MC1_PLAN, {
  ENTRY: "ENT", HOD: "CIVHOD", STAFF1: "MC1STF1", STAFF2: "MC1STF2", GIRLS: "MC1GW",
});
applyPlan(MECHANICAL_FLOORS, "MC2", MC2_PLAN, {
  CHEM: "CHEMLAB", DESIGN: "DESLAB", STAFF: "MC2STF", BOYS: "MC2BW",
});

const OUTDOOR_NODE_INFO = {
  GATE1: { id: "O_GATE1", kind: "gate", name: "Gate 1" },
  GATE2: { id: "O_GATE2", kind: "gate", name: "Gate 2" },
  G1R: { id: "O_G1R", kind: "junction", name: "Gate 1 junction" },
  SOUTH: { id: "O_J1", kind: "junction", name: "Main Circular Junction" },
  EAST_S: { id: "O_J3", kind: "junction", name: "East Pedestrian Junction" },
  G2R: { id: "O_G2R", kind: "junction", name: "Gate 2 junction" },
  WEST: { id: "O_J2", kind: "junction", name: "West Pedestrian Junction" },
  NORTH: { id: "O_NORTH", kind: "junction", name: "North Junction" },
  EAST: { id: "O_EAST", kind: "junction", name: "East Junction" },
  NW: { id: "O_NW", kind: "junction", name: "Northwest Junction" },
  NE: { id: "O_NE", kind: "junction", name: "Northeast Junction" },
  ADMIN: { id: "O_ADMIN", kind: "building", name: "Admin Block", buildingId: "ADMIN" },
  EC: { id: "O_ECE", kind: "building", name: "ECE and Communication Department", buildingId: "ECE" },
  CIVIL: { id: "O_MECH", kind: "building", name: "Civil and Mechanical Department", buildingId: "MECH" },
  LIBRARY: { id: "O_LIBRARY", kind: "facility", name: "Library and MDAA" },
  CANTEEN: { id: "O_CANTEEN", kind: "facility", name: "Canteen" },
  TEMPLE: { id: "O_TEMPLE", kind: "facility", name: "Temple" },
  HOSTEL: { id: "O_HOSTEL", kind: "facility", name: "Hostel" },
  NIRAMAYA: { id: "O_NIRAMAYA", kind: "facility", name: "Niramaya" },
  WORKSHOP: { id: "O_WORKSHOP", kind: "facility", name: "Workshop" },
  POWER: { id: "O_POWER", kind: "facility", name: "Power House" },
  PARKING: { id: "O_PARKING", kind: "facility", name: "Two Wheeler Parking" },
};

export const OUTDOOR_MAP = {
  mapImage: CAMPUS_MAP.mapImage,
  width: CAMPUS_MAP.w,
  height: CAMPUS_MAP.h,
};

export const OUTDOOR_FACILITIES = Object.entries(OUTDOOR_NODE_INFO).map(([key, info]) => {
  const [sx, sy] = CAMPUS_MAP.nodes[key];
  return { ...info, buildingId: info.buildingId || "CAMPUS", sx, sy };
});

export const OUTDOOR_EDGES = CAMPUS_MAP.paths.flatMap((path) => {
  const keys = path.split("-");
  return keys.slice(0, -1).map((from, index) => {
    const to = keys[index + 1];
    const a = CAMPUS_MAP.nodes[from], b = CAMPUS_MAP.nodes[to];
    const points = CAMPUS_MAP.edgePaths?.[`${from}-${to}`] ??
      CAMPUS_MAP.edgePaths?.[`${to}-${from}`]?.slice().reverse() ?? [a.slice(0, 2), b.slice(0, 2)];
    const drawingDistance = points.slice(1).reduce((total, point, pointIndex) =>
      total + Math.hypot(point[0] - points[pointIndex][0], point[1] - points[pointIndex][1]), 0);
    const distance = Math.round(drawingDistance * CAMPUS_MAP.mpu * 10) / 10;
    return [OUTDOOR_NODE_INFO[from].id, OUTDOOR_NODE_INFO[to].id, distance, "pedestrian", 1, points];
  });
});
