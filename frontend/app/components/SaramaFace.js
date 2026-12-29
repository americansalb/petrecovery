/**
 * Sarama as the site's logo draws her, for the pages where she speaks.
 *
 * Founder, 2026-12-29, of the small dog drawn beside her lines on a Rescue
 * Force's page: "Sarama is not same as logo seems like another dog". So on
 * a force's page and a pet's she is the logo's own picture, the one in the
 * top bar, and never a second drawing of her. The picture is decoration:
 * the words beside it are hers, and they say so where it matters.
 */
export default function SaramaFace({ size = 36, className = '' }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/logo-192.png" alt="" aria-hidden="true" width={size} height={size} className={`shrink-0 select-none object-contain ${className}`} style={{ width: size, height: size }} draggable={false} />
  );
}
