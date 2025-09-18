import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { CONFIG } from '../config.js';
import { createMirroredGroup } from '../utils/helpers.js';
import { objData } from '../data/fighter-data.js';

/**
 * Handles the visual representation of the fighter aircraft
 * Manages line rendering, deformation, and visual effects
 */
export class FighterWireframe {
  constructor(artifact) {
    this.materials = artifact.materials;
    this.state = artifact.state;
    this.scene = artifact.scene;

    this.initFighter();
  }

  initFighter() {
    const objectLoader = new THREE.ObjectLoader();

    // Initialize fighter visual
    const fighterData = objectLoader.parse(objData.fighter);

    // First apply materials to original geometries
    fighterData.traverse((child) => {
      if (!child.geometry) return;

      if (child.name === 'fighter.top') {
        child.material = this.materials.fighter;
      } else {
        child.material = this.materials.fighterBottom;
      }
    });

    this.mesh = createMirroredGroup(fighterData, true);

    this.#convertToLine2();

    this.scene.add(this.mesh);
  }

  #convertToLine2() {
    const toReplace = [];

    // First, collect all LineSegments to replace
    this.mesh.traverse((child) => {
      if (!(child instanceof THREE.LineSegments)) return;

      toReplace.push({ child, parent: child.parent, material: child.material });
    });

    // Then replace them
    toReplace.forEach(({ child, parent, material }) => {
      const group = this.#createLine2FromSegments(child, material);
      parent.add(group);
      parent.remove(child);
    });
  }

  #createLine2FromSegments(lineObject, material) {
    const geometry = lineObject.geometry;
    const posArray = geometry.attributes.position.array;
    const group = new THREE.Group();
    
    // Debug: Check the original LineSegments geometry
    console.log(`Converting LineSegments to Line2:`, {
      name: lineObject.name,
      posArrayLength: posArray.length,
      firstFewPositions: Array.from(posArray.slice(0, 12)).map(v => v.toFixed(4))
    });

    // Copy all transformations - crucial for mirrored objects
    group.position.copy(lineObject.position);
    group.rotation.copy(lineObject.rotation);
    group.scale.copy(lineObject.scale);
    group.name = lineObject.name;

    // Create Line2 for each segment pair
    for (let i = 0; i < posArray.length; i += 6) {
      if (i + 5 >= posArray.length) break;

      // Extract start and end points
      const startPoint = [posArray[i], posArray[i + 1], posArray[i + 2]];
      const endPoint = [posArray[i + 3], posArray[i + 4], posArray[i + 5]];
      
      // Debug first few line segments
      if (i < 18) { // First 3 line segments (18 values = 3 * 6)
        const segmentNum = (i / 6) + 1;
        console.log(`  Segment ${segmentNum}: start(${startPoint.map(v => v.toFixed(4)).join(', ')}) end(${endPoint.map(v => v.toFixed(4)).join(', ')})`);
        
        const distance = Math.sqrt(
          Math.pow(endPoint[0] - startPoint[0], 2) + 
          Math.pow(endPoint[1] - startPoint[1], 2) + 
          Math.pow(endPoint[2] - startPoint[2], 2)
        );
        console.log(`    Distance: ${distance.toFixed(6)}`);
      }
      
      // LineGeometry.setPositions expects all points in a flat array
      const positions = [
        ...startPoint,  // x1, y1, z1
        ...endPoint     // x2, y2, z2
      ];

      const lineGeometry = new LineGeometry();
      lineGeometry.setPositions(positions);

      group.add(new Line2(lineGeometry, material));
    }

    return group;
  }

  updateBottomOpacity(camera) {
    // Calculate camera's view angle relative to the horizon
    const cameraDir = new THREE.Vector3();
    camera.getWorldDirection(cameraDir);

    // Get the angle between camera direction and down vector (0, -1, 0)
    const downVector = new THREE.Vector3(0, -1, 0);
    const dotProduct = cameraDir.dot(downVector);

    // dotProduct is 1 when looking straight down, 0 at horizon
    // We want opacity to be 0 when looking down, 1 near horizon
    const horizonThreshold = CONFIG.FIGHTER.BOTTOM_OPACITY_THRESHOLD;

    let opacity = 0;
    if (dotProduct < horizonThreshold) {
      // Closer to horizon, increase opacity
      opacity = 1 - dotProduct / horizonThreshold;
    }

    // Apply opacity to bottom meshes
    this.materials.fighterBottom.opacity = opacity;
  }

  shootDown() {
    this.mesh.visible = false;
  }

  deform(position, damage) {
    if (!position || !damage) return;

    this.mesh.traverse((child) => {
      if (child instanceof Line2) {
        this.#deformLine2(child, position, damage);
      }
    });
  }

  #deformLine2(line2, hitPoint, level = 1) {
    const geometry = line2.geometry;

    const startPositions = geometry.attributes.instanceStart.array;
    const endPositions = geometry.attributes.instanceEnd.array;

    const deformRadius = CONFIG.DAMAGE.DEFORM_RADIUS;
    const deformStrength = CONFIG.DAMAGE.DEFORM_STRENGTH * level;
    const holeRadius = CONFIG.DAMAGE.HOLE_RADIUS;
    const shouldCreateHole = level >= CONFIG.DAMAGE.HOLE_LEVEL_THRESHOLD;

    // Deform start positions
    for (let i = 0; i < startPositions.length; i += 3) {
      const vertex = new THREE.Vector3(
        startPositions[i],
        startPositions[i + 1],
        startPositions[i + 2]
      );

      // Calculate distance in world space
      const dx = vertex.x - hitPoint.x;
      const dy = vertex.y - hitPoint.y;
      const dz = vertex.z - hitPoint.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (distance < holeRadius && shouldCreateHole) {
        startPositions[i] = NaN;
        startPositions[i + 1] = NaN;
        startPositions[i + 2] = NaN;
      } else if (distance < deformRadius && distance > holeRadius) {
        const deformAmount =
          deformStrength * (1 - (distance - holeRadius) / (deformRadius - holeRadius));

        const dirX = dx / distance;
        const dirY = dy / distance;
        const dirZ = dz / distance;

        startPositions[i] += dirX * deformAmount;
        startPositions[i + 1] += dirY * deformAmount * CONFIG.DAMAGE.DEFORM_Y_MULTIPLIER;
        startPositions[i + 2] += dirZ * deformAmount;
      }
    }

    // Deform end positions
    for (let i = 0; i < endPositions.length; i += 3) {
      const vertex = new THREE.Vector3(
        endPositions[i],
        endPositions[i + 1],
        endPositions[i + 2]
      );

      // Calculate distance in world space
      const dx = vertex.x - hitPoint.x;
      const dy = vertex.y - hitPoint.y;
      const dz = vertex.z - hitPoint.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (distance < holeRadius && shouldCreateHole) {
        endPositions[i] = NaN;
        endPositions[i + 1] = NaN;
        endPositions[i + 2] = NaN;
      } else if (distance < deformRadius && distance > holeRadius) {
        const deformAmount =
          deformStrength * (1 - (distance - holeRadius) / (deformRadius - holeRadius));

        const dirX = dx / distance;
        const dirY = dy / distance;
        const dirZ = dz / distance;

        endPositions[i] += dirX * deformAmount;
        endPositions[i + 1] += dirY * deformAmount * CONFIG.DAMAGE.DEFORM_Y_MULTIPLIER;
        endPositions[i + 2] += dirZ * deformAmount;
      }
    }
  }
}


