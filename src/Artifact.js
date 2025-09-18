import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { CONFIG } from './config.js';
import { Random } from './utils/random.js';
import { CommandTracker } from './utils/helpers.js';
import { BulletGrid } from './components/BulletGrid.js';
import { FighterCollision } from './components/FighterCollision.js';
import { FighterWireframe } from './components/FighterWireframe.js';

/**
 * Main Artifact class that orchestrates the entire Gas Wars experience
 * Handles scene setup, rendering, and user interactions
 */
export class Artifact {
  state = {
    hash: CONFIG.PREMINT_HASH,
    shots: 0,
    isDark: false,
    damage: 0,
    hits: 0,
    criticalHits: 0,
  };

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(
    CONFIG.VIEW.FOV,
    CONFIG.VIEW.ASPECT_RATIO,
    CONFIG.VIEW.NEAR,
    CONFIG.VIEW.FAR
  );

  commands = new CommandTracker();
  controls = null;
  renderer = new THREE.WebGLRenderer({ antialias: true });

  materials = {
    fighter: new LineMaterial({
      color: CONFIG.COLORS.BLACK,
      linewidth: CONFIG.FIGHTER.LINE_WIDTH,
      worldUnits: true,
      alphaToCoverage: true,
    }),
    fighterBottom: new LineMaterial({
      color: CONFIG.COLORS.BLACK,
      linewidth: CONFIG.FIGHTER.LINE_WIDTH,
      worldUnits: true,
      transparent: true,
    }),
    bullet: new THREE.MeshBasicMaterial({
      color: CONFIG.COLORS.BLACK,
    }),
    bulletCritical: new THREE.MeshBasicMaterial({
      color: CONFIG.COLORS.CRITICAL,
    }),
  };

  constructor({ seed, shots } = { seed: '', shots: 0 }) {
    this.state.shots = shots;
    this.state.hash = seed;
    this.isAnimating = true; // Control animation loop

    this.random = new Random(this.state.hash);

    // Set up scene and UI
    this.#initScene();
    this.#initCommands();

    // Create bullet grid and run collision detection
    this.#initObjects();
  }

  #initScene() {
    this.scene.background = new THREE.Color(CONFIG.COLORS.WHITE);

    // Camera setup - top down view
    this.camera.position.set(...CONFIG.VIEW.POSITION);
    this.camera.lookAt(0, 0, 0);

    // Renderer setup
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.#resize();
    window.addEventListener('resize', () => this.#resize());
  }

  #initCommands() {
    this.commands.register('/controls', () => this.initializeControls());
    this.commands.register('/vv', () => this.toggleDarkMode());
  }

  #initObjects() {
    this.bulletGrid = new BulletGrid(this);
    this.fighterCollision = new FighterCollision(this);
    this.fighterWireframe = new FighterWireframe(this);
  }

  generate() {
    this.fighterCollision.checkHits();

    if (this.state.damage > CONFIG.DAMAGE.THRESHOLD) {
      this.fighterWireframe.shootDown();
    } else {
      this.fighterWireframe.deform();
    }
  }

  attach(container = 'canvas-container') {
    const containerElement = document.getElementById(container);
    if (containerElement) {
      containerElement.appendChild(this.renderer.domElement);
    } else {
      document.body.appendChild(this.renderer.domElement);
    }
  }

  #resize() {
    let width, height;

    if (window.innerWidth / window.innerHeight > CONFIG.VIEW.ASPECT_RATIO) {
      height = window.innerHeight;
      width = height * CONFIG.VIEW.ASPECT_RATIO;
    } else {
      width = window.innerWidth;
      height = width / CONFIG.VIEW.ASPECT_RATIO;
    }

    this.renderer.setSize(width, height);
  }

  initializeControls() {
    if (this.controls) return;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.maxPolarAngle = Math.PI / 2 - CONFIG.VIEW.MAX_POLAR_ANGLE_OFFSET; // 90° - 5° = 85° from vertical

    console.info('Controls enabled');
  }

  toggleDarkMode() {
    this.state.isDark = !this.state.isDark;

    const bg = this.state.isDark ? CONFIG.COLORS.BLACK : CONFIG.COLORS.WHITE;
    const color = this.state.isDark ? CONFIG.COLORS.WHITE : CONFIG.COLORS.BLACK;

    this.scene.background = new THREE.Color(bg);

    this.#setMaterialColor('fighter', color);
    this.#setMaterialColor('fighterBottom', color);
    this.#setMaterialColor('bullet', color);

    console.info(`Mode switched to ${this.state.isDark ? 'dark' : 'light'}`);
  }

  #setMaterialColor(name, color) {
    this.materials[name]?.color.setHex(color);
  }

  animate() {
    if (!this.isAnimating) return;

    requestAnimationFrame(() => this.animate());

    // Update controls if enabled
    this.controls?.update();

    // Update bottom mesh opacity based on camera angle
    this.fighterWireframe.updateBottomOpacity(this.camera);

    // Render scene
    this.renderer.render(this.scene, this.camera);
  }

  generateMetadata() {
    const accuracy = this.state.shots > 0 ? this.state.hits / this.state.shots : 0;
    const survived = this.state.damage <= CONFIG.DAMAGE.THRESHOLD;
    const damagePerHit = this.state.hits ? Math.round(this.state.damage / this.state.hits) : 0;

    // Determine luck based on survival and accuracy
    let lucky;
    const {
      CLOSE_CALL_BULLETS,
      LOW_ACCURACY,
      HIGH_ACCURACY,
      LOW_DAMAGE_PER_HIT,
      LOW_HIT_NUMBER,
    } = CONFIG.METADATA.LUCK_THRESHOLDS;

    const closeCallDiff = damagePerHit * CLOSE_CALL_BULLETS;

    if (!survived && this.state.criticalHits && this.state.hits < LOW_HIT_NUMBER) {
      lucky = false;
      console.info('Shot down with critical hit');
    } else if (
      survived &&
      damagePerHit <= LOW_DAMAGE_PER_HIT &&
      this.state.hits > LOW_HIT_NUMBER
    ) {
      lucky = true;
      console.info('Survived with low per hit damage');
    } else if (survived && CONFIG.DAMAGE.THRESHOLD - this.state.damage < closeCallDiff) {
      lucky = true;
      console.info('Survived with close call');
    } else if (
      !survived &&
      Math.abs(CONFIG.DAMAGE.THRESHOLD - this.state.damage) < closeCallDiff
    ) {
      lucky = false;
      console.info('Shot down with close call');
    } else if (survived && accuracy <= LOW_ACCURACY && this.state.hits > LOW_HIT_NUMBER) {
      lucky = true; // Survived with low accuracy
      console.info('Survived with low accuracy');
    } else if (!survived && accuracy >= HIGH_ACCURACY && this.state.hits < LOW_HIT_NUMBER) {
      lucky = false; // Shot down with high accuracy
      console.info('Shot down with high accuracy');
    }

    return {
      Shots: this.state.shots,
      Accuracy: Math.round(accuracy * 100),
      Hits: this.state.hits,
      'Critical Hits': this.state.criticalHits,
      'Total Damage': this.state.damage,
      'Damage per Hit': damagePerHit,
      Survived: survived ? 'Yes' : 'No',
      Luck: lucky === undefined ? undefined : lucky ? 'Lucky' : 'Unlucky',
    };
  }

  // Method to regenerate with new parameters
  regenerate(shots = null) {
    // Clear existing scene
    this.scene.clear();
    
    // Reset state
    if (shots !== null) {
      this.state.shots = shots;
    }
    this.state.damage = 0;
    this.state.hits = 0;
    this.state.criticalHits = 0;

    // Recreate objects
    this.#initObjects();
    this.generate();
  }

  /**
   * Comprehensive cleanup of all WebGL resources and references
   */
  dispose() {
    console.info('Disposing artifact resources...');
    
    // Stop animation loop
    this.isAnimating = false;

    // Dispose of controls
    if (this.controls) {
      this.controls.dispose();
      this.controls = null;
    }

    // Dispose of all materials
    Object.values(this.materials).forEach(material => {
      if (material && material.dispose) {
        material.dispose();
      }
    });

    // Clear scene and dispose of all objects
    if (this.scene) {
      this.scene.traverse((object) => {
        if (object.geometry) {
          object.geometry.dispose();
        }
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(material => material.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      this.scene.clear();
    }

    // Dispose of renderer
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }

    // Clear references
    this.bulletGrid = null;
    this.fighterCollision = null;
    this.fighterWireframe = null;
    this.scene = null;
    this.camera = null;

    console.info('Artifact disposed successfully');
  }
}
