// Campus paths and landmarks are digitised from the supplied overview; distances are estimates.
export default {
  id: "MAP", name: "Campus map", short: "Map", building: "Campus", dept: "Campus grounds",
  w: 1020, h: 768, fs: 16, mpu: 0.12, mapImage: "/maps/campus-overview.jpeg", roomPrefix: "MAP",
  nodes: {
    GATE1:[310,710,"Gate 1"], GATE2:[690,710,"Gate 2"],
    G1R:[330,640], SOUTH:[510,590], EAST_S:[650,610], G2R:[690,640],
    WEST:[250,455], NORTH:[510,250], EAST:[760,455], NW:[330,260], NE:[730,250],
    ADMIN:[510,430,"Admin Block"], EC:[290,530,"Electronics & Communication"],
    CIVIL:[160,430,"Civil & Mechanical"],
    LIBRARY:[710,185,"Library and MDAA"], CANTEEN:[850,510,"Canteen"], TEMPLE:[420,635,"Temple"],
    HOSTEL:[880,135,"Hostel"], NIRAMAYA:[230,250,"Niramaya"], WORKSHOP:[470,100,"Workshop"],
    POWER:[350,100,"Power House"], PARKING:[180,690,"Two Wheeler Parking"],
  },
  paths: [
    "GATE1-G1R-SOUTH-EAST_S-G2R-GATE2",
    "SOUTH-ADMIN-WEST-NW-NORTH-NE-EAST-SOUTH",
    "WEST-CIVIL", "WEST-EC", "NORTH-WORKSHOP", "NW-NIRAMAYA", "NW-POWER",
    "NE-LIBRARY", "EAST-CANTEEN", "SOUTH-TEMPLE", "G2R-HOSTEL", "G1R-PARKING",
  ],
};
