// Electronics & Communication first floor, traced over the supplied plan.
export default {
  id: "EC_F1", name: "First floor", short: "1", building: "Electronics & Communication",
  dept: "Electronics & Communication", w: 1164, h: 768, fs: 16, mpu: 0.08,
  mapImage: "/maps/electronics-first-floor.jpeg",
  roomPrefix: "EC",
  shapes: [
    ["hall","Main Corridor",[[380,170],[820,170],[820,295],[380,295]],600,230],
    ["corridor","West Corridor",[[270,300],[385,300],[385,565],[270,565]],325,425],
    ["corridor","East Corridor",[[785,280],[900,280],[900,520],[785,520]],840,400],
    ["room","Communication / Analog Electronics Lab",[[78,430],[224,360],[312,508],[154,607]],180,485,"ANALOG"],
    ["room","Digital Electronics Lab",[[222,240],[350,190],[430,340],[306,430]],320,310,"DIGITAL"],
    ["room","Staff Room",[[300,500],[430,432],[494,570],[367,645]],395,535,"STAFF_L"],
    ["washroom","Girls Washroom",[[247,640],[360,590],[404,676],[290,724]],326,660,"GIRLS"],
    ["washroom","Boys Washroom",[[212,684],[290,724],[260,768],[190,742]],244,730,"BOYS"],
    ["room","Digital Signal Processing / Microprocessor Lab",[[835,192],[992,132],[1078,297],[920,360]],954,250,"DSP"],
    ["room","CN Lab",[[915,365],[1058,305],[1132,480],[984,545]],1024,420,"CN"],
    ["room","Staff Room",[[780,480],[912,428],[975,592],[842,643]],875,530,"STAFF_R"],
    ["stairs","Staircase 2",[[450,55],[530,92],[485,185],[410,158]],462,116,"S2"],
    ["stairs","Staircase 1",[[680,46],[766,18],[820,98],[738,138]],747,82,"S1"],
  ],
  nodes: {
    S2:[485,175,"Staircase 2"], S1:[735,145,"Staircase 1"],
    TOP_L:[430,230], CENTER:[600,280], TOP_R:[800,225],
    LEFT:[315,382], LEFT_LOW:[350,520], RIGHT:[855,365], RIGHT_LOW:[850,500],
    ANALOG:[183,500], DIGITAL:[330,312], STAFF_L:[398,560], GIRLS:[327,674], BOYS:[245,740],
    DSP:[950,270], CN:[1030,420], STAFF_R:[878,550],
  },
  paths: [
    "S2-TOP_L-CENTER-TOP_R-S1", "TOP_L-LEFT-LEFT_LOW", "LEFT-ANALOG", "LEFT-DIGITAL",
    "LEFT_LOW-STAFF_L", "LEFT_LOW-GIRLS", "LEFT_LOW-BOYS",
    "TOP_R-RIGHT-RIGHT_LOW", "RIGHT-DSP", "RIGHT-CN", "RIGHT_LOW-STAFF_R",
  ],
};
