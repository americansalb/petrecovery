/** A room's code, on a white street plate. */
export default function Plate({ code, className = '' }) {
  return (
    <span className={`pe-plate ${className}`}>
      <strong className="pe-room-code">{code}</strong>
    </span>
  );
}
