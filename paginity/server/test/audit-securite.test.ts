import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { client, setupOwner, startPaginity, stopPaginity, totpCode, type Client } from './helpers.js';
import { calculsEnCours, hashPassword, MAX_SIMULTANES, verifyPassword } from '../src/auth/passwords.js';
import { verifierDependances } from '../src/functions/isolation.js';

/**
 * Corrections de l'audit de sécurité du 08/12/2026 (points faibles F1 à F6).
 * M1 (garde-fou de l'assistant) : pages-garde-fou.test.ts. M2 et M3 (plafonds) : functions.test.ts.
 */
describe('F2 — au plus 4 calculs de mot de passe en même temps', () => {
  it('les suivants attendent leur tour, et tous aboutissent', async () => {
    const h = await hashPassword('une phrase de passe solide');
    let max = 0;
    const suivi = setInterval(() => (max = Math.max(max, calculsEnCours())), 1);
    const r = await Promise.all(Array.from({ length: 12 }, (_, i) => verifyPassword(h, i % 2 ? 'une phrase de passe solide' : 'mauvais')));
    clearInterval(suivi);
    expect(max).toBeLessThanOrEqual(MAX_SIMULTANES);
    expect(max).toBeGreaterThan(1);
    expect(r.filter(Boolean)).toHaveLength(6);
    expect(calculsEnCours()).toBe(0);
  }, 60_000);
});

describe('F6 — dépendances des sites : registre en https uniquement', () => {
  const ok = { packages: { '': {}, 'node_modules/pdf-lib': { resolved: 'https://registry.npmjs.org/pdf-lib/-/pdf-lib-1.17.1.tgz' } } };
  it('accepte un registre en https', () => {
    expect(() => verifierDependances({ dependencies: { 'pdf-lib': '^1.17.1', '@scope/outil': '2.0.0' } }, ok)).not.toThrow();
  });
  it('refuse les dossiers de la machine, Git et http', () => {
    expect(() => verifierDependances({ dependencies: { x: 'file:../../plateforme' } }, ok)).toThrow(/refusée/);
    expect(() => verifierDependances({ dependencies: { x: 'github:pirate/outil' } }, ok)).toThrow(/refusée/);
    expect(() => verifierDependances({ dependencies: { x: 'pirate/outil' } }, ok)).toThrow(/refusée/);
    expect(() => verifierDependances({ dependencies: { x: '1.0.0' } }, { packages: { 'node_modules/x': { link: true } } })).toThrow(/lien vers un dossier/);
    expect(() => verifierDependances({ dependencies: { x: '1.0.0' } }, { packages: { 'node_modules/x': { resolved: 'http://registre.exemple/x.tgz' } } })).toThrow(/refusée/);
    expect(() => verifierDependances({ dependencies: { x: '1.0.0' } }, { packages: { 'node_modules/x': { resolved: 'git+ssh://git@exemple/x.git' } } })).toThrow(/refusée/);
  });
});

type P = Awaited<ReturnType<typeof startPaginity>>;
describe('F1, F3, F4 — dans PAGINITY', () => {
  let p: P;
  let c: Client;
  let secret: string;
  let site: string;
  const MDP = 'une phrase de passe solide';
  const confirmer = async (x: Client, s: string, d = 1, mdp = MDP) => expect((await x.call('POST', '/api/confirmation', { motDePasse: mdp, code: totpCode(s, d) })).status).toBe(200);

  beforeAll(async () => {
    p = await startPaginity();
    ({ c, secret } = await setupOwner(p));
    site = (await c.call('POST', '/api/sites', { nom: 'Salon Audit', modele: 'vitrine' })).json.id;
  }, 60_000);
  afterAll(async () => stopPaginity(p));

  it('F1 — export tableur : tabulation et retour chariot en tête de valeur neutralisés', async () => {
    p.ctx.db.prepare("INSERT INTO form_submissions (id, site_id, form, at, data_enc) VALUES ('f-csv', ?, 'contact', ?, ?)").run(site, Date.now(), p.ctx.vault.encrypt(JSON.stringify({ a: '\t=1+1', b: '\r=2+2', c: '=3+3', d: 'Bonjour' })));
    await confirmer(c, secret);
    const r = await c.call('GET', `/api/sites/${site}/formulaires.csv`);
    expect(r.status).toBe(200);
    expect(r.body).toContain(`"'\t=1+1"`);
    expect(r.body).toContain(`"'\r=2+2"`);
    expect(r.body).toContain(`"'=3+3"`);
    expect(r.body).toContain('"Bonjour"');
  });

  it('F3 — une invitation se liste et s’annule ; le lien cesse de fonctionner', async () => {
    const inv = (await c.call('POST', '/api/invitations', { email: 'annulee@exemple.fr', roles: [{ siteId: site, role: 'editeur' }] })).json;
    const token = inv.lien.split('/invitation/')[1];
    const liste = (await c.call('GET', `/api/invitations?site=${site}`)).json;
    const i = liste.find((x: any) => x.email === 'annulee@exemple.fr');
    expect(i).toMatchObject({ roles: [{ siteId: site, role: 'editeur' }], par: 'Propriétaire' });
    expect((await c.call('DELETE', `/api/invitations/${i.id}`)).status).toBe(200);
    const visiteur = client(p, { remoteAddress: '10.9.9.9' });
    expect((await visiteur.call('GET', `/api/invitations/${token}`)).status).toBe(404);
    expect((await c.call('GET', '/api/utilisateurs')).json.invitations.some((x: any) => x.email === 'annulee@exemple.fr')).toBe(false);
  });

  it('F3 — droits revérifiés à l’acceptation : une administratrice retirée du site ne peut plus donner d’accès', async () => {
    // Une administratrice du site invite une éditrice, puis est retirée du site avant l'acceptation.
    const a = (await c.call('POST', '/api/invitations', { email: 'admin@exemple.fr', roles: [{ siteId: site, role: 'admin_site' }] })).json.lien.split('/invitation/')[1];
    const admin = client(p, { remoteAddress: '10.2.2.2' });
    admin.csrf = (await admin.call('GET', '/api/etat')).json.csrf;
    await admin.call('POST', `/api/invitations/${a}/accepter`, { nom: 'Admin', motDePasse: 'une autre phrase solide' });
    const d = await admin.call('POST', '/api/profil/2fa/totp/debut', {});
    await admin.call('POST', '/api/profil/2fa/totp/confirmer', { code: totpCode(d.json.secret) });
    const e = (await admin.call('POST', '/api/invitations', { email: 'editrice@exemple.fr', roles: [{ siteId: site, role: 'editeur' }] })).json.lien.split('/invitation/')[1];
    // Une autre personne ne voit pas cette invitation et ne peut pas l'annuler.
    const idInv = (await c.call('GET', `/api/invitations?site=${site}`)).json.find((x: any) => x.email === 'editrice@exemple.fr').id;
    expect((await admin.call('GET', '/api/invitations')).json.map((x: any) => x.email)).toEqual(['editrice@exemple.fr']);
    const adminId = (p.ctx.db.prepare("SELECT id FROM users WHERE email = 'admin@exemple.fr'").get() as { id: string }).id;
    p.ctx.db.prepare('DELETE FROM site_members WHERE user_id = ? AND site_id = ?').run(adminId, site);
    const ed = client(p, { remoteAddress: '10.3.3.3' });
    ed.csrf = (await ed.call('GET', '/api/etat')).json.csrf;
    expect((await ed.call('POST', `/api/invitations/${e}/accepter`, { nom: 'Éditrice', motDePasse: 'encore une phrase solide' })).status).toBe(200);
    const edId = (p.ctx.db.prepare("SELECT id FROM users WHERE email = 'editrice@exemple.fr'").get() as { id: string }).id;
    expect(p.ctx.db.prepare('SELECT role FROM site_members WHERE user_id = ?').all(edId)).toEqual([]);
    expect(idInv).toMatch(/^[a-f0-9]{16}$/);
    // Une invitation d'un autre ne peut pas être annulée par quelqu'un qui n'est ni son auteur ni le propriétaire.
    const autre = (await c.call('POST', '/api/invitations', { email: 'autre@exemple.fr', roles: [] })).json;
    expect(autre.lien).toBeTruthy();
    const idAutre = (await c.call('GET', '/api/invitations')).json.find((x: any) => x.email === 'autre@exemple.fr').id;
    expect((await admin.call('DELETE', `/api/invitations/${idAutre}`)).status).toBe(404);
  });

  it('F4 — compte déjà protégé : ajouter des codes à 6 chiffres demande une confirmation d’identité', async () => {
    // Session complète du propriétaire, sans confirmation d'identité récente.
    p.ctx.db.prepare('UPDATE sessions SET sudo_until = 0').run();
    const x = c;
    // Comme un compte « passkey seulement » : les codes à 6 chiffres ne sont pas actifs, mais la session est complète.
    const uid = (p.ctx.db.prepare("SELECT id FROM users WHERE email = 'proprio@exemple.fr'").get() as { id: string }).id;
    p.ctx.db.prepare('UPDATE users SET totp_enabled = 0 WHERE id = ?').run(uid);
    try {
      const r = await x.call('POST', '/api/profil/2fa/totp/debut', {});
      expect(r.status).toBe(403);
      expect(r.json.details).toMatchObject({ confirmation: true });
    } finally {
      p.ctx.db.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(uid);
    }
  });
});
