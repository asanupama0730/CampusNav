// Campus paths and landmarks are digitised from the supplied overview; distances are estimates.
export default {
  id: "MAP", name: "Campus map", short: "Map", building: "Campus", dept: "Campus grounds",
  w: 1026, h: 768, fs: 16, mpu: 0.12, mapImage: "/maps/campus-overview.jpeg", roomPrefix: "MAP",
  shapes: [
    ["room", "Library and MDAA", [[650,80],[825,82],[820,220],[660,220]], 738,150,"LIBRARY"],
    ["room", "Canteen", [[685,402],[825,430],[795,580],[630,525]], 730,485,"CANTEEN"],
    ["room", "Temple", [[362,532],[440,532],[440,584],[362,584]], 400,557,"TEMPLE"],
    ["room", "Hostel", [[905,40],[1000,40],[1000,100],[905,100]], 952,70,"HOSTEL"],
    ["room", "Niramaya", [[115,72],[310,72],[310,210],[115,210]], 210,142,"NIRAMAYA"],
    ["room", "Workshop", [[408,4],[578,4],[578,65],[408,65]], 493,34,"WORKSHOP"],
    ["room", "Power House", [[286,25],[378,25],[378,78],[286,78]], 332,50,"POWER"],
    ["room", "Two Wheeler Parking", [[58,624],[268,624],[268,699],[58,699]], 163,660,"PARKING"],
    ["room", "Gate 1", [[278,690],[372,690],[372,732],[278,732]], 325,710,"GATE1"],
    ["room", "Gate 2", [[644,690],[738,690],[738,732],[644,732]], 691,710,"GATE2"],
  ],
  nodes: {
    GATE1:[325,710,"Gate 1"], GATE2:[691,710,"Gate 2"],
    G1R:[348,625], SOUTH:[500,520], EAST_S:[650,540], G2R:[670,625],
    WEST:[312,330], NORTH:[500,125], EAST:[690,330], NW:[365,190], NE:[680,190],
    ADMIN:[500,550,"Admin Block path"], EC:[300,440,"Electronics & Communication path"],
    CIVIL:[245,304,"Civil & Mechanical path"],
    LIBRARY:[738,150,"Library and MDAA"], CANTEEN:[730,485,"Canteen"], TEMPLE:[400,557,"Temple"],
    HOSTEL:[952,72,"Hostel"], NIRAMAYA:[210,142,"Niramaya"], WORKSHOP:[493,34,"Workshop"],
    POWER:[332,50,"Power House"], PARKING:[163,660,"Two Wheeler Parking"],
  },
  paths: [
    "GATE1-G1R-SOUTH-EAST_S-G2R-GATE2",
    "SOUTH-ADMIN-WEST-NW-NORTH-NE-EAST-SOUTH",
    "WEST-CIVIL", "WEST-EC", "NORTH-WORKSHOP", "NW-NIRAMAYA", "NW-POWER",
    "NE-LIBRARY", "EAST-CANTEEN", "SOUTH-TEMPLE", "G2R-HOSTEL", "G1R-PARKING",
  ],
};
