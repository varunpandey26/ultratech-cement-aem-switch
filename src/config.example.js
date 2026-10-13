// src/config.example.js — template for the private config.
//
// Copy to src/config.local.js (gitignored) and replace the placeholders with the
// real hosts and links. Everything not environment-specific lives in config.js.

/**
 * Order is display order. Local serves author and "publish" from one host.
 * `author` / `publish` are bare hosts (with :port if any), no scheme.
 */
export const ENVS = [
  { id: 'prod',  label: 'Prod',  author: 'author.prod.example.com',  publish: 'www.example.com' },
  { id: 'stage', label: 'Stage', author: 'author.stage.example.com', publish: 'stage.example.com' },
  { id: 'local', label: 'Local', author: 'localhost:4502',           publish: 'localhost:4502' },
];

/** Permanent, read-only bookmarks shown above the user's own. */
export const PINNED = [
  { name: 'Pipeline', url: 'https://example.com/pipeline', title: 'Build pipeline' },
  { name: 'Sheet',    url: 'https://example.com/sheet',    title: 'Track sheet' },
];
