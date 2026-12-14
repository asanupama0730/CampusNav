// Electronics & Communication second floor, traced over the supplied plan.
export default {
  id: "EC_F2", name: "Second floor", short: "2", building: "Electronics & Communication",
  dept: "Electronics & Communication", w: 1026, h: 768, fs: 16, mpu: 0.08,
  mapImage: "/maps/electronics-second-floor.jpeg", roomPrefix: "EC",
  shapes: [
    ["room","B201",[[105,205],[270,255],[215,410],[50,360]],155,310,"B201"],
    ["room","B202",[[52,370],[215,420],[152,575],[0,526]],105,475,"B202"],
    ["room","Staff Room",[[320,408],[400,442],[360,568],[278,540]],335,480,"STAFF"],
    ["washroom","Girls Washroom",[[220,540],[307,565],[280,628],[194,605]],248,582,"GIRLS"],
    ["washroom","Boys Washroom",[[194,608],[280,631],[252,688],[170,665]],220,644,"BOYS"],
    ["room","B203",[[786,204],[912,170],[967,310],[842,350]],876,255,"B203"],
    ["room","Project Lab",[[842,352],[967,315],[1000,477],[880,510]],925,425,"PROJECT"],
    ["room","B204",[[886,510],[1004,480],[1026,625],[924,660]],962,570,"B204"],
    ["room","B205",[[674,390],[780,350],[865,620],[750,664]],773,500,"B205"],
    ["stairs","Staircase 2",[[372,0],[492,40],[450,185],[330,150]],407,86,"S2"],
    ["stairs","Staircase 1",[[622,0],[730,0],[786,145],[680,180]],701,82,"S1"],
  ],
  nodes: {
    S2:[425,165,"Staircase 2"], S1:[696,157,"Staircase 1"],
    LEFT_TOP:[346,220], CENTER:[510,265], RIGHT_TOP:[680,220],
    LEFT_MID:[272,390], LEFT_LOW:[230,565], RIGHT_MID:[755,390], RIGHT_LOW:[800,570],
    B201:[160,310], B202:[100,480], STAFF:[340,480], GIRLS:[245,585], BOYS:[218,648],
    B203:[880,270], PROJECT:[920,425], B204:[965,565], B205:[780,515],
  },
  paths: [
    "S2-LEFT_TOP-CENTER-RIGHT_TOP-S1",
    "LEFT_TOP-LEFT_MID-LEFT_LOW", "LEFT_MID-B201", "LEFT_LOW-B202", "LEFT_LOW-STAFF",
    "STAFF-GIRLS", "GIRLS-BOYS",
    "RIGHT_TOP-RIGHT_MID-RIGHT_LOW", "RIGHT_MID-B203", "RIGHT_MID-PROJECT",
    "RIGHT_LOW-B204", "RIGHT_LOW-B205",
  ],
};
