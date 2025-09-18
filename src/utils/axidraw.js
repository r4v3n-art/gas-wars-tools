/**
 * AxiDraw WebUSB Integration
 * Based on AxiDraw Web project and EiBotBoard (EBB) protocol
 * Enables direct browser-to-plotter communication via WebUSB
 */

// EBB (EiBotBoard) USB device identifiers
const EBB_VENDOR_ID = 0x04D8;
const EBB_PRODUCT_ID = 0xFD92;

// AxiDraw physical constants (in steps)
const STEPS_PER_INCH = 2032; // AxiDraw V3 resolution
const STEPS_PER_MM = 80;
const MAX_X_INCHES = 11.81; // AxiDraw V3 travel
const MAX_Y_INCHES = 8.58;

// Plotting parameters
const DEFAULT_SPEED = 1000; // Steps per second
const DEFAULT_ACCEL = 1000; // Steps per second squared
const PEN_UP_POSITION = 60; // Servo position for pen up
const PEN_DOWN_POSITION = 40; // Servo position for pen down
const PEN_UP_DELAY = 400; // ms delay after pen up
const PEN_DOWN_DELAY = 400; // ms delay after pen down

// Pen specifications for different groups
const PEN_SPECS = {
  'plane-mesh': {
    color: 'Black',
    thickness: '0.3mm - 0.5mm',
    description: 'Fine black pen for aircraft wireframe',
    priority: 1
  },
  'bullet-dots': {
    color: 'Black', 
    thickness: '0.5mm - 0.7mm',
    description: 'Medium black pen for bullet impact dots',
    priority: 2
  },
  'black-crosses': {
    color: 'Black',
    thickness: '0.7mm - 1.0mm', 
    description: 'Bold black pen for bullet hole X marks',
    priority: 3
  },
  'red-crosses': {
    color: 'Red',
    thickness: '0.7mm - 1.0mm',
    description: 'Bold red pen for critical hit X marks',
    priority: 4
  }
};

export class AxiDrawPlotter {
  constructor() {
    this.device = null;
    this.isConnected = false;
    this.isPlotting = false;
    this.isPaused = false;
    this.currentPosition = { x: 0, y: 0 };
    this.penIsUp = true;
    
    // Queue for plotting commands
    this.commandQueue = [];
    this.currentCommand = 0;
    
    // Event callbacks
    this.onProgress = null;
    this.onComplete = null;
    this.onError = null;
    this.onStatusChange = null;
    this.onPenChange = null; // New callback for pen change prompts
    
    // Pen change state
    this.waitingForPenChange = false;
    this.currentPenChangeInfo = null;
  }

  /**
   * Check if WebUSB is supported in the current browser
   */
  static isWebUSBSupported() {
    return 'usb' in navigator;
  }

  /**
   * Request access to AxiDraw device and connect
   */
  async connect() {
    if (!AxiDrawPlotter.isWebUSBSupported()) {
      throw new Error('WebUSB is not supported in this browser. Please use Chrome, Edge, or another Chromium-based browser.');
    }

    try {
      // Request device access from user
      this.device = await navigator.usb.requestDevice({
        filters: [{
          vendorId: EBB_VENDOR_ID,
          productId: EBB_PRODUCT_ID
        }]
      });

      // Open the device
      await this.device.open();
      
      // Select configuration (usually configuration 1)
      if (this.device.configuration === null) {
        await this.device.selectConfiguration(1);
      }

      // Claim the interface (usually interface 0)
      await this.device.claimInterface(0);

      this.isConnected = true;
      this.#notifyStatusChange('connected');

      // Initialize the plotter
      await this.#initialize();

      console.log('AxiDraw connected successfully');
      return true;

    } catch (error) {
      console.error('Failed to connect to AxiDraw:', error);
      this.#notifyError('Connection failed: ' + error.message);
      throw error;
    }
  }

  /**
   * Disconnect from the AxiDraw device
   */
  async disconnect() {
    if (this.device && this.isConnected) {
      try {
        // Stop any current plotting
        await this.stop();
        
        // Pen up and move to home
        await this.#penUp();
        await this.#moveToHome();
        
        // Release the interface and close device
        await this.device.releaseInterface(0);
        await this.device.close();
        
        this.device = null;
        this.isConnected = false;
        this.#notifyStatusChange('disconnected');
        
        console.log('AxiDraw disconnected');
      } catch (error) {
        console.error('Error disconnecting AxiDraw:', error);
        this.#notifyError('Disconnection error: ' + error.message);
      }
    }
  }

  /**
   * Initialize the plotter with default settings
   */
  async #initialize() {
    try {
      // Reset the EBB
      await this.#sendCommand('R');
      await this.#delay(100);

      // Enable motors
      await this.#sendCommand('EM,1,1');
      
      // Set pen up position
      await this.#sendCommand(`SC,4,${PEN_UP_POSITION}`);
      await this.#sendCommand(`SC,5,${PEN_DOWN_POSITION}`);
      
      // Set initial pen position (up)
      await this.#penUp();
      
      // Set motor resolution and speed
      await this.#sendCommand(`SC,1,${DEFAULT_SPEED}`);
      await this.#sendCommand(`SC,2,${DEFAULT_ACCEL}`);

      console.log('AxiDraw initialized');
    } catch (error) {
      console.error('Failed to initialize AxiDraw:', error);
      throw error;
    }
  }

  /**
   * Send a command to the EBB and wait for response
   */
  async #sendCommand(command) {
    if (!this.isConnected || !this.device) {
      throw new Error('AxiDraw is not connected');
    }

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(command + '\r');
      
      // Send command via USB control transfer
      await this.device.controlTransferOut({
        requestType: 'class',
        recipient: 'interface',
        request: 0x09, // SET_REPORT
        value: 0x0200,
        index: 0
      }, data);

      // Read response
      const result = await this.device.controlTransferIn({
        requestType: 'class',
        recipient: 'interface',
        request: 0x01, // GET_REPORT
        value: 0x0100,
        index: 0
      }, 64);

      if (result.data) {
        const decoder = new TextDecoder();
        const response = decoder.decode(result.data).trim();
        return response;
      }

      return '';
    } catch (error) {
      console.error('Command failed:', command, error);
      throw error;
    }
  }

  /**
   * Move pen to up position
   */
  async #penUp() {
    if (!this.penIsUp) {
      await this.#sendCommand(`SP,1,${PEN_UP_DELAY}`);
      await this.#delay(PEN_UP_DELAY);
      this.penIsUp = true;
    }
  }

  /**
   * Move pen to down position
   */
  async #penDown() {
    if (this.penIsUp) {
      await this.#sendCommand(`SP,0,${PEN_DOWN_DELAY}`);
      await this.#delay(PEN_DOWN_DELAY);
      this.penIsUp = false;
    }
  }

  /**
   * Move to absolute position (in inches)
   */
  async #moveTo(x, y, penDown = false) {
    // Convert inches to steps
    const xSteps = Math.round(x * STEPS_PER_INCH);
    const ySteps = Math.round(y * STEPS_PER_INCH);
    
    // Calculate relative movement
    const deltaX = xSteps - this.currentPosition.x;
    const deltaY = ySteps - this.currentPosition.y;
    
    if (deltaX === 0 && deltaY === 0) return; // No movement needed

    // Set pen position
    if (penDown && this.penIsUp) {
      await this.#penDown();
    } else if (!penDown && !this.penIsUp) {
      await this.#penUp();
    }

    // Send move command
    await this.#sendCommand(`SM,${DEFAULT_SPEED},${deltaX},${deltaY}`);
    
    // Update current position
    this.currentPosition.x = xSteps;
    this.currentPosition.y = ySteps;
    
    // Wait for movement to complete
    await this.#waitForMovement();
  }

  /**
   * Move to home position (0,0)
   */
  async #moveToHome() {
    await this.#moveTo(0, 0, false);
  }

  /**
   * Wait for movement to complete
   */
  async #waitForMovement() {
    // Query motion status until movement is complete
    let moving = true;
    while (moving) {
      const response = await this.#sendCommand('QM');
      // Response format: "QM,0" when not moving, "QM,1" when moving
      moving = response.includes('1');
      if (moving) {
        await this.#delay(50); // Check every 50ms
      }
    }
  }

  /**
   * Convert SVG path data to plotting commands organized by pen groups
   */
  #parseSVGPath(svgContent) {
    const commands = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgContent, 'image/svg+xml');
    
    // Get SVG dimensions for scaling
    const svg = doc.querySelector('svg');
    const viewBox = svg.getAttribute('viewBox');
    let svgWidth = 800, svgHeight = 1000; // Default values
    
    if (viewBox) {
      const [, , w, h] = viewBox.split(' ').map(Number);
      svgWidth = w;
      svgHeight = h;
    }

    // Calculate scaling to fit AxiDraw bed (with margins)
    const margin = 0.5; // 0.5 inch margin
    const maxPlotWidth = MAX_X_INCHES - 2 * margin;
    const maxPlotHeight = MAX_Y_INCHES - 2 * margin;
    
    const scaleX = maxPlotWidth / svgWidth;
    const scaleY = maxPlotHeight / svgHeight;
    const scale = Math.min(scaleX, scaleY); // Maintain aspect ratio

    // Collect groups and sort by pen priority
    const groups = Array.from(doc.querySelectorAll('g[id]'));
    const groupData = [];

    groups.forEach(group => {
      const groupId = group.id;
      const lines = group.querySelectorAll('line');
      const circles = group.querySelectorAll('circle');
      const polygons = group.querySelectorAll('polygon');
      
      // Skip empty groups
      if (lines.length === 0 && circles.length === 0 && polygons.length === 0) {
        return;
      }

      const penSpec = PEN_SPECS[groupId];
      if (penSpec) {
        groupData.push({
          id: groupId,
          spec: penSpec,
          elements: { lines, circles, polygons }
        });
      }
    });

    // Sort groups by pen priority (fine to bold, black to red)
    groupData.sort((a, b) => a.spec.priority - b.spec.priority);

    // Process each group with pen change prompts
    groupData.forEach((groupInfo, index) => {
      const { id: groupId, spec: penSpec, elements } = groupInfo;
      
      // Add pen change command with detailed specifications
      commands.push({ 
        type: 'pen_change', 
        groupId: groupId,
        penSpec: penSpec,
        isFirst: index === 0,
        groupIndex: index,
        totalGroups: groupData.length
      });
      
      // Process lines in this group
      elements.lines.forEach(line => {
        const x1 = parseFloat(line.getAttribute('x1')) * scale + margin;
        const y1 = parseFloat(line.getAttribute('y1')) * scale + margin;
        const x2 = parseFloat(line.getAttribute('x2')) * scale + margin;
        const y2 = parseFloat(line.getAttribute('y2')) * scale + margin;
        
        commands.push({ type: 'move', x: x1, y: y1, pen: false });
        commands.push({ type: 'move', x: x2, y: y2, pen: true });
      });
      
      // Process circles in this group
      elements.circles.forEach(circle => {
        const cx = parseFloat(circle.getAttribute('cx')) * scale + margin;
        const cy = parseFloat(circle.getAttribute('cy')) * scale + margin;
        const r = parseFloat(circle.getAttribute('r')) * scale;
        
        // Draw circle as small dot (just pen down/up at center)
        commands.push({ type: 'move', x: cx, y: cy, pen: false });
        commands.push({ type: 'dot' });
      });

      // Process polygons in this group
      elements.polygons.forEach(polygon => {
        const points = polygon.getAttribute('points');
        if (points) {
          const coords = points.trim().split(/\s+/).map(point => {
            const [x, y] = point.split(',').map(Number);
            return {
              x: x * scale + margin,
              y: y * scale + margin
            };
          });
          
          if (coords.length > 0) {
            // Move to first point
            commands.push({ type: 'move', x: coords[0].x, y: coords[0].y, pen: false });
            // Draw to each subsequent point
            for (let i = 1; i < coords.length; i++) {
              commands.push({ type: 'move', x: coords[i].x, y: coords[i].y, pen: true });
            }
            // Close the polygon
            if (coords.length > 2) {
              commands.push({ type: 'move', x: coords[0].x, y: coords[0].y, pen: true });
            }
          }
        }
      });
    });

    return commands;
  }

  /**
   * Plot SVG content
   */
  async plotSVG(svgContent) {
    if (!this.isConnected) {
      throw new Error('AxiDraw is not connected');
    }

    if (this.isPlotting) {
      throw new Error('Already plotting');
    }

    try {
      this.isPlotting = true;
      this.isPaused = false;
      this.#notifyStatusChange('plotting');

      // Parse SVG into commands
      this.commandQueue = this.#parseSVGPath(svgContent);
      this.currentCommand = 0;

      console.log(`Starting plot with ${this.commandQueue.length} commands`);

      // Execute commands
      for (let i = 0; i < this.commandQueue.length; i++) {
        if (!this.isPlotting) break; // Stop requested
        
        // Handle pause
        while (this.isPaused && this.isPlotting) {
          await this.#delay(100);
        }

        // Handle pen change waiting
        while (this.waitingForPenChange && this.isPlotting) {
          await this.#delay(100);
        }

        this.currentCommand = i;
        const command = this.commandQueue[i];

        try {
          await this.#executeCommand(command);
          
          // Notify progress
          if (this.onProgress) {
            this.onProgress({
              current: i + 1,
              total: this.commandQueue.length,
              percentage: Math.round(((i + 1) / this.commandQueue.length) * 100)
            });
          }
        } catch (error) {
          console.error('Command execution failed:', command, error);
          this.#notifyError('Plotting error: ' + error.message);
          break;
        }
      }

      // Finish plotting
      await this.#penUp();
      await this.#moveToHome();

      this.isPlotting = false;
      this.#notifyStatusChange('completed');
      
      if (this.onComplete) {
        this.onComplete();
      }

      console.log('Plotting completed');

    } catch (error) {
      this.isPlotting = false;
      this.#notifyStatusChange('error');
      this.#notifyError('Plotting failed: ' + error.message);
      throw error;
    }
  }

  /**
   * Execute a single plotting command
   */
  async #executeCommand(command) {
    switch (command.type) {
      case 'pen_change':
        await this.#handlePenChange(command);
        break;
        
      case 'move':
        await this.#moveTo(command.x, command.y, command.pen);
        break;
        
      case 'dot':
        await this.#penDown();
        await this.#delay(100);
        await this.#penUp();
        break;
        
      default:
        console.warn('Unknown command type:', command.type);
    }
  }

  /**
   * Handle pen change with user prompt
   */
  async #handlePenChange(command) {
    const { groupId, penSpec, isFirst, groupIndex, totalGroups } = command;
    
    // Lift pen and move to a safe position for pen change
    await this.#penUp();
    await this.#moveTo(1, 1, false); // Move to corner for easy access

    // Set up pen change state
    this.waitingForPenChange = true;
    this.currentPenChangeInfo = {
      groupId,
      penSpec,
      isFirst,
      groupIndex,
      totalGroups
    };

    // Notify the UI about pen change requirement
    if (this.onPenChange) {
      this.onPenChange({
        groupId,
        penSpec,
        isFirst,
        groupIndex: groupIndex + 1, // 1-based for display
        totalGroups,
        message: this.#createPenChangeMessage(command)
      });
    }

    // Update status
    this.#notifyStatusChange('pen_change');
    
    console.log(`Pen change required: ${penSpec.description}`);
  }

  /**
   * Create detailed pen change message
   */
  #createPenChangeMessage(command) {
    const { penSpec, isFirst, groupIndex, totalGroups } = command;
    
    let message = '';
    
    if (isFirst) {
      message += `Starting plot! Please insert the first pen:\n\n`;
    } else {
      message += `Time to change pens! (Step ${groupIndex + 1} of ${totalGroups})\n\n`;
    }
    
    message += `📝 Required Pen:\n`;
    message += `• Color: ${penSpec.color}\n`;
    message += `• Thickness: ${penSpec.thickness}\n`;
    message += `• Purpose: ${penSpec.description}\n\n`;
    
    message += `🔧 Instructions:\n`;
    message += `1. Remove the current pen (if any)\n`;
    message += `2. Insert a ${penSpec.color.toLowerCase()} pen (${penSpec.thickness})\n`;
    message += `3. Ensure the pen is securely fastened\n`;
    message += `4. Click "Continue Plotting" when ready\n\n`;
    
    if (groupIndex === 0) {
      message += `💡 Tip: The plotter has moved to the corner for easy pen access.`;
    } else {
      message += `📊 Progress: ${groupIndex} of ${totalGroups} pen changes completed.`;
    }
    
    return message;
  }

  /**
   * Continue plotting after pen change
   */
  async continuePlotting() {
    if (this.waitingForPenChange) {
      this.waitingForPenChange = false;
      this.currentPenChangeInfo = null;
      this.#notifyStatusChange('plotting');
      console.log('Pen change completed, continuing plot...');
    }
  }

  /**
   * Pause plotting
   */
  async pause() {
    if (this.isPlotting && !this.isPaused) {
      this.isPaused = true;
      await this.#penUp(); // Safety: lift pen when paused
      this.#notifyStatusChange('paused');
      console.log('Plotting paused');
    }
  }

  /**
   * Resume plotting
   */
  async resume() {
    if (this.isPlotting && this.isPaused) {
      this.isPaused = false;
      this.#notifyStatusChange('plotting');
      console.log('Plotting resumed');
    }
  }

  /**
   * Stop plotting
   */
  async stop() {
    if (this.isPlotting) {
      this.isPlotting = false;
      this.isPaused = false;
      await this.#penUp();
      this.#notifyStatusChange('stopped');
      console.log('Plotting stopped');
    }
  }

  /**
   * Get current plotting status
   */
  getStatus() {
    return {
      isConnected: this.isConnected,
      isPlotting: this.isPlotting,
      isPaused: this.isPaused,
      currentCommand: this.currentCommand,
      totalCommands: this.commandQueue.length,
      progress: this.commandQueue.length > 0 ? 
        Math.round((this.currentCommand / this.commandQueue.length) * 100) : 0
    };
  }

  /**
   * Utility: delay function
   */
  #delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Notify status change
   */
  #notifyStatusChange(status) {
    if (this.onStatusChange) {
      this.onStatusChange(status);
    }
  }

  /**
   * Notify error
   */
  #notifyError(message) {
    if (this.onError) {
      this.onError(message);
    }
  }
}
