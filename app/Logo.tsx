/** Gleen mark: a small receipt slip with a serrated bottom edge and a G. Same drawing as app/icon.svg. */
export default function Logo({ height = 32 }: { height?: number }) {
  return (
    <svg className="logo" viewBox="0 0 32 36" height={height} width={(height * 32) / 36} aria-hidden="true" focusable="false">
      <path d="M3 2H29V30L26.83 34L24.67 30L22.50 34L20.33 30L18.17 34L16.00 30L13.83 34L11.67 30L9.50 34L7.33 30L5.17 34L3.00 30Z" fill="#1c3348"/>
      <path d="M22.4 11.4A7.2 7.2 0 1 0 23.2 17H16.6" fill="none" stroke="#fdfcf9" stroke-width="2.6" stroke-linejoin="miter"/>
      <path d="M9.5 26.2H22.5" stroke="#fdfcf9" stroke-width="1.4" stroke-dasharray="2 2"/>
    </svg>
  );
}
