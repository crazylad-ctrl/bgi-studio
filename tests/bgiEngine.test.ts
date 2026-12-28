import { describe, expect, it } from 'vitest';
import { BGI_COLORS, BGI_FILL_PATTERNS, BGI_WRITE_MODES } from '../src/bgi/constants';
import { BGIEngine } from '../src/bgi/engine';

describe('BGIEngine Graphics.h API', () => {
  it('initializes resolution, coordinates, and default state', () => {
    const engine = new BGIEngine(640, 480);
    engine.initgraph();
    expect(engine.initialized).toBe(true);
    expect(engine.getmaxx()).toBe(639);
    expect(engine.getmaxy()).toBe(479);
    expect(engine.getmaxcolor()).toBe(15);
    expect(engine.getcolor()).toBe(BGI_COLORS.WHITE);
    expect(engine.getbkcolor()).toBe(BGI_COLORS.BLACK);
  });

  it('plots and reads exact pixels and colors', () => {
    const engine = new BGIEngine(320, 240);
    engine.initgraph();
    engine.putpixel(50, 75, BGI_COLORS.YELLOW);
    expect(engine.getpixel(50, 75)).toBe(BGI_COLORS.YELLOW);
    expect(engine.getpixel(51, 75)).toBe(BGI_COLORS.BLACK);
  });

  it('draws rectangle boundaries accurately', () => {
    const engine = new BGIEngine(320, 240);
    engine.initgraph();
    engine.setcolor(BGI_COLORS.RED);
    engine.rectangle(20, 30, 80, 90);
    expect(engine.getpixel(20, 30)).toBe(BGI_COLORS.RED);
    expect(engine.getpixel(80, 30)).toBe(BGI_COLORS.RED);
    expect(engine.getpixel(20, 90)).toBe(BGI_COLORS.RED);
    expect(engine.getpixel(80, 90)).toBe(BGI_COLORS.RED);
    expect(engine.getpixel(50, 60)).toBe(BGI_COLORS.BLACK);
  });

  it('draws circle at exact cardinal radius points', () => {
    const engine = new BGIEngine(320, 240);
    engine.initgraph();
    engine.setcolor(BGI_COLORS.LIGHTGREEN);
    engine.circle(160, 120, 40);
    expect(engine.getpixel(160, 80)).toBe(BGI_COLORS.LIGHTGREEN);
    expect(engine.getpixel(160, 160)).toBe(BGI_COLORS.LIGHTGREEN);
    expect(engine.getpixel(120, 120)).toBe(BGI_COLORS.LIGHTGREEN);
    expect(engine.getpixel(200, 120)).toBe(BGI_COLORS.LIGHTGREEN);
    expect(engine.getpixel(160, 120)).toBe(BGI_COLORS.BLACK);
  });

  it('tracks current position with moveto and lineto', () => {
    const engine = new BGIEngine(320, 240);
    engine.initgraph();
    engine.setcolor(BGI_COLORS.CYAN);
    engine.moveto(10, 20);
    expect(engine.getx()).toBe(10);
    expect(engine.gety()).toBe(20);
    engine.lineto(40, 20);
    expect(engine.getx()).toBe(40);
    expect(engine.gety()).toBe(20);
    expect(engine.getpixel(25, 20)).toBe(BGI_COLORS.CYAN);
  });

  it('enforces viewport clipping and relative origin', () => {
    const engine = new BGIEngine(320, 240);
    engine.initgraph();
    engine.setviewport(50, 50, 100, 100, 1);
    engine.putpixel(10, 10, BGI_COLORS.YELLOW); // absolute (60, 60) -> inside
    engine.putpixel(80, 10, BGI_COLORS.YELLOW); // absolute (130, 60) -> clipped!
    expect(engine.getVisualPixel(60, 60)).toBe(BGI_COLORS.YELLOW);
    expect(engine.getVisualPixel(130, 60)).toBe(BGI_COLORS.BLACK);
  });

  it('flood-fills enclosed shapes without leaking outside border', () => {
    const engine = new BGIEngine(200, 200);
    engine.initgraph();
    engine.setcolor(BGI_COLORS.WHITE);
    engine.rectangle(20, 20, 60, 60);
    engine.setfillstyle(BGI_FILL_PATTERNS.SOLID_FILL, BGI_COLORS.BLUE);
    engine.floodfill(40, 40, BGI_COLORS.WHITE);
    expect(engine.getpixel(40, 40)).toBe(BGI_COLORS.BLUE);
    expect(engine.getpixel(20, 20)).toBe(BGI_COLORS.WHITE);
    expect(engine.getpixel(10, 10)).toBe(BGI_COLORS.BLACK);
  });

  it('supports getimage, putimage, and double-buffered pages', () => {
    const engine = new BGIEngine(200, 200);
    engine.initgraph();
    engine.setfillstyle(BGI_FILL_PATTERNS.SOLID_FILL, BGI_COLORS.MAGENTA);
    engine.bar(10, 10, 20, 20);
    const img = engine.getimage(10, 10, 20, 20);
    engine.putimage(50, 50, img, BGI_WRITE_MODES.COPY_PUT);
    expect(engine.getpixel(55, 55)).toBe(BGI_COLORS.MAGENTA);

    engine.setactivepage(1);
    engine.putpixel(5, 5, BGI_COLORS.RED);
    expect(engine.getVisualPixel(5, 5)).toBe(BGI_COLORS.BLACK);
    engine.setvisualpage(1);
    expect(engine.getVisualPixel(5, 5)).toBe(BGI_COLORS.RED);
  });
});
