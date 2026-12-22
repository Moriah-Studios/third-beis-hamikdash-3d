/**
 * Drawings of the playthrough mini-games: small SVG pictures in a space of 320 by 150 units.
 *
 * They are only pictures. Everything that a player must know is also written in the goal, the message and the buttons, so the
 * whole stage is hidden from screen readers. An element with `data-mg-act` can also be tapped, as a shortcut for the button with
 * the same action.
 */

export const STAGE_W = 320;
export const STAGE_H = 150;

const n = (v: number): string => (Math.round(v * 10) / 10).toString();
export const at = (x: number, y: number, inner: string, scale = 1, extra = ''): string =>
  `<g transform="translate(${n(x)} ${n(y)})${scale === 1 ? '' : ` scale(${scale})`}"${extra}>${inner}</g>`;

/** Words of the player's own language on a picture. They must be escaped already. */
export const label = (x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end' = 'middle', size = 14): string =>
  `<text class="mg-label" x="${n(x)}" y="${n(y)}" text-anchor="middle" style="font-size:${size}px${anchor === 'middle' ? '' : `;text-anchor:${anchor}`}">${text}</text>`;

const DEFS = `<defs>
<linearGradient id="mgGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7dd8a"/><stop offset=".5" stop-color="#d4af37"/><stop offset="1" stop-color="#94701d"/></linearGradient>
<linearGradient id="mgSilver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c3cad2"/><stop offset="1" stop-color="#7c8792"/></linearGradient>
<linearGradient id="mgStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b4134"/><stop offset="1" stop-color="#2a241c"/></linearGradient>
<linearGradient id="mgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#274a63"/><stop offset="1" stop-color="#6d6b52"/></linearGradient>
<linearGradient id="mgNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15131f"/><stop offset="1" stop-color="#2b2333"/></linearGradient>
<radialGradient id="mgGlow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf5a" stop-opacity="0"/></radialGradient>
</defs>`;

export const scene = (inner: string, back: 'mgStone' | 'mgSky' | 'mgNight' = 'mgStone', floor = true): string =>
  `<svg viewBox="0 0 ${STAGE_W} ${STAGE_H}" preserveAspectRatio="xMidYMid meet" focusable="false">${DEFS}`
  + `<rect width="${STAGE_W}" height="${STAGE_H}" fill="url(#${back})"/>`
  + (floor ? '<path d="M0 128H320V150H0Z" fill="#8d7c5e"/><path d="M0 128H320M0 139H320M40 128V139M120 128V139M200 128V139M280 128V139M80 139V150M160 139V150M240 139V150" stroke="#5f523c" stroke-width=".8"/>' : '')
  + `${inner}</svg>`;

/** A tap target over a part of the picture, never smaller than 44 px on the narrowest phone. */
export const hot = (x: number, y: number, act: string, r = 22): string =>
  `<circle class="mg-hot" cx="${n(x)}" cy="${n(y)}" r="${r}" data-mg-act="${act}"/>`;

export const ring = (x: number, y: number, r: number, state: 'idle' | 'ok' | 'bad' | 'pick'): string =>
  `<circle class="mg-ring is-${state}" cx="${n(x)}" cy="${n(y)}" r="${r}"/>`;

// --------------------------------------------------------------------------------------------------------------------- people

const SASH = '<path d="M-8.8-24H8.8V-19H-8.8Z" fill="#f6f1e6"/><path d="M-8.8-23H8.8" stroke="#2f5fb3" stroke-width="1.2"/><path d="M-8.8-21.5H8.8" stroke="#7a2f8f" stroke-width="1.2"/><path d="M-8.8-20H8.8" stroke="#b5303a" stroke-width="1.2"/>';
const HEAD = '<circle cy="-42" r="6.6" fill="#d9a77f"/><path d="M-6.4-42Q-6-31 0-29Q6-31 6.4-42Q0-37-6.4-42Z" fill="#4a3324"/><circle cx="-2.3" cy="-43" r=".8" fill="#2a1c12"/><circle cx="2.3" cy="-43" r=".8" fill="#2a1c12"/>';
const FEET = '<ellipse cx="-4.6" cy="0" rx="4" ry="1.8" fill="#d9a77f"/><ellipse cx="4.6" cy="0" rx="4" ry="1.8" fill="#d9a77f"/>';

export interface FigureLook {
  readonly hat?: boolean;
  readonly arm?: 'finger' | 'forward' | 'up' | 'none';
  readonly sash?: boolean;
  readonly robe?: string;
}

/** A Kohen in white linen, with his sash and turban, barefoot. The origin is between his feet and he is 56 units tall. */
export const kohen = (x: number, y: number, scale = 1, look: FigureLook = {}): string => {
  const { hat = true, arm = 'none', sash = true, robe = '#f3eee2' } = look;
  const arms = arm === 'finger'
    ? `<path d="M7-32L15-38" stroke="${robe}" stroke-width="5" stroke-linecap="round"/><circle cx="16" cy="-39" r="2.6" fill="#d9a77f"/><path d="M16-40V-47" stroke="#d9a77f" stroke-width="1.8" stroke-linecap="round"/>`
    : arm === 'forward'
      ? `<path d="M-6-31L-13-25M6-31L13-25" stroke="${robe}" stroke-width="5" stroke-linecap="round"/><circle cx="-14" cy="-24.5" r="2.4" fill="#d9a77f"/><circle cx="14" cy="-24.5" r="2.4" fill="#d9a77f"/>`
      : arm === 'up'
        ? `<path d="M6-32L13-46" stroke="${robe}" stroke-width="5" stroke-linecap="round"/><circle cx="13.6" cy="-48" r="2.6" fill="#d9a77f"/>`
        : '';
  return at(x, y, `${FEET}<path d="M-11.5-1L-8.4-34Q0-39.5 8.4-34L11.5-1Q0 2-11.5-1Z" fill="${robe}"/><path d="M-4-18L-5.5-2M4-18L5.5-2" stroke="#cfc6b3" stroke-width=".8"/>${sash ? SASH : ''}${arms}${HEAD}${hat
    ? '<path d="M-7.6-44Q-9-54.5 0-55Q9-54.5 7.6-44Q0-47.4-7.6-44Z" fill="#fbf8f0"/><path d="M-7.4-46Q0-51 7.6-47M-6.6-49.6Q0-54 6.6-50.6" fill="none" stroke="#cfc6b3" stroke-width=".8"/>'
    : '<path d="M-6.6-43.5Q-6-50 0-50Q6-50 6.6-43.5Q0-46.4-6.6-43.5Z" fill="#3b281b"/>'}`, scale);
};

/** The Kohen Gadol in his eight garments: blue robe with bells, Ephod, the twelve stones and the golden Tzitz. */
export const kohenGadolGold = (x: number, y: number, scale = 1): string => at(x, y,
  `${FEET}<path d="M-11.5-1L-8.4-34Q0-39.5 8.4-34L11.5-1Q0 2-11.5-1Z" fill="#f3eee2"/><path d="M-10.8-7L-8.4-34Q0-39.5 8.4-34L10.8-7Q0-4-10.8-7Z" fill="#1f56a8"/>`
  + [-9, -5.4, -1.8, 1.8, 5.4, 9].map((bx, i) => `<circle cx="${bx}" cy="-5" r="1.5" fill="${i % 2 ? '#b5303a' : '#e7c04a'}"/>`).join('')
  + '<path d="M-8.4-30H8.4L9.4-12H-9.4Z" fill="url(#mgGold)"/><rect x="-5.4" y="-31" width="10.8" height="10.8" rx="1" fill="#8b6a1f"/>'
  + ['#b8272f', '#2f9e55', '#f2d03b', '#1d7d63', '#2753b8', '#e8eef2', '#c86a28', '#8a8f96', '#7f3fa0', '#8fd3c9', '#232428', '#6f9b3a']
    .map((c, i) => `<rect x="${n(-4.6 + (i % 3) * 3.3)}" y="${n(-30.2 + Math.floor(i / 3) * 2.5)}" width="2.5" height="1.8" rx=".4" fill="${c}"/>`).join('')
  + `${HEAD}<path d="M-7.6-46Q-9.6-57 0-57.6Q9.6-57 7.6-46Q0-49-7.6-46Z" fill="#fbf8f0"/><path d="M-6.9-45.6Q0-48.6 6.9-45.6" fill="none" stroke="url(#mgGold)" stroke-width="2.4"/><path d="M-6.8-48.4H6.8" stroke="#2f5fb3" stroke-width="1"/>`, scale);

// -------------------------------------------------------------------------------------------------------------------- animals

export const sheep = (x: number, y: number, scale: number, look: { horns?: boolean; wool?: string; spots?: boolean } = {}): string => {
  const wool = look.wool ?? '#f7f3ea';
  return at(x, y, `<g stroke="#8c7a62" stroke-width="1">`
    + '<path d="M-26-4V20M-14-2V22M12-2V22M24-4V20" stroke="#6e5a45" stroke-width="5.4" stroke-linecap="round"/><path d="M-26 20v3M-14 22v3M12 22v3M24 20v3" stroke="#33271d" stroke-width="5.4"/>'
    + `<path d="M-36-14Q-40-30-24-32Q-18-42-4-37Q8-44 18-35Q33-35 33-20Q38-6 24-3Q14 5 2 0Q-10 6-20 0Q-36 1-36-14Z" fill="${wool}"/>`
    + '<path d="M-26-22q5-5 9 0M-10-28q5-5 9 0M6-24q5-5 9 0M-18-11q5-5 9 0M-2-14q5-5 9 0M14-12q5-5 9 0" fill="none" stroke-width=".9" opacity=".55"/>'
    + (look.spots ? '<g fill="#8b6a49" stroke="none"><ellipse cx="-22" cy="-19" rx="6" ry="4.6"/><ellipse cx="-3" cy="-9" rx="7" ry="4"/><ellipse cx="13" cy="-27" rx="5.4" ry="4"/></g>' : '')
    + `<path d="M28-38Q30-49 41-49Q53-47 60-34Q63-27 55-24Q44-20 35-24Q27-28 28-38Z" fill="#efe3cf"/>`
    + '<path d="M33-43Q22-46 17-38Q25-32 35-36Z" fill="#e3cfb4"/><circle cx="47" cy="-37.5" r="2" fill="#20160f" stroke="none"/><path d="M57-29q2 1 3-1" fill="none"/>'
    + (look.horns
      ? '<path d="M40-49Q28-62 21-50Q16-38 28-34Q37-33 35-41Q32-44 30-41" fill="none" stroke="#a88a5a" stroke-width="6" stroke-linecap="round"/><path d="M40-49Q28-62 21-50Q16-38 28-34" fill="none" stroke="#6f5836" stroke-width="1" stroke-dasharray="2 3"/>'
      : '<path d="M38-48l-1-4M43-49l1-4" stroke="#c9b083" stroke-width="2.6" stroke-linecap="round"/>')
    + '</g>', scale);
};

export const ox = (x: number, y: number, scale: number): string => at(x, y,
  '<g stroke="#4d2f1c" stroke-width="1"><path d="M-34-4V24M-20 0V26M18 0V26M32-4V24" stroke="#6b4326" stroke-width="8" stroke-linecap="round"/><path d="M-34 25v3M-20 27v3M18 27v3M32 25v3" stroke="#22150d" stroke-width="8"/>'
  + '<path d="M-44-20Q-46-36-28-36L24-39Q40-40 42-24Q43-6 28-2Q0 7-28 0Q-42-2-44-20Z" fill="#8a5631"/><path d="M-44-26Q-54-14-50 6" fill="none" stroke-width="2.6"/>'
  + '<path d="M36-40Q46-52 60-46Q74-38 72-24Q68-14 56-18Q40-22 36-40Z" fill="#9a6338"/><path d="M46-48Q38-60 45-67M60-47Q70-56 66-66" fill="none" stroke="#e9dcc0" stroke-width="4" stroke-linecap="round"/><circle cx="58" cy="-36" r="2.2" fill="#1c110a" stroke="none"/><path d="M64-20Q72-18 72-26" fill="none"/></g>', scale);

export const goat = (x: number, y: number, scale: number): string => at(x, y,
  '<g stroke="#7a6a55" stroke-width="1"><path d="M-18-2V18M-9 0V19M9 0V19M17-2V18" stroke="#8d7a60" stroke-width="4" stroke-linecap="round"/>'
  + '<path d="M-26-12Q-26-24-12-24H12Q24-24 23-10Q20 1 0 1Q-22 2-26-12Z" fill="#d8c8ac"/><path d="M18-22Q20-38 30-38Q42-34 40-24Q36-17 28-18Q24-12 18-12Z" fill="#e4d6bd"/><path d="M28-38Q24-50 16-50M33-37Q31-50 24-54" fill="none" stroke="#5d4c36" stroke-width="2.6" stroke-linecap="round"/><path d="M36-19Q36-10 33-8Q31-12 32-18Z" fill="#c9b795"/><circle cx="34" cy="-29" r="1.6" fill="#1e150d" stroke="none"/></g>', scale);

// --------------------------------------------------------------------------------------------------------------- lamb, by lens

export type LambSpot = 'age' | 'eyes' | 'ears' | 'legs';

/** What the lens shows at one place. `bad` draws the defect itself: horns of a grown ram, a split eyelid, a notch in the cartilage. */
export const lens = (spot: LambSpot | null, bad: boolean, wool: string): string => {
  const inside = spot === 'eyes'
    ? `<rect x="-60" y="-60" width="120" height="120" fill="${wool}"/><path d="M-60-34q12-12 24 0t24 0t24 0t24 0t24 0" fill="none" stroke="#c9b79a" stroke-width="2"/><path d="M-40 4Q-4-30 38 2Q0 28-40 4Z" fill="#c99b3a" stroke="#3a281a" stroke-width="2.4"/><rect x="-14" y="-3" width="26" height="9" rx="4.4" fill="#160e08"/><circle cx="8" cy="-3" r="2.6" fill="#fff"/><path d="M-43 4Q-4-37 41 2" fill="none" stroke="#a9855f" stroke-width="8" stroke-linecap="round"/><path d="M-38-6l-5-8M-22-16l-3-9M-4-20v-9M14-17l4-9M30-8l6-7" stroke="#6d4f35" stroke-width="1.8" stroke-linecap="round"/>${bad
      ? '<path d="M8-31L14-8L21-28Z" fill="#7d1f20"/><path d="M8-31L14-8L21-28" fill="none" stroke="#4c0f12" stroke-width="1.8"/>' : ''}`
    : spot === 'ears'
      ? `<rect x="-60" y="-60" width="120" height="120" fill="${wool}"/><path d="M42 26Q22 36-10 22Q-44 6-46-22Q-20-34 10-22Q38-10 42 26Z" fill="#e3cfb4" stroke="#8c6d4c" stroke-width="2.4"/><path d="M34 20Q12 22-10 9Q-30-3-35-16Q-14-20 8-11Q26-2 34 20Z" fill="#e9b7a2"/><path d="M28 14Q4 12-24-10M20 4Q4 0-12-11" fill="none" stroke="#c78f7c" stroke-width="1.4"/>${bad
        ? `<path d="M-2-31L4-6L14-25Z" fill="${wool}" stroke="#7d1f20" stroke-width="2.2"/>` : ''}`
      : spot === 'age'
        ? `<rect x="-60" y="-60" width="120" height="120" fill="#efe3cf"/>${bad
          ? '<path d="M-8-4Q-52-40-46 10Q-38 40-18 26M8-4Q52-40 46 10Q38 40 18 26" fill="none" stroke="#a88a5a" stroke-width="17" stroke-linecap="round"/><path d="M-22-19l-6 13M-37-17l3 13M-51 2l16 1M-46 20l12-7M22-19l6 13M37-17l-3 13M51 2l-16 1M46 20l-12-7" stroke="#6f5836" stroke-width="2"/>'
          : '<path d="M-19 0Q-22-15-15-20Q-8-15-9 0ZM19 0Q22-15 15-20Q8-15 9 0Z" fill="#c9b083" stroke="#8c744b" stroke-width="1.6"/>'}<path d="M-34 44Q-26 2 0 0Q26 2 34 44Z" fill="${wool}" stroke="#b8a58a" stroke-width="1.6"/><path d="M-16 20q5-6 10 0M6 16q5-6 10 0M-4 34q5-6 10 0" fill="none" stroke="#b8a58a" stroke-width="1.6"/>`
        : spot === 'legs'
          ? `<rect x="-60" y="-60" width="120" height="120" fill="#7e8a55"/><path d="M-60-60H60V-26Q30-14 0-24Q-30-14-60-26Z" fill="${wool}"/><path d="M-36-26V24M-14-24V26M14-24V26M36-26V24" stroke="#8b7258" stroke-width="10" stroke-linecap="round"/><path d="M-36 24v8M-14 26v8M14 26v8M36 24v8" stroke="#2f2319" stroke-width="11"/><path d="M-60 38H60V60H-60Z" fill="#6a7446"/>`
          : '<rect x="-60" y="-60" width="120" height="120" fill="#ffffff" opacity=".07"/>';
  return at(246, 68, `<clipPath id="mgLens"><circle r="50"/></clipPath><path d="M35 36L58 62" stroke="#6b4a26" stroke-width="10" stroke-linecap="round"/><g clip-path="url(#mgLens)">${inside}</g><circle r="51" fill="none" stroke="url(#mgGold)" stroke-width="6"/><path d="M-34-26Q-22-42-4-42" fill="none" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/>`);
};

// -------------------------------------------------------------------------------------------------------------------- vessels

/** A basin with a rounded, pointed bottom, so that it cannot be put down (Pesachim 5:5). */
export const basin = (metal: 'silver' | 'gold', full: boolean): string => {
  const fill = metal === 'gold' ? 'url(#mgGold)' : 'url(#mgSilver)';
  return `<path d="M-15-8Q-13 8 0 13Q13 8 15-8Z" fill="${fill}" stroke="#3b3426" stroke-width=".9"/><ellipse cy="-8" rx="15" ry="4.4" fill="${full ? '#8e1f22' : metal === 'gold' ? '#7d5e17' : '#6c7681'}" stroke="${metal === 'gold' ? '#f7dd8a' : '#eef2f5'}" stroke-width="1.6"/>`;
};

export const altar = (x: number, y: number, scale = 1): string => at(x, y,
  '<path d="M-34 0V-16H-30V-34H-24V-46H24V-34H30V-16H34V0Z" fill="#e9e3d4" stroke="#a89f8a" stroke-width="1"/><path d="M-30-25H30" stroke="#b5303a" stroke-width="2.4"/><path d="M-24-46v-6h6v6M18-46v-6h6v6" fill="#e9e3d4" stroke="#a89f8a" stroke-width="1"/>'
  + '<g class="mg-flicker"><path d="M-11-46Q-15-62-5-70Q-4-62 0-60Q1-72 8-78Q7-66 12-60Q15-52 11-46Z" fill="#f0892c"/><path d="M-5-46Q-7-56 0-62Q1-55 6-53Q7-49 5-46Z" fill="#ffd96a"/></g>', scale);

export const flame = (x: number, y: number, scale = 1): string =>
  at(x, y, '<circle cy="-6" r="13" fill="url(#mgGlow)"/><path d="M-3.4 0Q-6-7 0-15Q6-7 3.4 0Z" fill="#ffb52e"/><path d="M-1.6 0Q-2.6-4 0-8Q2.6-4 1.6 0Z" fill="#fff3c4"/>', scale, ' class="mg-flicker"');

export const drop = (x: number, y: number, color: string, scale = 1): string =>
  at(x, y, `<path d="M0-7Q6 1 0 5Q-6 1 0-7Z" fill="${color}"/>`, scale);

export const trumpet = (x: number, y: number, scale: number, turn: number): string =>
  `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn}) scale(${scale})"><path d="M0-1.8H52Q62-2.4 70-11V11Q62 2.4 52 1.8H0Z" fill="url(#mgSilver)" stroke="#5f6a75" stroke-width=".8"/><ellipse cx="70" rx="3.4" ry="11" fill="#8a949f" stroke="#eef2f5" stroke-width="1"/><path d="M-4-3h4v6h-4z" fill="#dfe5ea"/></g>`;

// ----------------------------------------------------------------------------------------------------------------- first fruits

/** One of the kinds of fruit around (0, 0), about 30 units wide. */
export const fruit = (id: string): string => {
  const stalks = (color: string, awn: boolean): string => [-9, -3, 3, 9].map((dx) =>
    `<g transform="rotate(${dx * 1.7})"><path d="M0 15V-4" stroke="#b08a3a" stroke-width="1.4"/>${[-13, -10, -7, -4].map((dy) => `<ellipse cx="-1.8" cy="${dy}" rx="1.7" ry="2.7" fill="${color}"/><ellipse cx="1.8" cy="${dy}" rx="1.7" ry="2.7" fill="${color}"/>`).join('')}${awn ? '<path d="M-1.8-15l-2-6M0-16v-6M1.8-15l2-6" stroke="#cdb15b" stroke-width=".8"/>' : ''}</g>`).join('');
  switch (id) {
    case 'wheat': return stalks('#e2b53e', false);
    case 'barley': return stalks('#d9c27a', true);
    case 'grapes': return `<path d="M0-15V-9M0-13Q9-17 12-9Q5-7 0-11" fill="#5d8a3a" stroke="#4b6b2e"/>${[[-7, -7], [0, -7], [7, -7], [-4, -1], [4, -1], [0, 5], [-7, -1], [8, -1], [0, 11], [-4, 5], [4, 5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#5b2a7c" stroke="#8a55ad" stroke-width=".8"/>`).join('')}`;
    case 'figs': return '<path d="M0-15Q3-10 5-6Q15 2 8 11Q0 17-8 11Q-15 2-5-6Q-3-10 0-15Z" fill="#6a3b6e"/><path d="M0-10V12M-5-5Q-9 4-5 12M5-5Q9 4 5 12" fill="none" stroke="#8f5d92" stroke-width="1"/><path d="M0-15l-2-4" stroke="#5d8a3a" stroke-width="2.4"/>';
    case 'pomegranates': return '<circle r="12.4" cy="1" fill="#b22a2e"/><path d="M-5-11L-6-18L-2-14L0-19L2-14L6-18L5-11Z" fill="#c9453f"/><path d="M-7-3Q-8 3-5 7" fill="none" stroke="#e58a7c" stroke-width="2" stroke-linecap="round"/>';
    case 'olives': return '<path d="M-14-10Q0-12 13-16" stroke="#6a5a3a" stroke-width="1.6" fill="none"/><path d="M-10-11Q-16-3-13 3Q-7-4-10-11ZM8-14Q15-7 14 0Q7-6 8-14Z" fill="#7f9a5a"/><ellipse cx="-3" cy="2" rx="5" ry="7" fill="#5c6b2a"/><ellipse cx="7" cy="6" rx="5" ry="7" fill="#46502a"/><path d="M-3-5V-11M6-1L3-12" stroke="#6a5a3a" stroke-width="1"/>';
    case 'dates': return `<path d="M0-17V2" stroke="#b08a3a" stroke-width="2"/>${[[-7, -6], [7, -6], [-9, 4], [9, 4], [-3, 8], [4, 9], [0, -1]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.8" ry="6" fill="#7c431d" stroke="#a7652f" stroke-width=".8"/>`).join('')}`;
    case 'apples': return '<path d="M0-8Q-13-14-13 1Q-10 14 0 11Q10 14 13 1Q13-14 0-8Z" fill="#8fb04a"/><path d="M0-8Q0-14 4-17" stroke="#6a4a26" stroke-width="2" fill="none"/>';
    case 'almonds': return '<ellipse cx="-5" cy="1" rx="6" ry="11" transform="rotate(-14)" fill="#c58a4c"/><ellipse cx="7" cy="2" rx="6" ry="11" transform="rotate(16)" fill="#b57a3e"/><path d="M-6-6Q-8 2-5 9M6-6Q9 2 7 9" stroke="#8a5a2b" fill="none"/>';
    default: return '';
  }
};

/** The colour of a kind when it lies as a layer in the basket. */
export const LAYER_COLOR: Readonly<Record<string, string>> = {
  barley: '#d9c27a', wheat: '#e2b53e', olives: '#5c6b2a', dates: '#7c431d', pomegranates: '#b22a2e', figs: '#6a3b6e', grapes: '#5b2a7c',
};

export const basketShell = (kind: 'gold' | 'silver' | 'willow'): string => {
  const fill = kind === 'gold' ? 'url(#mgGold)' : kind === 'silver' ? 'url(#mgSilver)' : '#d8b47a';
  const weave = kind === 'willow' ? '<path d="M-29-10H29M-27 0H27M-25 10H25M-20-20L-14 20M-8-20L-5 20M8-20L5 20M20-20L14 20" stroke="#9c7640" stroke-width="1.6" fill="none"/>' : '<path d="M-28-6H28M-25 8H25" stroke="#ffffff" stroke-width="1" opacity=".45"/>';
  return `<path d="M-31-20H31L23 21H-23Z" fill="${fill}" stroke="#4d3a1c" stroke-width="1.2"/>${weave}<path d="M-33-21H33" stroke="${kind === 'silver' ? '#eef2f5' : kind === 'gold' ? '#f7dd8a' : '#b98f52'}" stroke-width="4" stroke-linecap="round"/>`;
};

// ------------------------------------------------------------------------------------------------------------------ the choir

export const instrument = (kind: 'kinnor' | 'nevel' | 'cymbal'): string => kind === 'kinnor'
  ? '<path d="M-7 7Q0 11 7 7L9-9M-7 7L-9-9M-10-9H10" fill="none" stroke="url(#mgGold)" stroke-width="2.4" stroke-linecap="round"/><path d="M-4-9V7M-1.4-9V8M1.4-9V8M4-9V7" stroke="#fff6db" stroke-width=".6"/>'
  : kind === 'nevel'
    ? '<path d="M-8 9L-6-12L8 9Z" fill="none" stroke="#c9893c" stroke-width="2.6" stroke-linejoin="round"/><path d="M-4 9V-5M-1 9V-1M2 9V2M5 9V6" stroke="#fff6db" stroke-width=".6"/>'
    : '<ellipse cx="-3.4" rx="3" ry="9" fill="url(#mgGold)" transform="rotate(-10)"/><ellipse cx="3.4" rx="3" ry="9" fill="url(#mgGold)" transform="rotate(10)"/>';

/** The front of the Sanctuary with its open entrance. */
export const heichalFront = (x: number, y: number, scale: number): string => at(x, y,
  '<path d="M-50 0V-78H50V0Z" fill="#f1ead9" stroke="#b9ac90" stroke-width="1"/><path d="M-54-78H54V-84H-54Z" fill="url(#mgGold)"/><path d="M-38 0V-70M-26 0V-70M26 0V-70M38 0V-70" stroke="#d4c8ad" stroke-width="4"/><path d="M-16 0V-54H16V0Z" fill="#2a1f12" stroke="url(#mgGold)" stroke-width="4"/><path d="M-10 0V-48H10V0Z" fill="#6c4a8c"/><path d="M-10-36H10M-10-24H10M-10-12H10" stroke="#b5303a" stroke-width="2"/><circle cy="-62" r="3" fill="url(#mgGold)"/>', scale);

export const POMEGRANATE = '<svg viewBox="-10 -12 20 22" aria-hidden="true" focusable="false"><circle cy="1" r="8"/><path d="M-3.4-6L-4.4-11L-1.4-8.4L0-12L1.4-8.4L4.4-11L3.4-6Z"/></svg>';
