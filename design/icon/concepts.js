// Each concept: art(mono) returns SVG elements for a 1024 canvas, centred,
// kept inside the central ~600px so it survives Android's adaptive masks.
const NAVY = '#16223A', ORANGE = '#FF6A2B', WHITE = '#FFFFFF';
const C = {
  A: (m) => { // slanted calendar: a calendar page with the start-line block and a check
    const w = m ? '#000' : WHITE, o = m ? '#000' : ORANGE, n = m ? 'none' : NAVY;
    return `
    <defs><clipPath id="cal"><rect x="262" y="300" width="500" height="460" rx="64"/></clipPath></defs>
    <rect x="262" y="300" width="500" height="460" rx="64" fill="${w}"/>
    <g clip-path="url(#cal)"><polygon points="560,300 800,300 800,760 440,760" fill="${m ? '#000' : o}" opacity="${m ? 0 : 1}"/></g>
    <rect x="262" y="300" width="500" height="110" rx="0" fill="${m ? '#000' : NAVY}" opacity="${m ? 0 : 0.0}"/>
    <rect x="352" y="250" width="44" height="110" rx="22" fill="${w}"/>
    <rect x="628" y="250" width="44" height="110" rx="22" fill="${w}"/>
    <line x1="262" y1="420" x2="762" y2="420" stroke="${m ? 'none' : NAVY}" stroke-width="20"/>
    <path d="M380 590 L470 675 L650 495" fill="none" stroke="${m ? 'none' : NAVY}" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/>
    ${m ? `<mask id="mk"><rect width="1024" height="1024" fill="#fff"/><path d="M380 590 L470 675 L650 495" fill="none" stroke="#000" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/><rect x="262" y="410" width="500" height="20" fill="#000"/></mask><rect x="262" y="300" width="500" height="460" rx="64" fill="#000" mask="url(#mk)"/><rect x="352" y="250" width="44" height="110" rx="22" fill="#000"/><rect x="628" y="250" width="44" height="110" rx="22" fill="#000"/>` : ''}`;
  },
  B: (m) => { // schedule rows as slanted bars; the orange one is your booked slot
    const w = m ? '#000' : WHITE, o = m ? '#000' : ORANGE;
    const bar = (y, x0, len, fill) => `<polygon points="${x0 + 60},${y} ${x0 + len + 60},${y} ${x0 + len},${y + 110} ${x0},${y + 110}" fill="${fill}"/>`;
    return `<g transform="translate(512 512) scale(0.86) translate(-485 -512)">` + bar(300, 260, 380, w) + bar(457, 300, 440, o) + bar(614, 230, 300, w) + '</g>';
  },
  C: (m) => { // 1:1 in the brand numerals, on the start-line block
    const w = m ? '#000' : WHITE;
    return `<style>@font-face{font-family:B;src:url(barlow.ttf)}</style>
    ${m ? '' : `<polygon points="610,170 880,170 740,854 470,854" fill="${ORANGE}"/>`}
    <text x="512" y="660" text-anchor="middle" font-family="B" font-size="440" fill="${w}" letter-spacing="-6">1:<tspan fill="${m ? '#000' : NAVY}">1</tspan></text>`;
  },
};
module.exports = { C, NAVY, ORANGE };
