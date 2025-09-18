# Gas Wars SVG Viewer

A modular viewer for the Gas Wars Art Blocks project with SVG extraction capabilities for plotting.

## Copyright Notice

**Gas Wars project and artwork © Jack Butcher / Vizualize Value. All rights reserved.**

This tool is designed to work with the "Gas Wars" collection released on Art Blocks Curated. The original Gas Wars concept, artwork, and code are the intellectual property of Jack Butcher and Vizualize Value.

This repository contains implementation utilities for printing and plotting Gas Wars artworks, created by r4v3n-art.

## Features

- **Modular Architecture**: Clean separation of concerns with ES6 modules
- **Random Generation**: Generate infinite variations with different parameters
- **SVG Extraction**: Extract vector data from Three.js rendering for plotting/printing
- **AxiDraw Integration**: Direct browser-to-plotter communication via WebUSB
- **Interactive Controls**: Camera controls, dark mode, and parameter adjustment
- **Real-time Rendering**: Smooth Three.js-based rendering with Line2 materials

## Project Structure

```
src/
├── components/          # Core components
│   ├── Bullet.js       # Individual bullet logic
│   ├── BulletGrid.js   # Bullet grid management
│   ├── FighterCollision.js # Collision detection
│   └── FighterWireframe.js # Fighter visual representation
├── data/
│   └── fighter-data.js # 3D model data
├── utils/
│   ├── random.js       # Hash-based random number generator
│   └── helpers.js      # Utility functions and SVG extraction
├── config.js           # Configuration constants
├── Artifact.js         # Main artwork class
└── index.js            # Application entry point
```

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- Modern web browser with WebGL support
- For AxiDraw plotting: Chrome/Edge browser (WebUSB support required)

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open your browser to `http://localhost:3000`

### AxiDraw Setup (Optional)

To use the AxiDraw plotting feature, you'll need HTTPS for WebUSB:

1. **Generate SSL Certificate:**
   ```bash
   ./scripts/create-cert.sh
   ```

2. **Import Certificate in Browser:**
   - Import `certs/CA.pem` into your browser's trusted certificates
   - Chrome: Settings → Privacy and security → Security → Manage certificates → Authorities → Import

3. **Restart Development Server:**
   ```bash
   npm run dev
   ```
   The server will now run at https://localhost:3000

4. **Connect AxiDraw:**
   - Plug in your AxiDraw device
   - Click "Connect AxiDraw" in the web interface
   - Grant USB device permission when prompted

### Building

```bash
npm run build
```

### Serving Built Version

```bash
npm run serve
```

## Usage

### Basic Controls

- **Generate New**: Create a new random artwork
- **Toggle Dark**: Switch between light and dark modes
- **Enable Controls**: Enable camera orbit controls
- **Reset View**: Reset camera to default position
- **Shots Input**: Set specific number of shots (0-999)

### Keyboard Shortcuts

- **Spacebar**: Generate new random artwork
- **D**: Toggle dark mode
- **E**: Extract SVG

### SVG Extraction

1. Generate or load an artwork
2. Click "Extract SVG" or press 'E'
3. The SVG data will appear in the output panel
4. Use "Download SVG" to save the file
5. Use "Copy to Clipboard" to copy the SVG code

## Art Blocks Integration

This viewer replicates the original Gas Wars Art Blocks project behavior:

- **Hash-based Generation**: Uses the same random number generator as the original
- **Damage System**: Implements the original damage calculation and deformation
- **Visual Fidelity**: Maintains the exact visual appearance using Line2 materials
- **Metadata Generation**: Provides the same metadata as the original artwork

## SVG Output

The SVG extraction converts the Three.js scene into vector format suitable for:

- **Pen Plotters**: Direct plotting with tools like AxiDraw
- **Laser Cutting**: Vector paths for cutting/engraving
- **Print Production**: High-quality vector graphics for printing
- **Further Processing**: Import into vector graphics software

## Configuration

Edit `src/config.js` to modify:

- View settings (camera, aspect ratio)
- Damage parameters
- Bullet grid settings
- Color schemes
- Rendering options

## Technical Details

### Random Number Generation

Uses the same hash-based PRNG as Art Blocks to ensure deterministic generation from seed hashes.

### Line Rendering

Utilizes Three.js Line2 materials for high-quality line rendering with proper world-space width calculations.

### Collision Detection

Implements multi-ray collision detection for accurate bullet-to-fighter hit detection.

### Deformation System

Real-time mesh deformation with configurable damage levels and hole creation.

## License

**Gas Wars project and artwork © Jack Butcher / Vizualize Value. All rights reserved.**

The printing and plotting tools in this repository are provided for educational and personal use with legally owned Gas Wars NFTs. See the LICENSE file for full details.

Tool implementation © 2025 r4v3n-art

## Original Art Blocks Project

This viewer is based on the Gas Wars project deployed at:
`0xab00000000002ade39f58f9d8278a31574ffbe77`

Token example: `505000099`
