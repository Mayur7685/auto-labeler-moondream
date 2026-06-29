"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import JSZip from "jszip";
import { 
  Upload, X, Settings, Plus, Download, Check, 
  RefreshCw, AlertTriangle, Eye, ChevronRight, 
  Image as ImageIcon, Play, Layers, Trash2, EyeOff,
  Grid
} from "lucide-react";
import ImageCanvas, { BoundingBox, BOX_COLORS } from "@/components/ImageCanvas";

interface LabeledImage {
  id: string;
  name: string;
  url: string; // Base64 data URI
  boxes: BoundingBox[];
}

interface AugmentationSettings {
  horizontalFlip: boolean;
  verticalFlip: boolean;
  rotate90: boolean;
  rotate180: boolean;
  rotate270: boolean;
  grayscale: boolean;
  blur: boolean;
}

// Client-Side Canvas Image transformation helper
const applyImageTransformations = (
  imageSrc: string,
  transform: {
    flipH?: boolean;
    flipV?: boolean;
    rotate?: 90 | 180 | 270;
    grayscale?: boolean;
    blur?: boolean;
  }
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Failed to get canvas context"));
        return;
      }

      const isRotated90or270 = transform.rotate === 90 || transform.rotate === 270;
      const w = isRotated90or270 ? img.height : img.width;
      const h = isRotated90or270 ? img.width : img.height;
      canvas.width = w;
      canvas.height = h;

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);

      if (transform.rotate) {
        ctx.rotate((transform.rotate * Math.PI) / 180);
      }

      const scaleX = transform.flipH ? -1 : 1;
      const scaleY = transform.flipV ? -1 : 1;
      ctx.scale(scaleX, scaleY);

      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();

      let filterString = "";
      if (transform.grayscale) filterString += "grayscale(100%) ";
      if (transform.blur) filterString += "blur(4px) ";

      if (filterString.trim()) {
        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext("2d");
        if (tempCtx) {
          tempCtx.filter = filterString.trim();
          tempCtx.drawImage(canvas, 0, 0);
          resolve(tempCanvas.toDataURL("image/jpeg", 0.9));
          return;
        }
      }

      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = imageSrc;
  });
};

// Mathematically transforms normalized bounding box coordinates matching the augmented layout
const transformCoordinates = (
  box: BoundingBox,
  transform: {
    flipH?: boolean;
    flipV?: boolean;
    rotate?: 90 | 180 | 270;
  }
) => {
  let { xMin, yMin, xMax, yMax } = box;

  if (transform.flipH) {
    const temp = xMin;
    xMin = 1 - xMax;
    xMax = 1 - temp;
  }

  if (transform.flipV) {
    const temp = yMin;
    yMin = 1 - yMax;
    yMax = 1 - temp;
  }

  if (transform.rotate === 90) {
    const tempXMin = xMin;
    const tempXMax = xMax;
    const tempYMin = yMin;
    const tempYMax = yMax;
    
    xMin = 1 - tempYMax;
    xMax = 1 - tempYMin;
    yMin = tempXMin;
    yMax = tempXMax;
  } else if (transform.rotate === 180) {
    const tempXMin = xMin;
    const tempXMax = xMax;
    const tempYMin = yMin;
    const tempYMax = yMax;

    xMin = 1 - tempXMax;
    xMax = 1 - tempXMin;
    yMin = 1 - tempYMax;
    yMax = 1 - tempYMin;
  } else if (transform.rotate === 270) {
    const tempXMin = xMin;
    const tempXMax = xMax;
    const tempYMin = yMin;
    const tempYMax = yMax;

    xMin = tempYMin;
    xMax = tempYMax;
    yMin = 1 - tempXMax;
    yMax = 1 - tempXMin;
  }

  return { xMin, yMin, xMax, yMax };
};

export default function Home() {
  // Config & Settings
  const [apiKey, setApiKey] = useState("");
  const [apiUrl, setApiUrl] = useState("https://api.moondream.ai/v1");
  const [showSettings, setShowSettings] = useState(false);

  // Multi-Image Queue States
  const [images, setImages] = useState<LabeledImage[]>([]);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);

  // Annotation states
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  
  // Loading & Progress
  const [statusMsg, setStatusMsg] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [suggestedLabelsText, setSuggestedLabelsText] = useState("");
  
  // Drawing configurations
  const [drawMode, setDrawMode] = useState(false);
  const [newBoxLabel, setNewBoxLabel] = useState("object");

  // Augmentation Options
  const [augmentations, setAugmentations] = useState<AugmentationSettings>({
    horizontalFlip: false,
    verticalFlip: false,
    rotate90: false,
    rotate180: false,
    rotate270: false,
    grayscale: false,
    blur: false,
  });

  // Roboflow-inspired extra options
  const [showGrid, setShowGrid] = useState(false);
  const [trainRatio, setTrainRatio] = useState(80); // 80% train, 20% validation

  // Load configuration on mount
  useEffect(() => {
    const savedKey = localStorage.getItem("moondream_api_key");
    const savedUrl = localStorage.getItem("moondream_api_url");
    if (savedKey) setApiKey(savedKey);
    if (savedUrl) setApiUrl(savedUrl);
  }, []);

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("moondream_api_key", apiKey);
    localStorage.setItem("moondream_api_url", apiUrl);
    setShowSettings(false);
    setStatusMsg("Connection parameters updated.");
    setTimeout(() => setStatusMsg(""), 3000);
  };

  const navigateQueue = (direction: "next" | "prev") => {
    if (images.length <= 1 || !activeImageId) return;
    const currentIndex = images.findIndex((img) => img.id === activeImageId);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;
    if (direction === "next") {
      nextIndex = (currentIndex + 1) % images.length;
    } else {
      nextIndex = (currentIndex - 1 + images.length) % images.length;
    }
    setActiveImageId(images[nextIndex].id);
    setSelectedBoxId(null);
  };

  // Find currently active image
  const activeImage = images.find((img) => img.id === activeImageId) || null;

  // Calculate class distribution across all images in the queue
  const getClassStats = () => {
    const stats: Record<string, number> = {};
    images.forEach((img) => {
      img.boxes.forEach((box) => {
        stats[box.label] = (stats[box.label] || 0) + 1;
      });
    });
    return stats;
  };

  // Keyboard Shortcuts Hook
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (activeEl && (
        activeEl.tagName === "INPUT" || 
        activeEl.tagName === "TEXTAREA" || 
        activeEl.getAttribute("contenteditable") === "true"
      )) {
        return; // Ignore key shortcuts when user is typing in text fields
      }

      if (e.key === "w" || e.key === "W") {
        setDrawMode((prev) => !prev);
      } else if (e.key === "d" || e.key === "D" || e.key === "ArrowRight") {
        navigateQueue("next");
      } else if (e.key === "a" || e.key === "A" || e.key === "ArrowLeft") {
        navigateQueue("prev");
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedBoxId && activeImage) {
          const updatedBoxes = activeImage.boxes.filter((b) => b.id !== selectedBoxId);
          updateActiveImageBoxes(updatedBoxes);
          setSelectedBoxId(null);
        }
      } else if (e.key === "Escape") {
        setSelectedBoxId(null);
        setDrawMode(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [images, activeImageId, selectedBoxId, activeImage]);

  // Handle Multi-file Uploads
  const handleMultipleFiles = (files: FileList) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return;

      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const newImg: LabeledImage = {
          id: `img-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: file.name,
          url: result,
          boxes: [],
        };
        setImages((prev) => {
          const updated = [...prev, newImg];
          if (updated.length === 1) {
            setActiveImageId(newImg.id);
          }
          return updated;
        });
      };
      reader.readAsDataURL(file);
    });
    setStatusMsg("Images added to queue.");
  };

  const handleImageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleMultipleFiles(e.target.files);
    }
  };

  // Drag & Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      handleMultipleFiles(e.dataTransfer.files);
    }
  };

  // Update boxes for current active image
  const updateActiveImageBoxes = (newBoxes: BoundingBox[]) => {
    if (!activeImageId) return;
    setImages(
      images.map((img) => (img.id === activeImageId ? { ...img, boxes: newBoxes } : img))
    );
  };

  // Clear a single image from queue
  const removeImage = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = images.filter((img) => img.id !== id);
    setImages(updated);
    if (activeImageId === id) {
      setActiveImageId(updated.length > 0 ? updated[0].id : null);
      setSelectedBoxId(null);
    }
  };

  // VLM `/query` to suggest labels for active image
  const suggestObjects = async () => {
    if (!activeImage) return;

    setIsProcessing(true);
    setStatusMsg(`Analyzing image "${activeImage.name}"...`);

    try {
      const response = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: activeImage.url,
          question: "List all main individual objects visible in this image. Return your answer as a simple comma-separated list of singular object names (e.g. car, person, dog, bicycle). Do not use full sentences or punctuation.",
          api_key: apiKey,
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const labels = data.answer || "";
      setSuggestedLabelsText(labels);
      setStatusMsg(`Suggested labels: ${labels}`);
    } catch (error: any) {
      console.error(error);
      setStatusMsg(`Error: ${error.message || "Failed to analyze image."}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // VLM `/detect` to fetch bounding box coordinates
  const autoDetectLabels = async () => {
    if (!activeImage || !suggestedLabelsText) return;

    const labelsArray = suggestedLabelsText
      .split(",")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (labelsArray.length === 0) return;

    setIsProcessing(true);
    const updatedBoxes = [...activeImage.boxes];

    try {
      for (let i = 0; i < labelsArray.length; i++) {
        const label = labelsArray[i];
        setStatusMsg(`Detecting: "${label}" (${i + 1}/${labelsArray.length})...`);

        const response = await fetch("/api/detect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image_url: activeImage.url,
            object: label,
            api_key: apiKey,
          }),
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error);

        const detectedObjects = data.objects || [];
        detectedObjects.forEach((obj: any, idx: number) => {
          const color = BOX_COLORS[(updatedBoxes.length) % BOX_COLORS.length];
          updatedBoxes.push({
            id: `box-${Date.now()}-${idx}-${label.replace(/\s+/g, "-")}`,
            label,
            xMin: obj.x_min,
            yMin: obj.y_min,
            xMax: obj.x_max,
            yMax: obj.y_max,
            color,
          });
        });
      }

      updateActiveImageBoxes(updatedBoxes);
      setStatusMsg("Auto-detection complete!");
    } catch (error: any) {
      console.error(error);
      setStatusMsg(`Error: ${error.message || "Failed to detect objects."}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // VLM `/segment` for Selected Box mask generating (Moondream 3)
  const autoSegmentSelectedBox = async () => {
    if (!activeImage || !selectedBoxId) return;

    const targetBox = activeImage.boxes.find((b) => b.id === selectedBoxId);
    if (!targetBox) return;

    setIsProcessing(true);
    setStatusMsg(`Generating mask for: "${targetBox.label}"...`);

    try {
      const response = await fetch("/api/segment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: activeImage.url,
          object: targetBox.label,
          api_key: apiKey,
        }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      if (data.path) {
        const updatedBoxes = activeImage.boxes.map((b) =>
          b.id === selectedBoxId ? { ...b, segmentationPath: data.path } : b
        );
        updateActiveImageBoxes(updatedBoxes);
        setStatusMsg(`Mask applied to "${targetBox.label}"!`);
      } else {
        setStatusMsg(`No segmentation path returned for: "${targetBox.label}".`);
      }
    } catch (error: any) {
      console.error(error);
      setStatusMsg(`Error: ${error.message || "Failed to segment."}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Toggle single augmentation state
  const toggleAugmentation = (key: keyof AugmentationSettings) => {
    setAugmentations((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Generate COCO JSON Dataset
  const exportCOCO = () => {
    if (images.length === 0) return;

    const uniqueLabels = Array.from(
      new Set(images.flatMap((img) => img.boxes.map((b) => b.label)))
    );

    const categories = uniqueLabels.map((name, idx) => ({
      id: idx + 1,
      name,
      supercategory: "object",
    }));

    const cocoData = {
      info: {
        description: "Moondream Multi-Image Dataset",
        date_created: new Date().toISOString(),
      },
      images: images.map((img, idx) => ({
        id: idx + 1,
        width: 800,
        height: 600,
        file_name: img.name,
      })),
      categories,
      annotations: images.flatMap((img, imgIdx) => 
        img.boxes.map((box, boxIdx) => {
          const categoryId = uniqueLabels.indexOf(box.label) + 1;
          const x = box.xMin * 800;
          const y = box.yMin * 600;
          const width = (box.xMax - box.xMin) * 800;
          const height = (box.yMax - box.yMin) * 600;

          return {
            id: imgIdx * 1000 + boxIdx + 1,
            image_id: imgIdx + 1,
            category_id: categoryId,
            bbox: [x, y, width, height],
            area: width * height,
            segmentation: box.segmentationPath ? [box.segmentationPath] : [],
            iscrowd: 0,
          };
        })
      ),
    };

    const blob = new Blob([JSON.stringify(cocoData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "coco_dataset.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Generate and download a ZIP file of the annotated dataset containing original + augmented items
  const exportYOLOZip = async () => {
    if (images.length === 0) return;

    setIsProcessing(true);
    setStatusMsg("Compiling ZIP archive and applying canvas augmentations...");

    try {
      const zip = new JSZip();
      const trainImagesFolder = zip.folder("train/images");
      const trainLabelsFolder = zip.folder("train/labels");
      const valImagesFolder = zip.folder("val/images");
      const valLabelsFolder = zip.folder("val/labels");

      if (!trainImagesFolder || !trainLabelsFolder || !valImagesFolder || !valLabelsFolder) {
        throw new Error("Failed to create ZIP directories");
      }

      // Extract unique labels across all images
      const uniqueLabels = Array.from(
        new Set(images.flatMap((img) => img.boxes.map((b) => b.label)))
      );

      // Create dataset.yaml
      const classYaml = uniqueLabels.map((name, idx) => `  ${idx}: ${name}`).join("\n");
      const yamlContent = `path: ./\ntrain: train/images\nval: val/images\n\nnc: ${uniqueLabels.length}\nnames:\n${classYaml}`;
      zip.file("dataset.yaml", yamlContent);

      // Deterministic partition: first trainCount images go to train, rest to val
      const trainCount = Math.max(1, Math.round((images.length * trainRatio) / 100));

      // Process each image in the queue
      for (let idx = 0; idx < images.length; idx++) {
        const imgInfo = images[idx];
        const isVal = idx >= trainCount;
        const imagesFolder = isVal ? valImagesFolder : trainImagesFolder;
        const labelsFolder = isVal ? valLabelsFolder : trainLabelsFolder;

        // Base filename helper
        const baseName = imgInfo.name.substring(0, imgInfo.name.lastIndexOf(".")) || imgInfo.name;
        
        // 1. Save Original Image & Labels
        const [_, base64Data] = imgInfo.url.split(",", 2);
        imagesFolder.file(`${baseName}.jpg`, base64Data, { base64: true });

        const originalYoloTxt = imgInfo.boxes.map((box) => {
          const classId = uniqueLabels.indexOf(box.label);
          const w = box.xMax - box.xMin;
          const h = box.yMax - box.yMin;
          const xc = box.xMin + w / 2;
          const yc = box.yMin + h / 2;
          return `${classId} ${xc.toFixed(6)} ${yc.toFixed(6)} ${w.toFixed(6)} ${h.toFixed(6)}`;
        }).join("\n");
        labelsFolder.file(`${baseName}.txt`, originalYoloTxt);

        // 2. Define combinations of augmentations to generate
        const activeTransforms: Array<{
          suffix: string;
          flipH?: boolean;
          flipV?: boolean;
          rotate?: 90 | 180 | 270;
          grayscale?: boolean;
          blur?: boolean;
        }> = [];

        if (augmentations.horizontalFlip) {
          activeTransforms.push({ suffix: "_aug_fliph", flipH: true });
        }
        if (augmentations.verticalFlip) {
          activeTransforms.push({ suffix: "_aug_flipv", flipV: true });
        }
        if (augmentations.rotate90) {
          activeTransforms.push({ suffix: "_aug_rot90", rotate: 90 });
        }
        if (augmentations.rotate180) {
          activeTransforms.push({ suffix: "_aug_rot180", rotate: 180 });
        }
        if (augmentations.rotate270) {
          activeTransforms.push({ suffix: "_aug_rot270", rotate: 270 });
        }
        if (augmentations.grayscale) {
          activeTransforms.push({ suffix: "_aug_gray", grayscale: true });
        }
        if (augmentations.blur) {
          activeTransforms.push({ suffix: "_aug_blur", blur: true });
        }

        // Apply transformations sequentially using HTML5 Canvas
        for (const transform of activeTransforms) {
          setStatusMsg(`Augmenting: ${baseName}${transform.suffix}...`);

          // Apply image filter/rotate/flip on canvas
          const augDataUrl = await applyImageTransformations(imgInfo.url, transform);
          const [__, augBase64] = augDataUrl.split(",", 2);
          imagesFolder.file(`${baseName}${transform.suffix}.jpg`, augBase64, { base64: true });

          // Apply coordinates transformations
          const augYoloTxt = imgInfo.boxes.map((box) => {
            const classId = uniqueLabels.indexOf(box.label);
            const { xMin, yMin, xMax, yMax } = transformCoordinates(box, transform);
            const w = xMax - xMin;
            const h = yMax - yMin;
            const xc = xMin + w / 2;
            const yc = yMin + h / 2;
            return `${classId} ${xc.toFixed(6)} ${yc.toFixed(6)} ${w.toFixed(6)} ${h.toFixed(6)}`;
          }).join("\n");

          labelsFolder.file(`${baseName}${transform.suffix}.txt`, augYoloTxt);
        }
      }

      setStatusMsg("Generating ZIP file...");
      const content = await zip.generateAsync({ type: "blob" });
      const downloadUrl = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = "dataset_yolo.zip";
      a.click();
      URL.revokeObjectURL(downloadUrl);
      setStatusMsg("ZIP compilation complete!");

    } catch (err: any) {
      console.error(err);
      setStatusMsg(`Export failed: ${err.message || err}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-[#fafafa] flex flex-col font-sans select-none relative">
      
      {/* Strict Monochrome Border Header */}
      <header className="border-b border-[#27272a] bg-[#09090b] px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <Link href="/" className="flex items-center space-x-3 hover:opacity-80 transition select-none cursor-pointer">
          <div className="w-9 h-9 rounded-md bg-[#ffffff] text-[#09090b] flex items-center justify-center font-black text-sm">
            MD
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wider uppercase text-[#ffffff]">
              Moondream Annotation Studio
            </h1>
            <p className="text-[10px] text-[#a1a1aa] uppercase tracking-widest mt-0.5">
              Local VLM Dataset Curator
            </p>
          </div>
        </Link>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-3 py-1.5 rounded-md bg-[#18181b] hover:bg-[#27272a] text-xs font-semibold border border-[#27272a] transition duration-150 flex items-center space-x-1.5 text-[#e4e4e7]"
            id="settings-btn"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Connection config</span>
          </button>
        </div>
      </header>

      {/* Main Grid Workspace */}
      <div className="flex-1 p-6 flex flex-col lg:flex-row gap-6 max-w-[1400px] mx-auto w-full">
        
        {/* Column 1: Image Queue List */}
        <aside className="w-full lg:w-[260px] flex flex-col gap-4 border border-[#27272a] bg-[#09090b] p-4 rounded-xl">
          <div className="flex items-center justify-between border-b border-[#27272a] pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Image Queue ({images.length})</span>
            </h3>
          </div>

          {/* Add Files Dropzone */}
          <div
            className="border border-dashed border-[#27272a] hover:border-[#ffffff]/50 bg-[#18181b]/30 hover:bg-[#18181b]/60 rounded-lg p-4 text-center cursor-pointer transition flex flex-col items-center justify-center py-6"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => document.getElementById("multi-upload")?.click()}
          >
            <input
              id="multi-upload"
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageInput}
              className="hidden"
            />
            <Upload className="w-5 h-5 text-[#a1a1aa] mb-2" />
            <span className="text-[10px] font-bold text-[#fafafa] uppercase">Upload Images</span>
            <span className="text-[9px] text-[#71717a] mt-0.5">Drag multiple files here</span>
          </div>

          {/* Scrollable Thumbnails list */}
          <div className="flex-1 overflow-y-auto max-h-[450px] flex flex-col gap-2 pr-1">
            {images.length === 0 ? (
              <div className="text-center text-[#71717a] text-[10px] uppercase py-8 tracking-wider my-auto">
                Queue is empty
              </div>
            ) : (
              images.map((img) => {
                const isActive = img.id === activeImageId;
                const hasLabels = img.boxes.length > 0;
                
                return (
                  <div
                    key={img.id}
                    onClick={() => {
                      setActiveImageId(img.id);
                      setSelectedBoxId(null);
                    }}
                    className={`group p-2 rounded-lg border flex items-center gap-2 cursor-pointer transition ${
                      isActive 
                        ? "bg-[#18181b] border-[#ffffff]" 
                        : "bg-[#09090b] border-[#27272a] hover:border-[#3f3f46]"
                    }`}
                  >
                    {/* Tiny Image Preview */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.name}
                      className="w-10 h-10 object-cover rounded bg-slate-900 border border-[#27272a]"
                    />
                    
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <span className="text-[11px] font-medium text-[#fafafa] truncate block">
                        {img.name}
                      </span>
                      <span className="text-[9px] text-[#a1a1aa] uppercase mt-0.5 flex items-center space-x-1">
                        {hasLabels ? (
                          <>
                            <Check className="w-2.5 h-2.5 text-[#ffffff] stroke-[3]" />
                            <span>{img.boxes.length} labels</span>
                          </>
                        ) : (
                          <span className="text-[#71717a]">Unlabeled</span>
                        )}
                      </span>
                    </div>

                    <button
                      onClick={(e) => removeImage(img.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#71717a] hover:text-[#ffffff] rounded transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Column 2: Main Image Canvas Workspace */}
        <section className="flex-1 flex flex-col gap-4 min-w-0">
          {showSettings && (
            <div className="p-4 bg-[#18181b] rounded-xl border border-[#27272a] flex flex-col gap-4 duration-150 animate-in fade-in">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#ffffff] flex items-center space-x-1.5">
                <Settings className="w-3.5 h-3.5 text-[#ffffff]" />
                <span>Moondream Connection Parameters</span>
              </h3>
              <form onSubmit={saveSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] text-[#a1a1aa] font-bold uppercase tracking-wider mb-1">X-Moondream-Auth Key</label>
                  <input
                    type="password"
                    placeholder="Enter API Key (Optional for local)"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded px-3 py-2 text-xs text-[#fafafa] focus:outline-none focus:border-[#ffffff]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#a1a1aa] font-bold uppercase tracking-wider mb-1">API Endpoint URL</label>
                  <input
                    type="text"
                    placeholder="https://api.moondream.ai/v1"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="w-full bg-[#09090b] border border-[#27272a] rounded px-3 py-2 text-xs text-[#fafafa] focus:outline-none focus:border-[#ffffff]"
                  />
                  <span className="text-[9px] text-[#71717a] mt-1 block">Set to http://localhost:2020/v1 to use local Photon.</span>
                </div>
                <div className="md:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="px-3 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-xs font-bold border border-[#27272a]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded bg-[#ffffff] hover:bg-[#e4e4e7] text-[#09090b] text-xs font-bold transition"
                  >
                    Apply
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeImage ? (
            <div className="flex-1 flex flex-col gap-4">
              {/* Canvas Toolbar */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-[#09090b] px-4 py-2 gap-2 rounded-xl border border-[#27272a] text-xs">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setDrawMode(!drawMode)}
                    className={`px-3 py-1.5 rounded-lg border font-bold transition flex items-center space-x-1.5 uppercase tracking-wider ${
                      drawMode
                        ? "bg-[#ffffff] text-[#09090b] border-[#ffffff]"
                        : "bg-[#18181b] text-[#a1a1aa] border-[#27272a] hover:border-[#3f3f46]"
                    }`}
                  >
                    <span>{drawMode ? "Draw Mode: ON" : "Draw Mode: OFF"}</span>
                    <span className="text-[9px] opacity-60">(W)</span>
                  </button>
                  <button
                    onClick={() => setShowGrid(!showGrid)}
                    className={`px-3 py-1.5 rounded-lg border font-bold transition flex items-center space-x-1.5 uppercase tracking-wider ${
                      showGrid
                        ? "bg-[#ffffff] text-[#09090b] border-[#ffffff]"
                        : "bg-[#18181b] text-[#a1a1aa] border-[#27272a] hover:border-[#3f3f46]"
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5 mr-1 inline" />
                    <span>Grid Overlay</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] text-[#71717a] uppercase tracking-wider">Shortcuts:</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#18181b] border border-[#27272a] text-[#a1a1aa] text-[9px] font-mono">A/D: Navigate</kbd>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#18181b] border border-[#27272a] text-[#a1a1aa] text-[9px] font-mono">Del: Delete</kbd>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#18181b] border border-[#27272a] text-[#a1a1aa] text-[9px] font-mono">Esc: Deselect</kbd>
                </div>
              </div>

              <ImageCanvas
                imageUrl={activeImage.url}
                boxes={activeImage.boxes}
                selectedBoxId={selectedBoxId}
                onSelectBox={setSelectedBoxId}
                onUpdateBoxes={updateActiveImageBoxes}
                drawMode={drawMode}
                newBoxLabel={newBoxLabel}
                showGrid={showGrid}
              />
              
              <div className="flex justify-between items-center bg-[#09090b] px-4 py-2.5 rounded-xl border border-[#27272a]">
                <button
                  onClick={() => {
                    setImages([]);
                    setActiveImageId(null);
                    setSelectedBoxId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-950/20 hover:bg-red-900/30 text-red-400 border border-red-900/40 text-xs font-bold transition uppercase tracking-wider"
                >
                  Clear Queue
                </button>
                <div className="text-[10px] text-[#a1a1aa] uppercase tracking-wider">
                  Active image: <span className="font-bold text-[#fafafa]">{activeImage.name}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 border-2 border-dashed border-[#27272a] bg-[#18181b]/10 rounded-2xl flex flex-col items-center justify-center p-12 text-center min-h-[400px]">
              <ImageIcon className="w-10 h-10 text-[#71717a] mb-4" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#fafafa]">No active image</h3>
              <p className="text-[10px] text-[#a1a1aa] mt-1 uppercase max-w-xs">Upload images from the left queue to get started.</p>
            </div>
          )}

          {/* Server status monitor */}
          {statusMsg && (
            <div className="p-3 bg-[#09090b] border border-[#27272a] rounded-xl flex items-center space-x-3 text-xs">
              <span className={`w-1.5 h-1.5 rounded-full ${isProcessing ? "bg-[#ffffff] animate-ping" : "bg-[#a1a1aa]"}`}></span>
              <span className="text-[#a1a1aa] font-mono text-[10px] uppercase tracking-wider">{statusMsg}</span>
            </div>
          )}
        </section>

        {/* Column 3: Tools & Export Panels */}
        <aside className="w-full lg:w-[320px] flex flex-col gap-6">
          
          {/* VLM Tools */}
          <div className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 flex flex-col gap-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5 border-b border-[#27272a] pb-2">
              <Play className="w-3.5 h-3.5 text-[#ffffff]" />
              <span>VLM Auto-Detection</span>
            </h3>

            <div className="flex flex-col gap-3">
              <button
                disabled={!activeImage || isProcessing}
                onClick={suggestObjects}
                className="w-full py-2 rounded-md bg-[#18181b] hover:bg-[#27272a] border border-[#27272a] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold tracking-wider uppercase transition text-[#fafafa]"
              >
                1. Auto-Suggest Labels
              </button>

              <textarea
                rows={2}
                disabled={!activeImage || isProcessing}
                value={suggestedLabelsText}
                onChange={(e) => setSuggestedLabelsText(e.target.value)}
                placeholder="Suggested labels (e.g. car, person)"
                className="w-full bg-[#09090b] border border-[#27272a] rounded p-2 text-xs text-[#fafafa] focus:outline-none focus:border-[#ffffff] resize-none"
              />

              <button
                disabled={!activeImage || !suggestedLabelsText || isProcessing}
                onClick={autoDetectLabels}
                className="w-full py-2 rounded-md bg-[#ffffff] hover:bg-[#e4e4e7] text-[#09090b] disabled:opacity-40 disabled:pointer-events-none text-xs font-black tracking-wider uppercase transition"
              >
                2. Run Auto-Detection
              </button>

              <button
                disabled={!activeImage || !selectedBoxId || isProcessing}
                onClick={autoSegmentSelectedBox}
                className="w-full py-1.5 rounded-md bg-[#18181b] hover:bg-[#27272a] text-[#fafafa] border border-[#27272a] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold tracking-wider uppercase transition"
              >
                Auto-Segment Mask (M3)
              </button>
            </div>
          </div>

          {/* Manual Tools & Box Lists */}
          <div className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 flex flex-col gap-4 flex-1 min-h-[220px]">
            <div className="flex items-center justify-between border-b border-[#27272a] pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>Annotations ({activeImage?.boxes.length || 0})</span>
              </h3>

              <button
                disabled={!activeImage}
                onClick={() => setDrawMode(!drawMode)}
                className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border transition ${
                  drawMode
                    ? "bg-[#ffffff] text-[#09090b] border-[#ffffff]"
                    : "bg-[#18181b] text-[#a1a1aa] border-[#27272a] hover:border-[#3f3f46]"
                }`}
              >
                {drawMode ? "Draw: ON" : "Draw manual box"}
              </button>
            </div>

            {drawMode && (
              <div className="bg-[#18181b] p-2.5 rounded border border-[#27272a] flex flex-col gap-1">
                <label className="text-[9px] uppercase tracking-wider text-[#71717a] font-bold">Manual Draw Label Name:</label>
                <input
                  type="text"
                  value={newBoxLabel}
                  onChange={(e) => setNewBoxLabel(e.target.value)}
                  className="w-full bg-[#09090b] border border-[#27272a] rounded px-2 py-1 text-xs text-[#fafafa] focus:outline-none focus:border-[#ffffff]"
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto max-h-[220px] flex flex-col gap-1.5 pr-1">
              {!activeImage || activeImage.boxes.length === 0 ? (
                <div className="text-center text-[#71717a] text-[10px] uppercase tracking-wider my-auto py-8">
                  Empty list
                </div>
              ) : (
                activeImage.boxes.map((box) => {
                  const isSelected = selectedBoxId === box.id;
                  return (
                    <div
                      key={box.id}
                      onClick={() => setSelectedBoxId(isSelected ? null : box.id)}
                      className={`p-2 rounded-lg border flex items-center justify-between transition cursor-pointer ${
                        isSelected
                          ? "bg-[#18181b] border-[#ffffff]"
                          : "bg-[#09090b] border-[#27272a] hover:border-[#3f3f46]"
                      }`}
                    >
                      <div className="flex items-center space-x-2 flex-1 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: box.color }}
                        ></span>
                        <input
                          type="text"
                          value={box.label}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const newBoxes = activeImage.boxes.map((b) =>
                              b.id === box.id ? { ...b, label: e.target.value } : b
                            );
                            updateActiveImageBoxes(newBoxes);
                          }}
                          className="bg-transparent border-0 font-medium text-xs text-[#fafafa] focus:outline-none focus:ring-0 w-full min-w-0"
                        />
                      </div>
                      <div className="flex items-center space-x-2 ml-1">
                        {box.segmentationPath && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-[#18181b] border border-[#27272a] text-[#ffffff]">
                            MASK
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            updateActiveImageBoxes(activeImage.boxes.filter((b) => b.id !== box.id));
                            if (selectedBoxId === box.id) setSelectedBoxId(null);
                          }}
                          className="p-1 text-[#71717a] hover:text-[#ffffff] rounded transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Class Distribution Stats */}
          <div className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 flex flex-col gap-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5 border-b border-[#27272a] pb-2">
              <Layers className="w-3.5 h-3.5" />
              <span>Class Distribution ({Object.keys(getClassStats()).length} classes)</span>
            </h3>
            <div className="flex flex-col gap-2 max-h-[150px] overflow-y-auto pr-1">
              {Object.keys(getClassStats()).length === 0 ? (
                <div className="text-center text-[#71717a] text-[10px] uppercase py-4 tracking-wider">
                  No classes found
                </div>
              ) : (
                Object.entries(getClassStats()).map(([label, count]) => (
                  <div key={label} className="flex justify-between items-center text-xs py-1.5 px-2.5 bg-[#18181b]/50 border border-[#27272a] rounded">
                    <span className="font-medium text-[#fafafa] truncate">{label}</span>
                    <span className="text-[10px] font-mono font-bold text-[#fafafa] bg-[#27272a] px-2 py-0.5 rounded">
                      {count} {count === 1 ? "instance" : "instances"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Dataset Augmentation and Exporter */}
          <div className="bg-[#09090b] border border-[#27272a] rounded-xl p-5 flex flex-col gap-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#a1a1aa] flex items-center space-x-1.5 border-b border-[#27272a] pb-2">
              <Layers className="w-3.5 h-3.5" />
              <span>Augmentation Parameters</span>
            </h3>

            {/* Augmentations Checkboxes */}
            <div className="flex flex-col gap-2">
              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.horizontalFlip}
                  onChange={() => toggleAugmentation("horizontalFlip")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0 focus:ring-offset-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold">Horizontal Flip</span>
              </label>

              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.verticalFlip}
                  onChange={() => toggleAugmentation("verticalFlip")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold">Vertical Flip</span>
              </label>

              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.rotate90}
                  onChange={() => toggleAugmentation("rotate90")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold">Rotate 90° CW</span>
              </label>

              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.rotate180}
                  onChange={() => toggleAugmentation("rotate180")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold">Rotate 180°</span>
              </label>

              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.rotate270}
                  onChange={() => toggleAugmentation("rotate270")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold">Rotate 270° CW</span>
              </label>

              <div className="border-t border-[#27272a] my-1"></div>

              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.grayscale}
                  onChange={() => toggleAugmentation("grayscale")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold text-[#a1a1aa]">Grayscale Filter</span>
              </label>

              <label className="flex items-center space-x-2 text-xs text-[#fafafa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={augmentations.blur}
                  onChange={() => toggleAugmentation("blur")}
                  className="rounded border-[#27272a] bg-[#09090b] text-[#ffffff] focus:ring-0"
                />
                <span className="uppercase text-[10px] tracking-wider font-semibold text-[#a1a1aa]">Blur Filter</span>
              </label>
            </div>

            {/* Train/Val Split Slider */}
            <div className="border-t border-[#27272a] pt-3">
              <div className="flex justify-between items-center mb-1">
                <span className="uppercase text-[10px] tracking-wider font-semibold text-[#a1a1aa]">Train / Val Split</span>
                <span className="text-[10px] font-mono font-bold text-[#fafafa]">{trainRatio}% / {100 - trainRatio}%</span>
              </div>
              <input
                type="range"
                min="50"
                max="100"
                step="5"
                value={trainRatio}
                onChange={(e) => setTrainRatio(parseInt(e.target.value))}
                className="w-full h-1 bg-[#27272a] rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>

            {/* Exporter Exclusions */}
            <div className="border-t border-[#27272a] pt-3 flex flex-col gap-2">
              <button
                disabled={images.length === 0 || isProcessing}
                onClick={exportYOLOZip}
                className="w-full py-2.5 rounded-md bg-[#ffffff] hover:bg-[#e4e4e7] text-[#09090b] disabled:opacity-40 disabled:pointer-events-none text-xs font-black tracking-wider uppercase transition flex items-center justify-center space-x-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export YOLO ZIP</span>
              </button>

              <button
                disabled={images.length === 0 || isProcessing}
                onClick={exportCOCO}
                className="w-full py-1.5 rounded-md bg-[#18181b] hover:bg-[#27272a] border border-[#27272a] text-[#fafafa] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold tracking-wider uppercase transition flex items-center justify-center space-x-1.5"
              >
                <span>Export COCO JSON</span>
              </button>
            </div>
          </div>

        </aside>

      </div>

      <footer className="border-t border-[#27272a] bg-[#09090b] text-[#71717a] py-4 text-center text-[10px] uppercase tracking-wider">
        <span>© 2026 Moondream Annotation Studio. Pure Monochrome Dataset Curator.</span>
      </footer>

    </main>
  );
}
