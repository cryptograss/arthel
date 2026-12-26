// A piece is as solid as its to-do items are done.
//
// Each piece is drawn twice: once real (lit, textured), once as a drawing of
// itself (its edges, and a thin wash of its own colours). A plane cuts between
// them: below the cut it is real, above it is still a drawing. Nothing done,
// and the whole piece is a drawing; everything done, and it is all there.
//
// The drawing hides what is behind it in other drawings, as a solid thing
// does, but not the room: you see the wall through a piece that isn't there yet.

import * as THREE from 'three';

const LINE = 0x8fd6ff;
const COOL = 0x7cc8ff;
const GLOW = 0xffb27a;
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

const WARM = new THREE.Color(GLOW);

const toward = (hex, other, share) => new THREE.Color(hex).lerp(new THREE.Color(other), share);

export class Fill {
    constructor(group, axis = 'y') {
        this.group = group;
        this.axis = axis;
        this.share = 0; // what the lists say
        this.shown = -1; // what is drawn (it eases toward share)
        group.updateMatrixWorld(true);
        this.box = new THREE.Box3().setFromObject(group);
        this.realPlane = new THREE.Plane(AXES[axis].clone().negate(), 0);
        this.drawnPlane = new THREE.Plane(AXES[axis].clone(), 0);
        this.materials = [];
        this.drawn = [];
        this.glows = [];
        this.lit = false;

        const lineMaterial = new THREE.LineBasicMaterial({
            color: LINE, transparent: true, opacity: 0.8, clippingPlanes: [this.drawnPlane],
        });
        const glowMaterial = new THREE.LineBasicMaterial({ color: GLOW, transparent: true, opacity: 0.95 });
        // Writes no colour, only how far away the drawing is: lines and washes behind it are then left out.
        const solidMaterial = new THREE.MeshBasicMaterial({
            colorWrite: false, side: THREE.DoubleSide, clippingPlanes: [this.drawnPlane],
            polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
        });

        const washes = new Map();
        const washOf = material => {
            if (!washes.has(material)) {
                // A picture (a poster, a print, a label) shows faintly. Anything else is a wash of its colour;
                // `tone` says that colour for a material whose map is only its surface (cloth, metal).
                const tone = material.userData.tone;
                const picture = material.map && tone === undefined ? material.map : null;
                washes.set(material, new THREE.MeshBasicMaterial({
                    color: picture ? toward(0xffffff, COOL, 0.3) : toward(tone ?? material.color.getHex(), COOL, 0.55),
                    map: picture, transparent: true, opacity: picture ? 0.42 : 0.2,
                    depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [this.drawnPlane],
                }));
            }
            return washes.get(material);
        };
        const own = new Map();
        const ownOf = material => {
            if (!own.has(material)) {
                const copy = material.clone();
                copy.clippingPlanes = [this.realPlane];
                copy.clipShadows = true;
                // a hair further away, so a line drawn on a surface isn't lost in it
                copy.polygonOffset = true;
                copy.polygonOffsetFactor = 1;
                copy.polygonOffsetUnits = 1;
                copy.userData.emissive = copy.emissive ? copy.emissive.getHex() : null;
                own.set(material, copy);
                this.materials.push(copy);
            }
            return own.get(material);
        };

        const meshes = [];
        group.traverse(object => {
            if (object.isMesh) {
                meshes.push(object);
            }
        });
        for (const mesh of meshes) {
            const several = Array.isArray(mesh.material);
            const wash = new THREE.Mesh(mesh.geometry, several ? mesh.material.map(washOf) : washOf(mesh.material));
            mesh.material = several ? mesh.material.map(ownOf) : ownOf(mesh.material);
            mesh.castShadow = !mesh.userData.noShadow;
            mesh.receiveShadow = true;

            const edges = new THREE.EdgesGeometry(mesh.geometry, 40);
            const solid = new THREE.Mesh(mesh.geometry, solidMaterial);
            const line = new THREE.LineSegments(edges, lineMaterial);
            const glow = new THREE.LineSegments(edges, glowMaterial);
            solid.renderOrder = 1; // after everything real, so the room still shows through
            wash.renderOrder = 2;
            line.renderOrder = 3;
            glow.renderOrder = 4;
            glow.visible = false;
            for (const twin of [solid, wash, line, glow]) {
                twin.raycast = () => {};
                twin.userData.twin = true;
                mesh.add(twin);
            }
            this.drawn.push(solid, wash, line);
            this.glows.push(glow);
        }
        this.meshes = meshes;
        this.washes = [...washes.values()].map(material => ({ material, colour: material.color.clone(), opacity: material.opacity }));
        this.anchor = new THREE.Vector3(
            (this.box.min.x + this.box.max.x) / 2, this.box.max.y, (this.box.min.z + this.box.max.z) / 2,
        );
        this.draw(0);
    }

    draw(share) {
        if (share === this.shown) {
            return false;
        }
        this.shown = share;
        const low = this.box.min[this.axis];
        const high = this.box.max[this.axis];
        const slack = (high - low) * 0.004 + 0.0005;
        const cut = low - slack + (high - low + 2 * slack) * share;
        this.realPlane.constant = cut;
        this.drawnPlane.constant = -cut;
        const anyReal = share > 0.0005;
        const anyDrawn = share < 0.9995;
        this.materials.forEach(material => { material.visible = anyReal; });
        this.drawn.forEach(twin => { twin.visible = anyDrawn; });
        return true;
    }

    // One step toward what the lists say. True while still moving.
    step(seconds) {
        if (this.shown === this.share) {
            return false;
        }
        const gap = this.share - this.shown;
        const move = Math.sign(gap) * Math.min(Math.abs(gap), Math.max(0.25, Math.abs(gap) * 3) * seconds);
        this.draw(Math.abs(gap - move) < 0.0005 ? this.share : this.shown + move);
        return true;
    }

    light(on) {
        if (on === this.lit) {
            return;
        }
        this.lit = on;
        this.glows.forEach(glow => { glow.visible = on; });
        for (const wash of this.washes) {
            wash.material.color.copy(wash.colour);
            if (on) {
                wash.material.color.lerp(WARM, 0.35);
            }
            wash.material.opacity = on ? Math.min(0.85, wash.opacity * 1.9) : wash.opacity;
        }
        for (const material of this.materials) {
            // Only what doesn't already glow: a lamp or a screen keeps its own light.
            if (material.userData.emissive === 0 && !material.emissiveMap) {
                material.emissive.setHex(on ? 0x2b1206 : 0);
            }
        }
    }
}
