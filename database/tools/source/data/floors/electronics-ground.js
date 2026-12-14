// Electronics & Communication ground floor, traced over the supplied plan.
export default {
  id: "EC_G", name: "Ground floor", short: "G", building: "Electronics & Communication",
  dept: "Electronics & Communication", w: 1164, h: 768, fs: 16, mpu: 0.08,
  mapImage: "/maps/electronics-ground-floor.jpeg", roomPrefix: "EC",
  shapes: [
    ["room","B001",[[0,502],[150,500],[165,620],[112,690],[0,650]],80,590,"B001"],
    ["room","B002",[[118,214],[315,260],[260,408],[72,370]],195,315,"B002"],
    ["room","Embedded System Lab",[[238,375],[430,430],[360,602],[190,568]],310,485,"EMBED"],
    ["washroom","Boys Washroom",[[202,575],[362,608],[330,690],[175,662]],270,635,"BOYS"],
    ["room","EC HOD Cabin",[[735,385],[900,330],[1008,560],[850,624]],870,480,"HOD"],
    ["room","Tutorial Room",[[865,592],[1004,555],[1040,682],[916,720]],955,640,"TUTORIAL"],
    ["room","B003",[[806,176],[934,138],[1032,286],[895,352]],920,250,"B003"],
    ["room","Staff Room",[[902,290],[1032,252],[1155,464],[1025,514]],1040,385,"STAFF"],
    ["washroom","Girls Washroom",[[612,45],[750,6],[796,104],[690,159]],704,83,"GIRLS"],
    ["stairs","Staircase 1",[[420,0],[558,60],[486,180],[340,122]],425,90,"S1"],
  ],
  nodes: {
    S1:[420,162,"Staircase 1"], HALL_N:[520,206], HALL_C:[600,260], HALL_E:[720,250],
    LEFT_TOP:[340,290], LEFT_MID:[300,435], LEFT_LOW:[352,530],
    RIGHT_TOP:[804,300], RIGHT_MID:[808,430], RIGHT_LOW:[805,530],
    EC_ENT:[590,318,"E&C entrance"],
    B001:[120,580], B002:[240,315], EMBED:[300,500], BOYS:[255,637],
    HOD:[820,492], TUTORIAL:[920,630], B003:[915,280], STAFF:[1050,390], GIRLS:[700,100],
  },
  paths: [
    "S1-HALL_N-HALL_C-HALL_E",
    "HALL_C-EC_ENT", "HALL_N-GIRLS", "HALL_C-LEFT_TOP-LEFT_MID-LEFT_LOW",
    "LEFT_TOP-B002", "LEFT_MID-B001", "LEFT_LOW-EMBED", "LEFT_LOW-BOYS",
    "HALL_E-RIGHT_TOP-RIGHT_MID-RIGHT_LOW", "RIGHT_TOP-B003", "RIGHT_MID-STAFF",
    "RIGHT_LOW-HOD", "RIGHT_LOW-TUTORIAL",
  ],
};
