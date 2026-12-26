#!/bin/bash
# Generates every missing piece of art, a few at a time.
cd "$(dirname "$0")/.."; R=art/raw
S="Painterly illustrated realism, moody late-night lamplight from the left, muted teal shadows and warm amber highlights, slightly theatrical character for a mysterious British seaside hotel game. Full figure from head to feet, standing, facing the viewer, whole body in frame, crisp clean cut-out edges on a fully transparent background, no glow, no halo, no floor, no shadow, no text. Mouth closed."
T="Seamless tileable texture, flat straight-on view, even lighting, no shadows, no text."
P="A framed-picture artwork filling the whole canvas edge to edge, no frame, aged oil painting from a faded British seaside hotel, unsettling but beautiful, no text."
g(){ [ -f "$R/$1.png" ] || timeout 200 node tools/art.mjs "$R/$1.png" "$2" "$3" "$4" $5; }
v(){ g "$1-$2" 1024x1536 transparent "Keep this exact character, pose, position, scale, clothing, lighting and transparent background identical. Change only the face: $3 No glow, no halo." "$R/$1.png"; }
export -f g v; export R S T P
c(){ g "$1" 1024x1536 transparent "$2 $S"
 v "$1" talk "mouth open mid-speech, saying 'ah', engaged eyes." & v "$1" warm "a small, genuine, unguarded smile and softened eyes, mouth closed." & v "$1" cross "narrowed eyes, tight jaw, clearly offended, mouth closed." & wait; }
c maureen "x" &
c desmond "Desmond, 74, a retired seaside stage magician. Tall, gaunt, silver hair swept back, pencil moustache, frayed black dinner jacket with a wilted white carnation, white gloves, one playing card held between two fingers. Grand, wounded, watchful." &
c nerys "Nerys, 46, a marine acoustics scientist. Black skin, natural short hair with a streak of grey, large headphones round her neck, mustard waterproof coat over a navy jumper, holding a chunky old tape recorder. Sleepless, brilliant, wry." &
wait
c colin "Colin, 53, a hotel inspector who has never filed his report. Round, balding, damp beige raincoat over a brown suit and nylon tie, clipboard clutched to his chest, biro behind his ear. Anxious, precise, hungry for approval." &
c bev "Bev, 58, a former cabaret singer. Big blonde set hair, sequinned emerald jacket, fishnets under sensible slippers, unlit cigarette holder, huge earrings. Loud, glamorous, shrewd, healthy unmarked skin." &
c kit "Kit, a 21-year-old adult hotel porter in a burgundy 1960s bellhop uniform a size too large, brass buttons, pillbox hat, ginger hair, freckles, a ring of far too many keys. Cheerful, cagey, oddly old-fashioned." &
wait
c dot "Dot, 83, tiny retired bookmaker, white hair in a neat set, enormous glasses on a chain, quilted lilac housecoat, a fan of playing cards held close to her chest, tartan slippers. Angelic face, merciless eyes." &
c priya "Priya, 34, a British Indian bride who walked out of her own wedding reception. Deep red and gold wedding lehenga, a man's grey anorak thrown over it, trainers, smudged eyeliner, holding a half-eaten vol-au-vent in a napkin. Composed, funny, about to bolt." &
c samir "Samir, 38, a lift engineer. British Bangladeshi, short beard, navy work overalls with rolled sleeves, tool belt, head torch pushed up on his forehead, a folded job sheet in one hand. Patient, literal, quietly romantic." &
wait
c winnie "Winnie, 67, the captain of a small car ferry. Black British Caribbean woman, broad shouldered, navy captain's jacket with worn gold braid, white polo neck, cropped grey hair, brass whistle on a cord, enamel mug in one hand. Unhurried, commanding, amused." &
wait
g carpet 1024x1024 opaque "Worn 1930s hotel carpet, deep burgundy with a small faded gold geometric wave pattern. $T" &
g panel 1024x1024 opaque "Dark varnished oak wall panelling, repeating vertical rectangular panels, scuffed. $T" &
g wallpaper-red 1024x1024 opaque "Faded oxblood damask hotel wallpaper with subtle seashell motifs, aged. $T" &
g wallpaper-green 1024x1024 opaque "Faded pale sea-green 1950s hotel wallpaper with thin stripes and tiny gulls, aged. $T" &
wait
g boards 1024x1024 opaque "Old dark salt-worn floorboards. $T" &
g tiles 1024x1024 opaque "Black and cream Victorian hotel floor tiles, chequered with small star insets, worn and cracked. $T" &
g door 1024x1536 opaque "Straight-on flat view of a single old oak hotel bedroom door filling the entire canvas edge to edge, four panels, brass handle on the right side, keyhole, no number, no frame, no wall, no text." &
g sea 1536x1024 opaque "View out to a black storm sea at night from a high window, a distant lighthouse beam, rain, faint moon behind cloud, no window frame, no text." &
wait
i=0; for d in "a marlin leaping over a moonlit pier" "a dinner party where one chair is empty and everyone is looking at it" "a grand hotel half sunk in calm sea with every window lit" "a woman at a hotel desk seen from behind, forty years ago" "a brass band playing on a beach at night to nobody" "a long corridor with one open door and light spilling out"; do i=$((i+1)); g "painting-$i" 1024x1024 opaque "$P Subject: $d." & done; wait
echo ART DONE; ls $R | wc -l
