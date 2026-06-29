# Moondream Annotation Studio 🎨

A developer-first, local-first Computer Vision annotation workspace and data augmentation engine powered by local Vision-Language Models (VLMs). 

This studio allows developers to upload a batch of images, automatically detect objects and outline boundaries using local Moondream models, apply custom image transformations (augmentations) in the browser, partition data using a Train/Val split ratio, and download a structured, ready-to-train YOLO dataset ZIP file.

---

## 🚀 Key Features

* **🤖 Local VLM Auto-Detection**: Query local VLM weights (`moondream2` or newer) to automatically suggest label categories and predict bounding box locations with zero cloud latency.
* **🌐 Segmentation Outlines**: Supports pixel-level segmentation mask queries (e.g. outline detection) via compatible Moondream models.
* **📁 Multi-Image Queue Manager**: Upload multiple images via drag-and-drop. Easily track completion statuses and navigate individual thumbnails.
* **⌨️ Keyboard Hotkey Navigation**: Accelerate manual edits with keyboard controls:
  * `W` (Case-insensitive): Toggle manual **Draw Mode**
  * `A` / `D` or `←` / `→`: Navigate through the image queue
  * `Delete` / `Backspace`: Remove the currently selected bounding box
  * `Escape`: Deselect the active box or exit draw mode
* **📊 Class Distribution HUD**: Sidebar panel showing real-time instance counts for each label category across the entire dataset queue.
* **🏁 Canvas Grid Alignments**: Toggle a dotted coordinate overlay grid directly on the canvas toolbar to help align bounding boxes.
* **⚙️ Client-Side Augmentation Engine**: Perform on-the-fly image transformations inside an offscreen HTML5 `<canvas>` (Horizontal/Vertical Flips, Rotations, Grayscale, and Blur) with automatic math coordinate translations on labels.
* **🎛️ Partitioned ZIP Exporter**: Slide the Train/Val split ratio (from 50% to 100%) and export a structured, partitioned YOLO dataset directly:
  ```text
  dataset_yolo.zip
  ├── dataset.yaml
  ├── train/
  │   ├── images/
  │   └── labels/
  └── val/
      ├── images/
      └── labels/
  ```

---

## 🛠️ Architecture

The project is structured as a standalone Next.js 16 (React 19) App Router application communicating with a lightweight python proxy server (`server.py`).

```text
┌─────────────────────────────────┐           ┌──────────────────────────────────┐
│     Next.js Web Interface       │           │    Local Python VLM Proxy        │
│          (Port 3000)            │ ────────> │          (Port 2020)             │
│ - Canvas Editor & Augmentations │           │ - PyTorch/MPS Local Inference    │
│ - Queue & Zip Exporters         │           │ - Moondream 2 weights (cached)   │
└─────────────────────────────────┘           └──────────────────────────────────┘
```

---

## 🔧 Installation & Setup

### Prerequisites
* **Python 3.10+** (with `pip` and virtual environment support)
* **Node.js 18+** (with `npm` package manager)
* Mac Mini/MacBook with Apple Silicon (M1/M2/M3/M4) for hardware acceleration (MPS/Metal), or a CUDA-enabled PC.

---

### Step 1: Run the Local Python VLM Engine

1. Clone the project and navigate to the directory:
   ```bash
   cd moondream-labeler
   ```

2. Create and activate a python virtual environment:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the dependencies using the provided `requirements.txt`:
   ```bash
   pip install -r requirements.txt
   ```

4. Launch the local proxy server:
   ```bash
   python server.py
   ```
   The engine will download/verify local Moondream weights and listen on `http://localhost:2020/v1`.

---

### Step 2: Start the Next.js Frontend Dashboard

1. Install frontend dependencies:
   ```bash
   npm install
   ```

2. Create your environment configuration file:
   ```bash
   cp .env.example .env
   ```
   *(By default, `.env` points to `MOONDREAM_API_URL=http://localhost:2020/v1` to communicate with the local offline server without requiring an API key.)*

3. Launch the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to **[http://localhost:3000](http://localhost:3000)**.
   * *The diagnostic header indicator will verify if your local python engine is Online.*

---

## 🧪 Testing & Verification Instructions

### 1. Confirm Local Engine Connectivity
Verify the Python proxy is running by executing a test `POST` in your terminal:
```bash
curl -X POST http://localhost:2020/v1/query \
  -H "Content-Type: application/json" \
  -d '{
    "image_url": "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    "question": "what is this?"
  }'
```
**Expected Response**: A JSON object containing `{"answer": "..."}` confirming model execution.

### 2. Verify Next.js Application Production Build
Ensure that the Next.js routes, routing boundaries (`/` and `/studio`), and bundle packagers build correctly:
```bash
npm run build
```
Verify that the output shows compiled static/dynamic routes with zero TypeScript errors.

### 3. Run a Curation & Export Test Walkthrough
1. Boot both servers and open [http://localhost:3000](http://localhost:3000).
2. Click **Enter Studio Workspace**.
3. Upload 3 sample images (e.g. `img1.jpg`, `img2.jpg`, `img3.jpg`) using the left queue.
4. Select `img1.jpg`, click **Auto-Suggest Labels**, and run **Run Auto-Detection** to populate initial boxes.
5. Hit `W` and manually draw a box. Type a custom label name and select it.
6. Verify the **Class Distribution** panel reflects your annotations.
7. Select **Horizontal Flip** and **Rotate 90° CW** augmentations.
8. Set the **Train/Val Split** slider to `67% / 33%`.
9. Click **Export YOLO ZIP**. Extract the resulting `dataset_yolo.zip` and verify:
   * `train/images/` contains 2 original images + their augmented variants.
   * `val/images/` contains 1 validation partition image + its augmented variants.
   * `dataset.yaml` lists all class indices and their names correctly.
