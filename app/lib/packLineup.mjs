/**
 * Where each dog sits in the January 2027 hero (owner, 31 Dec 2026: "randomly swap their places"). Five sit in the
 * back row, with one small and one tall dog in front of each side; every dog faces the ball, mirrored when it lands
 * on the other side. The Aspin takes the middle of its row with the Shih Tzu in front, because the card its painting
 * came from never showed its lower body. Sizes and places are on the artwork's own canvas: 1440 x 960, or 390 x 560
 * on phones, where five dogs sit on one side.
 */
const SIZE = {
  // width, height, and the way it was painted facing: 1 right, -1 left
  golden: [323, 613, 1],
  lab: [328, 546, 1],
  aspin: [351, 569, 1],
  choc: [335, 501, -1],
  poodle: [308, 515, -1],
  shih: [278, 301, 1],
  chi: [218, 312, -1],
  beagle: [270, 406, 1],
  mixed: [351, 479, -1],
};
const FRONT_SMALL = ["shih", "chi"];
const BACK = ["golden", "lab", "aspin", "choc", "poodle"];

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** @returns {{ dog: string, left: number, bottom: number, width: number, z: number, flip: boolean }[]} left, bottom and width in % of the canvas */
export function packLineup({ phone = false, random = Math.random } = {}) {
  const [W, H, scale, ground] = phone ? [390, 560, 0.61, 48] : [1440, 960, 0.88, 76];
  const out = [];
  const seat = (dog, x, z, sink, facing) => {
    const [width, , faces] = SIZE[dog];
    const w = width * scale;
    out.push({ dog, left: (((facing > 0 ? x : W - x) - w / 2) / W) * 100, bottom: ((ground - sink) / H) * 100, width: (w / W) * 100, z, flip: faces !== facing });
  };
  const side = (dogs, small, tall, at, facing) => {
    const row = [...dogs];
    const aspin = row.indexOf("aspin");
    if (aspin > -1) [row[aspin], row[1]] = [row[1], row[aspin]];
    row.forEach((dog, i) => seat(dog, at.back[i], 2 + (i % 2), phone ? 8 : 14, facing));
    seat(small, aspin > -1 ? at.back[1] + (phone ? 4 : 8) : at.small, 6, phone ? 13 : 22, facing);
    seat(tall, at.tall, 5, phone ? 11 : 18, facing);
  };

  const back = shuffled(BACK, random);
  const [tall, otherTall] = shuffled(["beagle", "mixed"], random);
  const [small, otherSmall] = back.indexOf("aspin") < 3 ? FRONT_SMALL : [...FRONT_SMALL].reverse();
  if (phone) {
    side(back.slice(0, 3), small, tall, { back: [54, 146, 236], small: 192, tall: tall === "mixed" ? 300 : 322 }, 1);
    return out;
  }
  const facing = random() < 0.5 ? 1 : -1;
  side(back.slice(0, 3), small, tall, { back: [104, 242, 382], small: 300, tall: 510 }, facing);
  side(back.slice(3), otherSmall, otherTall, { back: [128, 292], small: 214, tall: 440 }, -facing);
  return out;
}
