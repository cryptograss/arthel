// The things on the table, built from boxes, cylinders and painted canvases.
// Metres throughout. The customer stands at +z; the seller sits at -z.
//
// One builder per piece id in config.js. Sizes are real where there is a real
// thing to measure (a 6 ft table, a 4x6 print, an 18x24 board, a 22x14x9 bag);
// where there isn't one yet, the shape is only a stand-in.

import * as THREE from 'three';
import * as paint from './textures.js';

export const T = 0.752; // the top of the cloth: where things sit
const TABLE = { length: 1.83, depth: 0.76, height: 0.74 }; // a 6 ft folding table, as venues have

const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const std = options => new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...options });

function mesh(geometry, material, at = [0, 0, 0], turn = null) {
    const made = new THREE.Mesh(geometry, material);
    made.position.set(at[0], at[1], at[2]);
    if (turn) {
        made.rotation.set(turn[0], turn[1], turn[2]);
    }
    return made;
}

const box = (w, h, d, material, at, turn) => mesh(new THREE.BoxGeometry(w, h, d), material, at, turn);

function rod(from, to, radius, material, sides = 12) {
    const along = new THREE.Vector3().subVectors(to, from);
    const made = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, along.length(), sides), material);
    made.position.copy(from).addScaledVector(along, 0.5);
    made.quaternion.setFromUnitVectors(UP, along.normalize());
    return made;
}

function group(at = [0, 0, 0], turn = null, ...children) {
    const made = new THREE.Group();
    made.position.set(at[0], at[1], at[2]);
    if (turn) {
        made.rotation.set(turn[0], turn[1], turn[2]);
    }
    children.forEach(child => made.add(child));
    return made;
}

// A sheet with a picture on its face: paper, card, foam board.
function sheet(width, height, face, { back = null, thick = 0.0012, edge = 0xf3f0e8 } = {}) {
    const side = std({ color: edge });
    const front = std({ map: face, roughness: 0.78 });
    const behind = back ? std({ map: back, roughness: 0.78 }) : side;
    return new THREE.Mesh(new THREE.BoxGeometry(width, height, thick), [side, side, side, side, front, behind]);
}

const flat = [-Math.PI / 2, 0, 0]; // lay a plane or a sheet face-up

// ---------------------------------------------------------------- where things are

const BUCKET = V(-0.7, T, -0.05);
const FRAMES = [{ x: 0.17, z: -0.2, turn: 0.14 }, { x: 0.49, z: -0.2, turn: -0.14 }];
const FRAME = { width: 0.28, height: 0.355, lean: -0.2 };
const EASELS = {
    'poster-projects': { x: -0.74, z: -0.74, turn: 0.2 },
    'poster-merch': { x: 0.74, z: -0.74, turn: -0.2 },
};
const BOARD = { width: 0.457, height: 0.61, foot: 1.126, lean: -0.102 };

const DEES = { venue: "Dee's Country Cocktail Lounge", short: "Dee's", place: 'Madison, Tennessee', block: 26983638, range: '160–199' };

// The screen stands at the front of the table, beside the printer: a stone is struck, printed, and seen on the graph.
const SCREEN = { x: 0.005, z: 0.25, turn: 0.04, lean: -0.7, width: 0.248, height: 0.179 };

// ---------------------------------------------------------------- the table

function table() {
    const { length, depth, height } = TABLE;
    const made = group();
    made.add(box(length, 0.04, depth, std({ color: 0xb9b4a8 }), [0, height - 0.02, 0]));
    const steel = std({ color: 0x55585c, metalness: 0.7, roughness: 0.45 });
    for (const x of [-length / 2 + 0.16, length / 2 - 0.16]) {
        for (const z of [-depth / 2 + 0.07, depth / 2 - 0.07]) {
            made.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, height - 0.04, 12), steel, [x, (height - 0.04) / 2, z]));
        }
        made.add(mesh(new THREE.CylinderGeometry(0.011, 0.011, depth - 0.14, 12), steel, [x, 0.16, 0], [Math.PI / 2, 0, 0]));
    }
    const cloth = std({ map: paint.asTexture(paint.cloth({ base: [44, 40, 62] }), [6, 3]), roughness: 0.96, userData: { tone: 0x2c283e } });
    const over = 0.02;
    const drop = 0.34;
    made.add(box(length + 2 * over, T - height, depth + 2 * over, cloth, [0, (T + height) / 2, 0]));
    made.add(box(length + 2 * over, drop, 0.006, cloth, [0, T - drop / 2, depth / 2 + over]));
    made.add(box(length + 2 * over, drop, 0.006, cloth, [0, T - drop / 2, -depth / 2 - over]));
    made.add(box(0.006, drop, depth + 2 * over, cloth, [length / 2 + over, T - drop / 2, 0]));
    made.add(box(0.006, drop, depth + 2 * over, cloth, [-length / 2 - over, T - drop / 2, 0]));
    return made;
}

// ---------------------------------------------------------------- the walking kit

function tipBucket() {
    const made = group([BUCKET.x, BUCKET.y, BUCKET.z]);
    const metal = std({ map: paint.asTexture(paint.galvanized()), metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide, userData: { tone: 0x98a1a6 } });
    made.add(mesh(new THREE.CylinderGeometry(0.115, 0.088, 0.21, 40, 1, true), metal, [0, 0.105, 0]));
    made.add(mesh(new THREE.CircleGeometry(0.088, 40), metal, [0, 0.003, 0], flat));
    made.add(mesh(new THREE.TorusGeometry(0.115, 0.0045, 10, 48), metal, [0, 0.21, 0], [Math.PI / 2, 0, 0]));
    const wire = std({ color: 0x70767b, metalness: 0.8, roughness: 0.35 });
    const handle = mesh(new THREE.TorusGeometry(0.119, 0.003, 12, 40, Math.PI), wire, [0, 0.2, 0], [-0.9, 0, 0]);
    handle.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.075, 12), std({ color: 0x8a5a33 }), [0, 0.119, 0], [0, 0, Math.PI / 2]));
    made.add(handle);
    const bill = std({ color: 0x84a374, side: THREE.DoubleSide });
    [[-0.02, 0.2, -0.01, 0.25, 0.4, 0.2], [0.03, 0.19, 0.02, -0.2, 1.3, -0.25], [0.0, 0.2, -0.04, 0.1, 2.4, 0.3]]
        .forEach(([x, y, z, rx, ry, rz]) => made.add(mesh(new THREE.PlaneGeometry(0.066, 0.156), bill, [x, y, z], [rx, ry, rz])));
    const label = std({ map: paint.asTexture(paint.tag('TIPS')), side: THREE.DoubleSide });
    made.add(mesh(new THREE.PlaneGeometry(0.074, 0.046), label, [0, 0.1, 0.1045], [0.128, 0, 0]));
    return made;
}

function ticketStubs(kit) {
    const made = group();
    const peg = std({ color: 0xc79a62 });
    const back = paint.asTexture(paint.stubBack(11));
    const stub = number => sheet(0.106, 0.055, paint.asTexture(paint.stubFace(kit.images.stub, number, DEES)), { back, thick: 0.0007, edge: 0xe9e1c6 });
    const random = paint.rng(5);
    // clipped round the bucket's rim, so they travel with it
    for (let i = 0; i < 7; i++) {
        const angle = (-108 + i * 36) * Math.PI / 180;
        const holder = group([BUCKET.x + Math.sin(angle) * 0.121, BUCKET.y + 0.208, BUCKET.z + Math.cos(angle) * 0.121], [0, angle, 0]);
        holder.add(box(0.011, 0.046, 0.009, peg, [0, -0.004, 0.001]));
        const card = stub(160 + i);
        card.rotation.z = Math.PI / 2;
        card.position.set(0, -0.07, 0.004);
        holder.add(group([0, 0, 0], [-(0.06 + random() * 0.14), 0, (random() - 0.5) * 0.14], card));
        made.add(holder);
    }
    // and the rest of the run, on the table: a banded bundle and a few loose
    const paper = std({ color: 0xe6dcbc });
    const top = std({ map: paint.asTexture(paint.stubFace(kit.images.stub, 199, DEES)) });
    const bundle = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.016, 0.055), [paper, paper, top, paper, paper, paper]);
    bundle.position.set(0, 0.008, 0);
    const band = box(0.005, 0.0168, 0.0556, std({ color: 0x8a2a22 }), [0.02, 0.008, 0]);
    made.add(group([-0.78, T, 0.27], [0, 0.35, 0], bundle, band));
    [167, 168, 169].forEach((number, i) => {
        const card = stub(number);
        card.rotation.x = -Math.PI / 2;
        made.add(group([-0.66 + i * 0.012, T + 0.001 + i * 0.0009, 0.28], [0, -0.5 + i * 0.36, 0], card));
    });
    return made;
}

function tapToPay() {
    const made = group();
    const screen = paint.asTexture(paint.phoneScreen());
    const phone = group([-0.47, T, 0.2], [0, 0.32, 0]);
    phone.add(box(0.074, 0.008, 0.152, std({ color: 0x14161a, roughness: 0.35, metalness: 0.35 }), [0, 0.004, 0]));
    phone.add(mesh(new THREE.PlaneGeometry(0.067, 0.141),
        std({ map: screen, emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: 0.55, roughness: 0.2 }), [0, 0.0083, 0], flat));
    made.add(phone);
    const reader = group([-0.455, T, 0.035], [0, -0.2, 0]);
    reader.add(box(0.066, 0.011, 0.066, std({ color: 0xf2f2f0, roughness: 0.4 }), [0, 0.0055, 0]));
    reader.add(mesh(new THREE.PlaneGeometry(0.062, 0.062), std({ map: paint.asTexture(paint.readerFace()), roughness: 0.4 }), [0, 0.0113, 0], flat));
    made.add(reader);
    return made;
}

// ---------------------------------------------------------------- stones

const STONES = [
    ['#F83800', '#503000', '#F8B800'], // lightRed, darkBrown, yellow: all from arthel's nesPalette
    ['#3CBCFC', '#0000BC', '#F8F8F8'],
    ['#58D854', '#005800', '#D8F878'],
    ['#F878F8', '#4428BC', '#FCE0A8'],
];

function setStones() {
    const made = group();
    const stand = std({ color: 0x1c1c1e, roughness: 0.4 });
    STONES.slice(0, 3).forEach((colours, i) => {
        const print = sheet(0.102, 0.152, paint.asTexture(paint.stonePrint(colours, 'your song of note', 'your words', 20 + i)));
        print.position.y = 0.076;
        const leaning = group([-0.37 + i * 0.135, T, -0.15], [0, (1 - i) * 0.14, 0]);
        leaning.add(group([0, 0, 0], [-0.24, 0, 0], print));
        leaning.add(box(0.03, 0.125, 0.002, stand, [0, 0.058, -0.036], [0.36, 0, 0]));
        made.add(leaning);
    });
    return made;
}

function stonePrinter() {
    const made = group([-0.22, T, 0.07]);
    const shell = std({ color: 0xecece8, roughness: 0.45 });
    made.add(box(0.182, 0.058, 0.133, shell, [0, 0.029, 0]));
    made.add(box(0.182, 0.004, 0.133, std({ color: 0x2a2c30, roughness: 0.4 }), [0, 0.06, 0]));
    made.add(mesh(new THREE.PlaneGeometry(0.058, 0.04), std({ color: 0x0c1016, emissive: 0x16304a, roughness: 0.2 }), [-0.045, 0.0623, 0.012], flat));
    [0, 1, 2].forEach(i => made.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 14), shell, [0.02 + i * 0.024, 0.063, 0.02])));
    made.add(box(0.112, 0.02, 0.16, std({ color: 0xd4d4cf, roughness: 0.5 }), [0, 0.014, 0.135]));
    const print = sheet(0.102, 0.152, paint.asTexture(paint.stonePrint(STONES[3], 'your song of note', 'your words', 31)));
    print.rotation.x = -Math.PI / 2;
    print.position.set(0, 0.0255, 0.12);
    made.add(print);
    return made;
}

// ---------------------------------------------------------------- the screen

// A stand-in: a tablet of the 11 inch kind (248 by 179 mm) on a folding stand, leaning well back,
// since whoever reads it is standing over it. Which screen it really is isn't decided (it is on the list).
function baconScreen() {
    const { x, z, turn, lean, width, height } = SCREEN;
    const shell = std({ color: 0x17181b, roughness: 0.35, metalness: 0.4 });
    const steel = std({ color: 0x8e9196, roughness: 0.4, metalness: 0.7 });
    const face = paint.asTexture(paint.baconScreen(DEES, STONES[0]));
    const tablet = group([0, 0.012, 0], [lean, 0, 0],
        box(width, height, 0.0065, shell, [0, height / 2, 0]),
        mesh(new THREE.PlaneGeometry(width - 0.016, height - 0.016),
            std({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.28, roughness: 0.3 }), [0, height / 2, 0.0036]));
    // where the back of the tablet is, two thirds of the way up it: the prop meets it there
    const rest = V(0, 0.012 + height * 0.66 * Math.cos(lean), height * 0.66 * Math.sin(lean) - 0.004);
    return group([x, T, z], [0, turn, 0],
        tablet,
        box(0.13, 0.006, 0.15, steel, [0, 0.003, -0.062]),
        box(0.13, 0.016, 0.006, steel, [0, 0.011, 0.012]),
        rod(V(0, 0.005, -0.128), rest, 0.005, steel));
}

// ---------------------------------------------------------------- charts

// Stand-ins. Which two charts go in the frames isn't decided (it is on the list),
// so neither names a tune, and the numbers on them are nobody's.
const CHARTS = [
    { title: '(which chart?)', seed: 3,
        rows: [['A', [1, 1, 4, 1]], ['', [1, '6-', 5, 5]], ['B', [4, 4, 1, 1]], ['', [2, 2, 5, 5]], ['A', [1, 1, 4, 1]], ['', [1, 5, 1, 1]]],
        notes: [
            { words: 'solo', at: [300, 378], circle: [514, 411, 142, 40] },
            { words: 'x2', at: [652, 246], size: 30 },
            { words: 'tag!', at: [150, 800] },
        ] },
    { title: '(and which other?)', seed: 9,
        rows: [['A', ['6-', '6-', 5, 5]], ['', [4, 4, 3, 3]], ['B', [1, 1, 5, 5]], ['', ['6-', 5, 4, 3]], ['', ['6-', '6-', '6-', '6-']]],
        notes: [
            { words: 'split', at: [420, 300], circle: [254, 232, 138, 40] },
            { words: 'watch the 3', at: [150, 800], size: 30 },
        ] },
];

function inFrameSpace(index, ...children) {
    const { x, z, turn } = FRAMES[index];
    return group([x, T, z], [0, turn, 0], group([0, 0, 0], [FRAME.lean, 0, 0], ...children));
}

function chartifacts() {
    const made = group();
    const moulding = std({ color: 0x24160d, roughness: 0.5 });
    const mat = std({ color: 0xf6f1e4 });
    const { width, height } = FRAME;
    const bar = 0.024;
    const depth = 0.022;
    CHARTS.forEach((chart, i) => {
        made.add(inFrameSpace(i,
            box(width, bar, depth, moulding, [0, height - bar / 2, 0]),
            box(width, bar, depth, moulding, [0, bar / 2, 0]),
            box(bar, height - 2 * bar, depth, moulding, [-(width - bar) / 2, height / 2, 0]),
            box(bar, height - 2 * bar, depth, moulding, [(width - bar) / 2, height / 2, 0]),
            box(width - 2 * bar, height - 2 * bar, 0.004, mat, [0, height / 2, -0.005]),
            mesh(new THREE.PlaneGeometry(0.196, 0.252), std({ map: paint.asTexture(paint.chart(chart)), roughness: 0.9 }), [0, height / 2, -0.0025]),
        ));
        const { x, z, turn } = FRAMES[i];
        made.add(group([x, T, z], [0, turn, 0], box(0.035, 0.3, 0.004, moulding, [0, 0.135, -0.115], [0.42, 0, 0])));
    });
    return made;
}

// ---------------------------------------------------------------- posters

function inBoardSpace(id, ...children) {
    const { x, z, turn } = EASELS[id];
    return group([x, 0, z], [0, turn, 0], group([0, BOARD.foot, 0.004], [BOARD.lean, 0, 0], ...children));
}

function poster(id, face) {
    const made = group();
    const { x, z, turn } = EASELS[id];
    const leg = std({ color: 0x18181a, metalness: 0.6, roughness: 0.4 });
    const hub = V(0, 1.66, -0.07);
    made.add(group([x, 0, z], [0, turn, 0],
        rod(hub, V(-0.24, 0, 0.1), 0.009, leg),
        rod(hub, V(0.24, 0, 0.1), 0.009, leg),
        rod(hub, V(0, 0, -0.42), 0.009, leg),
        box(0.38, 0.012, 0.034, leg, [0, 1.118, 0.004]),
    ));
    const boardSheet = sheet(BOARD.width, BOARD.height, paint.asTexture(face), { thick: 0.005, edge: 0xfafafa });
    boardSheet.position.y = BOARD.height / 2;
    made.add(inBoardSpace(id, boardSheet));
    return made;
}

// ---------------------------------------------------------------- lights

const WARM = 0xffd2a0; // about 3000 K

function lamp(kit, { intensity, angle, shadow }) {
    const light = new THREE.SpotLight(WARM, intensity, 4, angle, 0.6, 2);
    light.userData.full = intensity;
    if (shadow) {
        light.castShadow = true;
        light.shadow.mapSize.set(1024, 1024);
        light.shadow.camera.near = 0.05;
        light.shadow.camera.far = 3;
        light.shadow.bias = -0.0008;
        light.shadow.normalBias = 0.012;
    }
    kit.lamps.push(light);
    return light;
}

function gooseneck(kit, x, reach, aim) {
    const made = group();
    const dark = std({ color: 0x3a3b3e, roughness: 0.4, metalness: 0.6 });
    const foot = V(x, T - 0.006, -0.392);
    const head = V(x + reach, T + 0.41, -0.1);
    made.add(box(0.046, 0.07, 0.04, dark, [foot.x, foot.y - 0.02, foot.z - 0.004]));
    const neck = new THREE.CatmullRomCurve3([foot, V(x, T + 0.2, -0.41), V(x + reach * 0.5, T + 0.44, -0.3), head]);
    made.add(mesh(new THREE.TubeGeometry(neck, 28, 0.007, 12), dark));
    const toward = new THREE.Vector3().subVectors(aim, head).normalize();
    const shade = mesh(new THREE.CylinderGeometry(0.016, 0.044, 0.07, 22, 1, true), std({ color: 0x3a3b3e, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }));
    shade.position.copy(head).addScaledVector(toward, 0.028);
    shade.quaternion.setFromUnitVectors(UP, toward.clone().negate());
    made.add(shade);
    const bulb = mesh(new THREE.SphereGeometry(0.015, 14, 10), std({ color: 0xfff1d6, emissive: WARM, emissiveIntensity: 2.2 }));
    bulb.position.copy(head).addScaledVector(toward, 0.034);
    bulb.userData.noShadow = true;
    bulb.userData.bulb = true;
    made.add(bulb);
    const light = lamp(kit, { intensity: 5.5, angle: 0.72, shadow: true });
    light.position.copy(head).addScaledVector(toward, 0.05);
    light.target.position.copy(aim);
    made.add(light, light.target);
    return made;
}

// A small bar light on an arm over a picture, in the picture's own (leaning) space.
function pictureLight(kit, top, width, intensity) {
    const dark = std({ color: 0x151516, roughness: 0.45, metalness: 0.5 });
    const made = group();
    made.add(rod(V(0, top - 0.01, -0.012), V(0, top + 0.045, 0.012), 0.004, dark));
    made.add(rod(V(0, top + 0.045, 0.012), V(0, top + 0.05, 0.075), 0.004, dark));
    made.add(box(width, 0.014, 0.024, dark, [0, top + 0.05, 0.08]));
    const strip = box(width * 0.9, 0.003, 0.014, std({ color: 0xfff1d6, emissive: WARM, emissiveIntensity: 2.2 }), [0, top + 0.042, 0.08]);
    strip.userData.noShadow = true;
    strip.userData.bulb = true;
    made.add(strip);
    const light = lamp(kit, { intensity, angle: 0.75, shadow: false });
    light.position.set(0, top + 0.04, 0.085);
    light.target.position.set(0, top * 0.45, 0);
    made.add(light, light.target);
    return made;
}

function lights(kit) {
    const made = group();
    made.add(gooseneck(kit, -0.52, 0.06, V(-0.5, T, 0.1)));
    made.add(gooseneck(kit, 0.78, -0.16, V(0.5, T, 0.14)));
    FRAMES.forEach((_, i) => made.add(inFrameSpace(i, pictureLight(kit, FRAME.height, 0.16, 0.09))));
    Object.keys(EASELS).forEach(id => made.add(inBoardSpace(id, pictureLight(kit, BOARD.height, 0.26, 0.42))));
    return made;
}

// ---------------------------------------------------------------- PickiPedia's things

function cap(colour, patch) {
    const cloth = std({ color: colour, roughness: 0.95, side: THREE.DoubleSide });
    const crown = mesh(new THREE.SphereGeometry(0.086, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
    crown.scale.set(1, 0.86, 1.1);
    const brim = mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.005, 28, 1, false, -Math.PI / 2, Math.PI), cloth, [0, 0.004, 0.068], [0.13, 0, 0]);
    const button = mesh(new THREE.SphereGeometry(0.008, 10, 8), cloth, [0, 0.074, 0]);
    const badge = mesh(new THREE.PlaneGeometry(0.062, 0.062), std({ map: patch, roughness: 0.9 }), [0, 0.0425, 0.0835], [-0.674, 0, 0]);
    return group([0, 0, 0], null, crown, brim, button, badge);
}

function hats(kit) {
    const made = group();
    const patch = paint.asTexture(paint.logoPatch(kit.images.logo));
    const form = std({ color: 0xcdb48c, roughness: 0.9 });
    const onStand = group([0.8, T, -0.16], [0, -0.55, 0]);
    onStand.add(mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.13, 24), form, [0, 0.065, 0]));
    const first = cap(0x24463c, patch);
    first.position.y = 0.128;
    onStand.add(first);
    made.add(onStand);
    const second = cap(0xb7996f, patch);
    made.add(group([0.83, T, 0.2], [0, -0.3, 0], second));
    return made;
}

function shirts(kit) {
    const made = group([0.585, T, 0.16], [0, -0.06, 0]);
    const colours = [0x2c2c31, 0x8f9096, 0xe9e0cc];
    colours.forEach((colour, i) => {
        made.add(box(0.24 - i * 0.004, 0.022, 0.3 - i * 0.004, std({ color: colour, roughness: 0.97 }), [i * 0.004, 0.011 + i * 0.0225, -i * 0.003], [0, (i - 1) * 0.03, 0]));
    });
    const top = 0.0225 * 3 + 0.0005;
    const print = paint.asTexture(paint.logoOnCloth(kit.images.logo, '#e9e0cc'));
    made.add(mesh(new THREE.PlaneGeometry(0.15, 0.15), std({ map: print, roughness: 0.97 }), [0.008, top, 0.03], [-Math.PI / 2, 0, 0.03]));
    made.add(mesh(new THREE.TorusGeometry(0.042, 0.0045, 12, 24, Math.PI), std({ color: 0xd9cfb8, roughness: 0.97 }), [0.008, top, -0.146], [-Math.PI / 2, 0, 0.03]));
    return made;
}

function stickers(kit) {
    const made = group();
    const face = std({ map: paint.asTexture(paint.logoRound(kit.images.logo)), roughness: 0.5 });
    const random = paint.rng(12);
    for (let i = 0; i < 5; i++) {
        made.add(mesh(new THREE.CircleGeometry(0.037, 36), face,
            [0.2 + i * 0.047, T + 0.0006 * (i + 1), 0.275 + Math.abs(i - 2) * -0.012 + 0.02], [-Math.PI / 2, 0, (random() - 0.5) * 1.2]));
    }
    made.add(mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.012, 36), std({ color: 0xf4f2ec }), [0.44, T + 0.006, 0.305]));
    made.add(mesh(new THREE.CircleGeometry(0.037, 36), face, [0.44, T + 0.0123, 0.305], [-Math.PI / 2, 0, 0.4]));
    return made;
}

// ---------------------------------------------------------------- the rest

function priceSign() {
    const face = sheet(0.105, 0.14, paint.asTexture(paint.priceSign()), { thick: 0.002, edge: 0x1d1a17 });
    face.position.y = 0.07;
    const behind = box(0.105, 0.14, 0.002, std({ color: 0x1d1a17 }), [0, 0.07, 0]);
    return group([0.205, T, 0.15], [0, -0.08, 0],
        group([0, 0, 0.018], [-0.26, 0, 0], face),
        group([0, 0, -0.018], [0.26, 0, 0], behind));
}

function seller() {
    // Nobody in particular: a figure where a person will stand, with a name badge to fill in.
    const made = group([-0.08, 0, -0.8], [0, 0.12, 0]);
    const clay = std({ color: 0xb3aca2, roughness: 0.92 });
    made.add(mesh(new THREE.CapsuleGeometry(0.155, 0.36, 6, 20), clay, [0, 1.22, 0]));
    made.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 14), clay, [0, 1.5, 0]));
    made.add(mesh(new THREE.SphereGeometry(0.105, 22, 16), clay, [0, 1.63, 0]));
    for (const side of [-1, 1]) {
        made.add(mesh(new THREE.CapsuleGeometry(0.048, 0.5, 4, 12), clay, [side * 0.215, 1.12, 0.02], [0.1, 0, side * 0.09]));
        made.add(mesh(new THREE.CapsuleGeometry(0.07, 0.78, 4, 12), clay, [side * 0.085, 0.47, 0]));
    }
    const badge = sheet(0.13, 0.091, paint.asTexture(paint.nameBadge()), { thick: 0.002, edge: 0xd3202a });
    badge.position.set(0.055, 1.33, 0.158);
    badge.rotation.set(-0.06, 0, 0);
    made.add(badge);
    return made;
}

function travelCase() {
    // A US carry-on, 22 x 14 x 9 in: what fits in it flies free.
    const made = group([1.12, 0, -0.32], [0, -0.5, 0]);
    const shell = std({ color: 0x2c3d47, roughness: 0.5, metalness: 0.1 });
    const trim = std({ color: 0x141618, roughness: 0.5 });
    made.add(box(0.36, 0.5, 0.23, shell, [0, 0.31, 0]));
    for (let i = 0; i < 5; i++) {
        made.add(box(0.012, 0.46, 0.006, trim, [-0.12 + i * 0.06, 0.31, 0.117]));
    }
    [[-0.15, 0.09], [0.15, 0.09], [-0.15, -0.09], [0.15, -0.09]].forEach(([x, z]) => {
        made.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 16), trim, [x, 0.03, z], [0, 0, Math.PI / 2]));
    });
    made.add(rod(V(-0.09, 0.56, -0.09), V(-0.09, 0.82, -0.09), 0.007, trim));
    made.add(rod(V(0.09, 0.56, -0.09), V(0.09, 0.82, -0.09), 0.007, trim));
    made.add(box(0.21, 0.022, 0.026, trim, [0, 0.83, -0.09]));
    const label = std({ map: paint.asTexture(paint.tag('BNA', { ground: '#f4f1e6', ink: '#16181a' })), side: THREE.DoubleSide });
    made.add(mesh(new THREE.PlaneGeometry(0.085, 0.053), label, [0.1, 0.5, 0.123], [0, 0, -0.2]));
    return made;
}

// Where a piece's tag floats, when the middle of its box is the wrong place:
// the stubs' box takes in the bucket, and the lights are all over the room.
export const ANCHORS = {
    table: V(0.05, 0.52, 0.41),
    'ticket-stubs': V(-0.7, T + 0.03, 0.29),
    lights: V(-0.46, T + 0.475, -0.1),
};

export const BUILDERS = {
    table,
    'ticket-stubs': ticketStubs,
    'tip-bucket': tipBucket,
    'tap-to-pay': tapToPay,
    'set-stones': setStones,
    'stone-printer': stonePrinter,
    'bacon-screen': baconScreen,
    chartifacts,
    'poster-projects': () => poster('poster-projects', paint.posterProjects()),
    'poster-merch': () => poster('poster-merch', paint.posterMerch()),
    lights,
    hats,
    shirts,
    stickers,
    'price-sign': priceSign,
    seller,
    'travel-case': travelCase,
};
