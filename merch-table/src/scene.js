// The room, the table, and the light that is there before we bring any.

import * as THREE from 'three';
import { OrbitControls } from 'three';
import * as paint from './textures.js';

const std = options => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...options });

export function makeStage(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.localClippingEnabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0706);
    scene.fog = new THREE.Fog(0x0a0706, 5.5, 11);

    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 40);
    camera.position.set(0.75, 1.72, 2.95);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0.02, 0.93, -0.12);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.minDistance = 0.55;
    controls.maxDistance = 6;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minAzimuthAngle = -1.9;
    controls.maxAzimuthAngle = 1.9;
    controls.zoomSpeed = 0.8;
    controls.update();

    return { renderer, scene, camera, controls };
}

export function buildRoom(scene) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14),
        std({ map: paint.asTexture(paint.wood({ planks: 10, base: [58, 38, 26], seed: 4 }), [5, 5]), roughness: 0.7 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const panelling = paint.asTexture(paint.wood({ planks: 12, base: [86, 52, 30], vary: 9, seed: 9, seam: 0.6 }), [5, 1]);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), std({ map: panelling, roughness: 0.75 }));
    wall.position.set(0, 1.7, -1.5);
    wall.receiveShadow = true;
    scene.add(wall);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.07, 0.03), std({ color: 0x2a1810, roughness: 0.6 }));
    rail.position.set(0, 0.96, -1.485);
    scene.add(rail);

    // a string of bulbs along the wall, as a bar has
    const glass = std({ color: 0xffe2b0, emissive: 0xffb45c, emissiveIntensity: 1.6 });
    const cord = std({ color: 0x0c0c0c });
    const points = [];
    for (let i = 0; i <= 40; i++) {
        const x = -4 + i * 0.2;
        const sag = Math.abs(Math.sin((x + 4) * Math.PI / 1.6)) * 0.09;
        points.push(new THREE.Vector3(x, 2.5 - sag, -1.46));
    }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, 0.004, 5), cord));
    const bulb = new THREE.SphereGeometry(0.022, 10, 8);
    points.filter((_, i) => i % 2 === 0).forEach(point => {
        const made = new THREE.Mesh(bulb, glass);
        made.position.set(point.x, point.y - 0.03, point.z + 0.01);
        scene.add(made);
    });

    // What the room gives us: not much.
    const house = new THREE.Group();
    house.add(new THREE.HemisphereLight(0xffdcb4, 0x2a1a10, 1.0));
    const overhead = new THREE.DirectionalLight(0xffc890, 0.55);
    overhead.position.set(-1.5, 4, 2.5);
    house.add(overhead);
    scene.add(house);
    return { house };
}
