/**
 * Single source of truth for the room layout and zone copy.
 * Units are metres. Plan axes match the top-down floorplan:
 *   +X = east (right), +Z = south (towards the entrance), +Y = up.
 * Interior footprint is 6.0 m × 7.0 m on a 1.0 m tile grid.
 */
export const ROOM = Object.freeze({
  width: 6,
  depth: 7,
  tile: 1,
  outerT: 0.18,
  partitionT: 0.14,
  cutHeight: 1.32,
  center: [3, 3.5],
});

export const ARCH = Object.freeze({
  entry: { x0: 3.26, x1: 4.26, z: 7.0 },
  door: { x: 3.0, z0: 2.14, z1: 3.04 },
  wallAEnd: 2.12,
  wallB: { z: 3.0, xEnd: 2.9 },
  stub: { x0: 2.9, x1: 3.32, z0: 3.06, z1: 3.24 },
  wallD: { x0: 4.28, x1: 6.0, z: 3.15, t: 0.14 },
});

export const ZONES = [
  {
    id: "kitchen",
    index: "01",
    name: "厨餐区",
    en: "KITCHEN · DINING",
    size: "3.0 × 2.9 m",
    bounds: { x0: 0.05, x1: 2.87, z0: 0.05, z1: 2.9 },
    label: [1.46, 1.43],
    focus: [1.42, 0.25, 1.5],
    title: "三面围合的厨餐区",
    desc: "靠北墙的长桌与南侧三组矮凳平行排布，东侧隔墙末端留一扇单开门，与中央通道相连。",
    tags: ["长桌 ×1", "矮凳 ×3", "矮边柜 ×1", "东侧单开门"],
  },
  {
    id: "living",
    index: "02",
    name: "起居区",
    en: "LIVING",
    size: "2.9 × 3.1 m",
    bounds: { x0: 3.1, x1: 5.98, z0: 0.05, z1: 3.06 },
    label: [3.42, 2.05],
    focus: [4.55, 0.3, 1.45],
    title: "起居与影音区",
    desc: "L 型沙发围合东南角、面向北墙电视柜；茶几居中，冰箱紧靠西侧隔墙，南侧留约 1 m 开口通往办公区。",
    tags: ["L 型沙发", "电视柜", "冰箱", "茶几 ×1"],
  },
  {
    id: "office",
    index: "03",
    name: "办公区",
    en: "WORKSPACE",
    size: "2.7 × 3.8 m",
    bounds: { x0: 3.35, x1: 5.98, z0: 3.28, z1: 6.96 },
    label: [4.04, 5.28],
    focus: [4.72, 0.3, 5.05],
    title: "入口旁的办公区",
    desc: "书桌沿南北方向摆放，显示器面向东侧座椅；西南角留出进入室内的通道，南墙下收纳格紧邻入户门右侧。",
    tags: ["书桌 ×1", "办公椅 ×1", "显示器", "南墙收纳格"],
  },
  {
    id: "lounge",
    index: "04",
    name: "围炉区",
    en: "KOTATSU LOUNGE",
    size: "2.3 × 3.9 m",
    bounds: { x0: 0.05, x1: 2.28, z0: 3.1, z1: 6.96 },
    label: [1.42, 3.69],
    focus: [1.16, 0.25, 4.9],
    focusEl: 49.5,
    focusZoom: 2.0,
    title: "被炉围坐区",
    desc: "绿色被布被炉压在棕红织纹地毯中央，四个白色坐垫围在三侧；桌面摆着果篮、茶杯、零食与手机，地毯边放着纸巾盒与叠书。",
    tags: ["绿色被布", "棕红地毯", "白色坐垫 ×4", "果篮茶点"],
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((zone) => [zone.id, zone]));
