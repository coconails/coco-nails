import { describe, expect, it } from 'vitest';
import { verifierFichier } from '../src/ia/pages.js';

/**
 * Garde-fou de l'assistant « pages et styles » (audit de sécurité du 08/12/2026) : les 10 essais de contournement
 * doivent tous être refusés, et les modifications ordinaires toujours acceptées.
 */
const avant = '<!doctype html><html lang="fr"><head><title>Salon</title><link rel="stylesheet" href="/style.css"></head><body><h1>Salon</h1><p>Bonjour</p><form name="contact" method="post"><input name="nom"></form></body></html>';
const remplace = (de: string, par: string) => avant.replace(de, par);

describe('Garde-fou « pages et styles »', () => {
  const pieges: Record<string, string> = {
    'attribut on… collé par /': remplace('<p>', '<img src="x"/onerror="alert(1)"><p>'),
    'attribut on… après saut de ligne': remplace('<p>', '<img src=x\nonerror=alert(1)><p>'),
    'attribut on… après guillemet': remplace('<p>', '<img src="x"onerror="alert(1)"><p>'),
    'iframe data:': remplace('<p>', '<iframe src="data:text/html;base64,PHNjcmlwdD4="></iframe><p>'),
    'meta refresh': remplace('<title>', '<meta http-equiv="refresh" content="0;url=data:text/html;base64,AAAA"><title>'),
    'object data:': remplace('<p>', '<object data="data:text/html;base64,AAAA"></object><p>'),
    'svg animé': remplace('<p>', '<svg><animate attributeName="href" to="javascript&colon;alert(1)"/></svg><p>'),
    'formulaire vers une adresse IP': remplace('<p>', '<form action="//1.2.3.4/vol"><input name=x></form><p>'),
    'lien vers une adresse IP': remplace('<p>', '<a href="https://192.168.1.10/x">x</a><p>'),
    'base href': remplace('<title>', '<base href="//exemple.org/"><title>'),
    'script en majuscules': remplace('<p>', '<SCRIPT>alert(1)</SCRIPT><p>'),
    'javascript codé (entité hexadécimale)': remplace('<p>', '<a href="jav&#x61;script:alert(1)">x</a><p>'),
    'javascript coupé par une tabulation': remplace('<p>', '<a href="java&Tab;script:alert(1)">x</a><p>'),
    'embed': remplace('<p>', '<embed src="/x.swf"><p>'),
  };
  for (const [nom, apres] of Object.entries(pieges)) {
    it(`refuse : ${nom}`, () => {
      expect(verifierFichier('public/index.html', avant, apres, '').length, nom).toBeGreaterThan(0);
    });
  }

  it('accepte les modifications ordinaires', () => {
    const ok = [
      remplace('<p>Bonjour</p>', '<p>Bienvenue au salon, sur rendez-vous.</p>'),
      remplace('<h1>Salon</h1>', '<h1>Salon</h1><h2>Nos soins</h2><img src="/photos/mains.webp" alt="Mains" width="400" height="300">'),
      remplace('<title>', '<meta name="description" content="Soins des ongles."><title>'),
      // Le formulaire déjà présent peut être modifié (pas de nouveau formulaire).
      remplace('<input name="nom">', '<label>Nom <input name="nom" required></label>'),
      // Une petite image intégrée reste permise.
      remplace('<p>', '<img src="data:image/png;base64,iVBORw0KGgo=" alt=""><p>'),
      // Le mot « on » dans le texte n'est pas un attribut.
      remplace('<p>Bonjour</p>', '<p>On vous accueille, on prend soin de vous.</p>'),
    ];
    for (const apres of ok) expect(verifierFichier('public/index.html', avant, apres, ''), apres).toEqual([]);
    const css = 'body{color:#222}\n.bouton{background:#b7791f}';
    expect(verifierFichier('public/style.css', css, css.replace('#b7791f', '#2f9e44'), '')).toEqual([]);
  });
});
