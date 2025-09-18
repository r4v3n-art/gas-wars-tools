/**
 * Gas Wars SVG Viewer - Print & Plot Tools
 * 
 * Gas Wars project and artwork © Jack Butcher / Vizualize Value. All rights reserved.
 * 
 * This tool is designed to work with the "Gas Wars" collection released on Art Blocks Curated.
 * The original Gas Wars concept, artwork, and code are the intellectual property of 
 * Jack Butcher and Vizualize Value.
 * 
 * Tool implementation for printing and plotting by r4v3n-art.
 */

import { Artifact } from './Artifact.js';
import { generateRandomHash, extractSVGFromScene, checkAircraftSurvived, renderWireframeForPrint, extractMarkingsForPlot } from './utils/helpers.js';
import { AxiDrawPlotter } from './utils/axidraw.js';

/**
 * Gas Wars SVG Viewer - Main Application
 * 
 * This is a modular viewer for the Gas Wars Art Blocks project with SVG extraction capabilities.
 * It allows for random generation of artworks and extraction of SVG data for plotting.
 */
class GasWarsViewer {
  constructor() {
    this.currentArtifact = null;
    this.currentSVG = null;
    this.axidraw = new AxiDrawPlotter();
    this.showingSVG = false;

    this.initializeViewer();
    this.setupEventListeners();
    this.setupAxiDrawCallbacks();
  }

  initializeViewer() {
    // Initialize input states
    const hashInput = document.getElementById('hash-input');
    hashInput.readOnly = true;
    hashInput.style.backgroundColor = '#f5f5f5';
    
    const shotsInput = document.getElementById('shots-input');
    shotsInput.readOnly = true;
    shotsInput.style.backgroundColor = '#f5f5f5';
    
    // Start with a random artwork (default random mode)
    this.generateNew(); // Generate random shots and hash
  }

  setupEventListeners() {
    // UI Controls
    document.getElementById('generate-new').addEventListener('click', () => {
      // Generate new artwork respecting current random settings
      this.generateNew();
    });

    document.getElementById('toggle-dark').addEventListener('click', () => {
      if (this.currentArtifact) {
        this.currentArtifact.toggleDarkMode();
        this.updateMetadataDisplay();
      }
    });

    document.getElementById('toggle-controls').addEventListener('click', () => {
      if (this.currentArtifact) {
        this.currentArtifact.initializeControls();
      }
    });

    document.getElementById('reset-view').addEventListener('click', () => {
      if (this.currentArtifact && this.currentArtifact.controls) {
        this.currentArtifact.controls.reset();
      }
    });

    // Remove the old apply-shots button handler since we're removing the button

    // Random shots checkbox handler
    document.getElementById('random-shots').addEventListener('change', (event) => {
      const shotsInput = document.getElementById('shots-input');
      
      if (event.target.checked) {
        // When random is enabled, make input readonly and generate new artwork
        shotsInput.readOnly = true;
        shotsInput.style.backgroundColor = '#f5f5f5';
        this.generateNew(); // This will generate random shots
      } else {
        // When random is disabled, allow custom input
        shotsInput.readOnly = false;
        shotsInput.style.backgroundColor = 'white';
        shotsInput.focus();
      }
    });

    // Random hash checkbox handler
    document.getElementById('random-hash').addEventListener('change', (event) => {
      const hashInput = document.getElementById('hash-input');
      
      if (event.target.checked) {
        // When random is enabled, make input readonly and generate new artwork
        hashInput.readOnly = true;
        hashInput.style.backgroundColor = '#f5f5f5';
        this.generateNew(); // This will generate a new random hash
      } else {
        // When random is disabled, allow custom input
        hashInput.readOnly = false;
        hashInput.style.backgroundColor = 'white';
        hashInput.focus();
      }
    });

    // Shots input change handler
    document.getElementById('shots-input').addEventListener('input', (event) => {
      const randomShotsCheckbox = document.getElementById('random-shots');
      
      if (!randomShotsCheckbox.checked) {
        const shots = Math.max(0, Math.min(499, parseInt(event.target.value) || 0));
        event.target.value = shots; // Clamp value
        
        // Get current hash (custom or generate new random one)
        const randomHashCheckbox = document.getElementById('random-hash');
        const customHash = randomHashCheckbox.checked ? null : document.getElementById('hash-input').value;
        this.generateNew(shots, customHash);
      }
    });

    // Shots input enter key handler
    document.getElementById('shots-input').addEventListener('keypress', (event) => {
      if (event.key === 'Enter') {
        const randomShotsCheckbox = document.getElementById('random-shots');
        
        if (!randomShotsCheckbox.checked) {
          const shots = Math.max(0, Math.min(499, parseInt(event.target.value) || 0));
          event.target.value = shots; // Clamp value
          
          // Get current hash (custom or generate new random one)
          const randomHashCheckbox = document.getElementById('random-hash');
          const customHash = randomHashCheckbox.checked ? null : document.getElementById('hash-input').value;
          this.generateNew(shots, customHash);
        }
      }
    });

    // Hash input change handler
    document.getElementById('hash-input').addEventListener('input', (event) => {
      const randomHashCheckbox = document.getElementById('random-hash');
      
      if (!randomHashCheckbox.checked && event.target.value.length >= 64) {
        // Only regenerate if we have a valid hash length and random is disabled
        const hash = this.validateAndFormatHash(event.target.value);
        if (hash) {
          const randomShotsCheckbox = document.getElementById('random-shots');
          const shots = randomShotsCheckbox.checked ? Math.floor(Math.random() * 500) : parseInt(document.getElementById('shots-input').value) || 0;
          this.generateNew(shots, hash);
        }
      }
    });

    // Hash input enter key handler
    document.getElementById('hash-input').addEventListener('keypress', (event) => {
      if (event.key === 'Enter') {
        const randomHashCheckbox = document.getElementById('random-hash');
        
        if (!randomHashCheckbox.checked) {
          const hash = this.validateAndFormatHash(event.target.value);
          if (hash) {
            const shots = parseInt(document.getElementById('shots-input').value) || 0;
            this.generateNew(shots, hash);
          } else {
            alert('Please enter a valid 64-character hexadecimal hash (with or without 0x prefix)');
          }
        }
      }
    });

    // (Old shots input handler removed - now handled above)

    // SVG Controls
    // Toggle SVG view button
    document.getElementById('toggle-svg-view').addEventListener('click', () => {
      this.toggleSVGView();
    });

    document.getElementById('download-svg').addEventListener('click', () => {
      this.downloadSVG();
    });

    document.getElementById('print-plot').addEventListener('click', () => {
      this.printAndPlot();
    });

    // Print page event listeners
    document.getElementById('print-wireframe').addEventListener('click', () => {
      this.printWireframe();
    });

    document.getElementById('continue-to-plotting').addEventListener('click', () => {
      this.showPlotPage();
    });

    document.getElementById('cancel-print-plot').addEventListener('click', () => {
      this.returnToMainView();
    });

    // Plot page event listeners
    document.getElementById('connect-axidraw-plot').addEventListener('click', () => {
      this.connectAxiDrawForPlotting();
    });

    document.getElementById('start-plotting').addEventListener('click', () => {
      this.startPlottingFromPage();
    });

    document.getElementById('cancel-plotting').addEventListener('click', () => {
      this.returnToMainView();
    });

    // Plot control event listeners
    document.getElementById('pause-plotting').addEventListener('click', () => {
      this.pausePlot();
    });

    document.getElementById('resume-plotting').addEventListener('click', () => {
      this.resumePlot();
    });

    document.getElementById('stop-plotting').addEventListener('click', () => {
      this.stopPlot();
    });

    // Copy SVG functionality moved to download button context menu or can be added back if needed

    // AxiDraw Controls
    document.getElementById('connect-axidraw').addEventListener('click', () => {
      this.connectAxiDraw();
    });

    document.getElementById('plot-axidraw').addEventListener('click', () => {
      this.plotWithAxiDraw();
    });

    document.getElementById('pause-plot').addEventListener('click', () => {
      this.axidraw.pause();
    });

    document.getElementById('resume-plot').addEventListener('click', () => {
      this.axidraw.resume();
    });

    document.getElementById('stop-plot').addEventListener('click', () => {
      this.axidraw.stop();
    });

    // Pen Change Modal Controls
    document.getElementById('continue-plotting').addEventListener('click', () => {
      this.continuePlotting();
    });

    document.getElementById('cancel-plotting').addEventListener('click', () => {
      this.cancelPlotting();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (event) => {
      if (event.key === ' ') { // Spacebar for new generation
        event.preventDefault();
        // Generate new artwork respecting current random settings
        this.generateNew();
      } else if (event.key === 'd') { // 'd' for dark mode toggle
        if (this.currentArtifact) {
          this.currentArtifact.toggleDarkMode();
          this.updateMetadataDisplay();
        }
      } else if (event.key === 'e') { // 'e' for extract SVG
        this.extractSVG();
      }
    });

    // Cleanup on page unload to prevent memory leaks
    window.addEventListener('beforeunload', () => {
      this.cleanup();
    });
  }

  /**
   * Complete cleanup of the current artifact and viewer
   */
  cleanup() {
    if (this.currentArtifact) {
      this.currentArtifact.dispose();
      this.currentArtifact = null;
    }
    this.currentSVG = null;
    
    // Reset SVG view state
    this.showingSVG = false;
    const button = document.getElementById('toggle-svg-view');
    const svgPreviewMain = document.getElementById('svg-preview-main');
    
    if (button) button.textContent = 'Show SVG Preview';
    if (svgPreviewMain) svgPreviewMain.style.display = 'none';
  }

  /**
   * Setup AxiDraw event callbacks
   */
  setupAxiDrawCallbacks() {
    this.axidraw.onStatusChange = (status) => {
      this.updateAxiDrawStatus(status);
    };

    this.axidraw.onProgress = (progress) => {
      this.updatePlottingProgress(progress);
    };

    this.axidraw.onComplete = () => {
      console.log('Plotting completed successfully');
      this.updateAxiDrawStatus('completed');
      alert('Plotting completed!');
    };

    this.axidraw.onError = (error) => {
      console.error('AxiDraw error:', error);
      alert('AxiDraw Error: ' + error);
    };

    this.axidraw.onPenChange = (penChangeInfo) => {
      this.showPenChangeModal(penChangeInfo);
    };

    // Check WebUSB support on initialization
    if (!AxiDrawPlotter.isWebUSBSupported()) {
      document.getElementById('axidraw-status').textContent = 
        'Status: WebUSB not supported (requires Chrome/Edge)';
      document.getElementById('connect-axidraw').disabled = true;
    }
  }

  /**
   * Validate and format a hash string
   * @param {string} input - The input hash string
   * @returns {string|null} - Formatted hash or null if invalid
   */
  validateAndFormatHash(input) {
    if (!input) return null;
    
    // Remove whitespace
    let hash = input.trim();
    
    // Remove 0x prefix if present
    if (hash.toLowerCase().startsWith('0x')) {
      hash = hash.substring(2);
    }
    
    // Check if it's valid hexadecimal and correct length
    if (!/^[0-9a-fA-F]{64}$/.test(hash)) {
      return null;
    }
    
    // Return with 0x prefix
    return '0x' + hash.toLowerCase();
  }

  generateNew(shots = null, customHash = null) {
    // Clean up previous generation first
    this.cleanup();

    // Determine shots based on random shots setting
    const randomShotsCheckbox = document.getElementById('random-shots');
    if (shots === null) {
      if (randomShotsCheckbox.checked) {
        shots = Math.floor(Math.random() * 500); // 0-499
      } else {
        shots = Math.max(0, Math.min(499, parseInt(document.getElementById('shots-input').value) || 0));
      }
    }

    // Determine hash based on random hash setting
    const randomHashCheckbox = document.getElementById('random-hash');
    let hash;
    if (customHash !== null) {
      hash = customHash;
    } else if (randomHashCheckbox.checked) {
      hash = generateRandomHash();
    } else {
      hash = this.validateAndFormatHash(document.getElementById('hash-input').value) || generateRandomHash();
    }

    // Update input displays
    document.getElementById('shots-input').value = shots;
    document.getElementById('hash-input').value = hash;

    // Create new artifact
    this.currentArtifact = new Artifact({ seed: hash, shots });
    this.currentArtifact.generate();
    this.currentArtifact.attach('canvas-container');
    this.currentArtifact.animate();

    // Update metadata display
    this.updateMetadataDisplay();

    // Reset SVG state - user must click "Show SVG Preview" to generate
    this.currentSVG = null;
    this.showingSVG = false;
    document.getElementById('svg-preview-main').style.display = 'none';
    const toggleButton = document.getElementById('toggle-svg-view');
    toggleButton.textContent = 'Show SVG Preview';
    toggleButton.classList.remove('active');

    console.info(`Generated new artwork with ${shots} shots, hash: ${hash}`);
  }

  /**
   * Connect to AxiDraw plotter
   */
  async connectAxiDraw() {
    const connectButton = document.getElementById('connect-axidraw');
    const originalText = connectButton.textContent;
    
    try {
      connectButton.textContent = 'Connecting...';
      connectButton.disabled = true;
      
      await this.axidraw.connect();
      
      connectButton.textContent = 'Disconnect';
      connectButton.disabled = false;
      
      // Update button to disconnect function
      connectButton.onclick = () => this.disconnectAxiDraw();
      
    } catch (error) {
      console.error('Failed to connect to AxiDraw:', error);
      connectButton.textContent = originalText;
      connectButton.disabled = false;
      
      if (error.message.includes('No device selected')) {
        alert('Please select an AxiDraw device to connect.');
      } else {
        alert('Failed to connect to AxiDraw: ' + error.message);
      }
    }
  }

  /**
   * Disconnect from AxiDraw plotter
   */
  async disconnectAxiDraw() {
    const connectButton = document.getElementById('connect-axidraw');
    
    try {
      connectButton.textContent = 'Disconnecting...';
      connectButton.disabled = true;
      
      await this.axidraw.disconnect();
      
      connectButton.textContent = 'Connect AxiDraw';
      connectButton.disabled = false;
      
      // Update button back to connect function
      connectButton.onclick = () => this.connectAxiDraw();
      
    } catch (error) {
      console.error('Failed to disconnect from AxiDraw:', error);
      alert('Failed to disconnect: ' + error.message);
      
      connectButton.textContent = 'Disconnect';
      connectButton.disabled = false;
    }
  }

  /**
   * Plot current SVG with AxiDraw
   */
  async plotWithAxiDraw() {
    // Generate SVG if it doesn't exist yet
    if (!this.currentSVG) {
      if (!this.currentArtifact) {
        alert('No artwork available. Generate artwork first.');
        return;
      }
      
      // Generate SVG for plotting
      this.extractSVG();
      
      if (!this.currentSVG) {
        alert('Failed to generate SVG. Check console for details.');
        return;
      }
    }

    if (!this.axidraw.isConnected) {
      alert('Please connect to AxiDraw first.');
      return;
    }

    try {
      await this.axidraw.plotSVG(this.currentSVG);
    } catch (error) {
      console.error('Plotting failed:', error);
      alert('Plotting failed: ' + error.message);
    }
  }

  /**
   * Update AxiDraw status display
   */
  updateAxiDrawStatus(status) {
    const statusElement = document.getElementById('axidraw-status');
    const plotButton = document.getElementById('plot-axidraw');
    const progressElement = document.getElementById('axidraw-progress');
    const controlsElement = document.getElementById('axidraw-controls');
    const pauseButton = document.getElementById('pause-plot');
    const resumeButton = document.getElementById('resume-plot');

    switch (status) {
      case 'connected':
        statusElement.textContent = 'Status: Connected';
        statusElement.style.color = '#28a745';
        plotButton.disabled = false;
        break;

      case 'disconnected':
        statusElement.textContent = 'Status: Disconnected';
        statusElement.style.color = '#666';
        plotButton.disabled = true;
        progressElement.style.display = 'none';
        controlsElement.style.display = 'none';
        break;

      case 'plotting':
        statusElement.textContent = 'Status: Plotting...';
        statusElement.style.color = '#007bff';
        plotButton.disabled = true;
        progressElement.style.display = 'block';
        controlsElement.style.display = 'block';
        pauseButton.disabled = false;
        resumeButton.disabled = true;
        break;

      case 'paused':
        statusElement.textContent = 'Status: Paused';
        statusElement.style.color = '#ffc107';
        pauseButton.disabled = true;
        resumeButton.disabled = false;
        break;

      case 'pen_change':
        statusElement.textContent = 'Status: Waiting for Pen Change';
        statusElement.style.color = '#ff8c00';
        plotButton.disabled = true;
        pauseButton.disabled = true;
        resumeButton.disabled = true;
        break;

      case 'completed':
        statusElement.textContent = 'Status: Plot Complete';
        statusElement.style.color = '#28a745';
        plotButton.disabled = false;
        progressElement.style.display = 'none';
        controlsElement.style.display = 'none';
        break;

      case 'stopped':
        statusElement.textContent = 'Status: Stopped';
        statusElement.style.color = '#dc3545';
        plotButton.disabled = false;
        progressElement.style.display = 'none';
        controlsElement.style.display = 'none';
        break;

      case 'error':
        statusElement.textContent = 'Status: Error';
        statusElement.style.color = '#dc3545';
        plotButton.disabled = false;
        progressElement.style.display = 'none';
        controlsElement.style.display = 'none';
        break;

      default:
        statusElement.textContent = `Status: ${status}`;
        break;
    }
  }

  /**
   * Update plotting progress display
   */
  updatePlottingProgress(progress) {
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');

    if (progressBar && progressText) {
      progressBar.style.width = `${progress.percentage}%`;
      progressText.textContent = `${progress.current}/${progress.total} (${progress.percentage}%)`;
    }
  }

  /**
   * Show pen change modal with instructions
   */
  showPenChangeModal(penChangeInfo) {
    const modal = document.getElementById('pen-change-modal');
    const messageElement = document.getElementById('pen-change-message');
    
    messageElement.textContent = penChangeInfo.message;
    modal.style.display = 'block';
    
    console.log('Pen change modal shown:', penChangeInfo);
  }

  /**
   * Hide pen change modal
   */
  hidePenChangeModal() {
    const modal = document.getElementById('pen-change-modal');
    modal.style.display = 'none';
  }

  /**
   * Continue plotting after pen change
   */
  async continuePlotting() {
    this.hidePenChangeModal();
    await this.axidraw.continuePlotting();
  }

  /**
   * Cancel plotting from pen change modal
   */
  async cancelPlotting() {
    this.hidePenChangeModal();
    await this.axidraw.stop();
  }

  updateMetadataDisplay() {
    if (!this.currentArtifact) return;

    const metadata = this.currentArtifact.generateMetadata();
    const container = document.getElementById('metadata-content');

    container.innerHTML = '';

    // Add hash as the first item
    const hashItem = document.createElement('div');
    hashItem.className = 'meta-item';
    
    const hashLabel = document.createElement('span');
    hashLabel.className = 'meta-label';
    hashLabel.textContent = 'Hash:';
    
    const hashValue = document.createElement('span');
    hashValue.textContent = this.currentArtifact.state.hash;
    hashValue.style.fontFamily = "'Courier New', monospace";
    hashValue.style.fontSize = '9px';
    hashValue.style.wordBreak = 'break-all';
    
    hashItem.appendChild(hashLabel);
    hashItem.appendChild(hashValue);
    container.appendChild(hashItem);

    // Add other metadata
    Object.entries(metadata).forEach(([key, value]) => {
      if (value !== undefined) {
        const item = document.createElement('div');
        item.className = 'meta-item';
        
        const label = document.createElement('span');
        label.className = 'meta-label';
        label.textContent = key + ':';
        
        const valueSpan = document.createElement('span');
        valueSpan.textContent = value;
        
        item.appendChild(label);
        item.appendChild(valueSpan);
        container.appendChild(item);
      }
    });
  }

  extractSVG() {
    if (!this.currentArtifact) {
      console.warn('No artwork to extract SVG from');
      return;
    }

    try {
      // Extract SVG from the current scene using display dimensions
      const canvas = this.currentArtifact.renderer.domElement;
      const canvasContainer = document.getElementById('canvas-container');
      
      // Use the visual display size, not the pixel resolution
      const displayWidth = canvasContainer.clientWidth;
      const displayHeight = canvasContainer.clientHeight;
      
      console.log('Canvas pixel dimensions:', canvas.width, 'x', canvas.height);
      console.log('Canvas display dimensions:', displayWidth, 'x', displayHeight);
      console.log('Camera position:', this.currentArtifact.camera.position);
      console.log('Camera FOV:', this.currentArtifact.camera.fov);
      
    // Use custom extraction for plotting-friendly output
    // Use canvas pixel dimensions, not display dimensions, for accurate SVG generation
    this.currentSVG = extractSVGFromScene(
      this.currentArtifact.scene,
      this.currentArtifact.camera,
      canvas.width, // Use canvas pixel width
      canvas.height, // Use canvas pixel height
      this.currentArtifact.materials // materials for element type detection
    );

      console.info('SVG extracted successfully');
    } catch (error) {
      console.error('Failed to extract SVG:', error);
      alert('Failed to extract SVG. Check console for details.');
    }
  }

  toggleSVGView() {
    const button = document.getElementById('toggle-svg-view');
    const svgPreviewMain = document.getElementById('svg-preview-main');
    
    // If no SVG exists yet, generate it first
    if (!this.currentSVG) {
      if (!this.currentArtifact) {
        alert('No artwork available. Generate artwork first.');
        return;
      }
      
      // Generate SVG immediately (manual trigger means scene is ready)
      this.extractSVG();
      
      if (!this.currentSVG) {
        alert('Failed to generate SVG. Check console for details.');
        return;
      }
    }
    
    this.showingSVG = !this.showingSVG;
    this.updateSVGView();
  }
  
  updateSVGView() {
    const button = document.getElementById('toggle-svg-view');
    const svgPreviewMain = document.getElementById('svg-preview-main');
    if (this.showingSVG) {
      // Show SVG preview
      svgPreviewMain.innerHTML = this.currentSVG;
      svgPreviewMain.style.display = 'block';
      button.textContent = 'Show 3D View';
      button.classList.add('active');
      
      // Scale SVG to fit the main canvas area
      const svgElement = svgPreviewMain.querySelector('svg');
      if (svgElement) {
        svgElement.style.width = '100%';
        svgElement.style.height = '100%';
        svgElement.style.objectFit = 'contain';
        svgElement.style.maxWidth = '100%';
        svgElement.style.maxHeight = '100%';
        
        // Log SVG content for debugging
        const groups = svgElement.querySelectorAll('g');
        groups.forEach(group => {
          const elements = group.children.length;
          console.log(`SVG Group ${group.id}: ${elements} elements`);
        });
      }
      
      console.info('Switched to SVG preview mode');
    } else {
      // Show 3D view
      svgPreviewMain.style.display = 'none';
      button.textContent = 'Show SVG Preview';
      button.classList.remove('active');
      console.info('Switched to 3D view mode');
    }
  }

  // SVG output methods removed - now using main canvas toggle

  downloadSVG() {
    // Generate SVG if it doesn't exist yet
    if (!this.currentSVG) {
      if (!this.currentArtifact) {
        alert('No artwork available. Generate artwork first.');
        return;
      }
      
      // Generate SVG for download
      this.extractSVG();
      
      if (!this.currentSVG) {
        alert('Failed to generate SVG. Check console for details.');
        return;
      }
    }

    try {
      const blob = new Blob([this.currentSVG], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `gas-wars-${Date.now()}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      URL.revokeObjectURL(url);
      
      console.info('SVG download initiated');
    } catch (error) {
      console.error('Failed to download SVG:', error);
      alert('Failed to download SVG. Check console for details.');
    }
  }

  async copySVGToClipboard() {
    // Generate SVG if it doesn't exist yet
    if (!this.currentSVG) {
      if (!this.currentArtifact) {
        alert('No artwork available. Generate artwork first.');
        return;
      }
      
      // Generate SVG for clipboard
      this.extractSVG();
      
      if (!this.currentSVG) {
        alert('Failed to generate SVG. Check console for details.');
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(this.currentSVG);
      
      // Visual feedback
      const button = document.getElementById('copy-svg');
      const originalText = button.textContent;
      button.textContent = 'Copied!';
      setTimeout(() => {
        button.textContent = originalText;
      }, 2000);
      
      console.info('SVG copied to clipboard');
    } catch (error) {
      console.error('Failed to copy SVG:', error);
      alert('Failed to copy SVG to clipboard. Check console for details.');
    }
  }

  /**
   * Print + Plot workflow: Navigate to appropriate page based on aircraft survival
   */
  async printAndPlot() {
    if (!this.currentArtifact) {
      alert('No artwork available. Generate artwork first.');
      return;
    }

    try {
      console.log('Starting Print + Plot workflow...');
      
      // Check if aircraft survived
      const aircraftSurvived = checkAircraftSurvived(this.currentArtifact.scene);
      
      if (aircraftSurvived) {
        // Aircraft survived - go to print page first
        console.log('Aircraft survived - navigating to print page');
        this.showPrintPage();
      } else {
        // Aircraft shot down - skip directly to plotting page
        console.log('Aircraft shot down - navigating directly to plot page');
        this.showPlotPage();
      }
      
    } catch (error) {
      console.error('Print + Plot workflow failed:', error);
      alert(`Print + Plot failed: ${error.message}`);
    }
  }

  /**
   * Show the print page with wireframe preview
   */
  showPrintPage() {
    // Hide main canvas and show print page
    document.getElementById('svg-preview-main').style.display = 'none';
    document.getElementById('plot-page').style.display = 'none';
    document.getElementById('print-page').style.display = 'block';
    
    // Generate wireframe canvas for preview
    const LETTER_WIDTH = 612; // 8.5 * 72
    const LETTER_HEIGHT = 792; // 11 * 72
    
    const wireframeCanvas = renderWireframeForPrint(
      this.currentArtifact.scene,
      this.currentArtifact.camera,
      LETTER_WIDTH,
      LETTER_HEIGHT
    );
    
    // Add the canvas to the preview container
    const previewContainer = document.getElementById('wireframe-preview');
    previewContainer.innerHTML = ''; // Clear any existing content
    
    // Scale canvas for preview (show at 50% size for better fit)
    wireframeCanvas.style.width = `${LETTER_WIDTH * 0.5}px`;
    wireframeCanvas.style.height = `${LETTER_HEIGHT * 0.5}px`;
    wireframeCanvas.style.border = '1px solid #ccc';
    
    previewContainer.appendChild(wireframeCanvas);
    
    // Store the canvas for printing
    this.printCanvas = wireframeCanvas;
    
    console.log('Print page displayed with wireframe preview');
  }

  /**
   * Show the plot page with AxiDraw interface
   */
  showPlotPage() {
    // Hide other pages and show plot page
    document.getElementById('svg-preview-main').style.display = 'none';
    document.getElementById('print-page').style.display = 'none';
    document.getElementById('plot-page').style.display = 'block';
    
    // Generate the plotting SVG
    const LETTER_WIDTH = 612; // 8.5 * 72
    const LETTER_HEIGHT = 792; // 11 * 72
    
    const markingsSVG = extractMarkingsForPlot(
      this.currentArtifact.scene,
      this.currentArtifact.camera,
      LETTER_WIDTH,
      LETTER_HEIGHT,
      this.currentArtifact.materials
    );
    
    // Store for plotting
    this.currentPlottingSVG = markingsSVG;
    
    // Update status based on AxiDraw connection
    this.updatePlotStatus();
    
    console.log('Plot page displayed with AxiDraw interface');
  }

  /**
   * Update the plot status display
   */
  updatePlotStatus() {
    const statusDiv = document.getElementById('plot-status');
    const connectButton = document.getElementById('connect-axidraw-plot');
    const startButton = document.getElementById('start-plotting');
    
    if (this.plotter && this.plotter.isConnected()) {
      statusDiv.textContent = 'AxiDraw Status: Connected and Ready';
      statusDiv.style.background = '#d4edda';
      statusDiv.style.color = '#155724';
      connectButton.style.display = 'none';
      startButton.disabled = false;
    } else {
      statusDiv.textContent = 'AxiDraw Status: Not Connected';
      statusDiv.style.background = '#f8d7da';
      statusDiv.style.color = '#721c24';
      connectButton.style.display = 'inline-block';
      startButton.disabled = true;
    }
  }

  /**
   * Print the wireframe from the print page
   */
  printWireframe() {
    if (!this.printCanvas) {
      alert('No wireframe canvas available for printing.');
      return;
    }

    // Convert canvas to blob and create print window
    this.printCanvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const printWindow = window.open(url, '_blank');
      
      if (printWindow) {
        printWindow.onload = () => {
          // Auto-trigger print dialog
          setTimeout(() => {
            printWindow.print();
          }, 500);
        };
        
        console.log('Wireframe print window opened');
        URL.revokeObjectURL(url);
      } else {
        alert('Could not open print window. Please allow popups for this site.');
      }
    }, 'image/png');
  }

  /**
   * Connect to AxiDraw from the plot page
   */
  async connectAxiDrawForPlotting() {
    try {
      await this.connectAxiDraw();
      this.updatePlotStatus();
    } catch (error) {
      console.error('Failed to connect AxiDraw from plot page:', error);
    }
  }

  /**
   * Start plotting from the plot page
   */
  async startPlottingFromPage() {
    if (!this.currentPlottingSVG) {
      alert('No plotting data available. Please go back and regenerate.');
      return;
    }

    if (!this.plotter || !this.plotter.isConnected()) {
      alert('AxiDraw is not connected. Please connect first.');
      return;
    }

    try {
      // Show progress UI
      document.getElementById('plot-progress').style.display = 'block';
      
      // Start plotting with the stored SVG
      await this.plotAxiDraw(this.currentPlottingSVG);
      
      console.log('Plotting completed successfully');
      
      // Hide progress UI after completion
      setTimeout(() => {
        document.getElementById('plot-progress').style.display = 'none';
        alert('Plotting completed successfully! Your artwork is ready.');
      }, 1000);
      
    } catch (error) {
      console.error('Plotting failed:', error);
      document.getElementById('plot-progress').style.display = 'none';
      alert(`Plotting failed: ${error.message}`);
    }
  }

  /**
   * Return to main canvas view
   */
  returnToMainView() {
    document.getElementById('print-page').style.display = 'none';
    document.getElementById('plot-page').style.display = 'none';
    document.getElementById('svg-preview-main').style.display = 'none';
    document.getElementById('plot-progress').style.display = 'none';
    console.log('Returned to main canvas view');
  }

  // Public methods for external access
  getCurrentArtwork() {
    return this.currentArtifact;
  }

  getCurrentSVG() {
    return this.currentSVG;
  }
}

// Initialize the viewer when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.gasWarsViewer = new GasWarsViewer();
});

// Export for potential external use
export { GasWarsViewer };
