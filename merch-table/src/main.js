// Puts it together: builds the table, reads the wiki, and keeps the two in step.

import * as THREE from 'three';
import { PIECES, REFRESH_SECONDS, TODO_PAGES, DOCS_PAGE } from './config.js';
import { makeStage, buildRoom } from './scene.js';
import { BUILDERS, ANCHORS } from './pieces.js';
import { Fill } from './fill.js';
import { loadImage } from './textures.js';
import { loadDocs, loadLists, loadBlock, arrange, tally } from './data.js';
import { makeUI, makeTags } from './ui.js';

const state = {
    docs: null,
    lists: [],
    arranged: arrange([]),
    block: null,
    who: null, // whose move to show, or everyone's
    hover: null,
    pinned: null,
    sheet: false, // on a phone: the list is open with no piece chosen
    lampsOn: true,
    finished: new URLSearchParams(location.search).get('see') === 'finished', // draw every piece whole: where this is going
    labels: true,
    problems: [],
    readAt: null,
    version: '',
};

const canvas = document.getElementById('stage');
const trouble = document.getElementById('trouble');
const known = new Set(PIECES.map(piece => piece.id));

let table3d = null; // everything that needs WebGL; null if the browser has none
let standing = ''; // a trouble that reading the wiki again won't cure
let ui = null;
let tags = null;

function say(problem) {
    trouble.textContent = problem;
    trouble.hidden = !problem;
}

function render() {
    ui.render(state);
    if (tags) {
        tags.update(state);
    }
    if (table3d) {
        table3d.show();
    }
}

// ---------------------------------------------------------------- choosing a piece

let leaving = null;

function hover(id) {
    clearTimeout(leaving);
    if (id === state.hover) {
        return;
    }
    if (id === null) {
        // Not at once: the pointer crosses gaps on its way from one piece to the next.
        leaving = setTimeout(() => {
            state.hover = null;
            render();
        }, 160);
        return;
    }
    state.hover = id;
    render();
}

function pin(id, { fly = false, list = false } = {}) {
    state.pinned = id && known.has(id) ? id : null;
    state.sheet = list && !state.pinned ? !state.sheet : false;
    history.replaceState(null, '', state.pinned ? `#${state.pinned}` : location.pathname + location.search);
    render(); // first, so the view knows how much of the screen the card has taken
    if (state.pinned && fly && table3d) {
        table3d.flyToPiece(state.pinned);
    }
}

const actions = {
    hover,
    pin,
    who(name) {
        state.who = name;
        render();
    },
    lamp() {
        state.lampsOn = !state.lampsOn;
        render();
    },
    names() {
        state.labels = !state.labels;
        render();
    },
    finished() {
        state.finished = !state.finished;
        render();
    },
    home() {
        if (table3d) {
            table3d.flyHome();
        }
    },
    refresh: () => read(),
};

// ---------------------------------------------------------------- reading the wiki

let reading = false;

async function read() {
    if (reading) {
        return;
    }
    reading = true;
    const problems = [];
    const [docs, lists, block] = await Promise.allSettled([loadDocs(), loadLists(), loadBlock()]);
    if (docs.status === 'fulfilled') {
        state.docs = docs.value;
    } else {
        problems.push(`Couldn't read ${DOCS_PAGE}: ${docs.reason.message}`);
    }
    if (lists.status === 'fulfilled') {
        state.lists = lists.value;
        state.arranged = arrange(lists.value);
        lists.value.forEach((list, index) => {
            if (list.problem) {
                problems.push(`${list.title} can't be read: ${list.problem}`);
            } else if (list.missing && index === 0) {
                problems.push(`The table's list, ${list.title}, isn't written yet.`);
            }
        });
    } else {
        problems.push(`Couldn't read the lists (${TODO_PAGES.join(', ')}): ${lists.reason.message}`);
    }
    if (block.status === 'fulfilled') {
        state.block = block.value;
    }
    state.problems = problems;
    state.readAt = Date.now();
    state.version = [state.docs && state.docs.revid, ...state.lists.map(list => list.revid), problems.join(';')].join('|');
    say(docs.status === 'rejected' && lists.status === 'rejected'
        ? `Couldn't reach PickiPedia (${docs.reason.message}). The table is drawn; its words aren't here.` : standing);
    reading = false;
    render();
}

// ---------------------------------------------------------------- the table itself

function buildTable3d(images) {
    const { renderer, scene, camera, controls } = makeStage(canvas);
    buildRoom(scene);

    const kit = { images, lamps: [] };
    const fills = new Map();
    const targets = [];
    const bulbs = [];
    for (const piece of PIECES) {
        const made = BUILDERS[piece.id](kit);
        made.name = piece.id;
        scene.add(made);
        const fill = new Fill(made, piece.fill);
        if (ANCHORS[piece.id]) {
            fill.anchor.copy(ANCHORS[piece.id]);
        }
        fill.meshes.forEach(mesh => {
            mesh.userData.piece = piece.id;
            targets.push(mesh);
            if (mesh.userData.bulb) {
                bulbs.push(mesh);
            }
        });
        fills.set(piece.id, fill);
    }

    let dirty = true;
    let flight = null;
    let dragging = false;
    let lampsShown = true;
    let offsetShown = '';
    const invalidate = () => { dirty = true; };
    controls.addEventListener('change', invalidate);
    controls.addEventListener('start', () => {
        dragging = true;
        flight = null;
    });
    controls.addEventListener('end', () => { dragging = false; });

    // --- the view

    const homeTarget = new THREE.Vector3(0.14, 0.98, -0.15);
    const homeFrom = new THREE.Vector3(0.22, 0.34, 0.91).normalize();
    const wide = () => window.matchMedia('(min-width: 901px)').matches;

    function margins() {
        if (!wide()) {
            return { left: 0, right: 0 };
        }
        return {
            left: document.getElementById('pieces').getBoundingClientRect().right,
            right: window.innerWidth - document.getElementById('card').getBoundingClientRect().left,
        };
    }

    // What the panels leave of the screen. At a desk they stand either side. On a phone the card
    // is a sheet over the bottom (styles.css gives it up to 58% of the height) and the chips run along the top.
    function free() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        if (wide()) {
            const { left, right } = margins();
            return { x: (right - left) / 2, y: 0, width: Math.max(240, width - left - right), height };
        }
        if (!document.body.classList.contains('has-pin')) {
            return { x: 0, y: 0, width, height };
        }
        const top = document.getElementById('pieces').getBoundingClientRect().bottom;
        const under = Math.round(height * 0.58);
        return { x: 0, y: (under - top) / 2, width, height: Math.max(160, height - under - top) };
    }

    function homePosition() {
        const height = window.innerHeight;
        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const across = 1.2 / (half * free().width / height); // the table, both posters and the bag: about 2.4 m
        const upright = 1.12 / half;
        return homeTarget.clone().addScaledVector(homeFrom, Math.min(7.5, Math.max(across, upright) * 1.04));
    }

    function resize() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.fov = width / height < 0.8 ? 52 : 36; // a phone held upright: a wider lens, or the table doesn't fit
        const { x, y } = free();
        offsetShown = `${x},${y}`;
        if (x || y) {
            camera.setViewOffset(width, height, x, y, width, height);
        } else {
            camera.clearViewOffset();
        }
        camera.updateProjectionMatrix();
        dirty = true;
    }

    function flyTo(position, target, seconds = 0.9) {
        flight = { from: camera.position.clone(), to: position, fromTarget: controls.target.clone(), toTarget: target, t: 0, seconds };
    }

    function flyHome() {
        flyTo(homePosition(), homeTarget.clone());
    }

    function flyToPiece(id) {
        const fill = fills.get(id);
        const centre = fill.box.getCenter(new THREE.Vector3());
        const size = fill.box.getSize(new THREE.Vector3());
        const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        // Near enough to fill about two thirds of what the panels leave, whichever way it is longest.
        const room = free();
        const perMetre = window.innerHeight / (2 * half); // pixels a metre takes, one metre away
        const distance = THREE.MathUtils.clamp(Math.max(
            Math.max(size.x, size.z) * perMetre / (0.68 * room.width),
            size.y * perMetre / (0.6 * room.height),
        ), 0.8, 4.2);
        const from = camera.position.clone().sub(controls.target).normalize();
        from.y = Math.max(from.y, 0.32);
        from.normalize();
        flyTo(centre.clone().addScaledVector(from, distance), centre);
    }

    // --- the pointer

    const raycaster = new THREE.Raycaster();
    const point = new THREE.Vector2();
    let pointerAt = null;
    let pressed = null;

    function pieceAt(x, y) {
        const rect = canvas.getBoundingClientRect();
        point.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1);
        raycaster.setFromCamera(point, camera);
        const hit = raycaster.intersectObjects(targets, false)[0];
        return hit ? hit.object.userData.piece || null : null;
    }

    canvas.addEventListener('pointermove', event => {
        if (event.pointerType !== 'touch') {
            pointerAt = { x: event.clientX, y: event.clientY };
        }
    });
    canvas.addEventListener('pointerleave', () => {
        pointerAt = null;
        hover(null);
    });
    canvas.addEventListener('pointerdown', event => {
        pressed = { x: event.clientX, y: event.clientY, at: performance.now() };
    });
    canvas.addEventListener('pointerup', event => {
        const still = pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 6 && performance.now() - pressed.at < 600;
        pressed = null;
        if (still) {
            const id = pieceAt(event.clientX, event.clientY);
            // On a phone the card covers half the screen: go to the piece, or it may be under it.
            pin(id === state.pinned ? null : id, { fly: !wide() });
        }
    });
    canvas.addEventListener('dblclick', event => {
        const id = pieceAt(event.clientX, event.clientY);
        if (id) {
            pin(id, { fly: true });
        }
    });

    // --- the tags

    const corner = new THREE.Vector3();
    function placeTags() {
        if (!state.labels) {
            return;
        }
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const placed = [];
        for (const piece of PIECES) {
            const tag = tags.tags.get(piece.id);
            corner.copy(fills.get(piece.id).anchor).project(camera);
            const inView = corner.z > -1 && corner.z < 1 && Math.abs(corner.x) < 1.02 && Math.abs(corner.y) < 1.02;
            tag.style.display = inView ? '' : 'none';
            if (!inView) {
                continue;
            }
            if (!tag.dataset.w) {
                tag.dataset.w = tag.offsetWidth;
                tag.dataset.h = tag.offsetHeight;
            }
            placed.push({ tag, x: (corner.x + 1) / 2 * width, y: (1 - corner.y) / 2 * height - 8, w: Number(tag.dataset.w), h: Number(tag.dataset.h) });
        }
        // Lowest first; a tag that would sit on another moves up, clear of it.
        placed.sort((a, b) => b.y - a.y);
        placed.forEach((tag, i) => {
            for (let pass = 0; pass < 3; pass++) {
                for (let j = 0; j < i; j++) {
                    const other = placed[j];
                    if (Math.abs(tag.x - other.x) < (tag.w + other.w) / 2 + 4 && tag.y > other.y - other.h - 3 && tag.y - tag.h < other.y + 3) {
                        tag.y = other.y - other.h - 3;
                    }
                }
            }
            tag.tag.style.transform = `translate(${Math.round(tag.x - tag.w / 2)}px, ${Math.round(tag.y - tag.h)}px)`;
        });
    }

    // --- each frame

    let before = performance.now();
    function frame(now) {
        requestAnimationFrame(frame);
        const seconds = Math.min(0.1, (now - before) / 1000);
        before = now;
        if (flight) {
            flight.t = Math.min(1, flight.t + seconds / flight.seconds);
            const eased = flight.t * flight.t * (3 - 2 * flight.t);
            camera.position.lerpVectors(flight.from, flight.to, eased);
            controls.target.lerpVectors(flight.fromTarget, flight.toTarget, eased);
            if (flight.t >= 1) {
                flight = null;
            }
        }
        controls.update();
        let moved = false;
        for (const fill of fills.values()) {
            moved = fill.step(seconds) || moved;
        }
        if (moved) {
            renderer.shadowMap.needsUpdate = true;
            dirty = true;
        }
        if (pointerAt && !dragging && !flight) {
            const id = pieceAt(pointerAt.x, pointerAt.y);
            canvas.style.cursor = id ? 'pointer' : '';
            hover(id);
            pointerAt = null;
        }
        if (dirty) {
            dirty = false;
            renderer.render(scene, camera);
            placeTags();
        }
    }

    // --- what the state asks of the scene

    function show() {
        for (const piece of PIECES) {
            const fill = fills.get(piece.id);
            fill.share = state.finished ? 1 : tally(state.arranged.byPiece.get(piece.id) || []).share;
            fill.light(piece.id === state.hover || piece.id === state.pinned);
        }
        if (state.lampsOn !== lampsShown) {
            lampsShown = state.lampsOn;
            kit.lamps.forEach(light => { light.intensity = lampsShown ? light.userData.full : 0; });
            bulbs.forEach(bulb => { bulb.material.emissiveIntensity = lampsShown ? 2.2 : 0.02; });
            renderer.shadowMap.needsUpdate = true;
        }
        for (const tag of tags.tags.values()) {
            delete tag.dataset.w; // its words may have changed: measure again
        }
        const { x, y } = free();
        if (`${x},${y}` !== offsetShown) {
            resize();
        }
        dirty = true;
    }

    window.addEventListener('resize', resize);
    resize();
    camera.position.copy(homePosition());
    controls.target.copy(homeTarget);
    controls.update();
    renderer.shadowMap.needsUpdate = true;
    requestAnimationFrame(frame);

    return {
        show,
        flyHome,
        flyToPiece,
        // For looking from outside (tools/check.cjs): where a piece is on the screen, and what is under a point.
        probe: {
            fills,
            pieceAt,
            settled: () => !flight && [...fills.values()].every(fill => fill.shown === fill.share),
            screen(id) {
                const fill = fills.get(id);
                const spots = [];
                for (const mesh of fill.meshes) {
                    const centre = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).project(camera);
                    spots.push({ x: (centre.x + 1) / 2 * canvas.clientWidth, y: (1 - centre.y) / 2 * canvas.clientHeight });
                }
                return spots;
            },
        },
    };
}

// ---------------------------------------------------------------- go

async function start() {
    ui = makeUI(actions);
    try {
        const [stub, logo] = await Promise.all([loadImage('assets/ticket-stub.png'), loadImage('assets/pickipedia-logo.png')]);
        tags = makeTags(document.getElementById('labels'), actions);
        table3d = buildTable3d({ stub, logo });
    } catch (error) {
        console.error(error);
        document.body.classList.add('no-3d');
        standing = `This browser couldn't draw the table (${error.message}). The pieces and their lists are still here.`;
        say(standing);
    }
    render();
    if (known.has(location.hash.slice(1))) {
        pin(location.hash.slice(1), { fly: true });
    }
    window.merchTable = { state, read, probe: table3d ? table3d.probe : null };
    await read();
    setInterval(() => {
        if (!document.hidden) {
            read();
        }
    }, REFRESH_SECONDS * 1000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - state.readAt > 30000) {
            read();
        }
    });
}

start();
