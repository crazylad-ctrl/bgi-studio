#ifndef BGI_STUDIO_GRAPHICS_H
#define BGI_STUDIO_GRAPHICS_H

#ifdef __cplusplus
extern "C" {
#endif

// Standard EGA/VGA BGI color constants
enum colors {
  BLACK = 0,
  BLUE = 1,
  GREEN = 2,
  CYAN = 3,
  RED = 4,
  MAGENTA = 5,
  BROWN = 6,
  LIGHTGRAY = 7,
  DARKGRAY = 8,
  LIGHTBLUE = 9,
  LIGHTGREEN = 10,
  LIGHTCYAN = 11,
  LIGHTRED = 12,
  LIGHTMAGENTA = 13,
  YELLOW = 14,
  WHITE = 15
};

enum graphics_drivers {
  DETECT = 0, CGA, MCGA, EGA, EGA64, EGAMONO, IBM8514, HERCMONO, ATT400, VGA, PC3270
};

enum line_styles { SOLID_LINE = 0, DOTTED_LINE, CENTER_LINE, DASHED_LINE, USERBIT_LINE };
enum line_widths { NORM_WIDTH = 1, THICK_WIDTH = 3 };
enum fill_patterns {
  EMPTY_FILL = 0, SOLID_FILL, LINE_FILL, LTSLASH_FILL, SLASH_FILL,
  BKSLASH_FILL, LTBKSLASH_FILL, HATCH_FILL, XHATCH_FILL,
  INTERLEAVE_FILL, WIDE_DOT_FILL, CLOSE_DOT_FILL, USER_FILL
};
enum putimage_ops { COPY_PUT = 0, XOR_PUT, OR_PUT, AND_PUT, NOT_PUT };
enum font_names { DEFAULT_FONT = 0, TRIPLEX_FONT, SMALL_FONT, SANS_SERIF_FONT, GOTHIC_FONT };
enum text_directions { HORIZ_DIR = 0, VERT_DIR = 1 };
enum horiz_justify { LEFT_TEXT = 0, CENTER_TEXT = 1, RIGHT_TEXT = 2 };
enum vert_justify { BOTTOM_TEXT = 0, TOP_TEXT = 2 };

struct arccoordstype { int x, y, xstart, ystart, xend, yend; };
struct fillsettingstype { int pattern, color; };
struct linesettingstype { int linestyle; unsigned upattern; int thickness; };
struct textsettingstype { int font, direction, charsize, horiz, vert; };
struct palettetype { unsigned char size; signed char colors[16]; };

// Emscripten JS bridge declarations (implemented by BGI Studio BGIEngine)
void initgraph(int *graphdriver, int *graphmode, const char *pathtodriver);
void closegraph(void);
int graphresult(void);
const char *grapherrormsg(int errorcode);
int getmaxx(void);
int getmaxy(void);
int getmaxcolor(void);
void setviewport(int left, int top, int right, int bottom, int clip);
void putpixel(int x, int y, int color);
int getpixel(int x, int y);
void line(int x1, int y1, int x2, int y2);
void moveto(int x, int y);
void lineto(int x, int y);
int getx(void);
int gety(void);
void rectangle(int left, int top, int right, int bottom);
void bar(int left, int top, int right, int bottom);
void bar3d(int left, int top, int right, int bottom, int depth, int topflag);
void circle(int x, int y, int radius);
void arc(int x, int y, int stangle, int endangle, int radius);
void ellipse(int x, int y, int stangle, int endangle, int xradius, int yradius);
void fillellipse(int x, int y, int xradius, int yradius);
void pieslice(int x, int y, int stangle, int endangle, int radius);
void sector(int x, int y, int stangle, int endangle, int xradius, int yradius);
void drawpoly(int numpoints, int *polypoints);
void fillpoly(int numpoints, int *polypoints);
void setcolor(int color);
int getcolor(void);
void setbkcolor(int color);
int getbkcolor(void);
void setfillstyle(int pattern, int color);
void setlinestyle(int linestyle, unsigned upattern, int thickness);
void setwritemode(int mode);
void settextstyle(int font, int direction, int charsize);
void settextjustify(int horiz, int vert);
void outtext(const char *textstring);
void outtextxy(int x, int y, const char *textstring);
void floodfill(int x, int y, int border);
void cleardevice(void);
void clearviewport(void);
void setactivepage(int page);
void setvisualpage(int page);
void delay(int milliseconds);
int getch(void);
int kbhit(void);

#ifdef __cplusplus
}
#endif

#endif // BGI_STUDIO_GRAPHICS_H
