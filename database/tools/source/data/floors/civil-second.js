// Civil & Mechanical second floor, traced over the supplied plan.
export default {
  id: "CM_F2", name: "Second floor", short: "2", building: "Civil & Mechanical",
  dept: "Civil & Mechanical", w: 768, h: 1164, fs: 17, mpu: 0.08,
  mapImage: "/maps/civil-mechanical-second-floor.jpeg",
  roomPrefix: "CM",
  shapes: [
    ["hall","Central Hall",[[320,330],[520,360],[570,455],[535,610],[500,830],[340,800],[405,585],[350,500]],445,565],
    ["corridor","Lower Corridor",[[300,700],[520,735],[555,850],[500,900],[325,850]],430,810],
    ["room","Chemistry Lab",[[120,18],[450,88],[390,250],[78,175]],276,132,"CHEM"],
    ["room","Design Lab",[[55,190],[330,260],[263,448],[18,365]],164,318,"DESIGN"],
    ["room","C204",[[18,820],[160,778],[232,986],[90,1038]],120,908,"C204"],
    ["room","Staff Room",[[94,1000],[328,933],[390,1102],[166,1160]],244,1060,"STAFF"],
    ["washroom","Boys Washroom",[[346,868],[472,828],[534,962],[408,1008]],438,915,"BOYS"],
    ["stairs","Staircase 2",[[574,410],[715,454],[684,552],[542,508]],626,480,"S2"],
    ["stairs","Staircase 1",[[575,700],[727,654],[762,760],[614,808]],670,735,"S1"],
  ],
  nodes: {
    S2:[620,505,"Staircase 2"], UPPER:[520,400], TOP:[390,340], CENTER:[450,590],
    LOWER:[350,800], S1:[650,750,"Staircase 1"],
    CHEM:[270,150], DESIGN:[165,320], C204:[120,920], STAFF:[245,1060], BOYS:[440,925],
  },
  paths: [
    "S2-UPPER-TOP-CENTER-LOWER-S1", "TOP-CHEM", "TOP-DESIGN",
    "LOWER-C204", "LOWER-STAFF", "LOWER-BOYS",
  ],
};
