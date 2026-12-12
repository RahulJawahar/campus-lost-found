// The server gives the poster a secret "edit key" once. We remember it in this browser
// (localStorage) so the poster can edit, resolve or delete their item later.

const STORAGE_KEY = 'clf.editKeys';

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

export function getEditKey(itemId) {
  return readAll()[itemId] || null;
}

export function saveEditKey(itemId, key) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(), [itemId]: key }));
}

export function forgetEditKey(itemId) {
  const all = readAll();
  delete all[itemId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}
