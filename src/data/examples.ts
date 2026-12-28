export type ExampleCategory =
  | 'Basic Drawing'
  | 'Colors & Filling'
  | 'Raster Algorithms'
  | 'Transformations'
  | 'Animations';

export interface ExampleProgram {
  id: string;
  title: string;
  category: ExampleCategory;
  description: string;
  expectedOutput: string;
  code: string;
}

export const DEFAULT_PLAYGROUND_CODE = `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    setcolor(LIGHTCYAN);
    circle(320, 220, 100);

    setcolor(YELLOW);
    rectangle(160, 110, 480, 330);

    setcolor(LIGHTGREEN);
    line(160, 110, 480, 330);
    line(480, 110, 160, 330);

    setcolor(WHITE);
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 2);
    outtextxy(175, 365, "Welcome to BGI Studio");

    getch();
    closegraph();
    return 0;
}
`;

export const EXAMPLE_PROGRAMS: ExampleProgram[] = [
  // ---- BASIC DRAWING ----
  {
    id: 'hello-graphics',
    title: 'Hello Graphics',
    category: 'Basic Drawing',
    description: 'Initializes BGI mode and draws a red circle inside a blue rectangle.',
    expectedOutput: 'A red circle centered at (250, 200) overlapping a blue rectangle.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    setcolor(RED);
    circle(250, 200, 100);

    setcolor(BLUE);
    rectangle(100, 100, 400, 300);

    setcolor(WHITE);
    outtextxy(195, 340, "Hello BGI Graphics!");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'draw-line',
    title: 'Line Styles & Thickness',
    category: 'Basic Drawing',
    description: 'Demonstrates SOLID_LINE, DOTTED_LINE, CENTER_LINE, DASHED_LINE, and THICK_WIDTH.',
    expectedOutput: 'Five horizontal labeled lines rendered with distinct BGI dash patterns and widths.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    setcolor(WHITE);
    outtextxy(80, 50, "BGI Line Styles Demo");

    setlinestyle(SOLID_LINE, 0, NORM_WIDTH);
    setcolor(LIGHTCYAN);
    line(80, 110, 540, 110);
    outtextxy(80, 92, "SOLID_LINE (NORM_WIDTH)");

    setlinestyle(DOTTED_LINE, 0, NORM_WIDTH);
    setcolor(YELLOW);
    line(80, 175, 540, 175);
    outtextxy(80, 157, "DOTTED_LINE");

    setlinestyle(CENTER_LINE, 0, NORM_WIDTH);
    setcolor(LIGHTGREEN);
    line(80, 240, 540, 240);
    outtextxy(80, 222, "CENTER_LINE");

    setlinestyle(DASHED_LINE, 0, NORM_WIDTH);
    setcolor(LIGHTRED);
    line(80, 305, 540, 305);
    outtextxy(80, 287, "DASHED_LINE");

    setlinestyle(SOLID_LINE, 0, THICK_WIDTH);
    setcolor(LIGHTMAGENTA);
    line(80, 370, 540, 370);
    outtextxy(80, 350, "SOLID_LINE (THICK_WIDTH)");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'draw-circle',
    title: 'Concentric Circles & Arcs',
    category: 'Basic Drawing',
    description: 'Draws concentric colored circles and a 180-degree arc.',
    expectedOutput: 'Seven concentric rings in EGA colors centered at (320, 240).',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    for (int i = 1; i <= 7; i++) {
        setcolor(i + 8);
        circle(320, 240, i * 26);
    }

    setcolor(WHITE);
    arc(320, 240, 0, 180, 200);
    outtextxy(220, 24, "Concentric Circles & Arc");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'draw-ellipse',
    title: 'Ellipses & Atomic Orbitals',
    category: 'Basic Drawing',
    description: 'Combines horizontal and vertical ellipses with a filled central nucleus.',
    expectedOutput: 'Intersecting cyan, yellow, and green ellipses around a red filled circle.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    setcolor(LIGHTCYAN);
    ellipse(320, 240, 0, 360, 180, 70);

    setcolor(YELLOW);
    ellipse(320, 240, 0, 360, 70, 180);

    setcolor(LIGHTGREEN);
    ellipse(320, 240, 0, 360, 130, 130);

    setcolor(LIGHTRED);
    setfillstyle(SOLID_FILL, RED);
    fillellipse(320, 240, 24, 24);

    setcolor(WHITE);
    outtextxy(230, 440, "BGI Ellipse Composition");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'draw-house',
    title: 'Draw a House',
    category: 'Basic Drawing',
    description: 'Classic Turbo C++ lab exercise combining polygons, rectangles, bars, and circles.',
    expectedOutput: 'A colorful house with a pitched roof, door, windows, sun, and ground horizon.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    // Sky ground line
    setcolor(GREEN);
    setfillstyle(SOLID_FILL, GREEN);
    bar(0, 380, 639, 479);

    // Sun
    setcolor(YELLOW);
    setfillstyle(SOLID_FILL, YELLOW);
    fillellipse(540, 85, 36, 36);

    // House walls
    setcolor(WHITE);
    setfillstyle(SOLID_FILL, LIGHTGRAY);
    bar(180, 210, 460, 380);
    rectangle(180, 210, 460, 380);

    // Roof
    int roof[] = {155, 210, 320, 105, 485, 210, 155, 210};
    setcolor(LIGHTRED);
    setfillstyle(SLASH_FILL, RED);
    fillpoly(4, roof);

    // Door
    setcolor(BROWN);
    setfillstyle(SOLID_FILL, BROWN);
    bar(290, 285, 350, 380);
    rectangle(290, 285, 350, 380);
    setcolor(YELLOW);
    circle(340, 335, 3);

    // Windows
    setcolor(BLUE);
    setfillstyle(SOLID_FILL, LIGHTCYAN);
    bar(210, 245, 265, 295);
    rectangle(210, 245, 265, 295);
    bar(375, 245, 430, 295);
    rectangle(375, 245, 430, 295);

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'draw-car',
    title: 'Draw a Car',
    category: 'Basic Drawing',
    description: 'Constructs a stylized sedan using polygons, bars, circles, and wheels.',
    expectedOutput: 'A red car with cyan windows, two wheels, headlights, and a dashed highway.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    // Road
    setcolor(DARKGRAY);
    setfillstyle(SOLID_FILL, DARKGRAY);
    bar(0, 340, 639, 420);
    setcolor(YELLOW);
    for (int x = 20; x < 620; x += 70) {
        bar(x, 376, x + 36, 382);
    }

    // Car lower body
    setcolor(LIGHTRED);
    setfillstyle(SOLID_FILL, RED);
    bar(140, 265, 490, 325);
    rectangle(140, 265, 490, 325);

    // Car cabin
    int cabin[] = {200, 265, 245, 210, 395, 210, 435, 265, 200, 265};
    setfillstyle(SOLID_FILL, RED);
    fillpoly(5, cabin);

    // Windows
    int win[] = {225, 260, 255, 222, 385, 222, 412, 260, 225, 260};
    setcolor(WHITE);
    setfillstyle(SOLID_FILL, LIGHTCYAN);
    fillpoly(5, win);
    line(320, 222, 320, 260);

    // Wheels
    setcolor(WHITE);
    setfillstyle(SOLID_FILL, BLACK);
    fillellipse(220, 330, 34, 34);
    fillellipse(415, 330, 34, 34);
    setfillstyle(SOLID_FILL, LIGHTGRAY);
    fillellipse(220, 330, 14, 14);
    fillellipse(415, 330, 14, 14);

    // Headlight
    setfillstyle(SOLID_FILL, YELLOW);
    bar(482, 278, 495, 298);

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'geometric-patterns',
    title: 'Geometric Spirograph Pattern',
    category: 'Basic Drawing',
    description: 'Uses trigonometry (cos/sin) in a loop to draw a radial rosette of circles.',
    expectedOutput: '24 overlapping circles arranged radially around the center.',
    code: `#include <graphics.h>
#include <math.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    int cx = 320, cy = 240, orbit = 95, r = 75;
    for (int i = 0; i < 24; i++) {
        float angle = i * (2 * M_PI / 24);
        int x = cx + (int)(orbit * cos(angle));
        int y = cy + (int)(orbit * sin(angle));
        setcolor((i % 14) + 1);
        circle(x, y, r);
    }

    getch();
    closegraph();
    return 0;
}
`,
  },

  // ---- COLORS & FILLING ----
  {
    id: 'color-palette',
    title: '16-Color EGA Palette Swatches',
    category: 'Colors & Filling',
    description: 'Displays all 16 standard BGI color constants (0 through 15) in a 4x4 grid.',
    expectedOutput: 'A 4x4 grid of labeled color bars from BLACK (0) to WHITE (15).',
    code: `#include <graphics.h>
#include <stdio.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    setcolor(WHITE);
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 2);
    outtextxy(140, 24, "Standard 16 BGI Colors");
    settextstyle(DEFAULT_FONT, HORIZ_DIR, 1);

    for (int c = 0; c < 16; c++) {
        int col = c % 4;
        int row = c / 4;
        int x = 60 + col * 135;
        int y = 80 + row * 92;

        setfillstyle(SOLID_FILL, c);
        bar(x, y, x + 115, y + 60);
        setcolor(WHITE);
        rectangle(x, y, x + 115, y + 60);
        printf("Color %d rendered at (%d, %d)\\n", c, x, y);
    }

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'fill-patterns',
    title: 'Fill Patterns & 3D Bars',
    category: 'Colors & Filling',
    description: 'Showcases BGI fill patterns (SOLID, LINE, SLASH, HATCH, XHATCH, DOTS) with bar3d.',
    expectedOutput: 'Six patterned 3D bars standing side-by-side.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    int patterns[] = {SOLID_FILL, LINE_FILL, SLASH_FILL, HATCH_FILL, XHATCH_FILL, CLOSE_DOT_FILL};
    int heights[] = {160, 210, 140, 250, 190, 230};
    int colors[] = {LIGHTBLUE, LIGHTGREEN, LIGHTCYAN, YELLOW, LIGHTRED, LIGHTMAGENTA};

    setcolor(WHITE);
    outtextxy(170, 35, "BGI Fill Patterns & bar3d()");

    for (int i = 0; i < 6; i++) {
        int x = 75 + i * 82;
        setcolor(WHITE);
        setfillstyle(patterns[i], colors[i]);
        bar3d(x, 400 - heights[i], x + 48, 400, 16, 1);
    }

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'flood-fill-demo',
    title: 'Flood Fill & Pie Slice',
    category: 'Colors & Filling',
    description: 'Demonstrates floodfill() inside a closed circle and pieslice() wedges.',
    expectedOutput: 'A yellow-filled circle on the left and a multi-color pie chart on the right.',
    code: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    // Flood fill demo
    setcolor(WHITE);
    circle(180, 240, 90);
    setfillstyle(XHATCH_FILL, YELLOW);
    floodfill(180, 240, WHITE);
    outtextxy(115, 360, "floodfill(XHATCH)");

    // Pie chart with pieslice
    setcolor(WHITE);
    setfillstyle(SOLID_FILL, LIGHTBLUE);
    pieslice(460, 240, 0, 110, 95);

    setfillstyle(SOLID_FILL, LIGHTGREEN);
    pieslice(460, 240, 110, 230, 95);

    setfillstyle(SOLID_FILL, LIGHTRED);
    pieslice(460, 240, 230, 360, 95);
    outtextxy(405, 360, "pieslice() Chart");

    getch();
    closegraph();
    return 0;
}
`,
  },

  // ---- RASTER ALGORITHMS ----
  {
    id: 'dda-cpp',
    title: 'DDA Line Algorithm',
    category: 'Raster Algorithms',
    description: 'Implements Digital Differential Analyzer for four lines across all quadrants.',
    expectedOutput: 'Four colored DDA lines radiating from the screen center.',
    code: `#include <graphics.h>
#include <math.h>
#include <stdio.h>
#include <conio.h>

void drawDDA(int x1, int y1, int x2, int y2, int color) {
    int dx = x2 - x1;
    int dy = y2 - y1;
    int steps = abs(dx) > abs(dy) ? abs(dx) : abs(dy);
    float xInc = dx / (float)steps;
    float yInc = dy / (float)steps;
    float x = x1, y = y1;
    for (int i = 0; i <= steps; i++) {
        putpixel(round(x), round(y), color);
        x += xInc;
        y += yInc;
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    drawDDA(320, 240, 560, 100, LIGHTCYAN);
    drawDDA(320, 240, 80, 100, YELLOW);
    drawDDA(320, 240, 100, 400, LIGHTGREEN);
    drawDDA(320, 240, 540, 390, LIGHTRED);

    setcolor(WHITE);
    outtextxy(210, 30, "4-Quadrant DDA Line Drawing");
    printf("DDA lines rendered across 4 quadrants.\\n");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'bresenham-cpp',
    title: 'Bresenham Line Algorithm',
    category: 'Raster Algorithms',
    description: 'Pure integer Bresenham line rasterizer supporting gentle and steep slopes.',
    expectedOutput: 'A crisp star burst rendered exclusively via putpixel().',
    code: `#include <graphics.h>
#include <stdlib.h>
#include <conio.h>

void bresenham(int x1, int y1, int x2, int y2, int col) {
    int dx = abs(x2 - x1), dy = abs(y2 - y1);
    int sx = x1 < x2 ? 1 : -1;
    int sy = y1 < y2 ? 1 : -1;
    int x = x1, y = y1;
    if (dy <= dx) {
        int p = 2 * dy - dx;
        for (int i = 0; i <= dx; i++) {
            putpixel(x, y, col);
            x += sx;
            if (p < 0) p += 2 * dy;
            else { y += sy; p += 2 * (dy - dx); }
        }
    } else {
        int p = 2 * dx - dy;
        for (int i = 0; i <= dy; i++) {
            putpixel(x, y, col);
            y += sy;
            if (p < 0) p += 2 * dx;
            else { x += sx; p += 2 * (dx - dy); }
        }
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    bresenham(100, 100, 540, 380, YELLOW);
    bresenham(540, 100, 100, 380, LIGHTCYAN);
    bresenham(320, 60, 320, 420, LIGHTGREEN);
    bresenham(120, 240, 520, 240, LIGHTRED);

    setcolor(WHITE);
    outtextxy(195, 25, "Bresenham All-Octant Lines");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'midpoint-circle-cpp',
    title: 'Midpoint Circle Algorithm',
    category: 'Raster Algorithms',
    description: 'Plots circles using the integer midpoint decision parameter p = 1 - r and 8-way symmetry.',
    expectedOutput: 'Three concentric circles drawn with putpixel() symmetry.',
    code: `#include <graphics.h>
#include <conio.h>

void plot8(int xc, int yc, int x, int y, int c) {
    putpixel(xc + x, yc + y, c); putpixel(xc - x, yc + y, c);
    putpixel(xc + x, yc - y, c); putpixel(xc - x, yc - y, c);
    putpixel(xc + y, yc + x, c); putpixel(xc - y, yc + x, c);
    putpixel(xc + y, yc - x, c); putpixel(xc - y, yc - x, c);
}

void midpointCircle(int xc, int yc, int r, int c) {
    int x = 0, y = r, p = 1 - r;
    while (x <= y) {
        plot8(xc, yc, x, y, c);
        x++;
        if (p < 0) p += 2 * x + 1;
        else { y--; p += 2 * (x - y) + 1; }
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    midpointCircle(320, 240, 60, YELLOW);
    midpointCircle(320, 240, 110, LIGHTGREEN);
    midpointCircle(320, 240, 160, LIGHTCYAN);

    setcolor(WHITE);
    outtextxy(210, 30, "Midpoint Circle (8-Way Symmetry)");

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'midpoint-ellipse-cpp',
    title: 'Midpoint Ellipse Algorithm',
    category: 'Raster Algorithms',
    description: 'Implements Region 1 (dx < dy) and Region 2 (y >= 0) with 4-way symmetry.',
    expectedOutput: 'Two nested ellipses rendered pixel-by-pixel.',
    code: `#include <graphics.h>
#include <conio.h>

void plot4(int xc, int yc, int x, int y, int c) {
    putpixel(xc + x, yc + y, c); putpixel(xc - x, yc + y, c);
    putpixel(xc + x, yc - y, c); putpixel(xc - x, yc - y, c);
}

void midpointEllipse(int xc, int yc, int rx, int ry, int c) {
    float rx2 = rx * rx, ry2 = ry * ry;
    float x = 0, y = ry;
    float dx = 2 * ry2 * x, dy = 2 * rx2 * y;
    float p1 = ry2 - rx2 * ry + 0.25 * rx2;
    while (dx < dy) {
        plot4(xc, yc, (int)x, (int)y, c);
        x++;
        dx += 2 * ry2;
        if (p1 < 0) p1 += dx + ry2;
        else { y--; dy -= 2 * rx2; p1 += dx - dy + ry2; }
    }
    float p2 = ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
    while (y >= 0) {
        plot4(xc, yc, (int)x, (int)y, c);
        y--;
        dy -= 2 * rx2;
        if (p2 > 0) p2 += rx2 - dy;
        else { x++; dx += 2 * ry2; p2 += dx - dy + rx2; }
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    midpointEllipse(320, 240, 190, 100, LIGHTCYAN);
    midpointEllipse(320, 240, 110, 170, YELLOW);

    setcolor(WHITE);
    outtextxy(200, 28, "Midpoint Ellipse (R1 & R2)");

    getch();
    closegraph();
    return 0;
}
`,
  },

  // ---- TRANSFORMATIONS ----
  {
    id: 'transform-2d-rotation',
    title: '2D Rotation & Scaling',
    category: 'Transformations',
    description: 'Draws a triangle in Cartesian axes, then applies 2D rotation and scaling.',
    expectedOutput: 'Original cyan triangle, rotated yellow triangle, and scaled green triangle.',
    code: `#include <graphics.h>
#include <math.h>
#include <conio.h>

void drawTri(int ox, int oy, float x0, float y0, float x1, float y1, float x2, float y2, int col) {
    setcolor(col);
    line(ox + (int)x0, oy - (int)y0, ox + (int)x1, oy - (int)y1);
    line(ox + (int)x1, oy - (int)y1, ox + (int)x2, oy - (int)y2);
    line(ox + (int)x2, oy - (int)y2, ox + (int)x0, oy - (int)y0);
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    int ox = 320, oy = 240;
    setcolor(DARKGRAY);
    line(0, oy, 639, oy);
    line(ox, 0, ox, 479);

    float x[3] = {30, 130, 80};
    float y[3] = {20, 20, 110};
    drawTri(ox, oy, x[0], y[0], x[1], y[1], x[2], y[2], LIGHTCYAN);

    // Rotate 60 degrees
    float rad = 60.0 * M_PI / 180.0;
    float rx[3], ry[3];
    for (int i = 0; i < 3; i++) {
        rx[i] = x[i] * cos(rad) - y[i] * sin(rad);
        ry[i] = x[i] * sin(rad) + y[i] * cos(rad);
    }
    drawTri(ox, oy, rx[0], ry[0], rx[1], ry[1], rx[2], ry[2], YELLOW);

    // Reflect across Y-axis
    drawTri(ox, oy, -x[0], y[0], -x[1], y[1], -x[2], y[2], LIGHTGREEN);

    setcolor(WHITE);
    outtextxy(20, 20, "Cyan: Original | Yellow: Rot 60 | Green: Reflect Y");

    getch();
    closegraph();
    return 0;
}
`,
  },

  // ---- ANIMATIONS ----
  {
    id: 'bouncing-ball',
    title: 'Bouncing Ball Animation',
    category: 'Animations',
    description: 'Uses delay() and cleardevice() to animate a ball bouncing inside a bordered box.',
    expectedOutput: 'Smooth animation of a yellow ball bouncing off four walls for 90 frames.',
    code: `#include <graphics.h>
#include <dos.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    int x = 140, y = 160, dx = 9, dy = 7, r = 22;

    for (int frame = 0; frame < 90; frame++) {
        cleardevice();
        setcolor(LIGHTCYAN);
        rectangle(60, 60, 580, 420);
        outtextxy(210, 26, "Bouncing Ball (delay loop)");

        setcolor(YELLOW);
        setfillstyle(SOLID_FILL, YELLOW);
        fillellipse(x, y, r, r);

        x += dx;
        y += dy;
        if (x - r <= 62 || x + r >= 578) dx = -dx;
        if (y - r <= 62 || y + r >= 418) dy = -dy;

        delay(24);
    }

    getch();
    closegraph();
    return 0;
}
`,
  },
  {
    id: 'rotating-square',
    title: 'Rotating Polygon Animation',
    category: 'Animations',
    description: 'Animates a square rotating continuously around the canvas center.',
    expectedOutput: 'A cyan square rotating smoothly through 360 degrees.',
    code: `#include <graphics.h>
#include <math.h>
#include <dos.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");

    int cx = 320, cy = 240, r = 110;
    for (int deg = 0; deg <= 360; deg += 6) {
        cleardevice();
        setcolor(WHITE);
        outtextxy(220, 28, "2D Rotating Square");

        float rad = deg * M_PI / 180.0;
        int pts[10];
        for (int i = 0; i < 4; i++) {
            float a = rad + i * (M_PI / 2.0);
            pts[i * 2] = cx + (int)(r * cos(a));
            pts[i * 2 + 1] = cy + (int)(r * sin(a));
        }
        pts[8] = pts[0];
        pts[9] = pts[1];

        setcolor(LIGHTCYAN);
        drawpoly(5, pts);
        delay(25);
    }

    getch();
    closegraph();
    return 0;
}
`,
  },
];
