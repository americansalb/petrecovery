/** A room's code as a number plate: six letters and figures already are one. */
export default function Plate({ code, className = '' }) {
  return (
    <span className={`pe-plate ${className}`}>
      <span aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="7" cy="7" r="5.6" />
          <path d="M1.4 7h11.2M7 1.4c3.4 3.4 3.4 7.8 0 11.2M7 1.4c-3.4 3.4-3.4 7.8 0 11.2" />
        </svg>
      </span>
      <strong className="pe-room-code">{code}</strong>
    </span>
  );
}
