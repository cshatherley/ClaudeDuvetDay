#!/bin/bash
# Paints a blink and a second mouth shape for every resident, from their base portrait. Skips any that exist.
cd "$(dirname "$0")/.."; R=art/raw
g(){ [ -f "$R/$1-$2.png" ] || timeout 200 node tools/art.mjs "$R/$1-$2.png" 1024x1536 transparent "Keep this exact character, pose, position, scale, clothing, lighting and transparent background identical. Change only the face: $3 No glow, no halo." "$R/$1.png" 2>&1 | grep -E "ok|[45][0-9][0-9]" | cut -c1-90; }
export -f g; export R
for p in $(ls $R/*-talk.png | xargs -n1 basename | sed 's/-talk.png//'); do
  printf '%s\0%s\0%s\0' "$p" blink "both eyes gently closed as in the middle of a blink, eyelids down, everything else about the expression unchanged, mouth closed."
  printf '%s\0%s\0%s\0' "$p" talk2 "mouth in the middle of saying 'oo', lips slightly rounded and only a little open, eyes open and engaged, everything else unchanged."
done | xargs -0 -n3 -P8 bash -c 'g "$0" "$1" "$2"'
