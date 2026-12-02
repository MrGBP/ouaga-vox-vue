
/**

* FloatingHousesHero — SapSapHouse

* Hero 3D : les photos des logements flottent autour du contenu du hero sans jamais le recouvrir.

* Au défilement : on traverse les cartes, elles forment un mur courbe qui tourne lentement

* en boucle de droite à gauche. Le contenu (titre, textes, recherche) est passé en children.

* React + TypeScript, sans dépendance.

*/

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

export type FloatingHouse = { image: string; price?: string; bubble?: string; bubbleSub?: string };

export type SearchParams = { destination: string; checkIn: string; checkOut: string; guests: number };

type HeroProps = {

houses: FloatingHouse[];

children: ReactNode;

theme?: "light" | "dark";

headerOffset?: number;

contentWidth?: number;

};

const P = 1100, D = 700, B = 240, BH = 173, ROWS = 3, SPEED = [1, 0.82, 1.12];

/* [fx, fy, z, taille] : position voulue à l'écran (-1..1) et profondeur en px */

const SD = [[-.8,-.5,140,1.05],[-.93,-.02,-160,.95],[-.66,.22,230,1],[-.84,.72,70,1.05],[-.45,-.86,-380,1],[-.52,.95,-260,1],[-1.04,.42,-520,1.1],[-.2,-1.02,-650,1.2],[.82,-.55,170,1],

[.96,.02,-210,.95],[.68,.28,250,1],[.86,.74,90,1.05],[.48,-.88,-320,1],[.58,.97,-220,1],[1.05,-.88,-520,1.1],[.22,-1,-700,1.2],[-.12,1.05,-420,1],[.3,1.06,40,.9]];

const SM = [[-.78,-.8,60,1],[.02,-.92,-260,1],[.8,-.76,120,1],[-1.02,-.4,-200,1],[1.02,-.36,-220,1],[-.74,.84,110,1],[.06,.95,-240,1],[.82,.86,60,1],[-1.02,.5,-280,1],[1.02,.52,-260,1]];

const BUBBLES = new Set([0, 2, 8, 10]);

const sm = (a: number, b: number, x: number) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

const lp = (a: number, b: number, t: number) => a + (b - a) * t;

type Pose = { x: number; y: number; z: number; s: number; ry: number; rx: number; o: number; bl: number };

type Card = { el: HTMLElement; bub: HTMLElement | null; ph: number; bl: number; row: number; col: number; A: Pose };

function useIsMobile() {

const [m, setM] = useState(() => typeof window !== "undefined" && window.innerWidth < 700);

useEffect(() => {

const on = () => setM(window.innerWidth < 700);

window.addEventListener("resize", on);

return () => window.removeEventListener("resize", on);

}, []);

return m;

}

export default function FloatingHousesHero({ houses, children, theme = "light", headerOffset = 72, contentWidth = 820 }: HeroProps) {

const stageRef = useRef<HTMLElement>(null);

const sceneRef = useRef<HTMLDivElement>(null);

const worldRef = useRef<HTMLDivElement>(null);

const heroRef = useRef<HTMLDivElement>(null);

const innerRef = useRef<HTMLDivElement>(null);

const mobile = useIsMobile();

const slots = mobile ? SM : SD;

const K = mobile ? 5 : 9; // cartes par rangée du mur

const count = houses.length ? Math.max(slots.length, ROWS * K) : 0;

useEffect(() => {

if (!count) return;

const stage = stageRef.current!, scene = sceneRef.current!, world = worldRef.current!, hero = heroRef.current!, inner = innerRef.current!;

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const cards: Card[] = (Array.from(world.children) as HTMLElement[]).map((el, i) => ({

el, bub: el.querySelector<HTMLElement>(".ssh-bub"), ph: i * 1.7, bl: -1, row: i % ROWS, col: Math.floor(i / ROWS),

A: { x: 0, y: 0, z: 0, s: 1, ry: 0, rx: 0, o: 0, bl: 0 },

}));

const v = mobile ? 16 : 26; // vitesse du mur (px/s)

let W = 0, H = 0, ww = 0, sp = 1, span = 1, R = 1, rowH = 0;

let mx = 0, my = 0, tx = 0, ty = 0, off = 0, last = 0, raf = 0, seen = true, lastInert: boolean | null = null;

// position d'une carte sur le mur courbe qui tourne (droite -> gauche, en boucle)

const wall = (c: Card) => {

const u0 = c.col * sp + (c.row % 2) * sp / 2;

const u = (((u0 - off * SPEED[c.row]) % span) + span) % span - span / 2;

const phi = u / R;

return { x: R * Math.sin(phi), y: (c.row - (ROWS - 1) / 2) * rowH, z: -D + R * (1 - Math.cos(phi)), s: ww / B,

ry: -phi * 57.3, o: 1 - sm(.4 * span, .5 * span, Math.abs(u)) };

};

function layout() {

W = scene.clientWidth; H = scene.clientHeight;

const cx = W / 2, cy = H / 2, m = mobile ? 10 : 26;

let e: HTMLElement | null = inner, x0 = 0, y0 = 0;

while (e && e !== scene) { x0 += e.offsetLeft; y0 += e.offsetTop; e = e.offsetParent as HTMLElement | null; }

// zone protégée = tout le contenu du hero (+ marge)

const Rt = { l: x0 - m, t: y0 - m, r: x0 + inner.offsetWidth + m, b: y0 + inner.offsetHeight + m };

const base = mobile ? Math.min(140, Math.max(96, W * .3)) : Math.min(250, Math.max(150, W * .14));

ww = mobile ? Math.min(130, Math.max(96, W * .3)) : Math.min(260, Math.max(150, W * .14));

sp = Math.max(ww + (mobile ? 12 : 24), (W * 1.2 + 2 * ww) / K); span = K * sp;

R = W * (mobile ? 1.8 : 1.25); rowH = ww * BH / B + (mobile ? 14 : 28);

cards.forEach((c, i) => {

const s = slots[i];

if (!s) { const w = wall(c); c.A = { x: w.x * .5, y: w.y * .5, z: -1500, s: w.s, ry: 0, rx: 0, o: 0, bl: 6 }; return; }

const [fx, fy, z, k] = s, sc = P / (P - z), w = base * k, hw = w * sc / 2, hh = hw * BH / B;

let sx = cx + fx * cx, sy = cy + fy * cy;

if (sx + hw > Rt.l && sx - hw < Rt.r && sy + hh > Rt.t && sy - hh < Rt.b) {

// la carte chevaucherait le texte : on la pousse sur le côté, sinon en haut / en bas

const left = sx < cx, hx = left ? Rt.l - hw : Rt.r + hw, vis = left ? (hx + hw) / (2 * hw) : (W - hx + hw) / (2 * hw);

if (vis >= .55) sx = hx; else sy = sy < cy ? Rt.t - hh : Rt.b + hh;

}

c.A = { x: (sx - cx) / sc, y: (sy - cy) / sc, z, s: w / B, ry: -(sx - cx) / cx * 22, rx: (sy - cy) / cy * 8, o: z < -300 ? .75 : 1,

bl: (z < 0 ? Math.min(6, -z / 90) : Math.max(0, Math.min(4, (z - 260) / 45))) * (mobile ? .6 : 1) };

});

frame(performance.now());

}

const progress = () => {

const h = stage.offsetHeight - H;

return h > 0 ? Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / h)) : 0;

};

function frame(now: number) {

const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;

const p = reduce ? 0 : progress(), dl = D * sm(0, .4, p), t = sm(.1, .62, p), sec = now / 1000, mo = reduce ? 0 : 1;

off += dt * v * sm(.8, 1, t) * mo;

mx += (tx - mx) * .06; my += (ty - my) * .06;

world.style.transform = `rotateX(${(-my * 3 * mo).toFixed(2)}deg) rotateY(${(mx * 4 * mo).toFixed(2)}deg) translateZ(${dl.toFixed(1)}px)`;

for (const c of cards) {

const A = c.A, V = wall(c), f = (1 - t) * mo;

const bob = Math.sin(sec * .8 + c.ph) * 7 * f, rz = Math.sin(sec * .5 + c.ph) * 1.2 * f, z = lp(A.z, V.z, t);

const o = lp(A.o, V.o, t) * (1 - sm(P * .42, P * .78, z + dl));

c.el.style.transform = `translate3d(${lp(A.x, V.x, t).toFixed(1)}px,${(lp(A.y, V.y, t) + bob).toFixed(1)}px,${z.toFixed(1)}px) rotateY(${lp(A.ry, V.ry, t).toFixed(2)}deg) rotateX(${lp(A.rx, 0, t).toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${lp(A.s, V.s, t).toFixed(3)})`;

c.el.style.opacity = o.toFixed(3);

c.el.style.visibility = o < .01 ? "hidden" : "";

if (c.bub) c.bub.style.opacity = (1 - sm(0, .3, t)).toFixed(2);

const bl = Math.round(lp(A.bl, 0, t) * 2) / 2;

if (bl !== c.bl) { c.bl = bl; c.el.style.filter = bl ? `blur(${bl}px)` : ""; }

}

const ho = 1 - sm(.02, .16, p);

hero.style.opacity = String(ho);

hero.style.transform = p ? `translateY(${(-p * 90).toFixed(1)}px) scale(${(1 + p * .12).toFixed(3)})` : "";

hero.style.visibility = ho < .02 ? "hidden" : "";

const ine = ho < .3;

if (ine !== lastInert) { lastInert = ine; inner.inert = ine; }

}

const loop = (now: number) => { frame(now); raf = seen && !reduce ? requestAnimationFrame(loop) : 0; };

const io = new IntersectionObserver((en) => { seen = en[0].isIntersecting; if (seen && !raf && !reduce) raf = requestAnimationFrame(loop); });

io.observe(scene);

let pending = 0;

const relayout = () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(layout); };

const ro = new ResizeObserver(relayout); // le contenu change de taille -> on recalcule la zone protégée

ro.observe(inner); ro.observe(scene);

const onMove = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; };

const onScroll = () => { if (!raf) frame(performance.now()); };

window.addEventListener("pointermove", onMove, { passive: true });

window.addEventListener("scroll", onScroll, { passive: true });

layout();

return () => {

cancelAnimationFrame(raf); cancelAnimationFrame(pending); io.disconnect(); ro.disconnect();

window.removeEventListener("pointermove", onMove);

window.removeEventListener("scroll", onScroll);

};

}, [mobile, count]); // eslint-disable-line react-hooks/exhaustive-deps

return (

<section ref={stageRef} className={`ssh-stage ssh-${theme}`}

style={{ "--ssh-top": `${headerOffset}px`, "--ssh-w": `${contentWidth}px` } as CSSProperties}>

<style>{CSS}</style>

<div ref={sceneRef} className="ssh-scene">

<div ref={worldRef} className="ssh-world" aria-hidden="true">

{Array.from({ length: count }, (_, i) => {

const h = houses[i % houses.length];

const s = slots[i];

const bubble = !mobile && s && BUBBLES.has(i) && h.bubble;

return (

<div className="ssh-card" key={(mobile ? "m" : "d") + i}>

<img src={h.image} alt="" loading={i < 10 ? "eager" : "lazy"} decoding="async" draggable={false} />

{h.price && <span className="ssh-tag">{h.price}</span>}

{bubble && (

<div className={`ssh-bub ${s[0] < 0 ? "ssh-l" : "ssh-r"}${i % 2 ? " ssh-blue" : ""}`}>

{h.bubble}{h.bubbleSub && <small>{h.bubbleSub}</small>}

</div>

)}

</div>

);

})}

</div>

<div ref={heroRef} className="ssh-hero">

<div ref={innerRef} className="ssh-inner">{children}</div>

</div>

</div>

</section>

);

}

/** Barre de recherche façon Airbnb (à utiliser seulement si le hero n'en a pas déjà une). */

export function HeroSearchBar({ onSearch, places = [] }: { onSearch?: (q: SearchParams) => void; places?: string[] }) {

const [q, setQ] = useState<SearchParams>({ destination: "", checkIn: "", checkOut: "", guests: 1 });

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const nextDay = (s: string) => { const [y, m, d] = s.split("-").map(Number); return iso(new Date(y, m - 1, d + 1)); };

const today = iso(new Date());

const submit = (e: FormEvent) => { e.preventDefault(); onSearch?.(q); };

return (

<form className="ssh-search" onSubmit={submit} autoComplete="off">

<div className="ssh-f ssh-dest">

<label htmlFor="ssh-dest">Destination</label>

<input id="ssh-dest" list="ssh-places" placeholder="Ville ou quartier" value={q.destination} onChange={(e) => setQ({ ...q, destination: e.target.value })} />

<datalist id="ssh-places">{places.map((p) => <option key={p} value={p} />)}</datalist>

</div>

<div className="ssh-f">

<label htmlFor="ssh-in">Arrivée</label>

<input id="ssh-in" type="date" min={today} value={q.checkIn}

onChange={(e) => { const v = e.target.value; setQ({ ...q, checkIn: v, checkOut: v && (!q.checkOut || q.checkOut <= v) ? nextDay(v) : q.checkOut }); }} />

</div>

<div className="ssh-f">

<label htmlFor="ssh-out">Départ</label>

<input id="ssh-out" type="date" min={q.checkIn ? nextDay(q.checkIn) : today} value={q.checkOut} onChange={(e) => setQ({ ...q, checkOut: e.target.value })} />

</div>

<div className="ssh-f">

<label htmlFor="ssh-g">Voyageurs</label>

<select id="ssh-g" value={q.guests} onChange={(e) => setQ({ ...q, guests: +e.target.value })}>

{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}{i === 9 ? "+" : ""}</option>)}

</select>

</div>

<button className="ssh-go" type="submit" aria-label="Rechercher">

<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>

<span>Rechercher</span>

</button>

</form>

);

}

const CSS = `

.ssh-stage{--ssh-bg:#fff;--ssh-ink:#13203b;--ssh-line:#e1e5ed;--ssh-field:#fff;--ssh-hov:#f2f4f8;--ssh-brand:#1a3560;--ssh-acc:#c9562b;position:relative;height:260vh;background:var(--ssh-bg)}

.ssh-stage.ssh-dark,.dark .ssh-stage{--ssh-bg:#0f1f3d;--ssh-ink:#eef2fa;--ssh-line:#2a3b5e;--ssh-field:#13264a;--ssh-hov:#1b3058;--ssh-brand:#8fb0ee;--ssh-acc:#e06a3c}

.ssh-scene{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;perspective:1100px}

.ssh-world{position:absolute;inset:0;transform-style:preserve-3d}

.ssh-card{position:absolute;left:50%;top:50%;width:240px;height:173px;margin:-86.5px 0 0 -120px;will-change:transform}

.ssh-card img{display:block;width:100%;height:100%;object-fit:cover;border-radius:16px;box-shadow:0 22px 44px -16px rgba(12,24,52,.45);user-select:none}

.ssh-tag{position:absolute;left:10px;bottom:10px;background:rgba(255,255,255,.94);color:#13203b;font-weight:700;font-size:15px;padding:3px 10px;border-radius:999px;white-space:nowrap}

.ssh-bub{position:absolute;top:-40px;max-width:230px;background:#fff;color:#13203b;border-radius:14px;padding:8px 13px;font-weight:600;font-size:15px;line-height:1.3;box-shadow:0 12px 26px -10px rgba(12,24,52,.4)}

.ssh-bub small{display:block;font-size:13px;color:#c9562b;margin-top:2px}.ssh-l{left:-16px}.ssh-r{right:-16px}

.ssh-blue{background:#1a3560;color:#fff}.ssh-blue small{color:#ffc4a3}

.ssh-hero{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:calc(var(--ssh-top) + 16px) max(4vw,16px) 24px;z-index:2;pointer-events:none;transform-origin:50% 40%}

.ssh-inner{position:relative;width:min(var(--ssh-w),100%);pointer-events:auto;display:flex;flex-direction:column;align-items:center;text-align:center}

.ssh-inner::before{content:"";position:absolute;inset:-50px -80px;z-index:-1;pointer-events:none;background:radial-gradient(closest-side,color-mix(in srgb,var(--ssh-bg) 72%,transparent),transparent);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);-webkit-mask:radial-gradient(closest-side,#000 55%,transparent);mask:radial-gradient(closest-side,#000 55%,transparent)}

.ssh-search{margin-top:28px;width:100%;display:grid;grid-template-columns:1.45fr 1fr 1fr .85fr auto;align-items:center;background:var(--ssh-field);border:1px solid var(--ssh-line);border-radius:999px;padding:6px;box-shadow:0 18px 44px -18px rgba(12,24,52,.45);text-align:left;color:var(--ssh-ink)}

.ssh-f{display:flex;flex-direction:column;padding:7px 18px;border-radius:999px;position:relative}

.ssh-f+.ssh-f::before{content:"";position:absolute;left:0;top:24%;bottom:24%;width:1px;background:var(--ssh-line)}

.ssh-f:hover{background:var(--ssh-hov)}.ssh-f:focus-within{background:var(--ssh-hov);box-shadow:inset 0 0 0 2px var(--ssh-brand)}

.ssh-f label{font-weight:700;font-size:13px}

.ssh-f input,.ssh-f select{border:0;background:none;color:inherit;font-size:16px;padding:1px 0;outline:none;width:100%;min-height:26px;color-scheme:inherit}

.ssh-go{height:54px;min-width:54px;padding:0 22px 0 18px;border-radius:999px;border:0;background:var(--ssh-acc);color:#fff;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}

@media(max-width:640px){.ssh-search{grid-template-columns:1fr 1fr;border-radius:22px;padding:8px;gap:2px;margin-top:20px}.ssh-f{border-radius:14px;padding:7px 12px}.ssh-f+.ssh-f::before{display:none}.ssh-dest{grid-column:1/-1}.ssh-go{height:50px}}

@media(prefers-reduced-motion:reduce){.ssh-stage{height:auto}.ssh-scene{position:relative}}

`;

