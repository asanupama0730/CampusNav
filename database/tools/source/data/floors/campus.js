// Campus paths and landmarks are digitised from the supplied overview; distances are estimates.
export default {
  id: "MAP", name: "Campus map", short: "Map", building: "Campus", dept: "Campus grounds",
  w: 1026, h: 768, fs: 16, mpu: 0.12, mapImage: "/maps/campus-overview.jpeg", roomPrefix: "MAP",
  nodes: {
    GATE1:[325,710,"Gate 1"], GATE2:[691,710,"Gate 2"],
    G1R:[348,625], SOUTH:[500,500], EAST_S:[650,520], G2R:[670,625],
    WEST:[312,330], NORTH:[500,125], EAST:[690,330], NW:[365,190], NE:[680,190],
    ADMIN:[500,390,"Admin Block"], EC:[330,440,"Electronics & Communication"],
    CIVIL:[230,330,"Civil & Mechanical"],
    LIBRARY:[650,150,"Library and MDAA"], CANTEEN:[685,410,"Canteen"], TEMPLE:[400,532,"Temple"],
    HOSTEL:[952,100,"Hostel"], NIRAMAYA:[310,142,"Niramaya"], WORKSHOP:[493,65,"Workshop"],
    POWER:[332,78,"Power House"], PARKING:[268,660,"Two Wheeler Parking"],
  },
  paths: [
    "GATE1-G1R-SOUTH-EAST_S-G2R-GATE2",
    "SOUTH-ADMIN-WEST-NW-NORTH-NE-EAST-SOUTH",
    "WEST-CIVIL", "WEST-EC", "NORTH-WORKSHOP", "NW-NIRAMAYA", "NW-POWER",
    "NE-LIBRARY", "EAST-CANTEEN", "SOUTH-TEMPLE", "G2R-HOSTEL", "G1R-PARKING",
  ],
};
