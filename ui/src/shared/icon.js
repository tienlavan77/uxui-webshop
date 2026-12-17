/** Native SVG icons shared by application modules. */
const paths = {
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  eyeOff: 'M3 3l18 18 M10 5c6-1 12 7 12 7s-2 3-5 5 M6 6C3 8 2 12 2 12s4 7 10 7c2 0 3-1 4-1 M10 10a3 3 0 0 0 4 4',

  search: "M21 21l-5-5 M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0",
  plus: 'M12 5v14 M5 12h14',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  mail: 'M3 5h18v14H3z M3 5l9 8 9-8',
  globe: 'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0 M3 12h18 M12 3c-5 5-5 13 0 18 M12 3c5 5 5 13 0 18',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21a8 8 0 0 1 16 0',

  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  products: 'm12 3 9 5-9 5-9-5 9-5Z M3 8v9l9 5 9-5V8 M12 13v9 M7.5 5.5l9 5',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 8h6 M9 12h6',
  customers: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  articles: 'M4 3h16v18H4z M8 7h8 M8 11h8 M8 15h5',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  first: 'M5 4v16 M19 6l-8 6 8 6',
  previous: 'M15 6l-8 6 8 6',
  next: 'M9 6l8 6-8 6',
  last: 'M19 4v16 M5 6l8 6-8 6',
  chevronDown: 'm6 9 6 6 6-6',
  edit: 'M4 20h4l10-10-4-4L4 16v4 M13 7l4 4',
  trash: 'M5 7h14 M10 11v6 M14 11v6 M8 7l1-3h6l1 3 M7 7l1 14h8l1-14',
  moon: 'M20 15.2A8.5 8.5 0 0 1 8.8 4.1 8.5 8.5 0 1 0 20 15.2Z',
  sun: 'M12 3v2 M12 19v2 M3 12h2 M19 12h2 M5.6 5.6l1.4 1.4 M17 17l1.4 1.4 M18.4 5.6 17 7 M7 17l-1.4 1.4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  page: 'M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5',
  landing: 'M4 4h16v16H4z M4 9h16 M9 20V9',
  media: 'M4 5h16v14H4z M7 16l3-3 2 2 3-4 3 5 M8 9a1.5 1.5 0 1 0 0 .1',
  category: 'M3 6h7l2 2h9v10H3z',
  tag: 'M3 5v6l8 8 9-9-8-8H3z M7 8h.01',
  comments: 'M4 4h16v12H8l-4 4V4z M8 9h8 M8 12h5',
  attributes: 'M4 5h16 M4 12h16 M4 19h16 M8 5v4 M15 12v4 M11 19v-4',
  review: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z',
  coupon: 'M4 6h16v12H4z M8 6v12 M16 6v12',
  userAdd: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M16 11h6',
  vat: 'M5 4h14v16H5z M8 8h8 M8 12h3 M14 12h2 M8 16h8',
  truck: 'M3 6h11v11H3z M14 10h4l3 3v4h-7z M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  payment: 'M3 6h18v12H3z M3 10h18 M7 15h4',
  status: 'M4 4h16v16H4z M8 12l3 3 5-6',
  template: 'M4 4h16v16H4z M4 9h16 M9 20V9',
  revenue: 'M3 6h18v14H3z M3 10h18 M16 14h5 M6 3h12',
};
export function createIcon(name, className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  Object.entries({ viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: className }).forEach(([key, value]) => svg.setAttribute(key, value));
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name] ?? paths.dashboard);
  svg.append(path);
  return svg;
}
