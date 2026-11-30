/** Rigidites EI et EA calculees depuis le type de paroi quand les champs sont vides. Valeurs a la main. */
import { describe, expect, it } from 'vitest';
import { lireSaisie, saisieParDefaut, type Saisie } from '../../app/src/form';

const lue = (s: Saisie) => {
  const l = lireSaisie(s);
  if (!l.ok) throw new Error(l.message);
  return l.calcul;
};
const proche = (x: number, v: number) => expect(Math.abs(x - v) / v).toBeLessThan(1e-4);

describe('rigidites calculees', () => {
  it('pieux secants D = 0,8 m tous les 1,2 m, C30 : E_cm = 32 837 MPa, EI = 550 182 kN.m2/m', () => {
    // E_cm = 22 000 x 3,8^0,3 = 32 836,6 MPa ; EI = E pi D^4/64 / e = 550 182 ; EA = E pi D^2/4 / e = 13 754 549.
    const c = lue({ ...saisieParDefaut(), typeParoi: 'pieux-secants', EI: '', EA: '' });
    proche(c.donnees.EI, 550182);
    proche(c.donnees.EA, 13754549);
    expect(c.rigidite).toMatch(/pieux armés seuls/);
    // Deux pieux par entraxe arme et 70 % de la rigidite : x 1,4.
    const d = lue({ ...saisieParDefaut(), typeParoi: 'pieux-secants', EI: '', EA: '', pieuxParEntraxe: '2', alphaRigidite: '0,7' });
    proche(d.donnees.EI, 550182 * 1.4);
  });

  it('paroi moulee de 0,6 m, C30 : EI = 32 836 600 x 0,216 / 12 = 591 059 kN.m2/m', () => {
    const c = lue({ ...saisieParDefaut(), typeParoi: 'paroi-moulee', EI: '' });
    proche(c.donnees.EI, 591059);
    expect(c.donnees.EA).toBe(5000000); // saisie conservee
  });

  it('saisies : rien de calcule ; palplanches ou berlinoise sans profile : refus clair', () => {
    expect(lue(saisieParDefaut()).rigidite).toBeNull();
    const l = lireSaisie({ ...saisieParDefaut(), EI: '' });
    expect(l.ok).toBe(false);
    if (!l.ok) expect(l.message).toMatch(/EI et EA/);
    expect(lireSaisie({ ...saisieParDefaut(), typeParoi: 'paroi-moulee', EI: '', alphaRigidite: '1,5' }).ok).toBe(false);
  });
});
