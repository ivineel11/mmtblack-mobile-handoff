import { StrictMode, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { ENTRIES, INTRO, INTRO_ROWS, type Entry } from './entries';
import { MOTION } from '../src/spec/motion';
import SIZES from './clips.json';
import './hub.css';

const REPO = 'https://github.com/ivineel11/mmtblack-mobile-handoff';
const SITE = 'https://mmtblack-mobile-handoff.vercel.app';
const FIGMA = (node: string) => `https://www.figma.com/design/9yGAbqFFdrKdx27VQxbxEP/?node-id=${node.replace(':', '-')}`;
const clipUrl = (name: string, speed: 1 | 4) => `${import.meta.env.BASE_URL}clips/${name}-${speed}x.mp4`;

const LINKS: [string, string, string][] = [
  ['Live', SITE, 'The page as it should ship'],
  ['Inspect', `${SITE}/inspect/`, 'With the tuning panel and the intro timeline'],
  ['Repository', REPO, 'Private: needs access'],
  ['README', `${REPO}/blob/main/README.md`, 'Run it, the file map, the data, the rules'],
  ['Interaction spec', `${REPO}/blob/main/docs/interactions.md`, 'Every interaction in full'],
  ['Motion values', `${REPO}/blob/main/src/spec/motion.ts`, 'src/spec/motion.ts'],
  ['Figma', FIGMA('3003:34009'), 'Black Member Landing Screen'],
];

/** A clip that plays while it's on screen, loops, and pauses on a tap */
function Clip({ name, speed }: { name: string; speed: 1 | 4 }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const held = useRef(false);
  useEffect(() => {
    const v = ref.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (!v.src) v.src = clipUrl(name, speed);
          if (!held.current) void v.play().catch(() => {});
        } else v.pause();
      },
      { rootMargin: '200px 0px' },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [name, speed]);
  const toggle = () => {
    const v = ref.current!;
    held.current = !v.paused;
    if (v.paused) void v.play();
    else v.pause();
    setPaused(held.current);
  };
  // Hold the clip's space before it loads (its size in px at 2x, shown at most 220 wide and 489 tall)
  const [w, h] = (SIZES as unknown as Record<string, [number, number]>)[`${name}-${speed}x`] ?? [720, 1600];
  const fit = Math.min(220 / (w / 2), 489 / (h / 2), 1);
  const box = { '--w': `${Math.round((w / 2) * fit)}px`, '--ar': `${w} / ${h}` } as CSSProperties;
  return (
    <figure className="clip" style={box}>
      <button type="button" className="clipButton" onClick={toggle} aria-label={`${paused ? 'Play' : 'Pause'} the ${speed === 1 ? 'real speed' : '4x slower'} clip`}>
        <video ref={ref} muted loop playsInline preload="none" disablePictureInPicture />
        {paused ? <span className="paused">Paused</span> : null}
      </button>
      <figcaption>{speed === 1 ? 'Real speed' : '4× slower'}</figcaption>
    </figure>
  );
}

function EntryView({ e }: { e: Entry }) {
  return (
    <article className="entry" id={e.anchor}>
      <div className="entryText">
        <p className="eyebrow">
          <span className="num">{String(e.n).padStart(2, '0')}</span> {e.when}
        </p>
        <h3>{e.title}</h3>
        <p className="summary">{e.summary}</p>
        <table className="values">
          <tbody>
            {e.rows.map(([label, value, key]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>
                  {value}
                  <code>{key}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="entryClips">
        <div className="pair">
          <Clip name={e.clip} speed={1} />
          <Clip name={e.clip} speed={4} />
        </div>
      </div>
    </article>
  );
}

/** A staggered clip's bars stack from 4 px down the track, 1 px apart (Figma 3354:112) */
function stackedBar(items: number, i: number) {
  const h = Math.max(4, 20 / items);
  return { top: `${4 + i * (h + 1)}px`, height: `${h}px` };
}

/** The intro as a timeline: one bar per clip, and the later items of a staggered clip in a lighter tone */
function IntroChart() {
  const D = INTRO.duration;
  const ticks = Array.from({ length: Math.floor(D / 0.5) + 1 }, (_, i) => i * 0.5);
  const pct = (s: number) => `${(s / D) * 100}%`;
  return (
    <div className="chart" role="img" aria-label="The intro timeline, 0 to 7.5 seconds">
      <div className="chartRows">
        {INTRO_ROWS.map(({ group, name, c, items, stagger }) => (
          <div className="chartRow" key={group + name}>
            <div className="chartLabel">
              <strong>{group}</strong> · {name}
            </div>
            <div className="track">
              {ticks.map((t) => (
                <span key={t} className="grid" style={{ left: pct(t) }} />
              ))}
              {Array.from({ length: items }, (_, i) => (
                <span
                  key={i}
                  className={`bar${i ? ' later' : ''}`}
                  style={{ left: pct(c.at + (i * stagger) / 1000), width: pct(c.duration), ...(items > 1 && stackedBar(items, i)) }}
                  title={`${group} · ${name}${items > 1 ? ` (item ${i + 1})` : ''}: ${+(c.at + (i * stagger) / 1000).toFixed(3)} s → ${+(c.at + (i * stagger) / 1000 + c.duration).toFixed(3)} s`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="axis">
        <div className="chartLabel" />
        <div className="track">
          {ticks.map((t) =>
            t % 1 === 0 ? (
              <span key={t} className="tick" style={{ left: pct(t) }}>
                {t} s
              </span>
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => !!v && typeof v === 'object' && !Array.isArray(v);
const show = (v: unknown) => (Array.isArray(v) ? `[${v.join(', ')}]` : String(v));

/** A small group of plain values (from: { opacity: 0, y: 16 }) reads best on one line */
function oneLine(o: Plain) {
  const entries = Object.entries(o);
  if (entries.length > 4 || entries.some(([, v]) => isPlain(v))) return null;
  return entries.map(([k, v]) => `${k} ${show(v)}`).join(', ');
}

type ValueRow = { depth: number; key: string; value?: string };
function flatten(o: Plain, depth = 0, rows: ValueRow[] = []) {
  for (const [key, v] of Object.entries(o)) {
    const line = isPlain(v) ? oneLine(v) : show(v);
    if (line !== null) rows.push({ depth, key, value: line });
    else {
      rows.push({ depth, key });
      flatten(v as Plain, depth + 1, rows);
    }
  }
  return rows;
}

/** Every value in the spec: one table per part, nested groups indented, so the values line up in one column */
function Values({ value }: { value: unknown }) {
  if (!isPlain(value)) return <span className='mono'>{show(value)}</span>;
  return (
    <table className='all'>
      <tbody>
        {flatten(value).map((r, i) => (
          <tr key={i} className={r.value === undefined ? 'group' : undefined}>
            <th scope='row' style={{ paddingLeft: r.depth * 20 }}>
              {r.key}
            </th>
            <td>{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Sections hidden for now (Vineel, 8 Dec 2026): set to true to bring them back */
const SHOW = { links: false, contents: false };

function Hub() {
  // The clips hold their space, so a link to an entry (#9-benefit-card-open) can land once the page has rendered
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <>
      <header className="hero">
        <p className="eyebrow">Hand-off v1.0 · light theme</p>
        <h1>Black Mobile Landing</h1>
        <p className="lede">
          Every interaction on the page at real speed and four times slower, with its exact values. The values on this page are read from <code>src/spec/motion.ts</code> when it’s built, so they always match the code. Open the clips on a phone and the live link side by side for the real feel.
        </p>
        {SHOW.links && (
          <ul className="links">
            {LINKS.map(([label, href, note]) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noreferrer">
                  <strong>{label}</strong>
                  <span>{note}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      {SHOW.contents && (
        <nav className="toc" aria-label="Interactions">
          {ENTRIES.map((e) => (
            <a key={e.n} href={`#${e.anchor}`}>
              <span className="num">{String(e.n).padStart(2, '0')}</span> {e.title}
            </a>
          ))}
        </nav>
      )}

      <section className="block">
        <h2>The Intro</h2>
        <p className="lede">
          One timeline, in seconds from the moment the skeleton appears. While the page loads, the skeleton repeats; once loaded, everything after it plays (a longer load moves it all later). The lighter bars are the later items of a staggered clip: four brand items 90 ms apart, five sections 200 ms apart, the two numbers 60 ms apart.
        </p>
        <IntroChart />
      </section>

      <section className="block">
        <h2>Interactions</h2>
        <p className="lede">Tap a clip to pause it. A grey dot shows where the finger touches; it is not part of the design.</p>
        {ENTRIES.map((e) => (
          <EntryView key={e.n} e={e} />
        ))}
      </section>

      <section className="block">
        <h2>Every Value</h2>
        <p className="lede">
          All of <code>src/spec/motion.ts</code>. Times ending in <code>Ms</code> are milliseconds; inside a transition and the intro they are seconds. Distances are px at the 360 design width. Curves are cubic-bézier control points.
        </p>
        <details className="allValues">
          <summary>The intro</summary>
          <Values value={INTRO} />
        </details>
        {Object.entries(MOTION).map(([k, v]) => (
          <details className="allValues" key={k}>
            <summary>{k}</summary>
            <Values value={v} />
          </details>
        ))}
      </section>

      <footer className="foot">
        MMTBLACK mobile landing · hand-off v1.0 · internal: please don’t share outside the team. Clips are remade with <code>npm run clips</code>.
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Hub />
  </StrictMode>,
);
