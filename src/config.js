// src/config.js — path roots and languages (safe to commit).
//
// Hosts and internal links are private: they live in src/config.local.js, which is
// gitignored. On a fresh checkout copy src/config.example.js to that name first.
// Adding an environment or pinned link -> edit config.local.js;
// adding a language -> edit LANGS below.

export { ENVS, PINNED } from './config.local.js';

export const CONTENT_ROOT  = '/content/ultratechcement/in';
export const DAM_PATH      = '/assets.html/content/dam/ultratechcement';
export const PACKMGR_PATH  = '/crx/packmgr/index.jsp';

/**
 * code — the language root under /content/ultratechcement/in/<code>
 * slug — the first path segment on publish ('' = English, no prefix)
 * English has no `home` segment in its content tree; every other language does.
 */
export const LANGS = [
  { code: 'en', slug: '',          short: 'EN',  name: 'English'   },
  { code: 'hi', slug: 'hi',        short: 'हिं', name: 'Hindi'     },
  { code: 'gu', slug: 'gujarati',  short: 'ગુ',  name: 'Gujarati'  },
  { code: 'od', slug: 'oriya',     short: 'ଓ',   name: 'Odia'      },
  { code: 'bn', slug: 'bengali',   short: 'বা',  name: 'Bengali'   },
  { code: 'ta', slug: 'tamil',     short: 'த',   name: 'Tamil'     },
  { code: 'mr', slug: 'marathi',   short: 'म',   name: 'Marathi'   },
  { code: 'te', slug: 'telugu',    short: 'తె',  name: 'Telugu'    },
  { code: 'ml', slug: 'malayalam', short: 'മ',   name: 'Malayalam' },
  { code: 'kn', slug: 'kannada',   short: 'ಕ',   name: 'Kannada'   },
];

export const BOOKMARKS_MAX = 10;

export const CREDIT = {
  text: 'Developed by Varun Pandey',
  url:  'https://github.com/varunpandey26/ultratech-cement-aem-switch',
};
