"use client";

import React, { useRef, useState, useEffect } from "react";

export interface BoundingBox {
  id: string;
  label: string;
  xMin: number; // 0 to 1
  yMin: number; // 0 to 1
  xMax: number; // 0 to 1
  yMax: number; // 0 to 1
  color: string;
  segmentationPath?: string; // Moondream 3 normalized SVG path
}

interface ImageCanvasProps {
  imageUrl: string;
  boxes: BoundingBox[];
  selectedBoxId: string | null;
  onSelectBox: (id: string | null) => void;
  onUpdateBoxes: (boxes: BoundingBox[]) => void;
  drawMode: boolean;
  newBoxLabel: string;
  showGrid?: boolean;
}

// Curated monochrome colors for bounding boxes
export const BOX_COLORS = [
  "#FFFFFF", // Pure White
  "#E4E4E7", // Zinc 200
  "#D4D4D8", // Zinc 300
  "#A1A1AA", // Zinc 400
  "#71717A", // Zinc 500
  "#52525B", // Zinc 600
  "#F4F4F5", // Zinc 100
  "#CCCCCC", // Muted Gray
];


export default function ImageCanvas({
  imageUrl,
  boxes,
  selectedBoxId,
  onSelectBox,
  onUpdateBoxes,
  drawMode,
  newBoxLabel,
  showGrid = false,
}: ImageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState({ x: 0, y: 0 });
  const [drawCurrent, setDrawCurrent] = useState({ x: 0, y: 0 });

  // Handle Dragging of Box or Resizing Handles
  const [dragState, setDragState] = useState<{
    type: "move" | "resize";
    boxId: string;
    handle?: string; // "tl" | "tr" | "bl" | "br"
    startX: number;
    startY: number;
    originalBox: BoundingBox;
  } | null>(null);

  // Update dimensions when image loads or window resizes
  const updateDimensions = () => {
    if (imgRef.current) {
      const rect = imgRef.current.getBoundingClientRect();
      setDimensions({ width: rect.width, height: rect.height });
    }
  };

  useEffect(() => {
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  const handleImageLoad = () => {
    updateDimensions();
  };

  // Convert client coordinates to normalized coordinates (0 to 1) relative to image
  const getNormalizedCoords = (e: React.MouseEvent) => {
    if (!imgRef.current) return { x: 0, y: 0 };
    const rect = imgRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  // Mouse Down: Start Drawing or start Dragging/Resizing
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!imgRef.current || dimensions.width === 0) return;

    const coords = getNormalizedCoords(e);

    // If Draw Mode is enabled, start drawing a new box
    if (drawMode) {
      setIsDrawing(true);
      setDrawStart(coords);
      setDrawCurrent(coords);
      onSelectBox(null);
      e.preventDefault();
      return;
    }
  };

  // Mouse Move: Update Drawing, Dragging or Resizing
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!imgRef.current || dimensions.width === 0) return;

    const coords = getNormalizedCoords(e);

    if (isDrawing) {
      setDrawCurrent(coords);
      e.preventDefault();
      return;
    }

    if (dragState) {
      const deltaX = coords.x - dragState.startX;
      const deltaY = coords.y - dragState.startY;
      const { originalBox } = dragState;

      let updatedBox = { ...originalBox };

      if (dragState.type === "move") {
        const width = originalBox.xMax - originalBox.xMin;
        const height = originalBox.yMax - originalBox.yMin;

        // Keep box within 0-1 bounds
        let newXMin = originalBox.xMin + deltaX;
        let newYMin = originalBox.yMin + deltaY;
        let newXMax = newXMin + width;
        let newYMax = newYMin + height;

        if (newXMin < 0) {
          newXMin = 0;
          newXMax = width;
        } else if (newXMax > 1) {
          newXMax = 1;
          newXMin = 1 - width;
        }

        if (newYMin < 0) {
          newYMin = 0;
          newYMax = height;
        } else if (newYMax > 1) {
          newYMax = 1;
          newYMin = 1 - height;
        }

        updatedBox.xMin = newXMin;
        updatedBox.yMin = newYMin;
        updatedBox.xMax = newXMax;
        updatedBox.yMax = newYMax;
      } else if (dragState.type === "resize" && dragState.handle) {
        // Handle resizing based on active handle corner
        const handle = dragState.handle;
        if (handle === "tl") {
          updatedBox.xMin = Math.min(originalBox.xMax - 0.01, originalBox.xMin + deltaX);
          updatedBox.yMin = Math.min(originalBox.yMax - 0.01, originalBox.yMin + deltaY);
        } else if (handle === "tr") {
          updatedBox.xMax = Math.max(originalBox.xMin + 0.01, originalBox.xMax + deltaX);
          updatedBox.yMin = Math.min(originalBox.yMax - 0.01, originalBox.yMin + deltaY);
        } else if (handle === "bl") {
          updatedBox.xMin = Math.min(originalBox.xMax - 0.01, originalBox.xMin + deltaX);
          updatedBox.yMax = Math.max(originalBox.yMin + 0.01, originalBox.yMax + deltaY);
        } else if (handle === "br") {
          updatedBox.xMax = Math.max(originalBox.xMin + 0.01, originalBox.xMax + deltaX);
          updatedBox.yMax = Math.max(originalBox.yMin + 0.01, originalBox.yMax + deltaY);
        }
      }

      const updatedBoxes = boxes.map((b) => (b.id === updatedBox.id ? updatedBox : b));
      onUpdateBoxes(updatedBoxes);
      e.preventDefault();
    }
  };

  // Mouse Up: Finish action
  const handleMouseUp = (e: React.MouseEvent) => {
    if (isDrawing) {
      setIsDrawing(false);
      const xMin = Math.min(drawStart.x, drawCurrent.x);
      const yMin = Math.min(drawStart.y, drawCurrent.y);
      const xMax = Math.max(drawStart.x, drawCurrent.x);
      const yMax = Math.max(drawStart.y, drawCurrent.y);

      // Only save if the box has a minimum size (e.g. 5px wide/high)
      const widthPixels = (xMax - xMin) * dimensions.width;
      const heightPixels = (yMax - yMin) * dimensions.height;

      if (widthPixels > 8 && heightPixels > 8) {
        const color = BOX_COLORS[boxes.length % BOX_COLORS.length];
        const newBox: BoundingBox = {
          id: `box-${Date.now()}`,
          label: newBoxLabel || `Object ${boxes.length + 1}`,
          xMin,
          yMin,
          xMax,
          yMax,
          color,
        };
        onUpdateBoxes([...boxes, newBox]);
        onSelectBox(newBox.id);
      }
      e.preventDefault();
      return;
    }

    if (dragState) {
      setDragState(null);
      e.preventDefault();
    }
  };

  const startMove = (e: React.MouseEvent, box: BoundingBox) => {
    e.stopPropagation();
    onSelectBox(box.id);
    const coords = getNormalizedCoords(e);
    setDragState({
      type: "move",
      boxId: box.id,
      startX: coords.x,
      startY: coords.y,
      originalBox: box,
    });
  };

  const startResize = (e: React.MouseEvent, box: BoundingBox, handle: string) => {
    e.stopPropagation();
    const coords = getNormalizedCoords(e);
    setDragState({
      type: "resize",
      boxId: box.id,
      handle,
      startX: coords.x,
      startY: coords.y,
      originalBox: box,
    });
  };

  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  return (
    <div
      ref={containerRef}
      className="relative select-none max-w-full flex items-center justify-center bg-slate-950/40 rounded-xl overflow-hidden border border-slate-800"
      style={{ minHeight: "350px" }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Target Image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={imageUrl}
        alt="Annotation target"
        onLoad={handleImageLoad}
        className="max-w-full max-h-[70vh] object-contain shadow-2xl"
        onMouseDown={handleMouseDown}
        draggable={false}
      />

      {/* SVG Interaction Canvas */}
      {dimensions.width > 0 && (
        <svg
          width={dimensions.width}
          height={dimensions.height}
          className="absolute top-0 left-0 overflow-visible pointer-events-none select-none"
          style={{
            left: `${imgRef.current?.offsetLeft}px`,
            top: `${imgRef.current?.offsetTop}px`,
          }}
        >
          {/* Active Drawing Bounding Box */}
          {isDrawing && (
            <rect
              x={Math.min(drawStart.x, drawCurrent.x) * dimensions.width}
              y={Math.min(drawStart.y, drawCurrent.y) * dimensions.height}
              width={Math.abs(drawCurrent.x - drawStart.x) * dimensions.width}
              height={Math.abs(drawCurrent.y - drawStart.y) * dimensions.height}
              fill="rgba(76, 201, 240, 0.15)"
              stroke="#4CC9F0"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
          )}

          {/* Render Dotted Grid Lines (if showGrid is enabled) */}
          {showGrid && (
            <>
              {/* Vertical Grid Lines */}
              <line x1={0.2 * dimensions.width} y1={0} x2={0.2 * dimensions.width} y2={dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={0.4 * dimensions.width} y1={0} x2={0.4 * dimensions.width} y2={dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={0.6 * dimensions.width} y1={0} x2={0.6 * dimensions.width} y2={dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={0.8 * dimensions.width} y1={0} x2={0.8 * dimensions.width} y2={dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              
              {/* Horizontal Grid Lines */}
              <line x1={0} y1={0.2 * dimensions.height} x2={dimensions.width} y2={0.2 * dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={0} y1={0.4 * dimensions.height} x2={dimensions.width} y2={0.4 * dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={0} y1={0.6 * dimensions.height} x2={dimensions.width} y2={0.6 * dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={0} y1={0.8 * dimensions.height} x2={dimensions.width} y2={0.8 * dimensions.height} stroke="#27272a" strokeWidth="1" strokeDasharray="3 3" />
            </>
          )}

          {/* Render Segmentation Masks and Bounding Boxes */}
          {boxes.map((box) => {
            const isSelected = selectedBoxId === box.id;
            const x = box.xMin * dimensions.width;
            const y = box.yMin * dimensions.height;
            const w = (box.xMax - box.xMin) * dimensions.width;
            const h = (box.yMax - box.yMin) * dimensions.height;

            return (
              <g key={box.id} className="pointer-events-auto">
                {/* 1. Draw Segmentation Mask (if exists) */}
                {box.segmentationPath && (
                  <svg
                    viewBox="0 0 1 1"
                    width={dimensions.width}
                    height={dimensions.height}
                    className="absolute top-0 left-0 overflow-visible pointer-events-none"
                  >
                    <path
                      d={box.segmentationPath}
                      fill={hexToRgba(box.color, isSelected ? 0.35 : 0.2)}
                      stroke={box.color}
                      strokeWidth={isSelected ? "0.005" : "0.003"}
                    />
                  </svg>
                )}

                {/* 2. Bounding Box rectangle */}
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill="transparent"
                  stroke={box.color}
                  strokeWidth={isSelected ? 3 : 2}
                  className="cursor-move"
                  onMouseDown={(e) => startMove(e, box)}
                />

                {/* 3. Label tag */}
                <g transform={`translate(${x}, ${y - 25})`}>
                  <rect
                    x="0"
                    y="0"
                    width={box.label.length * 8 + 20}
                    height="20"
                    fill="#09090b"
                    stroke={box.color}
                    strokeWidth="1"
                    rx="3"
                    className="cursor-pointer"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onSelectBox(isSelected ? null : box.id);
                    }}
                  />
                  <text
                    x="8"
                    y="14"
                    fill="#FFFFFF"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="Inter, sans-serif"
                    className="select-none pointer-events-none"
                  >
                    {box.label}
                  </text>
                </g>

                {/* 4. Resizing handles (only for selected boxes) */}
                {isSelected && !drawMode && (
                  <>
                    {/* Top-Left */}
                    <circle
                      cx={x}
                      cy={y}
                      r="6"
                      fill="#FFFFFF"
                      stroke={box.color}
                      strokeWidth="2"
                      className="cursor-nwse-resize"
                      onMouseDown={(e) => startResize(e, box, "tl")}
                    />
                    {/* Top-Right */}
                    <circle
                      cx={x + w}
                      cy={y}
                      r="6"
                      fill="#FFFFFF"
                      stroke={box.color}
                      strokeWidth="2"
                      className="cursor-nesw-resize"
                      onMouseDown={(e) => startResize(e, box, "tr")}
                    />
                    {/* Bottom-Left */}
                    <circle
                      cx={x}
                      cy={y + h}
                      r="6"
                      fill="#FFFFFF"
                      stroke={box.color}
                      strokeWidth="2"
                      className="cursor-nesw-resize"
                      onMouseDown={(e) => startResize(e, box, "bl")}
                    />
                    {/* Bottom-Right */}
                    <circle
                      cx={x + w}
                      cy={y + h}
                      r="6"
                      fill="#FFFFFF"
                      stroke={box.color}
                      strokeWidth="2"
                      className="cursor-nwse-resize"
                      onMouseDown={(e) => startResize(e, box, "br")}
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
