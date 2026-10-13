// src/bookmarks.js — user bookmarks in chrome.storage.local.

import { BOOKMARKS_MAX } from './config.js';

const KEY = 'bookmarks';

const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** @returns {Promise<Array<{ id: string, name: string, url: string }>>} */
export function getBookmarks() {
  return new Promise((resolve) => {
    chrome.storage.local.get(KEY, (r) => resolve(Array.isArray(r[KEY]) ? r[KEY] : []));
  });
}

function save(list) {
  return new Promise((resolve) => chrome.storage.local.set({ [KEY]: list }, resolve));
}

/**
 * Validate + add. Resolves to an error message, or null on success.
 * @returns {Promise<string | null>}
 */
export async function addBookmark(name, url) {
  const n = (name || '').trim();
  const u = (url || '').trim();
  if (!n) return 'Name is required.';
  if (!/^https?:\/\//i.test(u)) return 'Enter a URL starting with http:// or https://';

  const list = await getBookmarks();
  if (list.length >= BOOKMARKS_MAX) return `Limit of ${BOOKMARKS_MAX} bookmarks reached.`;

  await save([...list, { id: genId(), name: n, url: u }]);
  return null;
}

export async function removeBookmark(id) {
  const list = await getBookmarks();
  await save(list.filter((b) => b.id !== id));
}
