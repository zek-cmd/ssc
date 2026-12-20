/* Dashboard welcome cover.
   The letters are drawn as filled rectangles in an SVG instead of block
   characters: Android Chrome renders the block glyph (U+2588) as separated
   squares, which broke the letters apart. Rectangles are exact on any device.
   The school logo sits left of the letters (above them on narrow screens) and
   flips like a coin on the Y axis. */

const LETTERS = [
  "███████  ███████  ███████  ███████  ███████",
  "██         ██       ██     ██         ██   ",
  "██         ██       ██     ██         ██   ",
  "██████     ██       ██     ██         ██   ",
  "     ██    ██       ██     ██         ██   ",
  "     ██    ██       ██     ██         ██   ",
  "███████  ███████    ██     ███████  ███████",
];

// Cell shape: slightly narrower than tall, the way a monospace block looks.
const CELL_W = 0.62;
const CELL_H = 1;

const ROWS = LETTERS.length;
const COLS = Math.max(...LETTERS.map((r) => r.length));
const WIDTH = COLS * CELL_W;
const HEIGHT = ROWS * CELL_H;

const CELLS: { x: number; y: number }[] = [];
LETTERS.forEach((row, y) => {
  for (let x = 0; x < row.length; x++) {
    if (row[x] === "█") CELLS.push({ x, y });
  }
});

export default function AsciiCover() {
  return (
    <div className="flex flex-col items-center justify-center py-10 lg:py-20 select-none">
      <div className="ascii-cover-shell flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
        <div className="logo-coin shrink-0">
          <img
            src="/logo/softnet.png"
            alt="School logo"
            className="logo-coin-img object-contain"
            draggable={false}
          />
        </div>

        <svg
          className="ascii-cover-svg"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="SITCI"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <linearGradient
              id="ascii-rainbow-grad"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2={WIDTH}
              y2="0"
              spreadMethod="repeat"
            >
              <stop offset="0" stopColor="#ef4444" />
              <stop offset="0.166" stopColor="#f97316" />
              <stop offset="0.333" stopColor="#facc15" />
              <stop offset="0.5" stopColor="#22c55e" />
              <stop offset="0.666" stopColor="#06b6d4" />
              <stop offset="0.833" stopColor="#3b82f6" />
              <stop offset="1" stopColor="#ef4444" />
              <animateTransform
                attributeName="gradientTransform"
                type="translate"
                from="0 0"
                to={`${WIDTH} 0`}
                dur="6s"
                repeatCount="indefinite"
              />
            </linearGradient>
          </defs>

          {CELLS.map((c) => (
            <rect
              key={`${c.x}-${c.y}`}
              x={c.x * CELL_W}
              y={c.y * CELL_H}
              width={CELL_W}
              height={CELL_H}
              fill="url(#ascii-rainbow-grad)"
            />
          ))}
        </svg>
      </div>

      <p className="ascii-rainbow mt-6 text-center text-base sm:text-xl lg:text-2xl font-black tracking-tight">
        #WhereFunAndLearningConnect
      </p>
    </div>
  );
}
