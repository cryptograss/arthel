// Every surface in the scene is painted here, on a canvas, at load. Two pictures
// are real (the ticket stub's paper and PickiPedia's logo, in ../assets); the
// rest are sketches of things that don't exist yet, and say so where it matters.

import * as THREE from 'three';

export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function board(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return [canvas, canvas.getContext('2d')];
}

export function asTexture(canvas, repeat = null) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    if (repeat) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat[0], repeat[1]);
    }
    return texture;
}

export function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`couldn't load ${url}`));
        image.src = url;
    });
}

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const HAND = "'Bradley Hand', 'Segoe Print', 'Comic Sans MS', 'Z003', cursive";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

const rgb = values => `rgb(${values.map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',')})`;

// ---------------------------------------------------------------- the room

export function wood({ planks = 8, base = [96, 60, 36], vary = 12, seed = 1, seam = 0.5, size = 1024 } = {}) {
    const [canvas, g] = board(size, size);
    const random = rng(seed);
    const width = size / planks;
    for (let i = 0; i < planks; i++) {
        const shift = (random() - 0.5) * 2 * vary;
        g.fillStyle = rgb(base.map(v => v + shift));
        g.fillRect(i * width, 0, width + 1, size);
        for (let k = 0; k < 46; k++) {
            g.strokeStyle = `rgba(28,14,4,${0.03 + random() * 0.09})`;
            g.lineWidth = 0.6 + random() * 1.6;
            let x = i * width + random() * width;
            g.beginPath();
            g.moveTo(x, 0);
            for (let y = 0; y <= size; y += size / 10) {
                x += (random() - 0.5) * 5;
                g.lineTo(x, y);
            }
            g.stroke();
        }
        g.fillStyle = `rgba(0,0,0,${seam})`;
        g.fillRect(i * width, 0, 2.5, size);
        g.fillStyle = 'rgba(255,220,180,0.05)';
        g.fillRect(i * width + 2.5, 0, 2, size);
    }
    return canvas;
}

export function cloth({ base = [26, 22, 30], size = 512, seed = 7 } = {}) {
    const [canvas, g] = board(size, size);
    const random = rng(seed);
    g.fillStyle = rgb(base);
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < size; i += 2) {
        g.fillStyle = `rgba(255,255,255,${0.012 + random() * 0.03})`;
        g.fillRect(i, 0, 1, size);
        g.fillStyle = `rgba(0,0,0,${0.03 + random() * 0.08})`;
        g.fillRect(0, i, size, 1);
    }
    return canvas;
}

export function galvanized({ size = 512, seed = 3 } = {}) {
    const [canvas, g] = board(size, size);
    const random = rng(seed);
    g.fillStyle = '#9aa1a6';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 520; i++) {
        const x = random() * size;
        const y = random() * size;
        const r = 10 + random() * 34;
        const shade = 120 + random() * 110;
        g.fillStyle = `rgba(${shade},${shade + 4},${shade + 8},${0.10 + random() * 0.16})`;
        g.beginPath();
        const corners = 4 + Math.floor(random() * 4);
        for (let k = 0; k < corners; k++) {
            const angle = (k / corners) * Math.PI * 2 + random() * 0.6;
            const reach = r * (0.5 + random() * 0.6);
            g.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
        }
        g.closePath();
        g.fill();
    }
    for (const y of [0.16, 0.2, 0.62, 0.66]) {
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(0, y * size, size, 3);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(0, y * size + 3, size, 3);
    }
    return canvas;
}

// ---------------------------------------------------------------- small things

function fit(g, text, maxWidth, size, font, weight = '') {
    let px = size;
    do {
        g.font = `${weight} ${px}px ${font}`;
        px -= 1;
    } while (g.measureText(text).width > maxWidth && px > 6);
}

function stamp(g, width, height, words = 'SKETCH') {
    g.save();
    g.translate(width / 2, height / 2);
    g.rotate(-0.32);
    g.font = `bold ${Math.round(width * 0.17)}px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const reach = g.measureText(words).width;
    g.strokeStyle = 'rgba(214,52,10,0.62)';
    g.fillStyle = 'rgba(214,52,10,0.62)';
    g.lineWidth = width * 0.012;
    g.strokeRect(-reach / 2 - width * 0.04, -width * 0.115, reach + width * 0.08, width * 0.23);
    g.fillText(words, 0, width * 0.012);
    g.restore();
}

// Looks like a QR code and is not one: no phone will read it.
function fakeQr(g, x, y, side, seed) {
    const random = rng(seed);
    const n = 21;
    const cell = side / n;
    g.fillStyle = '#fff';
    g.fillRect(x - cell, y - cell, side + 2 * cell, side + 2 * cell);
    g.fillStyle = '#16120e';
    const finder = (cx, cy) => cx < 7 && cy < 7 || cx >= n - 7 && cy < 7 || cx < 7 && cy >= n - 7;
    for (let cy = 0; cy < n; cy++) {
        for (let cx = 0; cx < n; cx++) {
            if (!finder(cx, cy) && random() < 0.48) {
                g.fillRect(x + cx * cell, y + cy * cell, cell + 0.5, cell + 0.5);
            }
        }
    }
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
        g.fillStyle = '#16120e';
        g.fillRect(x + fx * cell, y + fy * cell, 7 * cell, 7 * cell);
        g.fillStyle = '#fff';
        g.fillRect(x + (fx + 1) * cell, y + (fy + 1) * cell, 5 * cell, 5 * cell);
        g.fillStyle = '#16120e';
        g.fillRect(x + (fx + 2) * cell, y + (fy + 2) * cell, 3 * cell, 3 * cell);
    }
}

// The stub as arthel prints its face (templates/partials/ticketstub-front.njk):
// the band, the venue, the showtime block and the stub's number out of its run.
export function stubFace(paper, number, show) {
    const [canvas, g] = board(970, 502);
    g.drawImage(paper, 0, 0, 970, 502);
    g.fillStyle = '#2a2018';
    g.textAlign = 'center';
    fit(g, "Justin Holmes' immutable strings", 600, 40, SERIF, 'bold');
    g.fillText("Justin Holmes' immutable strings", 485, 104);
    g.font = `bold 58px ${SERIF}`;
    g.fillText(String(number), 485, 268);
    g.font = `22px ${SERIF}`;
    g.fillText(show.venue, 485, 396);
    g.font = `italic 19px ${SERIF}`;
    g.fillText(show.place, 485, 422);
    g.font = `15px ${MONO}`;
    g.textAlign = 'left';
    g.fillText('Showtime blockheight:', 108, 418);
    g.font = `bold 19px ${MONO}`;
    g.fillText(String(show.block), 108, 440);
    g.textAlign = 'right';
    g.font = `bold 19px ${MONO}`;
    g.fillText(`${number} / {${show.range}}`, 862, 440);
    return canvas;
}

export function stubBack(seed) {
    const [canvas, g] = board(970, 502);
    g.fillStyle = '#e9e1c6';
    g.fillRect(0, 0, 970, 502);
    fakeQr(g, 90, 110, 280, seed);
    g.fillStyle = '#2a2018';
    g.font = `bold 40px ${SERIF}`;
    g.fillText('Scan to claim', 440, 200);
    g.font = `24px ${SERIF}`;
    g.fillText('your stub, onchain.', 440, 244);
    return canvas;
}

const hexToRgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const blend = (a, b, t) => rgb(a.map((v, i) => v * (1 - t) + b[i] * t));

// A Set Stone's diamond, drawn the way arthel draws it
// (src/build_logic/graphics/setstone_drawing.js: generateDiamondPattern).
export function drawDiamond(g, x0, y0, size, base, shadow, highlight, background = '#000000') {
    const pixel = size / 200 * 5;
    const cells = Math.round(size / pixel);
    const reach = 20;
    const centre = Math.floor(cells / 2);
    const [b, s, h] = [base, shadow, highlight].map(hexToRgb);
    for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
            const distance = Math.abs(x - centre) + Math.abs(y - centre);
            let colour = background;
            if (distance < reach) {
                const t = (reach - distance) / reach;
                colour = (x + y) % (2 * reach) < reach ? blend(b, h, t) : blend(b, s, t);
            }
            g.fillStyle = colour;
            g.fillRect(x0 + x * pixel, y0 + y * pixel, pixel + 0.5, pixel + 0.5);
        }
    }
}

// A stone as a 4x6 print. The print's layout is not designed: this is a sketch.
export function stonePrint([base, shadow, highlight], song, words, seed) {
    const [canvas, g] = board(600, 900);
    g.fillStyle = '#fbfaf6';
    g.fillRect(0, 0, 600, 900);
    drawDiamond(g, 40, 40, 520, base, shadow, highlight, '#0b0b0e');
    g.fillStyle = '#17130f';
    g.font = `bold 34px ${SERIF}`;
    g.fillText('Set Stone', 40, 626);
    g.font = `italic 25px ${SERIF}`;
    g.fillText(`(${song})`, 40, 666);
    g.fillText(`(${words})`, 40, 698);
    g.font = `16px ${MONO}`;
    g.fillStyle = '#5a5148';
    g.fillText("Dee's, Madison, Tenn.", 40, 742);
    g.fillText('block 26,983,638', 40, 766);
    [base, shadow, highlight].forEach((colour, i) => {
        g.fillStyle = colour;
        g.fillRect(40 + i * 50, 790, 40, 40);
        g.strokeStyle = '#17130f';
        g.lineWidth = 1.5;
        g.strokeRect(40 + i * 50, 790, 40, 40);
    });
    fakeQr(g, 420, 700, 130, seed);
    return canvas;
}

// A chord chart, hand-written and signed, as it would sit in a frame.
// A scrawl in pen: a name nobody can read yet, because nobody knows whose it is.
function scrawl(g, x, y, length, random, colour = '#16246b') {
    g.save();
    g.strokeStyle = colour;
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    const strokes = Math.round(length / 11);
    let at = x;
    for (let i = 0; i < strokes; i++) {
        at += 7 + random() * 8;
        const rise = (i % 2 ? 1 : -1) * (10 + random() * 20) * (i < 3 ? 1.6 : 1);
        g.quadraticCurveTo(at - 6, y + rise, at, y + (random() - 0.5) * 8 - i * 0.5);
    }
    g.stroke();
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x - 8, y + 20);
    g.lineTo(at + 14, y + 12 - strokes * 0.4);
    g.stroke();
    g.restore();
}

// A studio chart: a printed sheet of numbers, and what a picker pencilled on it
// at the session. Which charts go in the frames isn't decided, so the title is
// a question, the numbers are nobody's tune, and the name is a scrawl.
export function chart({ title, rows, notes = [], seed }) {
    const [canvas, g] = board(700, 900);
    const random = rng(seed);
    g.fillStyle = '#f6f3e9';
    g.fillRect(0, 0, 700, 900);
    for (let i = 0; i < 900; i += 3) {
        g.fillStyle = `rgba(120,100,60,${random() * 0.03})`;
        g.fillRect(0, i, 700, 2);
    }
    // the fold it got in a case, and a ring from somebody's cup
    const fold = g.createLinearGradient(0, 438, 0, 462);
    fold.addColorStop(0, 'rgba(60,50,30,0)');
    fold.addColorStop(0.5, 'rgba(60,50,30,0.12)');
    fold.addColorStop(1, 'rgba(60,50,30,0)');
    g.fillStyle = fold;
    g.fillRect(0, 438, 700, 24);
    g.strokeStyle = 'rgba(120,80,30,0.17)';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(540 + random() * 50, 770 + random() * 30, 58, 0.4, Math.PI * 1.8);
    g.stroke();

    // printed
    g.fillStyle = '#17171a';
    g.strokeStyle = '#17171a';
    g.textAlign = 'left';
    fit(g, title, 380, 42, SANS, 'bold');
    g.fillText(title, 56, 98);
    g.font = `21px ${SANS}`;
    g.fillText('Key: ____      4/4      tempo: ____', 58, 138);
    const top = 200;
    const rowHeight = Math.min(92, 560 / rows.length);
    const left = 124;
    const right = 644;
    rows.forEach(([section, cells], r) => {
        const y = top + r * rowHeight;
        if (section) {
            g.lineWidth = 2.5;
            g.strokeRect(56, y + 5, 40, 40);
            g.font = `bold 27px ${SANS}`;
            g.textAlign = 'center';
            g.fillText(section, 76, y + 35);
            g.textAlign = 'left';
        }
        const cellWidth = (right - left) / cells.length;
        g.lineWidth = 1.6;
        g.font = `${Math.round(rowHeight * 0.42)}px ${SANS}`;
        cells.forEach((cell, c) => {
            const x = left + c * cellWidth;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x, y + rowHeight * 0.6);
            g.stroke();
            g.fillText(String(cell), x + 18, y + rowHeight * 0.45);
        });
        g.beginPath();
        g.moveTo(right, y);
        g.lineTo(right, y + rowHeight * 0.6);
        g.stroke();
    });

    // in pencil: what got said at the session
    g.fillStyle = 'rgba(52,52,60,0.86)';
    g.strokeStyle = 'rgba(52,52,60,0.78)';
    g.lineWidth = 2.2;
    for (const note of notes) {
        if (note.circle) {
            const [cx, cy, rx, ry] = note.circle;
            g.beginPath();
            g.ellipse(cx, cy, rx, ry, -0.03, 0.2, Math.PI * 2 + 0.5);
            g.stroke();
        }
        g.save();
        g.translate(note.at[0], note.at[1]);
        g.rotate(note.turn ?? -0.06);
        g.font = `${note.size || 34}px ${HAND}`;
        g.fillText(note.words, 0, 0);
        g.restore();
    }

    // in pen: whose chart it is, top right, and the same hand signing it at the bottom
    scrawl(g, 470, 84, 150, random);
    scrawl(g, 392, 842, 210, random);
    return canvas;
}

// ---------------------------------------------------------------- the posters

function posterGround(g, width, height) {
    g.fillStyle = '#f1e4c8';
    g.fillRect(0, 0, width, height);
    g.strokeStyle = '#3a2618';
    g.lineWidth = 10;
    g.strokeRect(24, 24, width - 48, height - 48);
    g.lineWidth = 2;
    g.strokeRect(40, 40, width - 80, height - 80);
}

export function posterProjects() {
    const [canvas, g] = board(900, 1200);
    posterGround(g, 900, 1200);
    g.fillStyle = '#3a2618';
    g.textAlign = 'center';
    g.font = `bold 92px ${SERIF}`;
    g.fillText('cryptograss', 450, 160);
    g.font = `italic 34px ${SERIF}`;
    g.fillText('point your phone at any of these', 450, 214);
    const tiles = ['PickiPedia', 'Rabbithole', 'Ticket stubs', 'Set Stones', 'Chartifacts', 'The band', 'The records', 'The code'];
    tiles.forEach((name, i) => {
        const x = 95 + (i % 2) * 400;
        const y = 270 + Math.floor(i / 2) * 215;
        g.fillStyle = '#e2d0aa';
        g.fillRect(x, y, 310, 190);
        fakeQr(g, x + 18, y + 22, 146, 40 + i);
        g.fillStyle = '#3a2618';
        g.textAlign = 'left';
        fit(g, name, 126, 30, SERIF, 'bold');
        g.fillText(name, x + 180, y + 86);
        g.fillStyle = 'rgba(58,38,24,0.35)';
        g.fillRect(x + 180, y + 106, 110, 6);
        g.fillRect(x + 180, y + 122, 84, 6);
    });
    stamp(g, 900, 1200);
    return canvas;
}

export function posterMerch() {
    const [canvas, g] = board(900, 1200);
    posterGround(g, 900, 1200);
    g.fillStyle = '#3a2618';
    g.textAlign = 'center';
    g.font = `bold 74px ${SERIF}`;
    g.fillText("What's on this table", 450, 150);
    g.font = `italic 32px ${SERIF}`;
    g.fillText('and what it does after you take it home', 450, 200);
    const rows = [
        ['Ticket stub', '#a8322a'], ['Set Stone', '#3c6fb0'], ['Chartifact', '#6a4a8c'],
        ['Hat, shirt, sticker', '#3f7d4a'], ['How to pay', '#b07a1e'],
    ];
    g.textAlign = 'left';
    rows.forEach(([name, colour], i) => {
        const y = 250 + i * 176;
        g.fillStyle = colour;
        g.fillRect(90, y, 140, 140);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath();
        g.moveTo(160, y + 22);
        g.lineTo(208, y + 70);
        g.lineTo(160, y + 118);
        g.lineTo(112, y + 70);
        g.closePath();
        g.fill();
        g.fillStyle = '#3a2618';
        g.font = `bold 44px ${SERIF}`;
        g.fillText(name, 262, y + 46);
        g.fillStyle = 'rgba(58,38,24,0.32)';
        [0, 1, 2].forEach(line => g.fillRect(262, y + 70 + line * 24, 540 - line * 90, 9));
    });
    stamp(g, 900, 1200);
    return canvas;
}

export function priceSign() {
    const [canvas, g] = board(480, 640);
    g.fillStyle = '#1d1a17';
    g.fillRect(0, 0, 480, 640);
    g.strokeStyle = '#e8dcc0';
    g.lineWidth = 3;
    g.strokeRect(16, 16, 448, 608);
    g.fillStyle = '#f3e7cc';
    g.textAlign = 'center';
    g.font = `bold 54px ${SERIF}`;
    g.fillText('PRICES', 240, 92);
    g.textAlign = 'left';
    const rows = ['Ticket stub', 'Set Stone', 'Chartifact', 'Hat', 'Shirt', 'Sticker'];
    rows.forEach((name, i) => {
        const y = 170 + i * 72;
        g.font = `34px ${HAND}`;
        g.fillStyle = '#f3e7cc';
        g.fillText(name, 48, y);
        const from = 48 + g.measureText(name).width + 12;
        g.fillStyle = 'rgba(243,231,204,0.4)';
        for (let x = from; x < 388; x += 12) {
            g.fillRect(x, y - 6, 4, 4);
        }
        g.font = `bold 44px ${HAND}`;
        g.fillStyle = '#ff7a3c';
        g.fillText('?', 404, y + 4);
    });
    return canvas;
}

// ---------------------------------------------------------------- paying

function contactless(g, x, y, r, colour) {
    g.strokeStyle = colour;
    g.lineCap = 'round';
    [0.4, 0.7, 1].forEach(scale => {
        g.lineWidth = r * 0.16;
        g.beginPath();
        g.arc(x - r * 0.5, y, r * scale, -0.75, 0.75);
        g.stroke();
    });
}

export function phoneScreen() {
    const [canvas, g] = board(360, 760);
    g.fillStyle = '#0d1117';
    g.fillRect(0, 0, 360, 760);
    g.fillStyle = '#9aa7b8';
    g.textAlign = 'center';
    g.font = `22px ${SANS}`;
    g.fillText('Ticket stub', 180, 110);
    g.fillStyle = '#ffffff';
    g.font = `bold 92px ${SANS}`;
    g.fillText('$ ?', 180, 220);
    contactless(g, 190, 420, 96, '#4da3ff');
    g.fillStyle = '#ffffff';
    g.font = `26px ${SANS}`;
    g.fillText('Hold card or phone here', 180, 590);
    g.fillStyle = '#1f6feb';
    g.fillRect(40, 650, 280, 62);
    g.fillStyle = '#fff';
    g.font = `bold 24px ${SANS}`;
    g.fillText('Add a tip', 180, 690);
    return canvas;
}

// ---------------------------------------------------------------- the screen

function dotted(g, from, to, colour, width = 5) {
    g.save();
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.setLineDash([2, 15]);
    g.beginPath();
    g.moveTo(from[0], from[1]);
    g.lineTo(to[0], to[1]);
    g.stroke();
    g.restore();
}

// "This one is new": a ring round it, and the words.
function justNow(g, x, y, radius, wordsAt) {
    g.save();
    g.strokeStyle = '#ff5a1f';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.35;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, y, radius + 16, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#d6400a';
    g.font = `bold 30px ${SANS}`;
    g.textAlign = 'center';
    g.fillText('just now', wordsAt[0], wordsAt[1]);
    g.restore();
}

// What the screen on the table shows: a bacon graph of tonight's show, with what somebody has
// just bought hanging beside it. A sketch of pickipedia.xyz/bacon, not a picture of it: the show
// in the middle with its ring, its pickers round it, a Set Stone as a gem on a dotted line (which
// /bacon/ draws today) and a ticket stub on another (which it doesn't yet). Nobody is named.
// And no bacon: the word only ever means Kevin (Justin, #ramp, 11 Dec 2026).
export function baconScreen(show, [base, shadow, highlight]) {
    const [canvas, g] = board(1024, 720);
    const ground = '#f6f5ef';
    g.fillStyle = ground;
    g.fillRect(0, 0, 1024, 720);

    const middle = [512, 318];
    const band = [512, 556];
    const pickers = [[176, 398], [286, 628], [876, 372], [856, 566], [690, 654]];

    // who has played with whom: the lines, under everything
    g.lineCap = 'round';
    const tie = (from, to, bend, colour, width) => {
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(from[0], from[1]);
        g.quadraticCurveTo((from[0] + to[0]) / 2 + bend[0], (from[1] + to[1]) / 2 + bend[1], to[0], to[1]);
        g.stroke();
    };
    pickers.forEach((picker, i) => {
        tie(band, picker, [0, i % 2 ? 34 : -34], '#2f8a44', 6);
        tie(band, picker, [0, i % 2 ? 54 : -54], '#2f8a44', 3);
    });
    tie(pickers[2], pickers[3], [44, 0], '#e0920a', 6);
    tie(pickers[0], pickers[1], [-40, 0], '#2f8a44', 5);
    tie(pickers[3], pickers[4], [30, 40], '#e0920a', 5);
    g.strokeStyle = '#3c3c3c';
    g.lineWidth = 3;
    for (const dx of [-5, 5]) {
        g.beginPath();
        g.moveTo(middle[0] + dx, middle[1]);
        g.lineTo(band[0] + dx, band[1]);
        g.stroke();
    }

    // what was just bought, each on a dotted line to the night it is of
    const stone = [262, 176];
    const stub = [792, 150];
    dotted(g, stone, middle, base);
    dotted(g, stub, middle, '#8a6a3c');

    // the bar across the top
    g.fillStyle = '#3d6a4f';
    g.fillRect(0, 0, 1024, 62);
    g.fillStyle = '#2f5540';
    g.fillRect(0, 58, 1024, 4);
    g.fillStyle = '#f4f1e6';
    g.textAlign = 'center';
    g.font = `bold 27px ${SERIF}`;
    g.fillText('THE ORACLE OF BLUEGRASS BACON', 512, 41);

    // the pickers
    for (const [x, y] of pickers) {
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#111111';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x, y, 21, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(20,20,20,0.55)';
        g.fillRect(x - 58, y + 34, 116, 9);
        g.fillStyle = 'rgba(20,20,20,0.25)';
        g.fillRect(x - 36, y + 51, 72, 7);
    }

    // the band
    g.fillStyle = '#16301f';
    g.strokeStyle = '#111111';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(band[0], band[1], 34, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // tonight, in the middle
    g.fillStyle = '#14161a';
    g.strokeStyle = '#2f9a48';
    g.lineWidth = 13;
    g.beginPath();
    g.arc(middle[0], middle[1], 62, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#111111';
    g.textAlign = 'center';
    g.font = `bold 44px ${SANS}`;
    g.fillText(show.short, middle[0], middle[1] + 118);
    g.fillStyle = '#4a4a4a';
    g.font = `26px ${SERIF}`;
    g.fillText('tonight', middle[0], middle[1] + 152);

    // a Set Stone, as /bacon/ draws one: a gem in its three colours, and who holds it
    const gem = (r, colour) => {
        g.fillStyle = colour;
        g.beginPath();
        g.moveTo(stone[0], stone[1] - r);
        g.lineTo(stone[0] + r, stone[1]);
        g.lineTo(stone[0], stone[1] + r);
        g.lineTo(stone[0] - r, stone[1]);
        g.closePath();
        g.fill();
    };
    gem(46, '#111111');
    gem(40, base);
    gem(27, shadow);
    gem(14, highlight);
    g.fillStyle = '#111111';
    g.font = `bold 34px ${SERIF}`;
    g.textAlign = 'center';
    g.fillText('you', stone[0], stone[1] - 84);
    justNow(g, stone[0], stone[1], 64, [stone[0] - 152, stone[1] + 12]);

    // and a ticket stub
    g.save();
    g.translate(stub[0], stub[1]);
    g.rotate(-0.1);
    g.fillStyle = '#e9e1c6';
    g.strokeStyle = '#2a2018';
    g.lineWidth = 4;
    g.beginPath();
    g.rect(-62, -34, 124, 68);
    g.fill();
    g.stroke();
    g.fillStyle = ground;
    for (const side of [-62, 62]) {
        g.beginPath();
        g.arc(side, 0, 11, 0, Math.PI * 2);
        g.fill();
    }
    g.fillStyle = '#2a2018';
    g.font = `bold 34px ${SERIF}`;
    g.textAlign = 'center';
    g.fillText('161', 0, 12);
    g.restore();
    justNow(g, stub[0], stub[1], 84, [stub[0] - 166, stub[1] + 12]);
    return canvas;
}

export function readerFace() {
    const [canvas, g] = board(256, 256);
    g.fillStyle = '#f4f4f2';
    g.fillRect(0, 0, 256, 256);
    contactless(g, 138, 128, 60, '#b9bcc0');
    [0, 1, 2, 3].forEach(i => {
        g.fillStyle = i === 0 ? '#39d353' : '#d5d7da';
        g.beginPath();
        g.arc(86 + i * 28, 30, 5, 0, Math.PI * 2);
        g.fill();
    });
    return canvas;
}

export function tag(words, { ground = '#c9a877', ink = '#2a1c10', width = 256, height = 160 } = {}) {
    const [canvas, g] = board(width, height);
    g.fillStyle = ground;
    g.fillRect(0, 0, width, height);
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.strokeRect(8, 8, width - 16, height - 16);
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fit(g, words, width - 40, height * 0.6, SERIF, 'bold');
    g.fillText(words, width / 2, height / 2 + 4);
    return canvas;
}

export function nameBadge() {
    const [canvas, g] = board(512, 360);
    g.fillStyle = '#d3202a';
    g.fillRect(0, 0, 512, 360);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `bold 84px ${SANS}`;
    g.fillText('HELLO', 256, 92);
    g.font = `bold 34px ${SANS}`;
    g.fillText('my name is', 256, 134);
    g.fillRect(18, 156, 476, 170);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.font = `italic 30px ${SERIF}`;
    g.fillText('(nobody yet)', 256, 252);
    return canvas;
}

// ---------------------------------------------------------------- PickiPedia's things

export function logoRound(logo) {
    const [canvas, g] = board(512, 512);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(256, 256, 256, 0, Math.PI * 2);
    g.fill();
    g.drawImage(logo, 60, 50, 392, 392);
    return canvas;
}

export function logoPatch(logo) {
    const [canvas, g] = board(512, 512);
    g.fillStyle = '#fbf8f0';
    g.fillRect(0, 0, 512, 512);
    g.drawImage(logo, 26, 26, 460, 460);
    g.strokeStyle = '#2a2018';
    g.lineWidth = 10;
    g.strokeRect(8, 8, 496, 496);
    return canvas;
}

// The logo printed on cloth of a colour: white in the logo becomes the cloth.
export function logoOnCloth(logo, colour) {
    const [canvas, g] = board(512, 512);
    g.fillStyle = colour;
    g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(logo, 36, 36, 440, 440);
    return canvas;
}
