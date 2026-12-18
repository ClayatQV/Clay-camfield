import type { LickChord, LickNote, NoteAnalysis } from "../content/types";
import { prettySymbol } from "../theory/chords";

/**
 * A lick as tab, drawn as SVG: six string lines (high E on top), fret numbers
 * at their beats, bar lines, chord symbols above, bends and hammer/pull marks,
 * a rhythm strip (stems: plain = quarter, one flag = eighth, two = sixteenth),
 * the computed degree under each note, and a playhead at `beat`.
 */
const PX_BEAT = 72;
const LEFT = 28;
const RIGHT = 16;
const TOP = 34;
const GAP = 15;
const STRIP = 26;
const DEGREE_ROW = 16;

export function TabView({
  chords,
  notes,
  analysis,
  beat,
}: {
  chords: LickChord[];
  notes: LickNote[];
  analysis?: NoteAnalysis[];
  beat?: number | null;
}) {
  const total = chords.reduce((s, c) => Math.max(s, c.start + c.beats), 0);
  const width = LEFT + total * PX_BEAT + RIGHT;
  const height = TOP + 5 * GAP + STRIP + DEGREE_ROW + 10;
  const x = (b: number) => LEFT + b * PX_BEAT;
  const y = (s: number) => TOP + (s - 1) * GAP;
  const sorted = [...notes].sort((a, b) => a.start - b.start);
  const degreeAt = (start: number) =>
    analysis?.find((a) => Math.abs(a.start - start) < 1e-6);
  return (
    <div className="tab-scroll">
      <svg
        className="tab"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label="Tab"
      >
        {/* chord symbols */}
        {chords.map((c) => (
          <text
            key={`c${c.start}`}
            x={x(c.start) + 2}
            y={14}
            className="tab-chord"
          >
            {prettySymbol(c.symbol)}
          </text>
        ))}
        {/* strings */}
        {[1, 2, 3, 4, 5, 6].map((s) => (
          <line
            key={s}
            x1={LEFT - 6}
            x2={width - RIGHT + 4}
            y1={y(s)}
            y2={y(s)}
            className="tab-string"
          />
        ))}
        <text x={4} y={y(1) + 4} className="tab-label">
          e
        </text>
        <text x={4} y={y(6) + 4} className="tab-label">
          E
        </text>
        {/* bar lines */}
        {Array.from({ length: Math.floor(total / 4) + 1 }, (_, i) => (
          <line
            key={`b${i}`}
            x1={x(i * 4) - 6}
            x2={x(i * 4) - 6}
            y1={y(1)}
            y2={y(6)}
            className="tab-bar"
          />
        ))}
        {/* notes */}
        {sorted.map((n, i) => {
          const cx = x(n.start) + 10;
          const cy = y(n.string);
          const prev = sorted[i - 1];
          const d = degreeAt(n.start);
          const flags = n.duration < 0.3 ? 2 : n.duration < 0.75 ? 1 : 0;
          return (
            <g key={i}>
              <rect
                x={cx - 8}
                y={cy - 6}
                width={String(n.fret).length > 1 ? 18 : 14}
                height={12}
                className="tab-pad"
              />
              <text
                x={cx + (String(n.fret).length > 1 ? 1 : -1)}
                y={cy + 4}
                className="tab-fret"
                textAnchor="middle"
              >
                {n.fret}
              </text>
              {n.bend ? (
                <text x={cx + 10} y={cy - 6} className="tab-mark">
                  ↗{n.bend === 1 ? "full" : "½"}
                </text>
              ) : null}
              {(n.tech === "hammer" ||
                n.tech === "pull" ||
                n.tech === "slide") &&
                prev && (
                  <text
                    x={(x(prev.start) + 10 + cx) / 2}
                    y={Math.min(y(prev.string), cy) - 7}
                    className="tab-mark"
                    textAnchor="middle"
                  >
                    {n.tech === "hammer" ? "h" : n.tech === "pull" ? "p" : "/"}
                  </text>
                )}
              {/* rhythm strip */}
              <line
                x1={cx}
                x2={cx}
                y1={y(6) + 6}
                y2={y(6) + 6 + STRIP - 8}
                className="tab-stem"
              />
              {flags >= 1 && (
                <line
                  x1={cx}
                  x2={cx + 7}
                  y1={y(6) + 6 + STRIP - 8}
                  y2={y(6) + 6 + STRIP - 12}
                  className="tab-stem"
                />
              )}
              {flags >= 2 && (
                <line
                  x1={cx}
                  x2={cx + 7}
                  y1={y(6) + 6 + STRIP - 12}
                  y2={y(6) + 6 + STRIP - 16}
                  className="tab-stem"
                />
              )}
              {d && (
                <text
                  x={cx}
                  y={y(6) + STRIP + DEGREE_ROW}
                  className={`tab-degree${d.chordTone ? "" : " tension"}`}
                  textAnchor="middle"
                >
                  {d.degree}
                </text>
              )}
            </g>
          );
        })}
        {/* duration ties: a faint bar from each note to its end */}
        {sorted.map((n, i) => (
          <line
            key={`d${i}`}
            x1={x(n.start) + 18}
            x2={x(n.start + n.duration) + 4}
            y1={y(6) + 8}
            y2={y(6) + 8}
            className="tab-dur"
          />
        ))}
        {beat !== null && beat !== undefined && (
          <line
            x1={x(beat) + 10}
            x2={x(beat) + 10}
            y1={TOP - 14}
            y2={y(6) + STRIP}
            className="tab-playhead"
          />
        )}
      </svg>
    </div>
  );
}
