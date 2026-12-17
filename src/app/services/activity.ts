export const ACTIVITY_KEY = 'last-activity';

export const markActivity = (): void => {
  try {
    localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
  } catch {
  }
};

export const clearActivity = (): void => {
  try {
    localStorage.removeItem(ACTIVITY_KEY);
  } catch {
  }
};

export const readActivity = (): number => {
  try {
    const n = Number(localStorage.getItem(ACTIVITY_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
};