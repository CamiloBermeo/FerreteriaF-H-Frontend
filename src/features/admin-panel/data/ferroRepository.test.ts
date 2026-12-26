import { beforeEach, describe, expect, it } from 'vitest';
import { FERRO_SNAPSHOT_KEY, loadFerroSnapshot, saveFerroSnapshot } from './ferroRepository';

describe('repositorio local FERRO', () => {
  beforeEach(() => localStorage.clear());

  it('siembra y restaura un snapshot local', () => {
    const snapshot = loadFerroSnapshot();
    expect(snapshot.products.length).toBeGreaterThan(0);
    expect(snapshot.settings.lowStockThreshold).toBe(5);

    snapshot.settings.lowStockThreshold = 8;
    saveFerroSnapshot(snapshot);
    expect(loadFerroSnapshot().settings.lowStockThreshold).toBe(8);
  });

  it('usa datos de demostración ante JSON inválido', () => {
    localStorage.setItem(FERRO_SNAPSHOT_KEY, '{invalid');
    expect(loadFerroSnapshot().products.length).toBeGreaterThan(0);
  });
});
