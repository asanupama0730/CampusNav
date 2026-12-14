// Civil & Mechanical first floor, traced over the supplied plan.
export default {
  id: "CM_F1", name: "First floor", short: "1", building: "Civil & Mechanical",
  dept: "Civil & Mechanical", w: 1026, h: 768, fs: 16, mpu: 0.08,
  mapImage: "/maps/civil-mechanical-first-floor.jpeg",
  roomPrefix: "CM",
  shapes: [
    ["corridor","North Corridor",[[345,185],[755,185],[755,285],[345,285]],550,230],
    ["hall","Central Hall",[[450,270],[560,270],[560,410],[610,520],[760,455],[790,500],[565,590],[450,430]],520,425],
    ["room","C107",[[172,20],[348,22],[348,78],[172,78]],260,48,"C107"],
    ["room","C106",[[170,80],[348,80],[348,138],[170,138]],260,108,"C106"],
    ["room","Staff Room 2",[[154,140],[340,145],[340,325],[154,320]],246,230,"STAFF2"],
    ["room","Civil HOD Cabin",[[350,24],[555,24],[555,86],[350,86]],452,55,"HOD"],
    ["room","Staff Room 1",[[402,86],[552,86],[552,168],[402,168]],478,126,"STAFF1"],
    ["room","C104",[[178,550],[340,512],[396,666],[236,716]],286,620,"C104"],
    ["room","C103",[[254,688],[486,625],[520,714],[287,768]],384,710,"C103"],
    ["washroom","Girls Washroom",[[488,605],[625,574],[665,680],[528,714]],576,650,"GIRLS"],
    ["stairs","Staircase 2",[[717,174],[886,180],[882,239],[718,232]],800,206,"S2"],
    ["stairs","Staircase 1",[[714,438],[878,426],[895,480],[730,512]],805,470,"S1"],
  ],
  nodes: {
    S2:[724,215,"Staircase 2"], TOP_R:[675,233], ENTRY:[690,233,"Civil & Mechanical entrance (first floor plan)"], CENTER:[512,242], TOP_L:[365,236],
    MID:[480,410], SOUTH:[555,546], S1:[737,475,"Staircase 1"],
    C107:[265,50], C106:[265,110], STAFF2:[330,240], HOD:[450,55], STAFF1:[478,140],
    C104:[280,610], C103:[410,700], GIRLS:[580,640],
  },
  paths: [
    "S2-TOP_R-ENTRY-CENTER-TOP_L", "TOP_L-C107", "TOP_L-C106", "TOP_L-STAFF2",
    "CENTER-HOD", "CENTER-STAFF1",
    "CENTER-MID-SOUTH-S1", "SOUTH-C104", "SOUTH-C103", "SOUTH-GIRLS",
  ],
};
