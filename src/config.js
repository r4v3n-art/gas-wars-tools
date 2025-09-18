/**
 * Configuration constants for the Gas Wars artwork
 */
export const CONFIG = {
  VIEW: {
    FOV: 75,
    NEAR: 0.1,
    FAR: 1001,
    ASPECT_RATIO: 4 / 5,
    POSITION: [0, 15, 0],
    MAX_POLAR_ANGLE_OFFSET: Math.PI / 36, // 5° from vertical
  },
  COLORS: {
    BLACK: 0x000000,
    WHITE: 0xffffff,
    CRITICAL: 0xff0000,
  },
  DAMAGE: {
    // Probabilities for [ 1,  2,  3,  4, 5] (percentages)
    LEVEL_PROBABILITIES: [40, 27, 18, 10, 5],
    THRESHOLD: 1248,
    SCALE: 3,
    DEFORM_STRENGTH: 0.069,
    DEFORM_RADIUS: 0.27,
    HOLE_RADIUS: 0.19,
    CRITICAL_CHANCE: 0.3,
    WEAK_HIT_CHANCE: 0.3,
    WEAK_HIT_STRENGTH: 1,
    HOLE_LEVEL_THRESHOLD: 5,
    DEFORM_Y_MULTIPLIER: 2,
  },
  BULLET_GRID: {
    PADDING: 0.2,
    COLS: 20,
    ROWS: 25,
    SPACING_VARIANCE: 0.09,
  },
  BULLET: {
    ROTATION_VARIANCE: [-0.25, 0.25],
    SIZE_VARIANCE: [0.04, 0.05],
    POSITION_VARIANCE: [-0.01, 0.01],
    RADIUS: 0.12,
    Y_VARIANCE: [-0.02, 0.02],
    NUM_SPHERES: 4,
    SPHERE_SEGMENTS: 9,
    CYLINDER_SEGMENTS: 6,
    HIT_RADIUS: [0.15, 0.2],
    HIT_SIZE_VARIANCE: [0.03, 0.07],
  },
  COLLISION: {
    HIT_RADIUS: 0.2,
    NUM_RAYS: 5,
    CRITICAL_HIT_NAMES: ['0.cockpit', '0.engine'],
  },
  FIGHTER: {
    LINE_WIDTH: 0.03,
    BOTTOM_OPACITY_THRESHOLD: Math.PI / 4,
  },
  METADATA: {
    LUCK_THRESHOLDS: {
      LOW_ACCURACY: 0.2,
      HIGH_ACCURACY: 0.3,
      LOW_DAMAGE_PER_HIT: 12,
      CLOSE_CALL_BULLETS: 10,
      LOW_HIT_NUMBER: 35,
    },
  },
  PREMINT_HASH: `0x0000000000000000000000000000000000000000000000000000000000000000`,
  SHOTS: {
    MIN: 0,
    MAX: 499,
    DEFAULT: 0,
  },
}
