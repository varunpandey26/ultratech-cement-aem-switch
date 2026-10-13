// background.js — service worker. The panel does all the work itself; this only
// lets Chrome toggle it from the toolbar icon (open on first click, close on next).

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((e) => console.error('sidePanel.setPanelBehavior failed:', e));
