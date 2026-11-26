// Inline SVG data URIs: the demo never touches the network, and the legacy /assets/images/*.jpg paths do not exist.
const GLYPH = {
  cold_room: '<rect x="70" y="50" width="100" height="80" rx="6"/><rect x="108" y="70" width="24" height="60" rx="3" fill-opacity=".35"/>',
  accessory: '<rect x="70" y="40" width="100" height="100" rx="4"/><path d="M120 40v100" stroke="#EAF4FB" stroke-width="4"/>',
  water_cooler: '<rect x="95" y="40" width="50" height="95" rx="8"/><circle cx="120" cy="65" r="10" fill-opacity=".35"/>',
  air_conditioner: '<rect x="60" y="60" width="120" height="50" rx="10"/><path d="M80 120l-8 14M120 120v16M160 120l8 14" stroke="#EAF4FB" stroke-width="4" stroke-linecap="round"/>',
  freezer: '<rect x="55" y="70" width="130" height="60" rx="6"/><path d="M120 70v60" stroke="#EAF4FB" stroke-width="3"/>',
  refrigerator: '<rect x="85" y="35" width="70" height="105" rx="6"/><path d="M85 80h70" stroke="#EAF4FB" stroke-width="3"/>'
};

/** Decorative placeholder illustration for a rental type: one polar-blue glyph on a transparent field (the card supplies the tint). */
export function rentalImage(type) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180"><g fill="#1F5F8B" fill-opacity=".9">${GLYPH[type] || GLYPH.freezer}</g></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
