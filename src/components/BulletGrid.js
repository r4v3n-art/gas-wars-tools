import { CONFIG } from '../config.js';
import { UniqueRandomSelector } from '../utils/helpers.js';
import { Bullet } from './Bullet.js';

/**
 * Manages the grid of bullets and their placement
 */
export class BulletGrid {
  bullets = [];

  constructor(artifact) {
    this.artifact = artifact;
    this.random = artifact.random;
    this.selector = new UniqueRandomSelector((a, b) => this.random.random_int(a, b));

    this.#createBulletGrid();
  }

  #createBulletGrid() {
    const { PADDING, COLS, ROWS, SPACING_VARIANCE } = CONFIG.BULLET_GRID;

    const fov = CONFIG.VIEW.FOV * (Math.PI / 180);
    const cameraHeight = CONFIG.VIEW.POSITION[1];
    const visibleHeight = 2 * cameraHeight * Math.tan(fov / 2);
    const visibleWidth = visibleHeight * CONFIG.VIEW.ASPECT_RATIO;

    const gridWidth = visibleWidth * (1 - 2 * PADDING);
    const gridHeight = visibleHeight * (1 - 2 * PADDING);

    const spacingX = gridWidth / (COLS - 1);
    const spacingZ = gridHeight / (ROWS - 1);

    const positions = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        positions.push({ row, col });
      }
    }

    const selectedPositions = this.selector.select(positions, this.artifact.state.shots);

    selectedPositions.forEach(({ row, col }) => {
      const bullet = new Bullet(this.artifact);

      const randomOffsetX = this.random.random_num(
        -spacingX * SPACING_VARIANCE,
        spacingX * SPACING_VARIANCE
      );
      const randomOffsetZ = this.random.random_num(
        -spacingZ * SPACING_VARIANCE,
        spacingZ * SPACING_VARIANCE
      );

      bullet.mesh.position.x = -gridWidth / 2 + col * spacingX + randomOffsetX;
      bullet.mesh.position.y = 0;
      bullet.mesh.position.z = -gridHeight / 2 + row * spacingZ + randomOffsetZ;

      this.bullets.push(bullet);
    });
  }
}


