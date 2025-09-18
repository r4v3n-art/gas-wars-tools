import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Represents a single bullet in the bullet grid
 * Handles damage calculation, hit detection, and visual updates
 */
export class Bullet {
  constructor(artifact) {
    this.artifact = artifact;
    this.random = artifact.random;
    this.materials = artifact.materials;

    this.material = this.materials.bullet;

    this.#generateDamage();
    this.#initGeometry();
  }

  #generateDamage() {
    const { LEVEL_PROBABILITIES } = CONFIG.DAMAGE;
    const totalWeight = LEVEL_PROBABILITIES.reduce((a, b) => a + b, 0);
    let r = this.random.random_num(0, totalWeight);

    this.damage = LEVEL_PROBABILITIES.findIndex((weight) => (r -= weight) <= 0) + 1;
  }

  #initGeometry() {
    this.mesh = new THREE.Group();
    this.mesh.rotation.y = this.random.random_num(...CONFIG.BULLET.ROTATION_VARIANCE);

    this.spheres = [];
    this.spherePositions = [];
    this.sphereRadii = [];

    for (let i = 0; i < CONFIG.BULLET.NUM_SPHERES; i++) {
      const ballRadius = this.random.random_num(...CONFIG.BULLET.SIZE_VARIANCE);
      this.sphereRadii.push(ballRadius);

      const smallBallGeometry = new THREE.SphereGeometry(
        ballRadius,
        CONFIG.BULLET.SPHERE_SEGMENTS,
        CONFIG.BULLET.SPHERE_SEGMENTS
      );
      const ball = new THREE.Mesh(smallBallGeometry, this.material);

      const angle =
        (i * Math.PI) / 2 +
        Math.PI / 2 +
        this.random.random_num(...CONFIG.BULLET.POSITION_VARIANCE);

      ball.position.copy(
        new THREE.Vector3(
          Math.cos(angle) * CONFIG.BULLET.RADIUS,
          this.random.random_num(...CONFIG.BULLET.Y_VARIANCE),
          Math.sin(angle) * CONFIG.BULLET.RADIUS
        )
      );

      this.spherePositions.push(ball.position);
      this.spheres.push(ball);
      this.mesh.add(ball);
    }

    this.artifact.scene.add(this.mesh);
  }

  hit(hitPoint, critical = false) {
    // Update geometry
    this.#snapTo(hitPoint);
    this.#updateMaterial(critical);
    this.#enlarge();
    this.#drawCross();

    // Update state
    this.#calculateDamage(critical);
    this.#applyDamageToFighter();
  }

  #calculateDamage(critical) {
    let d = Math.pow(this.damage, CONFIG.DAMAGE.SCALE);

    if (critical) {
      d = CONFIG.DAMAGE.THRESHOLD;
    } else if (this.random.random_bool(CONFIG.DAMAGE.WEAK_HIT_CHANCE)) {
      d = CONFIG.DAMAGE.WEAK_HIT_STRENGTH;
    }

    this.artifact.state.damage += parseInt(d);
    this.artifact.state.hits++;

    if (critical) {
      this.artifact.state.criticalHits++;
    }
  }

  #applyDamageToFighter() {
    if (!this.mesh.position) {
      console.warn('bullet not initialized correctly', this);
      return;
    }

    this.artifact.fighterWireframe.deform(this.mesh.position, this.damage);
  }

  #snapTo(point) {
    this.mesh.position.x = point.x;
    this.mesh.position.y = point.y;
    this.mesh.position.z = point.z;
  }

  #updateMaterial(critical) {
    this.material = critical ? this.materials.bulletCritical : this.materials.bullet;
  }

  #enlarge() {
    this.spheres.forEach((sphere, i) => {
      sphere.material = this.material;

      const newRadius = this.random.random_num(...CONFIG.BULLET.HIT_SIZE_VARIANCE);
      const originalRadius = this.sphereRadii[i];
      sphere.scale.setScalar(newRadius / originalRadius);

      this.sphereRadii[i] = newRadius;

      const angle =
        i % 2 === 0
          ? Math.floor(i / 2) * Math.PI + Math.PI / 2
          : Math.floor(i / 2) * Math.PI + Math.PI / 2 + Math.PI / 2;

      const radius = this.random.random_num(...CONFIG.BULLET.HIT_RADIUS);

      const position = new THREE.Vector3(
        Math.cos(angle) * radius,
        sphere.position.y,
        Math.sin(angle) * radius
      );

      sphere.position.copy(position);
      this.spherePositions[i] = position;
    });
  }

  #drawCross() {
    this.mesh.rotation.y -= Math.PI / 4;

    const diagonalLength1 = this.spherePositions[0].distanceTo(this.spherePositions[2]);
    const diagonalLength2 = this.spherePositions[1].distanceTo(this.spherePositions[3]);

    // First cylinder connecting dots 0 and 2
    const cylinderGeometry1 = new THREE.CylinderGeometry(
      this.sphereRadii[0],
      this.sphereRadii[2],
      diagonalLength1,
      CONFIG.BULLET.SPHERE_SEGMENTS
    );
    const cylinder1 = new THREE.Mesh(cylinderGeometry1, this.material);

    const midpoint1 = this.spherePositions[0]
      .clone()
      .add(this.spherePositions[2])
      .multiplyScalar(0.5);
    cylinder1.position.copy(midpoint1);
    cylinder1.lookAt(this.spherePositions[2]);
    cylinder1.rotateX(Math.PI / 2);

    this.mesh.add(cylinder1);

    // Second cylinder connecting dots 1 and 3
    const cylinderGeometry2 = new THREE.CylinderGeometry(
      this.sphereRadii[1],
      this.sphereRadii[3],
      diagonalLength2,
      CONFIG.BULLET.CYLINDER_SEGMENTS
    );
    const cylinder2 = new THREE.Mesh(cylinderGeometry2, this.material);

    const midpoint2 = this.spherePositions[1]
      .clone()
      .add(this.spherePositions[3])
      .multiplyScalar(0.5);
    cylinder2.position.copy(midpoint2);
    cylinder2.lookAt(this.spherePositions[3]);
    cylinder2.rotateX(Math.PI / 2);

    this.mesh.add(cylinder2);
  }
}


