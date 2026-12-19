/* Dashboard welcome cover, drawn as ASCII art instead of a banner image.
   The letters are block glyphs; the tagline sits under them as rainbow text.
   The school logo sits left of the letters and flips like a coin on the Y axis;
   on narrow screens it moves above them. */

const LETTERS = [
  "███████  ███████  ███████  ███████  ███████",
  "██         ██       ██     ██         ██   ",
  "██         ██       ██     ██         ██   ",
  "██████     ██       ██     ██         ██   ",
  "     ██    ██       ██     ██         ██   ",
  "     ██    ██       ██     ██         ██   ",
  "███████  ███████    ██     ███████  ███████",
].join("\n");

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

        <pre aria-hidden="true" className="ascii-cover ascii-rainbow">
          {LETTERS}
        </pre>
      </div>

      <p className="ascii-rainbow mt-6 text-center text-base sm:text-xl lg:text-2xl font-black tracking-tight">
        #WhereFunAndLearningConnect
      </p>
    </div>
  );
}
