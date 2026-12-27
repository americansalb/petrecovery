# The Earth

Pictures of the ground, the clouds and the lights, for the globe behind every
screen of the game (`app/geo/components/earth/engine.js`). All of it is in the
public domain, and all of it is served from here.

- `ground-0.webp`: the whole world, 2048 by 1024. The first thing drawn.
- `ground-1-*`, `ground-2-*`, `ground-3-*`: the same picture in 2, 8 and 32
  pieces, each set twice as sharp as the one before. A piece is fetched when it
  is zoomed in on. The name is the set, then the column and row from the top
  left.
- `clouds.webp`: how thick the cloud is, white on black.
- `night-2048.webp`: the lights of cities.
- `still.jpg`: the globe itself, saved as a picture for link previews
  (`scripts/build-geo-card.js`, `app/lib/geo/server/ShareCard.jsx`). Take it
  again if the globe's light or colours change.

The colours are NASA's Blue Marble and the detail is Natural Earth's shaded
relief (Natural Earth I), laid one over the other. The clouds, the lights and
the Blue Marble are NASA's, taken from the copies in the `three-globe` package
(MIT).
