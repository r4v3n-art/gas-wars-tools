import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { SVGRenderer } from 'three/addons/renderers/SVGRenderer.js';

/**
 * Creates a mirrored group from a Three.js object
 * @param {THREE.Object3D} object - The object to mirror
 * @param {boolean} flipGeometry - Whether to flip the geometry normals
 * @returns {THREE.Group} - The mirrored group
 */
export function createMirroredGroup(object, flipGeometry = false) {
  const group = new THREE.Group();
  group.add(object);

  const mirrored = object.clone();
  
  if (flipGeometry) {
    mirrored.traverse(function(child) {
      if (child.geometry) {
        child.geometry = child.geometry.clone();
        const positions = child.geometry.attributes.position;
        if (positions) {
          const array = positions.array;
          for (let i = 0; i < array.length; i += 3) {
            array[i] = -array[i]; // Flip X coordinate
          }
          positions.needsUpdate = true;
          child.geometry.computeBoundingBox();
          child.geometry.computeBoundingSphere();
        }
      }
    });
  }

  group.add(mirrored);
  group.position.set(0, 0, 0);
  group.updateMatrixWorld();
  
  return group;
}

/**
 * Unique random selector utility for selecting items without replacement
 */
export class UniqueRandomSelector {
  constructor(randomIntFunction = null) {
    this.randomInt = randomIntFunction || ((min, max) => Math.floor(Math.random() * (max - min + 1)) + min);
  }

  select(array, count) {
    const length = array.length;
    if (count >= length) return [...array];
    if (count <= 0) return [];

    const result = [];
    const swapMap = {};

    for (let i = 0; i < count; i++) {
      const remaining = length - i;
      const randomIndex = this.randomInt(0, remaining - 1);
      
      let selectedIndex;
      if (swapMap[randomIndex] === undefined) {
        selectedIndex = randomIndex;
      } else {
        selectedIndex = swapMap[randomIndex];
      }

      const lastIndex = remaining - 1;
      if (swapMap[lastIndex] === undefined) {
        swapMap[randomIndex] = lastIndex;
      } else {
        swapMap[randomIndex] = swapMap[lastIndex];
      }

      result.push(array[selectedIndex]);
    }

    return result;
  }

  selectIndices(length, count) {
    const indices = Array.from({ length }, (_, i) => i);
    return this.select(indices, count);
  }
}

/**
 * Command tracker for keyboard commands
 */
export class CommandTracker {
  constructor() {
    this.typedCommand = '';
    this.maxLength = 20;
    this.commands = new Map();
    
    document.addEventListener('keydown', (event) => this.handleKeydown(event));
  }

  register(command, callback) {
    this.commands.set(command, callback);
  }

  handleKeydown(event) {
    if (event.key.length === 1) {
      this.typedCommand += event.key;
      if (this.typedCommand.length > this.maxLength) {
        this.typedCommand = this.typedCommand.slice(-this.maxLength);
      }
    }

    if (event.key === 'Enter') {
      this.processCommand();
      this.typedCommand = '';
    }
  }

  processCommand() {
    for (const [command, callback] of this.commands) {
      if (this.typedCommand.endsWith(command)) {
        callback();
        break;
      }
    }
  }
}

/**
 * Generate a random hash for testing purposes
 * @returns {string} A random 64-character hex hash
 */
export function generateRandomHash() {
  const chars = '0123456789abcdef';
  let hash = '0x';
  for (let i = 0; i < 64; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return hash;
}

/**
 * Extract SVG data from Three.js scene with separate groups for plotting
 * @param {THREE.Scene} scene - The Three.js scene
 * @param {THREE.Camera} camera - The camera
 * @param {number} width - SVG width
 * @param {number} height - SVG height
 * @param {Object} materials - Reference to artifact materials for type detection
 * @returns {string} SVG string with organized groups for different pen colors
 */
export function extractSVGFromScene(scene, camera, width = 800, height = 1000, materials = null) {
  try {
    // Check if aircraft survived (wireframe is visible)
    let aircraftSurvived = false;
    scene.traverse((object) => {
      if (object.isLine2 || object instanceof Line2) {
        let parent = object.parent;
        while (parent) {
          if (parent.name && parent.name.toLowerCase().includes('fighter') && parent.visible) {
            aircraftSurvived = true;
            break;
          }
          parent = parent.parent;
        }
      }
    });
    
    console.log('Aircraft survived:', aircraftSurvived);
    
    // Use custom extraction for organized pen groups (better for plotting)
    // Continue with manual extraction below...
    
    // Use the actual camera from the scene to match the exact view
    const svgCamera = camera.clone();
    svgCamera.updateMatrixWorld(true);
    svgCamera.updateProjectionMatrix();
  
  // Use the exact canvas dimensions passed in
  const svgWidth = width;
  const svgHeight = height;
  
  console.log(`SVG dimensions (matching canvas): ${svgWidth}x${svgHeight}`);
  console.log('SVG Camera:', {
    position: `(${svgCamera.position.x.toFixed(2)}, ${svgCamera.position.y.toFixed(2)}, ${svgCamera.position.z.toFixed(2)})`,
    rotation: `(${svgCamera.rotation.x.toFixed(2)}, ${svgCamera.rotation.y.toFixed(2)}, ${svgCamera.rotation.z.toFixed(2)})`,
    fov: svgCamera.fov,
    aspect: svgCamera.aspect
  });
  
  // Separate arrays for different element types (for different plotting pens)
  const groups = {
    planeMesh: [],        // Black lines - fighter aircraft wireframe
    blackX: [],           // Black X marks - normal bullet holes
    redX: [],             // Red X marks - critical hits
    bulletDots: []        // Bullet impact dots
  };

  const tempMatrix = new THREE.Matrix4();
  const tempVector = new THREE.Vector3();

  // Helper function to project 3D point to 2D screen coordinates
  function projectPoint(point, camera, width, height) {
    const projected = point.clone();
    
    // Use the SVG camera for consistent projection
    projected.project(svgCamera);
    
    // Project to screen coordinates using canvas dimensions
    const x = (projected.x + 1) * svgWidth / 2;
    const y = (-projected.y + 1) * svgHeight / 2;
    
    return { x, y };
  }

  // Helper function to determine element type based on object properties
  function getElementType(object) {
    const material = object.material;
    if (!material) {
      console.warn('Object has no material:', object);
      return 'planeMesh'; // Default to planeMesh for objects without materials
    }
    const color = material.color ? material.color.getHexString() : '000000';
    
    // Check material type first - this is the most reliable method
    if (material === materials?.bulletCritical || color === 'ff0000') {
      // Critical hit material (red X marks and critical bullet dots)
      if (object.geometry && object.geometry.type === 'SphereGeometry') {
        return 'bulletDots'; // Critical bullet dots are still dots, just red
      }
      return 'redX'; // Critical hit X marks
    }
    
    if (material === materials?.bullet || 
        (material.type === 'MeshBasicMaterial' && color === '000000')) {
      // Normal bullet material (black)
      if (object.geometry && object.geometry.type === 'SphereGeometry') {
        return 'bulletDots'; // Normal bullet dots
      }
      // Cylinder geometry in bullet context = X marks
      if (object.geometry && object.geometry.type === 'CylinderGeometry') {
        return 'blackX'; // Normal bullet X marks
      }
    }
    
    // Check for Line2 materials (fighter wireframe)
    if (material.type === 'LineMaterial' || object.isLine2 || object.type === 'Line2') {
      console.log('Identified as planeMesh - LineMaterial or Line2 object');
      return 'planeMesh'; // Fighter aircraft wireframe
    }
    
    // Also check if this is a fighter material
    if (material === materials?.fighter || material === materials?.fighterBottom) {
      console.log('Identified as planeMesh - fighter material match');
      return 'planeMesh';
    }
    
    // Check if it's part of a bullet group by examining parent hierarchy
    if (object.parent && object.parent.type === 'Group') {
      // If parent is a bullet group, determine type by material color
      if (color === 'ff0000') {
        return object.geometry?.type === 'SphereGeometry' ? 'bulletDots' : 'redX';
      } else if (color === '000000') {
        return object.geometry?.type === 'SphereGeometry' ? 'bulletDots' : 'blackX';
      }
    }
    
    // Default to plane mesh (fighter wireframe) for any unidentified lines
    return 'planeMesh';
  }

  // Debug: Count all object types in scene
  let objectTypeCounts = {};
  scene.traverse((object) => {
    const typeName = object.type || 'unknown';
    objectTypeCounts[typeName] = (objectTypeCounts[typeName] || 0) + 1;
  });
  console.log('Scene object types:', objectTypeCounts);
  
  // Skip Line2 objects (wireframe) - will be printed separately
  let line2Count = 0;
  scene.traverse((object) => {
    try {
      // Skip wireframe processing for plotting-only SVG
      if (object.isLine2 || object instanceof Line2 || object.type === 'Line2') {
        line2Count++; // Count but don't process
        return; // Skip wireframe processing
      }
      
      // Check if this is a plane mesh and if its parent mesh is visible (not shot down)
      const elementType = getElementType(object);
      
      // Debug Line2 detection (minimal output)
      // if (line2Count <= 5) {
      //   console.log(`Found Line2 object #${line2Count}: ${elementType}`);
      // }
      
      if (elementType === 'planeMesh') {
        // Check visibility of parent hierarchy (fighter wireframe mesh)
        let parent = object.parent;
        let isVisible = true;
        while (parent) {
          if (parent.visible === false) {
            console.log('Skipping invisible plane mesh (shot down)');
            isVisible = false;
            break;
          }
          parent = parent.parent;
        }
        if (!isVisible) return;
        
      }
      
      // For Line2 geometries, use instanceStart and instanceEnd attributes
      
      // Line2 geometries use instanceStart and instanceEnd attributes, not position
      const startAttr = geometry.attributes.instanceStart;
      const endAttr = geometry.attributes.instanceEnd;
      
        // Debug the geometry attributes for planeMesh (reduced verbosity)
        // if (elementType === 'planeMesh' && line2Count <= 3) {
        //   console.log(`Line2 #${line2Count} geometry debug:`, {
        //     hasInstanceStart: !!startAttr,
        //     hasInstanceEnd: !!endAttr,
        //     instanceStartLength: startAttr ? startAttr.array.length : 0,
        //   });
        // }
      
      if (!startAttr || !endAttr) {
        console.log('Line2 missing instance attributes, checking for position fallback');
        // Fallback to position attribute if available (shouldn't happen with Line2)
        if (!geometry.attributes.position) {
          console.log('No position attribute either, skipping this Line2');
          return;
        }
      }

      const color = `#${material.color.getHexString()}`;
      const lineWidth = material.linewidth || 1;

      // Process Line2 geometry using instance attributes
      if (startAttr && endAttr) {
        const startPositions = startAttr.array;
        const endPositions = endAttr.array;
        
        // Debug: Show how many line segments this Line2 object has (disabled for cleaner output)
        // if (elementType === 'planeMesh' && line2Count <= 3) {
        //   console.log(`Line2 #${line2Count} has ${startPositions.length / 3} line segments`);
        // }
        
        // Process each line segment
        for (let i = 0; i < startPositions.length; i += 3) {
          if (i + 2 >= startPositions.length) break;
          
          // Skip NaN values (holes in the mesh)
          if (isNaN(startPositions[i]) || isNaN(endPositions[i])) {
            continue;
          }

          const start = new THREE.Vector3(
            startPositions[i],
            startPositions[i + 1],
            startPositions[i + 2]
          );
          
          const end = new THREE.Vector3(
            endPositions[i],
            endPositions[i + 1],
            endPositions[i + 2]
          );
          
          // Store first few 3D coordinates for debugging
          const totalPlaneMeshLines = groups.planeMesh ? groups.planeMesh.length : 0;
          if (elementType === 'planeMesh' && totalPlaneMeshLines < 3) {
            console.log(`3D coords BEFORE transform - Line ${totalPlaneMeshLines + 1}:`, {
              start: `(${start.x.toFixed(4)}, ${start.y.toFixed(4)}, ${start.z.toFixed(4)})`,
              end: `(${end.x.toFixed(4)}, ${end.y.toFixed(4)}, ${end.z.toFixed(4)})`,
              distance3D: start.distanceTo(end).toFixed(6)
            });
          }

          // Transform points to world space FIRST
          start.applyMatrix4(object.matrixWorld);
          end.applyMatrix4(object.matrixWorld);
          
          // Debug after world transformation
          const totalPlaneMeshLines2 = groups.planeMesh ? groups.planeMesh.length : 0;
          if (elementType === 'planeMesh' && totalPlaneMeshLines2 < 3) {
            console.log(`  AFTER world transform - Line ${totalPlaneMeshLines2 + 1}:`, {
              start: `(${start.x.toFixed(4)}, ${start.y.toFixed(4)}, ${start.z.toFixed(4)})`,
              end: `(${end.x.toFixed(4)}, ${end.y.toFixed(4)}, ${end.z.toFixed(4)})`,
              distance3D: start.distanceTo(end).toFixed(6)
            });
          }

          // Project to screen coordinates
          const startScreen = projectPoint(start, camera, width, height);
          const endScreen = projectPoint(end, camera, width, height);
          
          // Debug first few lines to check projection (disabled for cleaner output)
          // const totalPlaneMeshLines3 = groups.planeMesh ? groups.planeMesh.length : 0;
          // if (elementType === 'planeMesh' && totalPlaneMeshLines3 < 3) {
          //   console.log(`Line2 Line ${groups[elementType].length + 1}:`);
          //   console.log(`  3D Start: (${start.x.toFixed(2)}, ${start.y.toFixed(2)}, ${start.z.toFixed(2)})`);
          //   console.log(`  3D End: (${end.x.toFixed(2)}, ${end.y.toFixed(2)}, ${end.z.toFixed(2)})`);
          //   console.log(`  2D Start: (${startScreen.x.toFixed(2)}, ${startScreen.y.toFixed(2)})`);
          //   console.log(`  2D End: (${endScreen.x.toFixed(2)}, ${endScreen.y.toFixed(2)})`);
          //   console.log(`  2D Distance: ${Math.sqrt(Math.pow(endScreen.x - startScreen.x, 2) + Math.pow(endScreen.y - startScreen.y, 2)).toFixed(2)}`);
          // }

          // Create SVG line element with explicit colors
          let strokeColor = color;
          let strokeWidth = lineWidth;
          
          // Ensure proper colors based on element type
          if (elementType === 'redX') {
            strokeColor = '#ff0000';
            strokeWidth = Math.max(strokeWidth, 2);
          } else if (elementType === 'blackX' || elementType === 'planeMesh') {
            strokeColor = '#000000';
            strokeWidth = Math.max(strokeWidth, 1);
          }
          
          // Line coordinates are now processed correctly
          
          const lineElement = `<line x1="${startScreen.x.toFixed(2)}" y1="${startScreen.y.toFixed(2)}" x2="${endScreen.x.toFixed(2)}" y2="${endScreen.y.toFixed(2)}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;
          groups[elementType].push(lineElement);
        }
      } else if (geometry.attributes.position) {
        // Fallback for non-Line2 lines with position attribute
        const positions = geometry.attributes.position.array;
        
        // Process Line2 geometry - positions array contains pairs of points (6 values per line)
        for (let i = 0; i < positions.length; i += 6) {
          // Ensure we have a complete line (6 values: x1,y1,z1,x2,y2,z2)
          if (i + 5 >= positions.length) break;
          
          // Skip NaN values (holes in the mesh)
          if (isNaN(positions[i]) || isNaN(positions[i + 3])) {
            continue;
          }

          const start = new THREE.Vector3(
            positions[i],
            positions[i + 1],
            positions[i + 2]
          );
          
          const end = new THREE.Vector3(
            positions[i + 3],
            positions[i + 4],
            positions[i + 5]
          );
          
          // Transform points to world space
          start.applyMatrix4(object.matrixWorld);
          end.applyMatrix4(object.matrixWorld);
          
          // Project to screen coordinates
          const startScreen = projectPoint(start, camera, width, height);
          const endScreen = projectPoint(end, camera, width, height);
          
          // Create SVG line element with explicit colors
          let strokeColor = color;
          let strokeWidth = lineWidth;
          
          // Ensure proper colors based on element type
          if (elementType === 'redX') {
            strokeColor = '#ff0000';
            strokeWidth = Math.max(strokeWidth, 2);
          } else if (elementType === 'blackX' || elementType === 'planeMesh') {
            strokeColor = '#000000';
            strokeWidth = Math.max(strokeWidth, 1);
          }
          
          const lineElement = `<line x1="${startScreen.x.toFixed(2)}" y1="${startScreen.y.toFixed(2)}" x2="${endScreen.x.toFixed(2)}" y2="${endScreen.y.toFixed(2)}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />`;
          groups[elementType].push(lineElement);
          
          // Debug first few planeMesh lines being added
          if (elementType === 'planeMesh' && groups[elementType].length <= 3) {
            console.log(`Added planeMesh line ${groups[elementType].length}:`, lineElement);
          }
        }
      }
    } catch (error) {
      console.error(`Error processing Line2 object #${line2Count}:`, error, object);
    }

    // Process regular mesh objects (bullets and crosses)
    if (object.isMesh && object.geometry && object.material) {
      const geometry = object.geometry;
      const material = object.material;
      const color = `#${material.color.getHexString()}`;
      const elementType = getElementType(object);
      
      // Debug: Log geometry types found (disabled for cleaner output)
      // if (geometry.type === 'CylinderGeometry' || geometry.type === 'SphereGeometry') {
      //   console.log(`Found ${geometry.type} mesh: ${elementType}, color: ${color}`);
      // }

      if (geometry.type === 'SphereGeometry') {
        // Check if this sphere is part of a bullet that has been hit (has cylinders/X marks)
        // If the parent group has cylinders, skip the spheres (the X is enough)
        // If no cylinders, show the spheres (these are missed shots)
        let hasCylinders = false;
        if (object.parent && object.parent.type === 'Group') {
          object.parent.traverse((child) => {
            if (child.geometry && child.geometry.type === 'CylinderGeometry') {
              hasCylinders = true;
            }
          });
        }
        
        // Skip spheres if there are cylinders (hit shots show as X only)
        if (hasCylinders) {
          return;
        }
        
        // Get world position
        const worldPosition = new THREE.Vector3();
        object.getWorldPosition(worldPosition);
        
        // Project to screen coordinates
        const screenPos = projectPoint(worldPosition, camera, width, height);
        // Scale radius appropriately - smaller for missed shots
        const radius = geometry.parameters.radius * object.scale.x * 10; // Increased to 10 for full resolution canvas

        // Ensure proper colors for bullet dots (missed shots)
        let fillColor = color;
        if (elementType === 'bulletDots') {
          fillColor = color === '#ff0000' ? '#ff0000' : '#000000';
        }
        
        // Debug first few bullet dots (disabled for cleaner output)
        // if (elementType === 'bulletDots' && groups[elementType].length < 3) {
        //   console.log(`Missed Shot Dot ${groups[elementType].length + 1}:`);
        //   console.log(`  3D Position: (${worldPosition.x.toFixed(2)}, ${worldPosition.y.toFixed(2)}, ${worldPosition.z.toFixed(2)})`);
        //   console.log(`  2D Position: (${screenPos.x.toFixed(2)}, ${screenPos.y.toFixed(2)})`);
        //   console.log(`  Radius: ${radius.toFixed(2)}`);
        // }
        
        const circleElement = `<circle cx="${screenPos.x.toFixed(2)}" cy="${screenPos.y.toFixed(2)}" r="${radius.toFixed(2)}" fill="${fillColor}" stroke="${fillColor}" stroke-width="1" />`;
        groups[elementType].push(circleElement);
      }
      
      else if (geometry.type === 'CylinderGeometry') {
        // Handle X marks (bullet hole crosses) - these are cylinders
        const worldPosition = new THREE.Vector3();
        object.getWorldPosition(worldPosition);
        
        // Project to screen coordinates
        const screenPos = projectPoint(worldPosition, camera, width, height);
        
        // Get cylinder dimensions and scale appropriately for SVG
        const radius = geometry.parameters.radiusTop * object.scale.x;
        const cylinderHeight = geometry.parameters.height * object.scale.y;
        
        // Scale X mark size to be visible in SVG (adjust multiplier as needed)
        const baseSize = Math.max(radius, cylinderHeight);
        const halfSize = baseSize * 30; // Increased to 30 for full resolution canvas
        
        // Determine if this is a critical hit (red) or normal hit (black)
        let strokeColor = '#000000';
        if (elementType === 'redX') {
          strokeColor = '#ff0000';
        }
        
        // Debug first few X marks
        if ((elementType === 'blackX' || elementType === 'redX') && groups[elementType].length < 3) {
          console.log(`X Mark ${groups[elementType].length + 1} (${elementType}):`);
          console.log(`  3D Position: (${worldPosition.x.toFixed(2)}, ${worldPosition.y.toFixed(2)}, ${worldPosition.z.toFixed(2)})`);
          console.log(`  2D Position: (${screenPos.x.toFixed(2)}, ${screenPos.y.toFixed(2)})`);
          console.log(`  Cylinder radius: ${radius.toFixed(3)}, height: ${cylinderHeight.toFixed(3)}`);
          console.log(`  Base size: ${baseSize.toFixed(3)}, half size: ${halfSize.toFixed(2)} (scaled by 15x)`);
          console.log(`  Rotation Z: ${(object.rotation.z * 180 / Math.PI).toFixed(1)}°`);
        }
        
        // Get the object's rotation to create properly oriented X marks
        const rotation = object.rotation.z; // Z-axis rotation for the cross orientation
        
        // Create rotated X mark using two diagonal lines
        // Calculate rotated endpoints for the first diagonal (top-left to bottom-right)
        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);
        
        // First diagonal: from top-left to bottom-right
        const x1_1 = screenPos.x + (-halfSize * cos - (-halfSize) * sin);
        const y1_1 = screenPos.y + (-halfSize * sin + (-halfSize) * cos);
        const x2_1 = screenPos.x + (halfSize * cos - halfSize * sin);
        const y2_1 = screenPos.y + (halfSize * sin + halfSize * cos);
        
        // Second diagonal: from top-right to bottom-left  
        const x1_2 = screenPos.x + (halfSize * cos - (-halfSize) * sin);
        const y1_2 = screenPos.y + (halfSize * sin + (-halfSize) * cos);
        const x2_2 = screenPos.x + (-halfSize * cos - halfSize * sin);
        const y2_2 = screenPos.y + (-halfSize * sin + halfSize * cos);
        
        const line1 = `<line x1="${x1_1.toFixed(2)}" y1="${y1_1.toFixed(2)}" x2="${x2_1.toFixed(2)}" y2="${y2_1.toFixed(2)}" stroke="${strokeColor}" stroke-width="3" />`;
        const line2 = `<line x1="${x1_2.toFixed(2)}" y1="${y1_2.toFixed(2)}" x2="${x2_2.toFixed(2)}" y2="${y2_2.toFixed(2)}" stroke="${strokeColor}" stroke-width="3" />`;
        
        groups[elementType].push(line1);
        groups[elementType].push(line2);
      }
      
      // Handle other mesh types that might represent crosses or damage
      else if (geometry.type === 'BoxGeometry' || geometry.type === 'PlaneGeometry') {
        // These might be cross elements - extract their geometry as paths
        if (geometry.attributes.position) {
          const positions = geometry.attributes.position.array;
          const worldMatrix = object.matrixWorld;
          
          // Convert geometry to screen coordinates and create path
          const points = [];
          for (let i = 0; i < positions.length; i += 3) {
            const point = new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2]);
            point.applyMatrix4(worldMatrix);
            const screenPos = projectPoint(point, camera, width, height);
            points.push(`${screenPos.x.toFixed(2)},${screenPos.y.toFixed(2)}`);
          }
          
          if (points.length > 0) {
            // Ensure proper colors for polygon elements
            let fillColor = color;
            let strokeColor = color;
            
            if (elementType === 'redX') {
              fillColor = '#ff0000';
              strokeColor = '#ff0000';
            } else if (elementType === 'blackX') {
              fillColor = '#000000';
              strokeColor = '#000000';
            }
            
            const pathElement = `<polygon points="${points.join(' ')}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="1" />`;
            groups[elementType].push(pathElement);
          }
        }
      }
    }
  });

  // Also process regular Line objects (not just Line2)
  let lineCount = 0;
  scene.traverse((object) => {
    if (object.isLine && !object.isLine2) {
      lineCount++;
      
      const geometry = object.geometry;
      const material = object.material;
      
      if (!geometry.attributes.position) {
        return;
      }

      const positions = geometry.attributes.position.array;
      const color = `#${material.color.getHexString()}`;
      const elementType = getElementType(object);

      // Process line segments (every 6 values = 2 points = 1 line)
      for (let i = 0; i < positions.length - 3; i += 6) {
        const start = new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2]);
        const end = new THREE.Vector3(positions[i + 3], positions[i + 4], positions[i + 5]);

        // Transform points
        start.applyMatrix4(object.matrixWorld);
        end.applyMatrix4(object.matrixWorld);

        // Project to screen coordinates
        const startScreen = projectPoint(start, camera, width, height);
        const endScreen = projectPoint(end, camera, width, height);

        // Create SVG line element
        let strokeColor = color;
        if (elementType === 'redX') {
          strokeColor = '#ff0000';
        } else if (elementType === 'blackX' || elementType === 'planeMesh') {
          strokeColor = '#000000';
        }
        
        const lineElement = `<line x1="${startScreen.x.toFixed(2)}" y1="${startScreen.y.toFixed(2)}" x2="${endScreen.x.toFixed(2)}" y2="${endScreen.y.toFixed(2)}" stroke="${strokeColor}" stroke-width="1" />`;
        groups[elementType].push(lineElement);
      }
    }
  });

  console.log('SVG Extraction Summary:');
  console.log('- Line2 objects found:', line2Count);
  console.log('- Line objects found:', lineCount);
  console.log('- planeMesh elements:', groups.planeMesh.length);
  console.log('- blackX elements:', groups.blackX.length);
  console.log('- redX elements:', groups.redX.length);
  console.log('- bulletDots elements:', groups.bulletDots.length);
  
  // Wireframe analysis (simplified)
  if (groups.planeMesh.length > 0) {
    console.log(`✅ Wireframe: ${groups.planeMesh.length} line elements generated`);
  } else {
    console.log('❌ Wireframe: No line elements generated');
  }
  
  // Debug: Check bullet dots
  if (groups.bulletDots.length > 0) {
    const firstDot = groups.bulletDots[0];
    console.log('First bullet dot:', firstDot);
  }

  // Create SVG document with same dimensions as canvas
  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" xmlns="http://www.w3.org/2000/svg" style="background-color: white;">
  <defs>
    <style>
      .plane-mesh { stroke: #000000; stroke-width: 1; fill: none; }
      .black-crosses { stroke: #000000; stroke-width: 2; fill: #000000; }
      .red-crosses { stroke: #ff0000; stroke-width: 2; fill: #ff0000; }
      .bullet-dots { stroke-width: 0.5; }
      .bullet-black { fill: #000000; stroke: #000000; }
      .bullet-red { fill: #ff0000; stroke: #ff0000; }
    </style>
  </defs>
  
  <!-- Fighter Aircraft Wireframe - SKIPPED (print separately) -->
  <!-- <g id="plane-mesh" class="plane-mesh"></g> -->
  
  <!-- Normal Bullet Holes (Black X marks) - Use black pen -->
  <g id="black-crosses" class="black-crosses">
    ${groups.blackX.join('\n    ')}
  </g>
  
  <!-- Critical Hits (Red X marks) - Use red pen -->
  <g id="red-crosses" class="red-crosses">
    ${groups.redX.join('\n    ')}
  </g>
  
  <!-- Bullet Impact Dots - Use appropriate colors -->
  <g id="bullet-dots" class="bullet-dots">
    ${groups.bulletDots.join('\n    ')}
  </g>
</svg>`;

    return svgContent;
  } catch (error) {
    console.error('Error in extractSVGFromScene:', error);
    throw error; // Re-throw to be caught by the caller
  }
}

/**
 * Render wireframe-only to a virtual canvas for regular printing
 * @param {THREE.Scene} scene - The Three.js scene
 * @param {THREE.Camera} camera - The camera
 * @param {number} width - Canvas width (e.g., 612 for letter size)
 * @param {number} height - Canvas height (e.g., 792 for letter size)
 * @returns {HTMLCanvasElement} Canvas element ready for printing
 */
export function checkAircraftSurvived(scene) {
  let wireframeFound = false;
  scene.traverse((object) => {
    if ((object.isLine2 || object instanceof Line2 || object.type === 'Line2') && object.visible) {
      let parent = object.parent;
      while (parent) {
        if (parent.name && parent.name.toLowerCase().includes('fighter') && parent.visible) {
          wireframeFound = true;
          break;
        }
        parent = parent.parent;
      }
    }
  });
  console.log(`Aircraft survival check: ${wireframeFound ? 'SURVIVED' : 'SHOT DOWN'}`);
  return wireframeFound;
}

/**
 * Render wireframe-only to canvas for regular printing
 * CRITICAL: This function MUST use identical coordinate system as extractMarkingsForPlot
 * @param {THREE.Scene} scene - The Three.js scene
 * @param {THREE.Camera} camera - The camera
 * @param {number} width - Canvas width (default letter size: 612px = 8.5")
 * @param {number} height - Canvas height (default letter size: 792px = 11")
 * @returns {HTMLCanvasElement} Canvas element ready for printing
 */
export function renderWireframeForPrint(scene, camera, width = 612, height = 792) {
  console.log(`Rendering wireframe-only canvas for printing: ${width}x${height} (MUST match plotting dimensions)`);
  
  // Create virtual canvas and renderer
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  
  const renderer = new THREE.WebGLRenderer({ 
    canvas: canvas,
    antialias: true,
    preserveDrawingBuffer: true
  });
  renderer.setSize(width, height);
  renderer.setClearColor(0xffffff, 1); // White background
  
  // Create a scene with only wireframe objects
  const wireframeScene = new THREE.Scene();
  wireframeScene.background = new THREE.Color(0xffffff);
  
  // Copy only wireframe objects to the print scene
  let wireframeCount = 0;
  scene.traverse((object) => {
    if (object.isLine2 || object instanceof Line2 || object.type === 'Line2') {
      // Clone the wireframe object
      const clone = object.clone();
      wireframeScene.add(clone);
      wireframeCount++;
    }
  });
  
  console.log(`Found ${wireframeCount} wireframe objects for printing`);
  
  // Use identical camera setup as plotting for perfect alignment
  const printCamera = camera.clone();
  printCamera.aspect = width / height;
  printCamera.updateMatrixWorld(true);
  printCamera.updateProjectionMatrix();
  
  // Debug: Log camera details for alignment verification
  console.log('Print camera details:', {
    position: `(${printCamera.position.x.toFixed(2)}, ${printCamera.position.y.toFixed(2)}, ${printCamera.position.z.toFixed(2)})`,
    aspect: printCamera.aspect.toFixed(3),
    fov: printCamera.fov,
    dimensions: `${width}x${height}`
  });
  
  // Render wireframe to canvas
  renderer.render(wireframeScene, printCamera);
  
  console.log('Wireframe canvas rendered for printing - ready for standard printer');
  return canvas;
}

/**
 * Extract markings-only SVG for plotting (no wireframe)
 * CRITICAL: This function MUST use identical coordinate system as renderWireframeForPrint
 * @param {THREE.Scene} scene - The Three.js scene
 * @param {THREE.Camera} camera - The camera
 * @param {number} width - SVG width (default letter size: 612px = 8.5")
 * @param {number} height - SVG height (default letter size: 792px = 11")
 * @param {Object} materials - Reference to artifact materials
 * @returns {string} SVG string with only markings for plotting
 */
export function extractMarkingsForPlot(scene, camera, width = 612, height = 792, materials = null) {
  console.log(`Extracting markings-only SVG for plotting: ${width}x${height} (MUST match printing dimensions)`);
  
  // Use identical coordinate system as printing for perfect alignment
  const svgCamera = camera.clone();
  svgCamera.aspect = width / height;
  svgCamera.updateMatrixWorld(true);
  svgCamera.updateProjectionMatrix();
  
  // Debug: Log camera details for alignment verification (must match print camera)
  console.log('Plot camera details:', {
    position: `(${svgCamera.position.x.toFixed(2)}, ${svgCamera.position.y.toFixed(2)}, ${svgCamera.position.z.toFixed(2)})`,
    aspect: svgCamera.aspect.toFixed(3),
    fov: svgCamera.fov,
    dimensions: `${width}x${height}`
  });
  
  // Initialize groups for different pen colors
  const groups = {
    blackX: [],
    redX: [],
    bulletDots: []
  };
  
  // Helper function for coordinate projection
  function projectPoint(point, camera, width, height) {
    const projected = point.clone();
    projected.project(camera);
    
    const x = (projected.x + 1) * width / 2;
    const y = (-projected.y + 1) * height / 2;
    
    return { x, y };
  }
  
  // Helper function to determine element type
  function getElementType(object) {
    const material = object.material;
    if (!material) return 'bulletDots';
    
    const color = material.color ? material.color.getHexString() : '000000';
    
    // Check for bullet materials
    if (material === materials?.bulletHit || color === 'ff0000') {
      return 'redX'; // Critical hits
    }
    if (material === materials?.bullet || color === '000000') {
      return 'blackX'; // Normal hits
    }
    
    return 'bulletDots'; // Default for missed shots
  }
  
  // Process only mesh objects (bullets and crosses) - skip wireframe
  scene.traverse((object) => {
    if (object.isMesh && object.geometry && object.visible) {
      const geometry = object.geometry;
      const elementType = getElementType(object);
      
      if (geometry.type === 'SphereGeometry') {
        // Handle bullet dots (missed shots)
        let hasCylinders = false;
        if (object.parent && object.parent.type === 'Group') {
          object.parent.traverse((child) => {
            if (child.geometry && child.geometry.type === 'CylinderGeometry') {
              hasCylinders = true;
            }
          });
        }
        
        if (!hasCylinders) { // Only show dots for missed shots
          const worldPosition = new THREE.Vector3();
          object.getWorldPosition(worldPosition);
          const screenPos = projectPoint(worldPosition, svgCamera, width, height);
          const radius = geometry.parameters.radius * object.scale.x * 10;
          
          const fillColor = elementType === 'redX' ? '#ff0000' : '#000000';
          const circleElement = `<circle cx="${screenPos.x.toFixed(2)}" cy="${screenPos.y.toFixed(2)}" r="${radius.toFixed(2)}" fill="${fillColor}" stroke="${fillColor}" stroke-width="1" />`;
          groups.bulletDots.push(circleElement);
        }
      } else if (geometry.type === 'CylinderGeometry') {
        // Handle X marks
        const worldPosition = new THREE.Vector3();
        object.getWorldPosition(worldPosition);
        const screenPos = projectPoint(worldPosition, svgCamera, width, height);
        
        const radius = geometry.parameters.radiusTop || geometry.parameters.radiusBottom || 0.05;
        const cylinderHeight = geometry.parameters.height || 0.1;
        const baseSize = Math.max(radius, cylinderHeight);
        const halfSize = baseSize * 30; // Increased for letter size visibility
        
        const strokeColor = elementType === 'redX' ? '#ff0000' : '#000000';
        
        // Create X mark with two lines
        const x1_1 = screenPos.x - halfSize;
        const y1_1 = screenPos.y - halfSize;
        const x2_1 = screenPos.x + halfSize;
        const y2_1 = screenPos.y + halfSize;
        
        const x1_2 = screenPos.x - halfSize;
        const y1_2 = screenPos.y + halfSize;
        const x2_2 = screenPos.x + halfSize;
        const y2_2 = screenPos.y - halfSize;
        
        const line1 = `<line x1="${x1_1.toFixed(2)}" y1="${y1_1.toFixed(2)}" x2="${x2_1.toFixed(2)}" y2="${y2_1.toFixed(2)}" stroke="${strokeColor}" stroke-width="3" />`;
        const line2 = `<line x1="${x1_2.toFixed(2)}" y1="${y1_2.toFixed(2)}" x2="${x2_2.toFixed(2)}" y2="${y2_2.toFixed(2)}" stroke="${strokeColor}" stroke-width="3" />`;
        
        groups[elementType].push(line1);
        groups[elementType].push(line2);
      }
    }
  });
  
  // Generate SVG content with organized pen groups
  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="background-color: white;">
  <defs>
    <style>
      .black-crosses { stroke: #000000; stroke-width: 3; fill: #000000; }
      .red-crosses { stroke: #ff0000; stroke-width: 3; fill: #ff0000; }
      .bullet-dots { stroke-width: 1; }
      .bullet-black { fill: #000000; stroke: #000000; }
      .bullet-red { fill: #ff0000; stroke: #ff0000; }
    </style>
  </defs>
  
  <!-- Normal Bullet Holes (Black X marks) - Use black pen -->
  <g id="black-crosses" class="black-crosses">
    ${groups.blackX.join('\n    ')}
  </g>
  
  <!-- Critical Hits (Red X marks) - Use red pen -->
  <g id="red-crosses" class="red-crosses">
    ${groups.redX.join('\n    ')}
  </g>
  
  <!-- Missed Shots (Dots) - Use black/red pen -->
  <g id="bullet-dots" class="bullet-dots">
    ${groups.bulletDots.join('\n    ')}
  </g>
</svg>`;

  console.log('Markings-only SVG generated:', {
    blackX: groups.blackX.length,
    redX: groups.redX.length,
    bulletDots: groups.bulletDots.length
  });
  
  return svgContent;
}
