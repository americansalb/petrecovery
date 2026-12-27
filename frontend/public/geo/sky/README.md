# The sky

What is behind the Earth on every screen of the game
(`app/geo/components/earth/heavens.js`). It is the real sky, and it is served
from here.

- `milky-way.webp`: the glow of the whole night sky, 4096 by 2048, laid out in
  galactic coordinates: the middle of the Milky Way in the middle, longitude
  running to the left, the north galactic pole at the top. The values are square
  roots, which keeps the faint parts smooth; the shader squares them.
- `stars.bin`: 41,411 stars, every one in the catalogue down to magnitude 8.
  Eight bytes each: three little-endian int16s, the direction as a unit vector in
  galactic coordinates times 32767; one byte of colour, (B-V + 0.4) times 50; one
  byte of brightness, (magnitude + 2) times 10.
- `page-tall.webp`, `page-wide.webp`: stills of the same sky, looking into the
  Milky Way in Cygnus, behind the lists and pages (`.pe-space` in
  `app/geo/theme.css`). Take them again if the sky's colours change,
  under a new name: browsers keep these files for a month (`next.config.js`).

The glow is ESO's photograph of the whole sky by S. Brunier (eso0932a,
https://www.eso.org/public/images/eso0932a/), CC BY 4.0, from the copy in the
`spacekit.js` package. Two things were done to it. It was straightened: matched
against the catalogue, 443 stars of it, so what is in it is typically within 0.04 of
a degree of where it really is. And its stars were taken out, because they blur
when they are enlarged, and are drawn from the catalogue instead. The credit is in
`app/geo/components/GeoFooter.js` and has to stay there.

The stars are from the Hipparcos catalogue (XHIP), by way of the `d3-celestial`
package (BSD-3-Clause). `__tests__/geo/globe.test.js` looks five of them up and
checks they are where an atlas has them.
