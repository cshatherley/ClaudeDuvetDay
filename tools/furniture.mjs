// Paints the furniture as cut-outs, in the same hand as the residents.
// node tools/furniture.mjs [name...]   Skips anything already in art/raw/p. Then run python3 tools/prep-props.py.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const L = '1536x1024', P = '1024x1536', Q = '1024x1024';
export const PAINT = {
  bed: [L, 'a made-up Edwardian double bed seen exactly from its foot end, dark carved wood head and foot boards, plump white pillows, burgundy eiderdown turned down on one side'],
  wardrobe: [P, 'a tall double-door Victorian mahogany wardrobe, one door standing a few inches open onto complete darkness, small brass handles'],
  armchair: [Q, 'a sagging wing-back armchair in worn oxblood velvet with one lace antimacassar and brass studs, front view'],
  table: [Q, 'a small round pedestal tea table of dark wood with a lace mat, one chipped teacup and saucer on it'],
  chair: [P, 'a plain bentwood dining chair with a faded red velvet seat, front view, turned very slightly'],
  lamp: [P, 'a tall brass standard lamp with a tasselled amber silk shade, switched on, the shade glowing warmly'],
  piano: [L, 'an old upright piano in black lacquer with brass candle holders, lid open, yellowed keys, sheet music on the stand, a round stool in front, front view'],
  phone: [P, 'a small dark wood telephone table with a black 1950s bakelite telephone on it and a notepad, front view'],
  suitcase: [L, 'one battered brown leather suitcase standing upright, with travel labels too worn to read and a loose strap'],
  suitcases: [P, 'a precarious tall stack of five old mismatched suitcases and one hat box'],
  boat: [L, 'a small wooden rowing boat resting on two wooden chocks, peeling pale green paint, oars laid inside, side view'],
  lighthouse_lamp: [P, 'a great brass and cut-glass Fresnel lighthouse lens on an iron pedestal, lit from inside with golden light'],
  tree: [P, 'a small full gnarled hawthorn tree growing out of a round patch of moss, leaves deep green with a few pale blossoms'],
  birdcage: [P, 'an ornate empty domed brass birdcage hanging from a tall brass stand, its little door open'],
  mirror: [P, 'a tall gilt-framed standing mirror with foxed silver glass reflecting only dim teal gloom, front view'],
  clock: [P, 'a tall mahogany longcase grandfather clock with a cream face, brass weights visible behind the glass door, front view'],
  clocks: [L, 'a wall-mounted cluster of nine different old clocks, carriage, cuckoo, station and mantel clocks on small shelves, every one telling a different time'],
  radio: [Q, 'a large 1940s walnut wireless set with a glowing amber dial, standing on a little spindly table, front view'],
  bathtub: [L, 'a claw-footed roll-top cast-iron bath brimming with dark sea water, brass taps, one small paper boat floating, side view'],
  candles: [L, 'a crowd of about fifteen lit church candles of different heights standing together in their own pooled wax, small bright flames'],
  books: [P, 'a tall narrow dark wood bookcase crammed with old cloth-bound books, some lying sideways, a shell and a small brass ship on the shelves, front view'],
  typewriter: [Q, 'a small dark writing table holding a black 1930s typewriter with a sheet of paper in it and a crumpled ball of paper beside it, front view'],
  easel: [P, 'a paint-spattered wooden artist\'s easel holding an unfinished oil painting of an empty beach, front view'],
  stage: [L, 'a small complete vaudeville stage: a low wooden platform with footlights, worn crimson velvet curtains half open on darkness, a gold fringed pelmet across the top, front view'],
  curtain: [P, 'a pair of heavy floor-length teal velvet curtains hanging closed from a brass pole, slightly bulging as if someone might be behind them, front view'],
  mannequin: [P, 'a dressmaker\'s linen torso mannequin on a turned wooden stand, wearing a half-finished sequinned jacket with pins in it, no head'],
  train_seats: [L, 'a double bench seat from an old British railway carriage in teal patterned moquette, with wooden arm rests and a brass luggage rack above it, front view'],
  signpost: [P, 'an old weathered wooden seaside fingerpost with four blank arms pointing in different directions, no writing on any of them'],
  telescope: [P, 'a long brass antique telescope on a tall wooden tripod, pointing up to the right'],
  fish_tank: [L, 'a large glowing glass aquarium on a wrought-iron stand, turquoise lit water, orange fish, weed and a tiny sunken hotel, front view'],
  cake: [Q, 'a three-tier white iced birthday cake with lit candles on a small round table with a paper tablecloth, one slice missing'],
  long_table: [L, 'a long banqueting table laid for eight with a white cloth to the ground, candelabra, plates, glasses, eight mismatched chairs, seen straight on from its long side'],
  filing_cabinet: [P, 'a tall dented green metal four-drawer filing cabinet, the third drawer hanging open and bursting with papers, front view'],
  ladder: [P, 'a tall wooden stepladder standing open with a paint tin hooked on it, front view'],
  umbrellas: [P, 'a brass umbrella stand stuffed with six wet umbrellas of different colours, one of them with a duck head handle'],
  balloons: [P, 'a bunch of seven party balloons in faded burgundy, teal, gold and cream, floating on ribbons tied to one small brass weight'],
  coffin: [L, 'an open stage magician\'s long prop trunk on trestles, painted midnight blue with gold stars, empty, side view, theatrical and harmless'],
  cradle: [L, 'an antique carved wooden rocking cradle with a white knitted blanket, empty, side view'],
  carousel_horse: [P, 'a carved and gilded Victorian carousel horse, cream with a scarlet and teal saddle, leaping, on a twisted brass pole that runs from top to bottom of the picture, side view'],
  safe: [Q, 'a squat black iron Victorian safe with a brass combination dial and wheel handle, door shut, front view'],
  workbench: [L, 'a cluttered lift engineer\'s wooden workbench with a vice, coils of cable, brass gears, a small lit desk lamp and hanging tools, front view'],
  moon: [Q, 'a full moon as a solid glowing pale stone sphere with soft craters, luminous cream and silver, the sphere only'],
  desk: [L, 'a heavy wooden partners\' desk with drawers, a lit green-shaded banker\'s lamp, an ink bottle, a stack of papers and a rubber stamp, front view'],
  rocks: [L, 'a low heap of large wet seaside rocks with seaweed, limpets and a small starfish'],
  flowers: [P, 'a tall teal ceramic vase of slightly overblown red, cream and orange dahlias and grasses'],
  gravestone: [P, 'a small leaning old mossy headstone with nothing carved on it, a jam jar of fresh daisies at its foot, gentle rather than frightening'],
  window: [P, 'a tall white-painted wooden sash window set in its frame, rain running down the panes, beyond the glass a dark stormy sea with a distant lighthouse beam, thin net curtains tied back on both sides, front view'],
  notestand: [P, 'a slim turned mahogany pedestal stand with a small round top holding a tiny brass lamp that is lit, nothing else on it, front view'],
  chandelier: [Q, 'a slightly crooked Edwardian brass and crystal hotel chandelier, seen from slightly below, most candle bulbs lit warmly and two gone dark, hanging from a short chain'],
  fireplace: [Q, 'a grand carved dark marble hotel fireplace with a mantelpiece holding a stopped carriage clock and two china dogs, a small coal fire burning brightly in the grate, brass fender, front view'],
  radiator: [L, 'an old cream cast-iron column radiator with one grey sock drying on it, front view'],
  coatstand: [P, 'a bentwood hat and coat stand with one forgotten long raincoat, a scarf and a bowler hat hanging on it'],
  aspidistra: [P, 'a large leafy aspidistra in a cracked blue and white china pot on a tall thin wooden plant stand'],
  gull: [Q, 'a taxidermied herring gull with a faintly disapproving expression mounted on an oval wooden wall plaque, front view'],
  keyrack: [L, 'a wide shallow wall-mounted dark oak hotel key rack with three rows of small pigeonholes, brass hooks with old room keys on worn wooden fobs, a few folded letters in the holes, several keys missing, no numbers, front view'],
  sconce: [P, 'a small ornate brass wall lamp with a single upright pleated cream silk shade, lit and glowing warmly, front view'],
  tv: [Q, 'a 1960s wooden television set on splayed legs with a bent aerial on top, its screen glowing pale blue with soft static, front view'],
};
const STYLE = 'Painterly illustrated realism, moody late-night lamplight from the left, muted teal shadows and warm amber highlights, for a mysterious faded British seaside hotel. One single prop, complete and whole within the frame with a small even margin, seen from standing eye level almost straight on with very little perspective, crisp clean cut-out edges on a fully transparent background, no glow or halo around it, no ground, no cast shadow, nobody present, no text.';
mkdirSync('art/raw/p', { recursive: true });
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PAINT);
const todo = names.filter((n) => !existsSync(`art/raw/p/${n}.png`));
let tokens = 0;
async function paint(n) {
  const [size, what] = PAINT[n];
  const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-image-2.6-sunburst', size, quality: 'medium', background: 'transparent', output_format: 'png', prompt: `${what[0].toUpperCase()}${what.slice(1)}. ${STYLE}` }), signal: AbortSignal.timeout(110000) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message);
  writeFileSync(`art/raw/p/${n}.png`, Buffer.from(j.data[0].b64_json, 'base64')); tokens += j.usage?.output_tokens ?? 0; console.log(n, 'ok');
}
await Promise.all(Array.from({ length: 12 }, async () => { for (let n; (n = todo.shift()); ) await paint(n).catch((e) => console.log(n, 'FAILED', e.message)); }));
console.log('output tokens', tokens, 'about', (tokens * 30 / 1e6).toFixed(2), 'dollars');
