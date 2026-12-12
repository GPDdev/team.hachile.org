const paths = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  chat: '<path d="M12.5 16.5a9 9 0 1 0-6-1l-4 2 .9-4.7"/><path d="M12 17a6.5 6.5 0 0 0 6 3l3.5 1-1-3a5.8 5.8 0 0 0-2.2-8M7 10h.1M11 10h.1M15 10h.1"/>',
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>',
  filter: '<path d="M3 7h5m4 0h9M3 17h9m4 0h5"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
  heart: '<path d="M20.5 5.7A5.4 5.4 0 0 0 12 7a5.4 5.4 0 0 0-8.5-1.3C-.4 9.6 3.2 15 12 21c8.8-6 12.4-11.4 8.5-15.3Z"/>',
  people: '<circle cx="9" cy="7" r="3.2"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 4a3.2 3.2 0 0 1 0 6.2M18 14a5 5 0 0 1 4 5v1"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  key: '<circle cx="8" cy="15" r="5"/><path d="M11.5 11.5 20 3l2 2-3 3 2 2-2 2-2-2-3 3"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  share: '<path d="M9 15 21 3m-8 0h8v8M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  trophy: '<path d="M6 4h12v4c0 4.5-2 7-6 7S6 12.5 6 8Zm0 2H2c0 4 1 6 5 6m11-6h4c0 4-1 6-5 6m-5 3v5m-5 1h10"/>',
  flask: '<path d="M8 3h8m-6 0v7L4 19a1.4 1.4 0 0 0 1.3 2h13.4a1.4 1.4 0 0 0 1.3-2l-6-9V3m-6 12h8"/>',
  rocket: '<path d="M9 15 6 12c2-5 8-10 15-9 1 7-4 13-9 15Zm-2-5-4 1 3-5 6-1m2 12-1 4 5-3 1-6M7 17l-3 3"/><circle cx="15" cy="9" r="2"/>',
  bag: '<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12q9 4 18 0m-9 1v3"/>',
  book: '<path d="M12 6C8 3 5 4 2 4v15c4-.5 7-.5 10 1 3-1.5 6-1.5 10-1V4c-3 0-6-1-10 2Zm0 0v14"/>',
  more: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.1M12 12h.1M16 12h.1"/>'
};

export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}
