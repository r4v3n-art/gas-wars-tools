import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createMirroredGroup } from '../utils/helpers.js';
import { objData } from '../data/fighter-data.js';

/**
 * Handles collision detection between bullets and fighter aircraft
 */
export class FighterCollision {
  raycaster = new THREE.Raycaster();
  mesh = createMirroredGroup(new THREE.ObjectLoader().parse(objData.collision), true);
  normalHitAreas = [];
  criticalHitAreas = [];

  get meshesToCheck() {
    return [...this.criticalHitAreas, ...this.normalHitAreas];
  }

  constructor(artifact) {
    this.artifact = artifact;
    this.random = artifact.random;
    this.state = artifact.state;

    this.mesh.traverse((child) => {
      if (!child.geometry) return;

      if (CONFIG.COLLISION.CRITICAL_HIT_NAMES.includes(child.name)) {
        this.criticalHitAreas.push(child);
      } else {
        this.normalHitAreas.push(child);
      }
    });
  }

  checkHits() {
    this.artifact.bulletGrid.bullets.forEach((bullet) => this.#checkBullet(bullet));
  }

  #checkBullet(bullet) {
    const { HIT_RADIUS, NUM_RAYS } = CONFIG.COLLISION;

    const shootFromAbove = this.artifact.random.random_bool(0.5);
    const direction = shootFromAbove ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);

    const startPosition = bullet.mesh.position.clone();
    startPosition.y = shootFromAbove ? 9 : -9;

    for (let rayIndex = 0; rayIndex < NUM_RAYS; rayIndex++) {
      let rayPosition = startPosition.clone();

      if (rayIndex > 0) {
        const angle = ((rayIndex - 1) / (NUM_RAYS - 1)) * Math.PI * 2;
        const offsetX = Math.cos(angle) * HIT_RADIUS;
        const offsetZ = Math.sin(angle) * HIT_RADIUS;
        rayPosition.x += offsetX;
        rayPosition.z += offsetZ;
      }

      this.raycaster.set(rayPosition, direction);

      for (const mesh of this.meshesToCheck) {
        const intersects = this.raycaster.intersectObject(mesh, false);

        if (intersects.length > 0) {
          const hitPoint = intersects[0].point;
          const critical =
            this.criticalHitAreas.includes(mesh) &&
            this.random.random_bool(CONFIG.DAMAGE.CRITICAL_CHANCE);

          bullet.hit(hitPoint, critical);

          return;
        }
      }
    }
  }
}


