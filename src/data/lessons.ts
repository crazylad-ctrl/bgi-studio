export interface PracticeQuestion {
  question: string;
  answer: string;
}

export interface LessonTopic {
  id: string;
  number: number;
  title: string;
  unit: string;
  beginnerExplanation: string;
  advancedExplanation: string;
  mathSection: string;
  workedExample: string;
  cppCode: string;
  commonMistakes: string[];
  practiceQuestions: PracticeQuestion[];
  diagramType:
    | 'pipeline'
    | 'raster'
    | 'random'
    | 'pixels'
    | 'line'
    | 'circle'
    | 'ellipse'
    | 'polygon'
    | 'clipping'
    | 'transform2d'
    | 'transform3d'
    | 'projection';
}

export const LESSONS: LessonTopic[] = [
  {
    id: 'intro-cg',
    number: 1,
    title: 'Introduction to Computer Graphics',
    unit: 'Unit 1: Fundamentals',
    beginnerExplanation:
      'Computer Graphics is the science of creating, storing, and manipulating visual images with computers. Every shape you see on a screen starts as mathematical coordinates (points, lines, polygons) and ends as colored dots called pixels in a framebuffer.',
    advancedExplanation:
      'Interactive computer graphics forms a closed loop between an application model (geometric primitives, attributes, scene graph), a graphics pipeline (modeling, viewing, projection, clipping, rasterization), and a display controller that scans the framebuffer to the output device at refresh frequency f_r.',
    mathSection:
      'Framebuffer memory requirement (bytes) = Resolution_X * Resolution_Y * (BitsPerPixel / 8). For classic 640x480 4-bit BGI VGA mode: 640 * 480 * 4 / 8 = 153,600 bytes (~150 KB).',
    workedExample:
      'Calculate framebuffer size for 1024x768 at 24-bit True Color:\nTotal pixels = 1024 * 768 = 786,432.\nBytes = 786,432 * 3 = 2,359,296 bytes (2.25 MB).',
    cppCode: `#include <graphics.h>
#include <stdio.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    printf("Resolution: %d x %d\\n", getmaxx() + 1, getmaxy() + 1);
    setcolor(LIGHTCYAN);
    rectangle(40, 40, getmaxx() - 40, getmaxy() - 40);
    outtextxy(200, 230, "Graphics Pipeline Active");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Confusing screen coordinate origin (top-left, +Y downward) with Cartesian origin (bottom-left, +Y upward).',
      'Forgetting to divide bits-per-pixel by 8 when converting to bytes.',
    ],
    practiceQuestions: [
      {
        question: 'How many distinct colors can a 4-bit-per-pixel BGI display represent simultaneously?',
        answer: '2^4 = 16 colors (BLACK = 0 through WHITE = 15).',
      },
      {
        question: 'What is the framebuffer size in KB for an 800x600 display with 8 bits per pixel?',
        answer: '800 * 600 * 1 byte = 480,000 bytes = 468.75 KB.',
      },
    ],
    diagramType: 'pipeline',
  },
  {
    id: 'raster-scan',
    number: 2,
    title: 'Raster Scan Displays',
    unit: 'Unit 1: Display Hardware',
    beginnerExplanation:
      'A raster scan display sweeps across the screen row by row from top to bottom, illuminating pixels according to values stored in the frame buffer. Modern LCD, OLED, and CRT monitors all use raster scanning.',
    advancedExplanation:
      'During each frame, the electron beam (or row driver) traverses horizontal scanlines from left to right. At the end of each scanline, horizontal retrace returns the beam to the left margin; after the bottom scanline, vertical retrace returns it to the top-left. Interlaced scanning refreshes odd and even scanlines in alternating fields to halve bandwidth.',
    mathSection:
      'Total scan time per frame = 1 / RefreshRate. Horizontal scan frequency f_h = VerticalLines * RefreshRate (plus blanking overhead).',
    workedExample:
      'For a 60 Hz display with 480 visible scanlines (ignoring blanking):\nFrame time = 1/60 s = 16.67 ms.\nTime per scanline = 16.67 ms / 480 = 34.72 microseconds.',
    cppCode: `#include <graphics.h>
#include <dos.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    for (int y = 60; y <= 380; y += 16) {
        setcolor(LIGHTCYAN);
        line(80, y, 560, y);
        delay(15);
    }
    setcolor(WHITE);
    outtextxy(190, 420, "Raster Scanline Sweep");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Confusing horizontal retrace (end of one row) with vertical retrace (bottom-right back to top-left).',
      'Assuming raster displays cannot draw smooth curves; they approximate them via discrete pixels (aliasing).',
    ],
    practiceQuestions: [
      {
        question: 'Why does raster scan support realistic shaded scenes better than random scan?',
        answer: 'Because the framebuffer stores an independent color intensity for every pixel across the entire grid.',
      },
    ],
    diagramType: 'raster',
  },
  {
    id: 'random-scan',
    number: 3,
    title: 'Random Scan (Vector) Displays',
    unit: 'Unit 1: Display Hardware',
    beginnerExplanation:
      'A random scan (vector) display directs the electron beam only to the parts of the screen where a line must be drawn, tracing straight segments directly from a display list rather than scanning every row.',
    advancedExplanation:
      'Vector displays store line-drawing commands in a refresh display file (display list). Refresh rate depends directly on the number of lines in the scene (typically 30 to 60 Hz). They produce razor-sharp alias-free lines but cannot fill shaded regions efficiently.',
    mathSection:
      'Max lines at 60 Hz = (1 / 60) / TimePerLine. If drawing one vector takes 5 microseconds, max lines = 16,667 / 5 = 3,333 vectors.',
    workedExample:
      'Compare raster vs random scan for a wireframe CAD cube:\nRandom scan traces only 12 edges directly without staircase jaggedness (aliasing).',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(LIGHTGREEN);
    moveto(180, 320);
    lineto(320, 120);
    lineto(460, 320);
    lineto(180, 320);
    outtextxy(210, 360, "Vector Path Display List");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Thinking random scan uses a pixel framebuffer; it uses a command display list instead.',
    ],
    practiceQuestions: [
      {
        question: 'What happens on a random scan display if you add too many lines to the scene?',
        answer: 'The refresh cycle takes longer and the image begins to flicker noticeably.',
      },
    ],
    diagramType: 'random',
  },
  {
    id: 'pixels-resolution',
    number: 4,
    title: 'Pixels, Aspect Ratio & Resolution',
    unit: 'Unit 1: Display Hardware',
    beginnerExplanation:
      'A pixel (picture element) is the smallest addressable dot on a raster screen. Resolution is the grid dimensions (width x height), and aspect ratio is the ratio of horizontal to vertical dimensions.',
    advancedExplanation:
      'Spatial resolution is measured in pixels per inch (PPI), while color depth (bits per pixel) determines quantization levels. Non-square pixel aspect ratios distort geometric shapes unless compensated during rasterization.',
    mathSection:
      'Aspect Ratio = Width / Height. For 640x480: 640/480 = 4:3. For 1920x1080: 16:9.',
    workedExample:
      'If a 4:3 image has height 600 pixels, its width is 600 * (4/3) = 800 pixels.',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    for (int y = 160; y < 320; y += 8) {
        for (int x = 220; x < 420; x += 8) {
            putpixel(x, y, ((x + y) / 8) % 15 + 1);
        }
    }
    setcolor(WHITE);
    outtextxy(220, 350, "Discrete Pixel Grid");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Forgetting that valid X indices run from 0 to Width - 1 (e.g., 0 to 639 for 640px width).',
    ],
    practiceQuestions: [
      {
        question: 'What is the aspect ratio of a 1024x768 BGI canvas?',
        answer: '1024 / 768 = 4:3.',
      },
    ],
    diagramType: 'pixels',
  },
  {
    id: 'line-algorithms',
    number: 5,
    title: 'Line Drawing Algorithms (DDA & Bresenham)',
    unit: 'Unit 2: Scan Conversion',
    beginnerExplanation:
      'To draw a line on a pixel grid, we must decide which integer pixels best approximate the continuous line segment. DDA steps with floating-point increments, while Bresenham uses pure integer decision arithmetic.',
    advancedExplanation:
      'DDA accumulates floating-point rounding drift and requires a round() per pixel. Bresenham derives an integer error term p_k = 2*dy*x_k - 2*dx*y_k + c so each step requires only integer addition and a sign check against zero, generalizing across all 8 octants by swapping axes when |dy| > |dx|.',
    mathSection:
      'DDA: steps = max(|dx|, |dy|), xInc = dx/steps, yInc = dy/steps.\nBresenham (|m| <= 1): p0 = 2*dy - dx. If p < 0: p += 2*dy; else y += sy, p += 2*dy - 2*dx.',
    workedExample:
      'Bresenham from (2,2) to (8,5): dx=6, dy=3, p0 = 2(3)-6 = 0.\nStep 0: (2,2), p=0 >= 0 -> (3,3), p = 0 + 6 - 12 = -6.\nStep 1: (3,3), p=-6 < 0 -> (4,3), p = -6 + 6 = 0.',
    cppCode: `#include <graphics.h>
#include <stdlib.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int x1 = 100, y1 = 120, x2 = 520, y2 = 340;
    int dx = abs(x2 - x1), dy = abs(y2 - y1);
    int p = 2 * dy - dx, x = x1, y = y1;
    for (int i = 0; i <= dx; i++) {
        putpixel(x, y, YELLOW);
        x++;
        if (p < 0) p += 2 * dy;
        else { y++; p += 2 * (dy - dx); }
    }
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Using the |m| <= 1 Bresenham formula on steep lines (|dy| > |dx|), which produces gaps.',
      'Truncating DDA floats with (int)x instead of round(x).',
    ],
    practiceQuestions: [
      {
        question: 'For a line from (0,0) to (10,4), what is the initial Bresenham decision parameter p0?',
        answer: 'dx = 10, dy = 4, so p0 = 2*4 - 10 = -2.',
      },
    ],
    diagramType: 'line',
  },
  {
    id: 'circle-algorithms',
    number: 6,
    title: 'Circle Drawing Algorithms',
    unit: 'Unit 2: Scan Conversion',
    beginnerExplanation:
      'A circle has 8-way symmetry: once you compute one pixel (x, y) in the first octant, you immediately get 7 more pixels by swapping and negating coordinates around the center (xc, yc).',
    advancedExplanation:
      'Midpoint Circle evaluates f(x, y) = x^2 + y^2 - r^2 at the midpoint (x_k + 1, y_k - 1/2). Starting at (0, r) gives p0 = 5/4 - r, simplified to integer 1 - r. Incremental differences yield p_{k+1} = p_k + 2x_{k+1} + 1 when p_k < 0, or p_k + 2(x_{k+1} - y_{k+1}) + 1 when p_k >= 0.',
    mathSection:
      '8-way symmetry: (xc+-x, yc+-y) and (xc+-y, yc+-x).\nMidpoint initial: p0 = 1 - r while x <= y.',
    workedExample:
      'Midpoint Circle with r = 8 centered at (0,0):\np0 = 1 - 8 = -7 at (0, 8).\nx=1: p < 0 -> y stays 8, p1 = -7 + 2(1) + 1 = -4 -> (1, 8).',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, r = 110, x = 0, y = r, p = 1 - r;
    while (x <= y) {
        putpixel(xc+x, yc+y, LIGHTGREEN); putpixel(xc-x, yc+y, LIGHTGREEN);
        putpixel(xc+x, yc-y, LIGHTGREEN); putpixel(xc-x, yc-y, LIGHTGREEN);
        putpixel(xc+y, yc+x, LIGHTGREEN); putpixel(xc-y, yc+x, LIGHTGREEN);
        putpixel(xc+y, yc-x, LIGHTGREEN); putpixel(xc-y, yc-x, LIGHTGREEN);
        x++;
        if (p < 0) p += 2*x + 1;
        else { y--; p += 2*(x - y) + 1; }
    }
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Looping until x <= r instead of x <= y (which redraws octants unnecessarily).',
      'Updating p using old x instead of the newly incremented x.',
    ],
    practiceQuestions: [
      {
        question: 'Why does the Midpoint Circle loop stop when x > y?',
        answer: 'Because the line y = x is the 45-degree boundary of Octant 1; the remaining 7 octants are filled by 8-way symmetry.',
      },
    ],
    diagramType: 'circle',
  },
  {
    id: 'ellipse-algorithms',
    number: 7,
    title: 'Ellipse Drawing Algorithms',
    unit: 'Unit 2: Scan Conversion',
    beginnerExplanation:
      'Unlike a circle, an ellipse has different horizontal (rx) and vertical (ry) radii, so it only has 4-way symmetry. Midpoint Ellipse splits the first quadrant into two regions where the curve slope crosses -1.',
    advancedExplanation:
      'Using f(x, y) = ry^2*x^2 + rx^2*y^2 - rx^2*ry^2, the slope dy/dx = -(2*ry^2*x) / (2*rx^2*y). Region 1 steps in x while 2*ry^2*x < 2*rx^2*y (|slope| < 1). Once 2*ry^2*x >= 2*rx^2*y, Region 2 steps in y down to y = 0 with p2_0 evaluated at (x_last + 1/2, y_last - 1).',
    mathSection:
      'Region 1: p1_0 = ry^2 - rx^2*ry + 0.25*rx^2 (while dx < dy).\nRegion 2: p2_0 = ry^2*(x + 0.5)^2 + rx^2*(y - 1)^2 - rx^2*ry^2 (while y >= 0).',
    workedExample:
      'For rx = 8, ry = 6:\nrx^2 = 64, ry^2 = 36.\np1_0 = 36 - 64*6 + 0.25*64 = 36 - 384 + 16 = -332.',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(LIGHTCYAN);
    ellipse(320, 240, 0, 360, 180, 95);
    outtextxy(210, 360, "Midpoint Ellipse (rx=180, ry=95)");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Applying 8-way circle symmetry to an ellipse (only 4-way symmetry holds when rx != ry).',
      'Forgetting to recompute p2_0 at the transition point between Region 1 and Region 2.',
    ],
    practiceQuestions: [
      {
        question: 'At what condition does Midpoint Ellipse switch from Region 1 to Region 2?',
        answer: 'When 2 * ry^2 * x >= 2 * rx^2 * y (where the tangent slope reaches -1).',
      },
    ],
    diagramType: 'ellipse',
  },
  {
    id: 'polygon-filling',
    number: 8,
    title: 'Polygon Filling Algorithms',
    unit: 'Unit 3: Area Filling',
    beginnerExplanation:
      'Area filling colors the interior of a closed shape. Seed-based methods (Boundary Fill and Flood Fill) spread outward from an interior pixel, while Scanline Fill sweeps row by row across polygon edges.',
    advancedExplanation:
      'Boundary Fill stops at a single border color; Flood Fill replaces a uniform target interior color. Recursive implementations risk stack overflow on large regions, whereas Scanline Polygon Fill maintains an Active Edge Table (AET) with incremental x += 1/m updates and parity filling.',
    mathSection:
      'Scanline intersection for edge (x1,y1)-(x2,y2): x(y) = x1 + (y - y1) * (x2 - x1) / (y2 - y1). Upper-vertex rule: exclude y == max(y1, y2) to prevent double-counting vertices.',
    workedExample:
      'For a horizontal scanline y = 6 crossing edges at x = 2.5, 5.0, 9.0, 12.5:\nFill intervals [3..5] and [9..12].',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int poly[] = {180, 140, 460, 180, 410, 370, 320, 270, 220, 370};
    setcolor(YELLOW);
    setfillstyle(SOLID_FILL, LIGHTBLUE);
    fillpoly(5, poly);
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Double-counting shared vertices in scanline fill, which flips inside/outside parity.',
      'Using 8-connected boundary fill on thin diagonal borders, causing fill leakage.',
    ],
    practiceQuestions: [
      {
        question: 'When should you prefer Flood Fill over Boundary Fill?',
        answer: 'When the region boundary consists of multiple different colors rather than one uniform border color.',
      },
    ],
    diagramType: 'polygon',
  },
  {
    id: 'clipping',
    number: 9,
    title: 'Line & Polygon Clipping',
    unit: 'Unit 4: 2D Viewing',
    beginnerExplanation:
      'Clipping removes parts of lines or polygons that lie outside the visible window. Cohen-Sutherland uses 4-bit region codes, Liang-Barsky uses parametric equations, and Sutherland-Hodgman clips polygons edge by edge.',
    advancedExplanation:
      'Cohen-Sutherland encodes TBRL outcodes for O(1) trivial accept (c1 | c2 == 0) and trivial reject (c1 & c2 != 0). Liang-Barsky solves four linear inequalities p_k * t <= q_k over t in [0, 1], minimizing intersection calculations. Sutherland-Hodgman pipelines vertex lists sequentially through four half-plane clippers.',
    mathSection:
      'Liang-Barsky: x(t) = x1 + t*dx, y(t) = y1 + t*dy. Clip window [xmin, xmax] x [ymin, ymax] yields p = [-dx, dx, -dy, dy], q = [x1-xmin, xmax-x1, y1-ymin, ymax-y1].',
    workedExample:
      'Point (2, 12) against window [4,4]-[12,10]: x < 4 (Left=1), y > 10 (Top=1) => Outcode TBRL = 1001.',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(LIGHTCYAN);
    rectangle(160, 120, 480, 360);
    setviewport(160, 120, 480, 360, 1);
    setcolor(YELLOW);
    line(-100, -50, 420, 300);
    circle(280, 120, 90);
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Reversing the TBRL bit order when computing Cohen-Sutherland outcodes.',
      'Forgetting that Sutherland-Hodgman can produce degenerate edges on concave polygons without post-processing.',
    ],
    practiceQuestions: [
      {
        question: 'If endpoint outcodes are 1001 and 0001, what does Cohen-Sutherland conclude?',
        answer: '1001 & 0001 = 0001 != 0, so the entire segment lies left of the window and is trivially rejected.',
      },
    ],
    diagramType: 'clipping',
  },
  {
    id: 'transforms-2d',
    number: 10,
    title: '2D Geometric Transformations',
    unit: 'Unit 5: 2D Transformations',
    beginnerExplanation:
      '2D transformations move (translate), spin (rotate), resize (scale), flip (reflect), or slant (shear) shapes by multiplying each vertex coordinate by a 3x3 homogeneous matrix.',
    advancedExplanation:
      'Representing 2D points in homogeneous coordinates [x, y, 1]^T converts affine translation from vector addition into matrix multiplication, allowing arbitrary sequences of transformations to be concatenated into a single 3x3 composite matrix M = T * R * S. Note that matrix multiplication is non-commutative.',
    mathSection:
      'Rotation by theta: [cos -sin 0; sin cos 0; 0 0 1].\nPivot rotation about (xf, yf): M = T(xf, yf) * R(theta) * T(-xf, -yf).',
    workedExample:
      'Rotate point (10, 0) by 90 degrees counter-clockwise:\nx\' = 10*cos(90) - 0*sin(90) = 0, y\' = 10*sin(90) + 0*cos(90) = 10.',
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int ox = 320, oy = 240;
    setcolor(LIGHTCYAN);
    rectangle(ox + 20, oy - 80, ox + 100, oy - 20);
    setcolor(LIGHTGREEN);
    rectangle(ox + 20 + 60, oy - 80 - 40, ox + 100 + 60, oy - 20 - 40);
    outtextxy(190, 400, "2D Translation (tx=60, ty=40)");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Multiplying composite matrices in the wrong order (transforms apply right-to-left on column vectors).',
      'Passing degrees directly to C++ sin() and cos() instead of radians (deg * M_PI / 180).',
    ],
    practiceQuestions: [
      {
        question: 'Why are 3x3 homogeneous matrices used for 2D transformations instead of 2x2?',
        answer: 'Because 2D translation cannot be represented by a 2x2 linear matrix; adding the 3rd homogeneous coordinate unifies all affine transforms into matrix multiplication.',
      },
    ],
    diagramType: 'transform2d',
  },
  {
    id: 'transforms-3d',
    number: 11,
    title: '3D Geometric Transformations',
    unit: 'Unit 6: 3D Graphics',
    beginnerExplanation:
      '3D transformations extend 2D matrices to 4x4 homogeneous matrices acting on [x, y, z, 1]^T, enabling translation, scaling, and rotation independently around the X, Y, and Z axes.',
    advancedExplanation:
      'In a right-handed 3D coordinate system, positive rotation follows the right-hand rule around each principal axis. Rotation about an arbitrary 3D axis requires aligning the axis with Z via translation and two rotations, applying R_z(theta), and inverting the alignment matrices.',
    mathSection:
      'Rotate Y: x\' = x*cos(a) + z*sin(a), z\' = -x*sin(a) + z*cos(a).\nRotate X: y\' = y*cos(a) - z*sin(a), z\' = y*sin(a) + z*cos(a).',
    workedExample:
      'Scale vertex (2, -3, 4) by (2, 2, 0.5) and translate by (1, 0, -2):\n(4+1, -6+0, 2-2) = (5, -6, 0).',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(YELLOW);
    bar3d(240, 170, 380, 320, 45, 1);
    outtextxy(215, 370, "3D Extruded Prism");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Swapping the sign of sin(theta) in the Y-axis rotation matrix compared to X and Z rotations.',
    ],
    practiceQuestions: [
      {
        question: 'What is the size of a homogeneous transformation matrix in 3D computer graphics?',
        answer: '4 x 4.',
      },
    ],
    diagramType: 'transform3d',
  },
  {
    id: 'projection',
    number: 12,
    title: 'Parallel & Perspective Projection',
    unit: 'Unit 6: 3D Viewing',
    beginnerExplanation:
      'Projection maps 3D objects onto a 2D screen. Parallel projection preserves true sizes and parallel lines (used in engineering blueprints), while perspective projection shrinks distant objects like a real camera.',
    advancedExplanation:
      'Parallel projections (orthographic, axonometric/isometric, oblique) place the center of projection at infinity. Perspective projection places the center of projection at finite distance d, applying foreshortening division by (d - z) in homogeneous clip space so parallel lines converge at vanishing points.',
    mathSection:
      'Orthographic: x_p = x, y_p = y.\nPerspective (COP at z = d): x_p = x * d / (d - z), y_p = y * d / (d - z).',
    workedExample:
      'With d = 10, project (4, 2, 5) vs (4, 2, -5):\nNear point (z=5): factor = 10/5 = 2.0 -> (8, 4).\nFar point (z=-5): factor = 10/15 = 0.67 -> (2.67, 1.33).',
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(LIGHTCYAN);
    rectangle(220, 160, 420, 340);
    setcolor(YELLOW);
    rectangle(260, 195, 380, 305);
    setcolor(LIGHTGREEN);
    line(220, 160, 260, 195);
    line(420, 160, 380, 195);
    line(420, 340, 380, 305);
    line(220, 340, 260, 305);
    outtextxy(205, 380, "1-Point Perspective Cube");
    getch(); closegraph(); return 0;
}`,
    commonMistakes: [
      'Dividing by zero when a vertex lies on the projection plane (z == d).',
      'Confusing isometric projection (parallel) with perspective projection.',
    ],
    practiceQuestions: [
      {
        question: 'Which projection preserves parallel lines and relative proportions for architectural drawings?',
        answer: 'Parallel (orthographic) projection.',
      },
    ],
    diagramType: 'projection',
  },
];
