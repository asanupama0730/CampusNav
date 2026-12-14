// Every icon = list of [path, mode]; "s" = stroked line icon, "f" = filled glyph.
// Stairs (stepped line) and Lift (door with up/down arrows) are deliberately different shapes AND colours.
export const ICONS = {
  // Google-Maps-style set: origin dot, destination pin, my-location crosshair, swap, directions
  originDot: [["M12 4a8 8 0 100 16 8 8 0 000-16z", "s"], ["M12 9a3 3 0 100 6 3 3 0 000-6z", "f"]],
  myLocation: [["M12 8a4 4 0 100 8 4 4 0 000-8zm8.94 3A8.994 8.994 0 0013 3.06V1h-2v2.06A8.994 8.994 0 003.06 11H1v2h2.06A8.994 8.994 0 0011 20.94V23h2v-2.06A8.994 8.994 0 0020.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z", "f"]],
  swap: [["M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z", "f"]],
  directions: [["M21.71 11.29l-9-9a.996.996 0 00-1.41 0l-9 9a.996.996 0 000 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 000-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z", "f"]],
  restroom: [["M5.5 22v-7.5H4V9c0-1.1.9-2 2-2h3c1.1 0 2 .9 2 2v5.5H9.5V22h-4zM18 22v-6h3l-2.54-7.63A1.5 1.5 0 0017.04 7.3h-.08c-.65 0-1.2.4-1.42 1.07L13 16h3v6h2zM7.5 6a2 2 0 110-4 2 2 0 010 4zm9 0a2 2 0 110-4 2 2 0 010 4z", "f"]],
  swapH: [["M7 7h11l-3-3M17 17H6l3 3", "s"]],
  search: [["M11 4a7 7 0 105.2 11.7l4.4 4.4 1.4-1.4-4.4-4.4A7 7 0 0011 4zm0 2a5 5 0 110 10 5 5 0 010-10z", "f"]],
  back: [["M15 5l-7 7 7 7", "s"]],
  pin: [["M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 119.5 9 2.5 2.5 0 0112 11.5z", "f"]],
  walk: [["M13 4a2 2 0 11-4 0 2 2 0 014 0zM9 8l-2 5 2 1 1-3 2 2v6h2v-7l-2-2 1-2 2 2h3V9h-2l-2-2-2-1z", "f"]],
  stairs: [["M3 20h5v-5h5v-5h5V5h3", "s"], ["M3 20h18", "s"]],
  lift: [["M5 3h14v18H5z", "s"], ["M12 6.5l-3 3.6h6z", "f"], ["M12 17.5l-3-3.6h6z", "f"]],
  up: [["M12 19V5M6 11l6-6 6 6", "s"]],
  down: [["M12 5v14M6 13l6 6 6-6", "s"]],
  turnLeft: [["M17 20v-6a4 4 0 00-4-4H6M10 5L5 10l5 5", "s"]],
  turnRight: [["M7 20v-6a4 4 0 014-4h7M14 5l5 5-5 5", "s"]],
  people: [["M9 11a3 3 0 100-6 3 3 0 000 6zm7 0a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM9 13c-3 0-6 1.5-6 4v2h12v-2c0-2.5-3-4-6-4zm7 0c-.4 0-.8 0-1.2.1 1.4.9 2.2 2.2 2.2 3.9v2h5v-2c0-2-2.7-4-6-4z", "f"]],
  qr: [["M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm9-2h3v3h-3zm4 0h3v3h-3zm-4 4h3v3h-3zm4 1h3v2h-3z", "f"]],
  access: [["M12 2a2 2 0 110 4 2 2 0 010-4zm-6 6h12v2h-5v3l3 7h-2l-2.5-5L9.5 20h-2l3-7v-3H6z", "f"]],
  plus: [["M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z", "f"]],
  minus: [["M5 11h14v2H5z", "f"]],
  fit: [["M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z", "f"]],
  chevron: [["M6 9l6 6 6-6", "s"]],
  close: [["M6 6l12 12M18 6L6 18", "s"]],
  gps: [["M12 8a4 4 0 100 8 4 4 0 000-8zm-1-6h2v3h-2zm0 17h2v3h-2zM2 11h3v2H2zm17 0h3v2h-3z", "f"]],
  phone: [["M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11 11 0 003.5.56 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.2.2 2.4.56 3.5a1 1 0 01-.25 1z", "f"]],
};

/** Raw paths (use inside an <svg>; colour comes from CSS `color`). */
export function Glyph({ name }) {
  return ICONS[name].map(([d, m], i) =>
    m === "s"
      ? <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      : <path key={i} d={d} fill="currentColor" />
  );
}

export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><Glyph name={name} /></svg>
  );
}
