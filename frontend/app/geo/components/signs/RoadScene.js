/**
 * The road the front page stands on. Drawn for a wide screen with
 * everything that matters in the middle 560 units, which is what a phone
 * sees of it. Light from the left; hills get paler as they go back.
 */
const TREES = [
  [470, 640, 1], [505, 655, 0.8], [956, 636, 0.95], [990, 652, 1.2], [300, 660, 1.4], [1130, 655, 1.5], [1230, 640, 1.1], [180, 645, 1.2],
];

export default function RoadScene({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="pe-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3fa7e0" />
          <stop offset="0.75" stopColor="#c4e8f7" />
        </linearGradient>
        <linearGradient id="pe-tarmac" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6a7678" />
          <stop offset="0.5" stopColor="#3a4245" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#pe-sky)" />
      <g fill="#fff">
        <path opacity="0.95" d="M480 118c4-22 34-30 50-14 10-22 48-22 56 4 24-6 40 8 38 24H466c-6-8 2-15 14-14z" />
        <path opacity="0.8" d="M868 74c3-15 24-20 35-9 7-15 33-15 39 3 17-4 28 5 27 16H858c-4-6 1-10 10-10z" />
        <path opacity="0.8" d="M150 210c5-24 38-32 56-15 11-24 52-24 62 5 26-7 44 8 42 26H135c-6-9 2-17 15-16z" />
        <path opacity="0.9" d="M1170 170c5-24 38-32 56-15 11-24 52-24 62 5 26-7 44 8 42 26h-175c-6-9 2-17 15-16z" />
      </g>
      <path fill="#a9d3d8" d="M0 560c120-70 210-90 330-30 90-90 190-120 300-20 70-60 140-60 210 10 110-100 220-90 320 0 90-50 190-40 280 20v360H0z" />
      <path fill="#7dbb9f" d="M0 610c150-60 300-70 440-20 110 40 190 30 280 14 130-60 260-60 380-10 120-40 230-30 340 10v296H0z" />
      <path fill="#4f9d6f" d="M0 664c200-50 420-56 640-26l80 2 70-4c210-34 440-24 650 24v240H0z" />
      <path fill="#2f7f55" d="M0 740c190-60 400-86 640-96l-150 256H0zM1440 736c-190-56-400-80-640-92l150 256h490z" />
      <path fill="url(#pe-tarmac)" d="M706 640h28l330 260H376z" />
      <path fill="#fff" d="M704 640h3L402 900h-22zM733 640h3l324 260h-22z" />
      <path fill="#fff" d="M719 650h2l.4 8h-2.8zM718.5 668h3l1 14h-5zM717 696h6l1.5 20h-9zM715 734h10l2.5 30h-15zM711.5 786h17l4 42h-25zM706 854h28l5 46h-38z" />
      {TREES.map(([x, y, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="14" cy="3" rx="30" ry="5" fill="#123f2a" opacity="0.35" />
          <path fill="#5b4028" d="M-3-20h6V3h-6z" />
          <path fill="#1f6b46" d="M0-96c17 26 24 50 20 74-7 7-33 7-40 0-4-24 3-48 20-74z" />
          <path fill="#134b31" d="M0-96c17 26 24 50 20 74-3 3-9 5-16 5 8-26 6-54-4-79z" />
        </g>
      ))}
    </svg>
  );
}
