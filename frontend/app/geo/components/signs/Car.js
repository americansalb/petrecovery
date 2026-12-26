/**
 * A player as a car seen from above: their colour, their initials on the
 * roof. Light falls from the left, so the right side of everything is the
 * dark one.
 */
export default function Car({ color, label = '', width = 54, className = '', style }) {
  return (
    <svg
      className={`pe-car ${className}`}
      width={width}
      height={(width * 112) / 60}
      viewBox="0 0 60 112"
      style={style}
      aria-hidden="true"
    >
      <rect x="9" y="7" width="50" height="104" rx="17" fill="#000" opacity="0.28" />
      <path d="M3 37h5v9H5a2 2 0 0 1-2-2zM57 37h-5v9h3a2 2 0 0 0 2-2z" fill={color} />
      <path d="M30 2c13 0 20 5 21 15l2 34v38c0 13-6 20-23 20S7 102 7 89V51l2-34C10 7 17 2 30 2z" fill={color} />
      <path d="M30 2c13 0 20 5 21 15l2 34v38c0 13-6 20-23 20 8-14 11-32 11-54S38 14 30 2z" fill="#000" opacity="0.13" />
      <path d="M13 11c3-4 7-5 9-5l-2 7-8 6zM47 11c-3-4-7-5-9-5l2 7 8 6z" fill="#fffbe6" />
      <path d="M12 41c4-9 9-11 18-11s14 2 18 11l-4 9c-9-3-19-3-28 0z" fill="#1c2b33" />
      <path d="M12 41c4-9 9-11 18-11l-7 18.5c-3 .3-5 .8-7 1.5z" fill="#fff" opacity="0.16" />
      <path d="M16 90c9 3 19 3 28 0l3 6c-5 5-10 6-17 6s-12-1-17-6z" fill="#1c2b33" />
      <path d="M11 47l3.5 7v31L11 91zM49 47l-3.5 7v31l3.5 6z" fill="#1c2b33" />
      <path d="M11 104c2 2 5 3.5 9 4l-1-4-7-3zM49 104c-2 2-5 3.5-9 4l1-4 7-3z" fill="#d5342b" />
      {label ? (
        <text x="30" y="76" textAnchor="middle" fontSize="19" fill="#16201b">
          {label}
        </text>
      ) : null}
    </svg>
  );
}
