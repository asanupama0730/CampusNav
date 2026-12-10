// BASEMENT (AIML Department) - digitised from the senior-prepared drawing.
// Floor name is inferred from room codes A-B02 / A-B03: confirm with the department.
export default {
  id: "B", name: "Basement", short: "B", w: 990, h: 1075, fs: 24, mpu: 0.06, dept: "AI & ML",
  shapes: [
    ["balcony", "Open Air Auditorium", "M568,545 L880,545 A312,327 0 0 1 568,872 Z", 730, 735, "OAA"],
    ["hall", "AIML Department", [[310,298],[715,298],[715,545],[568,545],[568,630],[310,630]], 440, 440],
    ["room", "General Computer Center", 223, 22, 257, 186, "GCC"],
    ["room", "A-B03", 482, 22, 233, 186, "AB03"],
    ["room", "A-B02", 717, 22, 228, 186, "AB02"],
    ["corridor", "Corridor 17", 225, 210, 608, 88],
    ["room", "Chemistry Research Center", 833, 210, 137, 88, "CHEM"],
    ["corridor", "Corridor 16", 225, 298, 83, 644],
    ["room", "ML and DS Staffroom", 65, 208, 157, 312, "MLDS"],
    ["room", "Physics and Chemistry Staffroom", 65, 522, 157, 276, "PCS"],
    ["room", "Maintenance Room", 22, 800, 200, 142, "MAINT"],
    ["washroom", "Girls & Boys Washroom", 22, 945, 286, 115, "WSH"],
    ["stairs", "Staircase 2", 715, 298, 255, 247, "S2"],
    ["stairs", "Staircase 1", 311, 630, 257, 242, "S1"],
    ["lift", "Lift", 568, 545, 90, 83, "LIFT"],
  ],
  nodes: {
    V1: [266,254], V1b: [266,324], V2: [266,365], V3: [266,660], V4: [266,870],
    U0: [325,254], U1: [350,254], U2: [600,254], U3: [780,254], U4: [820,254],
    X1: [325,324], X0: [600,330], XL: [530,590], XS1: [440,590], XS2: [680,420],
    GCC: [350,208], AB03: [600,208], AB02: [780,208], CHEM: [833,254],
    MLDS: [222,365], PCS: [222,660], MAINT: [222,870], WSH: [266,945],
    S2: [780,420], S1: [440,700], LIFT: [613,590], OAA: [640,740],
  },
  paths: [
    "V1-U0-U1-U2-U3-U4-CHEM", "U1-GCC", "U2-AB03", "U3-AB02", "V1-V1b-V2-V3-V4-WSH", "V2-MLDS", "V3-PCS", "V4-MAINT",
    "U0-X1-X0", "X0-XS2-S2", "X0-XL-LIFT", "XL-XS1-S1", "S1-OAA",
  ],
};
