import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Download,
  Grid3x3,
  Maximize2,
  Minimize2,
  RotateCcw,
  Tag,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BGI_COLOR_NAMES, rgbToHex } from '../bgi/constants';
import type { BGIEngine } from '../bgi/engine';
import type { CanvasResolution } from '../bgi/types';

interface GraphicsCanvasProps {
  engine: BGIEngine;
  renderTick: number;
  resolution: CanvasResolution;
  onResolutionChange: (res: CanvasResolution) => void;
  onClear: () => void;
}

export const GraphicsCanvas: React.FC<GraphicsCanvasProps> = ({
  engine,
  renderTick,
  resolution,
  onResolutionChange,
  onClear,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const bufferCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);

  const [mode, setMode] = useState<'normal' | 'pixel'>('normal');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [showGrid, setShowGrid] = useState(false);
  const [showAxes, setShowAxes] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    colorIndex: number;
    colorName: string;
    hex: string;
  } | null>(null);

  const drawDisplay = useCallback(() => {
    const display = displayCanvasRef.current;
    if (!display) return;
    const parent = display.parentElement;
    if (!parent) return;

    const dpr = window.devicePixelRatio || 1;
    const viewW = Math.max(240, parent.clientWidth);
    const viewH = Math.max(200, parent.clientHeight);

    if (display.width !== Math.round(viewW * dpr) || display.height !== Math.round(viewH * dpr)) {
      display.width = Math.round(viewW * dpr);
      display.height = Math.round(viewH * dpr);
    }

    const ctx = display.getContext('2d');
    if (!ctx) return;

    if (!bufferCanvasRef.current) {
      bufferCanvasRef.current = document.createElement('canvas');
    }
    const bufCanvas = bufferCanvasRef.current;
    engine.renderToCanvas(bufCanvas);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, viewW, viewH);

    // Subtle canvas surround
    ctx.fillStyle = '#0d0f14';
    ctx.fillRect(0, 0, viewW, viewH);

    const fitScale = Math.min((viewW - 24) / engine.width, (viewH - 24) / engine.height);
    const effectiveScale = fitScale * zoom;
    const drawW = engine.width * effectiveScale;
    const drawH = engine.height * effectiveScale;
    const originX = (viewW - drawW) / 2 + pan.x;
    const originY = (viewH - drawH) / 2 + pan.y;

    // Draw BGI framebuffer
    ctx.imageSmoothingEnabled = mode === 'normal' && effectiveScale < 2;
    ctx.drawImage(bufCanvas, originX, originY, drawW, drawH);

    // Viewport border
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(originX - 0.5, originY - 0.5, drawW + 1, drawH + 1);

    // Pixel grid in Pixel Mode when zoomed in enough
    if (mode === 'pixel' && effectiveScale >= 4) {
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      const startCol = Math.max(0, Math.floor(-originX / effectiveScale));
      const endCol = Math.min(engine.width, Math.ceil((viewW - originX) / effectiveScale));
      const startRow = Math.max(0, Math.floor(-originY / effectiveScale));
      const endRow = Math.min(engine.height, Math.ceil((viewH - originY) / effectiveScale));
      for (let c = startCol; c <= endCol; c++) {
        const px = originX + c * effectiveScale;
        ctx.moveTo(px, Math.max(0, originY));
        ctx.lineTo(px, Math.min(viewH, originY + drawH));
      }
      for (let r = startRow; r <= endRow; r++) {
        const py = originY + r * effectiveScale;
        ctx.moveTo(Math.max(0, originX), py);
        ctx.lineTo(Math.min(viewW, originX + drawW), py);
      }
      ctx.stroke();
    }

    // Coordinate grid (40px intervals)
    if (showGrid) {
      const step = 40;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= engine.width; x += step) {
        const px = originX + x * effectiveScale;
        ctx.moveTo(px, originY);
        ctx.lineTo(px, originY + drawH);
      }
      for (let y = 0; y <= engine.height; y += step) {
        const py = originY + y * effectiveScale;
        ctx.moveTo(originX, py);
        ctx.lineTo(originX + drawW, py);
      }
      ctx.stroke();
    }

    // Cartesian axes & origin
    if (showAxes) {
      const cx = originX + (engine.width / 2) * effectiveScale;
      const cy = originY + (engine.height / 2) * effectiveScale;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(originX, cy);
      ctx.lineTo(originX + drawW, cy);
      ctx.moveTo(cx, originY);
      ctx.lineTo(cx, originY + drawH);
      ctx.stroke();

      // Screen origin (0,0) marker
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(originX, originY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coordinate labels
    if (showLabels) {
      const step = 80;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.font = '10px JetBrains Mono, monospace';
      for (let x = 0; x <= engine.width; x += step) {
        ctx.fillText(String(x), originX + x * effectiveScale + 2, originY + 10);
      }
      for (let y = step; y <= engine.height; y += step) {
        ctx.fillText(String(y), originX + 3, originY + y * effectiveScale - 2);
      }
    }

    // Highlight hovered pixel in pixel mode
    if (hoverInfo && mode === 'pixel' && effectiveScale >= 3) {
      const hx = originX + hoverInfo.x * effectiveScale;
      const hy = originY + hoverInfo.y * effectiveScale;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hx, hy, effectiveScale, effectiveScale);
    }

    ctx.restore();
  }, [engine, mode, zoom, pan, showGrid, showAxes, showLabels, hoverInfo]);

  useEffect(() => {
    drawDisplay();
  }, [drawDisplay, renderTick]);

  useEffect(() => {
    const onResize = () => drawDisplay();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [drawDisplay]);

  const screenToBGI = (clientX: number, clientY: number) => {
    const display = displayCanvasRef.current;
    if (!display) return null;
    const rect = display.getBoundingClientRect();
    const viewW = rect.width;
    const viewH = rect.height;
    const fitScale = Math.min((viewW - 24) / engine.width, (viewH - 24) / engine.height);
    const effectiveScale = fitScale * zoom;
    const drawW = engine.width * effectiveScale;
    const drawH = engine.height * effectiveScale;
    const originX = (viewW - drawW) / 2 + pan.x;
    const originY = (viewH - drawH) / 2 + pan.y;

    const gx = Math.floor((clientX - rect.left - originX) / effectiveScale);
    const gy = Math.floor((clientY - rect.top - originY) / effectiveScale);
    if (gx < 0 || gx >= engine.width || gy < 0 || gy >= engine.height) return null;
    return { x: gx, y: gy };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragging) {
      setPan({
        x: dragStart.current.panX + (e.clientX - dragStart.current.x),
        y: dragStart.current.panY + (e.clientY - dragStart.current.y),
      });
      return;
    }
    const pt = screenToBGI(e.clientX, e.clientY);
    if (!pt) {
      setHoverInfo(null);
      return;
    }
    const colorIndex = engine.getVisualPixel(pt.x, pt.y);
    const rgb = engine.getColorRGB(colorIndex);
    setHoverInfo({
      x: pt.x,
      y: pt.y,
      colorIndex,
      colorName: BGI_COLOR_NAMES[colorIndex] ?? `COLOR_${colorIndex}`,
      hex: rgbToHex(rgb),
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseUp = () => setDragging(false);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => Math.max(0.4, Math.min(24, Number((z * factor).toFixed(2)))));
  };

  const handleDownloadPNG = () => {
    if (!bufferCanvasRef.current) return;
    engine.renderToCanvas(bufferCanvasRef.current);
    const link = document.createElement('a');
    link.download = `bgi-studio-${engine.width}x${engine.height}.png`;
    link.href = bufferCanvasRef.current.toDataURL('image/png');
    link.click();
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div
      ref={containerRef}
      className="flex h-full flex-col bg-[var(--bg-surface)] text-[var(--text-primary)]"
    >
      {/* Canvas Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <div className="inline-flex border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('normal')}
              className={`px-2 py-0.5 font-medium transition-colors ${
                mode === 'normal'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('pixel');
                if (zoom < 3) setZoom(4);
              }}
              className={`px-2 py-0.5 font-medium transition-colors ${
                mode === 'pixel'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Pixel
            </button>
          </div>

          <select
            aria-label="Canvas Resolution"
            value={resolution}
            onChange={(e) => onResolutionChange(e.target.value as CanvasResolution)}
            className="h-6 border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px] text-[var(--text-primary)] outline-none"
          >
            <option value="640x480">640x480</option>
            <option value="800x600">800x600</option>
            <option value="1024x768">1024x768</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Toggle Coordinate Grid"
            onClick={() => setShowGrid((v) => !v)}
            className={`p-1.5 transition-colors ${
              showGrid ? 'bg-[var(--accent-subtle)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Cartesian Axes"
            onClick={() => setShowAxes((v) => !v)}
            className={`p-1.5 transition-colors ${
              showAxes ? 'bg-[var(--accent-subtle)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Coordinate Labels"
            onClick={() => setShowLabels((v) => !v)}
            className={`p-1.5 transition-colors ${
              showLabels ? 'bg-[var(--accent-subtle)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" />

          <button
            type="button"
            title="Zoom Out"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z / 1.25).toFixed(2))))}
            className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            title="Zoom In"
            onClick={() => setZoom((z) => Math.min(24, Number((z * 1.25).toFixed(2))))}
            className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Reset View"
            onClick={resetView}
            className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-4 w-px bg-[var(--border-hairline)]" />

          <button
            type="button"
            title="Clear Canvas"
            onClick={onClear}
            className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--status-err)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Export PNG"
            onClick={handleDownloadPNG}
            className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Fullscreen"
            onClick={toggleFullscreen}
            className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Interactive Viewport */}
      <div className="relative flex-1 overflow-hidden">
        <canvas
          ref={displayCanvasRef}
          onMouseMove={handleMouseMove}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            setDragging(false);
            setHoverInfo(null);
          }}
          onWheel={handleWheel}
          className={`h-full w-full block ${dragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
        />
      </div>

      {/* Pixel Coordinate Inspector Status Bar */}
      <div className="flex items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-panel-header)] px-3 py-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
        {hoverInfo ? (
          <div className="flex items-center gap-3">
            <span>
              X: <strong className="text-[var(--text-primary)]">{hoverInfo.x}</strong>
            </span>
            <span>
              Y: <strong className="text-[var(--text-primary)]">{hoverInfo.y}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              Color:
              <span
                className="inline-block h-2.5 w-2.5 border border-white/30"
                style={{ backgroundColor: hoverInfo.hex }}
              />
              <strong className="text-[var(--text-primary)]">
                {hoverInfo.colorName} ({hoverInfo.colorIndex})
              </strong>
              <span className="text-[var(--text-muted)]">{hoverInfo.hex}</span>
            </span>
          </div>
        ) : (
          <span>Hover over canvas to inspect X, Y, and pixel color. Drag to pan, scroll to zoom.</span>
        )}
        <span className="text-[var(--text-muted)]">
          {engine.width}x{engine.height} | {engine.getTotalCommandCount()} ops
        </span>
      </div>
    </div>
  );
};
