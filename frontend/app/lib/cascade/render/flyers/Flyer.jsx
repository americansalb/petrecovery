/** @jsxRuntime classic */
/** @jsx h */
import { h } from './pdfReact';
import { Document, Page, View, Text, Image, Svg, Circle, G, Line } from '@react-pdf/renderer';
import { NAVY, YELLOW, WHITE } from './sheets';

/**
 * A sheet's boxes (./sheets.js) as a PDF page. Nothing is decided here: no
 * size, no place, no line break. The words are drawn in one layer over the
 * colors and the photo, each at its own baseline, so they stand exactly
 * where the layout measured them, and they are real text in the file.
 */

/** The small map of where the pet was last seen, cut to its box round the pin (../staticMap.js). */
function LastSeenMap({ b, m }) {
  const cx = b.w / 2;
  const cy = b.h / 2;
  const halo = Math.min(b.w, b.h) * 0.24;
  return (
    <View style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: 4, overflow: 'hidden', backgroundColor: '#e2e8f0' }}>
      <View style={{ position: 'absolute', left: cx - m.pin.x, top: cy - m.pin.y, width: m.width, height: m.height }}>
        {m.tiles.map((t, i) => (
          <Image key={i} src={t.src} style={{ position: 'absolute', left: t.left, top: t.top, width: 128, height: 128 }} />
        ))}
      </View>
      <Svg style={{ position: 'absolute', left: cx - halo, top: cy - halo }} width={halo * 2} height={halo * 2} viewBox={`0 0 ${halo * 2} ${halo * 2}`}>
        <Circle cx={halo} cy={halo} r={halo - 1.5} fill={YELLOW} fillOpacity={0.4} stroke={NAVY} strokeWidth={1.5} />
        <Circle cx={halo} cy={halo} r={4} fill={NAVY} stroke={WHITE} strokeWidth={1.5} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 2, paddingVertical: 0.5 }}>
        <Text style={{ fontFamily: 'Inter', fontSize: 4, color: NAVY }}>{m.attribution}</Text>
      </View>
    </View>
  );
}

const under = (b) => ({ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h });

export function FlyerDocument({ s, images, map, title }) {
  return (
    <Document title={title} author="ReunitePets">
      <Page size={{ width: s.w, height: s.h }} style={{ backgroundColor: WHITE }}>
        {s.boxes.map((b, i) => {
          if (b.kind === 'rect') return <View key={i} style={{ ...under(b), backgroundColor: b.fill }} />;
          if (b.kind === 'map') return map ? <LastSeenMap key={i} b={b} m={map} /> : null;
          if (b.kind === 'photo' || b.kind === 'qr') return images[b.kind] ? <Image key={i} src={images[b.kind]} style={under(b)} /> : null;
          return null;
        })}
        <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={s.w} height={s.h} viewBox={`0 0 ${s.w} ${s.h}`}>
          {s.boxes.map((b, i) => {
            if (b.kind === 'dash') return <Line key={i} x1={b.x} y1={b.y} x2={b.x + b.w} y2={b.y + b.h} stroke="#94a3b8" strokeWidth={1} strokeDasharray="4,3" />;
            if (b.kind !== 'text') return null;
            const line = (
              <Text key={i} x={b.x} y={b.y} textAnchor={b.anchor} fill={b.fill} style={{ fontFamily: b.face, fontWeight: b.face === 'Anton' ? 400 : b.bold ? 700 : 500, fontSize: b.size }}>
                {b.t}
              </Text>
            );
            return b.turn ? (
              <G key={i} transform={`matrix(0, -1, 1, 0, ${b.x - b.y}, ${b.x + b.y})`}>
                {line}
              </G>
            ) : (
              line
            );
          })}
        </Svg>
      </Page>
    </Document>
  );
}
