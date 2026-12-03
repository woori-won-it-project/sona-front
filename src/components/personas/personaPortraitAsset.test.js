import { describe, expect, it } from 'vitest';
import portraits from '@/assets/persona-portraits/persona-portrait-map.json';
import { personaPortraitAsset } from './personaPortraitAsset';

describe('persona portrait assets', () => {
  it('assigns each fixed-panel portrait to one valid catalog identity', () => {
    const assigned = portraits.panel.filter(({ asset }) => asset);
    expect(portraits.panel).toHaveLength(81);
    expect(new Set(portraits.panel.map(({ personaId }) => personaId)).size).toBe(81);
    expect(new Set(assigned.map(({ asset }) => asset)).size).toBe(assigned.length);
    for (const persona of portraits.panel) {
      expect(personaPortraitAsset(persona)).toBe(persona.asset);
      expect(personaPortraitAsset({ ...persona, reviewPersonaId: 901 })).toBe(persona.asset);
    }
  });

  it('recognizes the same panel profile when an existing database uses a different ID sequence', () => {
    const persona = portraits.panel.find(({ asset }) => asset);
    expect(personaPortraitAsset({ ...persona, personaId: 241, reviewPersonaId: 77 })).toBe(
      persona.asset,
    );
  });

  it('requires a catalog ID and an exact profile rather than inferring a face', () => {
    const persona = portraits.panel[0];
    expect(personaPortraitAsset({ ...persona, sex: '남성' })).toBeNull();
    expect(personaPortraitAsset({ ...persona, age: 67 })).toBeNull();
    expect(
      personaPortraitAsset({ ...persona, personaId: undefined, reviewPersonaId: 1 }),
    ).toBeNull();
  });

  it('keeps the development profile separate when it shares an ID with the fixed panel', () => {
    const persona = portraits.demo[0];
    expect(personaPortraitAsset({ ...persona, gender: persona.sex, sex: null })).toBe(
      persona.asset,
    );
    expect(persona.name).not.toBe(portraits.panel[0].name);
  });
});
