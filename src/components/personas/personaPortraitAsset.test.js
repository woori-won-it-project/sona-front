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

  it('keeps the panel portrait when the server changes only the age', () => {
    const changedAges = { 9: 32, 12: 31, 15: 33, 20: 30, 33: 53, 38: 52, 51: 54, 52: 51 };
    for (const [personaId, age] of Object.entries(changedAges)) {
      const persona = portraits.panel.find((entry) => entry.personaId === Number(personaId));
      expect(persona.age).toBe(age);
      expect(personaPortraitAsset(persona)).toBe(persona.asset);
      expect(personaPortraitAsset({ ...persona, age: age - 4 })).toBe(persona.asset);
      expect(personaPortraitAsset({ ...persona, age: age - 4, personaId: 300 })).toBe(
        persona.asset,
      );
    }
  });

  it('requires a catalog ID and the same name and sex rather than inferring a face', () => {
    const persona = portraits.panel[0];
    expect(personaPortraitAsset({ ...persona, sex: '남성' })).toBeNull();
    expect(personaPortraitAsset({ ...persona, name: '다른사람' })).toBeNull();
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

  it('keeps a report demo profile that shares a name with a panel member', () => {
    for (const demo of portraits.reportDemo.filter(({ name }) =>
      portraits.panel.some((entry) => entry.name === name),
    )) {
      const panel = portraits.panel.find(({ name }) => name === demo.name);
      expect(demo.asset).not.toBe(panel.asset);
      expect(personaPortraitAsset(demo)).toBe(demo.asset);
    }
  });
});
