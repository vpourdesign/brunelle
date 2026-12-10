// Build: parse Centris + generate static site (single typeface: Jost)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;

// Charge .env.local en local (Vercel fournit ses propres env vars en prod).
// Fichier confidentiel, gitignored. Format : KEY=value (un par ligne).
try {
  const envFile = path.join(ROOT, '.env.local');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (m && !line.trim().startsWith('#') && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
} catch {}

const CENTRIS = path.join(ROOT, '_centris');
const SITE = path.join(ROOT, 'site');
// Fallback courtier (Maxime Beaulac) — utilisé tant qu'Alain Brunelle
// n'est pas encore présent dans MEMBRES.TXT (Centris ajoutera son fiche
// quand il sera connecté au flux DDF).
const FALLBACK_BROKER_NO = '111464';
const TARGET_BROKER = { firstName: 'Alain', lastName: 'Brunelle' };

// Téléphone d'Alain (cell) — obscurci en HTML, révélé par JS pour limiter
// le scraping par bots/harvesters d'emails-numéros sans exécution JS.
const ALAIN_PHONE_DIGITS = '5149724207';
// Génère un <a> obscurci. Le href et le texte visible sont écrits en base64
// dans data-attrs ; le JS dans layout() les décode au DOMContentLoaded.
function obscuredPhone(opts = {}) {
  const { display, prefix = '', cls = '', style = '', label = 'Cliquez pour afficher' } = opts;
  const d = ALAIN_PHONE_DIGITS;
  // Format d'affichage par défaut : 514 972-4207
  const formatted = display || `${d.slice(0,3)} ${d.slice(3,6)}-${d.slice(6)}`;
  const b64Tel = Buffer.from(`tel:${d}`).toString('base64');
  const b64Txt = Buffer.from(formatted).toString('base64');
  return `<a class="ph-obs ${cls}" data-ph-h="${b64Tel}" data-ph-t="${b64Txt}" href="#" rel="nofollow"${style?` style="${style}"`:''}>${prefix}<span class="ph-obs-txt">${label}</span></a>`;
}

// Endpoint Formspree — tous les formulaires du site envoient ici
// Pixel Meta (jeu de données d'Alain). Chargé seulement si le visiteur accepte les témoins « Marketing » (Loi 25).
const META_PIXEL_ID = process.env.META_PIXEL_ID || '1004700639313320';

const FORMSPREE_ENDPOINT = process.env.FORMSPREE_ENDPOINT || 'https://formspree.io/f/xlgyblyk';
// Honeypot anti-spam : champ invisible que seuls les robots remplissent. Formspree jette en silence
// toute soumission où _gotcha n'est pas vide (réponse 200, aucun courriel). Vide pour les humains : aucun effet sur les envois.
const HONEYPOT = `<div aria-hidden="true" style="position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden"><label>Ne pas remplir<input type="text" name="_gotcha" tabindex="-1" autocomplete="off" value=""></label></div>`;

// Formulaire de contact standard (page /rendez-vous/ + accueil) : même endpoint Formspree que le reste du site.
// formName alimente l'événement GA4 generate_lead ; subject permet de savoir d'où vient le message.
function contactFormBlock({ formName = 'contact', subject = 'Message contact — alainbrunelle.com' } = {}) {
  return `<div class="contact-wrap reveal">
  <div class="contact-intro">
    <div class="eye" style="color:var(--blue);font-weight:600;text-transform:uppercase;letter-spacing:.18em;font-size:.74rem;margin-bottom:1rem">Message direct</div>
    <h2 style="max-width:18ch">Vous avez des questions ? Écrivez-moi.</h2>
    <p style="color:var(--ink-2);margin-top:1.2rem;max-width:42ch;font-size:1.02rem;line-height:1.7">Remplissez le formulaire et je vous reviens personnellement, par téléphone ou par courriel, généralement sous 24 h ouvrables.</p>
    <div style="margin-top:1.8rem;display:grid;gap:.6rem;font-size:.95rem;color:var(--ink-2)">
      <div>📞 ${obscuredPhone({style:'color:var(--blue)'})}</div>
      <div>✉ <a href="mailto:alain.brunelle@remax-quebec.com" style="color:var(--blue)">alain.brunelle@remax-quebec.com</a></div>
    </div>
  </div>
  <form class="contact-form" action="${FORMSPREE_ENDPOINT}" method="POST" onsubmit="(async(e)=>{e.preventDefault();const f=e.target;const btn=f.querySelector('.f-submit');const old=btn.textContent;btn.disabled=true;btn.textContent='Envoi…';try{const r=await fetch(f.action,{method:'POST',headers:{Accept:'application/json'},body:(window.abAttr||(x=>x))(new FormData(f))});if(!r.ok)throw 0;f.querySelector('.f-ok').hidden=false;f.querySelector('.f-fields').hidden=true;if(window.abLead)abLead('${formName}');}catch(_){btn.disabled=false;btn.textContent=old;alert('Une erreur réseau est survenue. Réessayez ou écrivez à alain.brunelle@remax-quebec.com.');}})(event);return false;">
    ${HONEYPOT}
    <input type="hidden" name="_subject" value="${subject}">
    <div class="f-fields">
      <label>Nom complet<input type="text" name="name" autocomplete="name" required></label>
      <div class="f-row">
        <label>Courriel<input type="email" name="email" autocomplete="email" required></label>
        <label>Téléphone<input type="tel" name="phone" autocomplete="tel"></label>
      </div>
      <label>Message<textarea name="message" rows="5" required></textarea></label>
      <button type="submit" class="f-submit">Envoyer le message →</button>
      <p class="f-note">En envoyant ce formulaire, vous acceptez d'être contacté par Alain Brunelle. Vos renseignements servent uniquement à vous répondre. <a href="/politique-confidentialite/">Politique de confidentialité</a></p>
    </div>
    <div class="f-ok" hidden>
      <div class="f-ok-icon">✓</div>
      <h3>Message envoyé.</h3>
      <p>Merci. Je vous réponds personnellement, généralement sous 24 h ouvrables.</p>
    </div>
  </form>
</div>`;
}
// Formulaire court d'évaluation (3 champs) pour les pages ville qui reçoivent du trafic Google Ads.
// Même endpoint et même mesure que les autres formulaires (abAttr = source du lead, abLead = conversion Ads).
function cityLeadForm({ cityName = '', formName, id = 'evaluation', heading = true, addrExample = 'ex. rue de Chambéry, Blainville', subject }) {
  return `<form class="contact-form city-lead" id="${id}" action="${FORMSPREE_ENDPOINT}" method="POST" onsubmit="(async(e)=>{e.preventDefault();const f=e.target;const btn=f.querySelector('.f-submit');const old=btn.textContent;btn.disabled=true;btn.textContent='Envoi…';try{const r=await fetch(f.action,{method:'POST',headers:{Accept:'application/json'},body:(window.abAttr||(x=>x))(new FormData(f))});if(!r.ok)throw 0;f.querySelector('.f-ok').hidden=false;f.querySelector('.f-fields').hidden=true;if(window.abLead)abLead('${formName}');}catch(_){btn.disabled=false;btn.textContent=old;alert('Une erreur réseau est survenue. Réessayez ou appelez Alain au 514 972-4207.');}})(event);return false;">
    ${HONEYPOT}
    <input type="hidden" name="_subject" value="${subject || `Évaluation gratuite ${cityName} (page courtier)`}">
    <div class="f-fields">
      ${heading ? `<div class="cl-eye">${cityName ? `Évaluation gratuite · ${cityName}` : 'Évaluation gratuite'}</div>
      <h2 class="cl-title">${cityName ? `Combien vaut votre maison à ${cityName}&nbsp;?` : 'Combien vaut votre maison&nbsp;?'}</h2>
      <p class="cl-sub">Mon analyse écrite en 48 h, à partir des ventes près de chez vous. Sans engagement.</p>` : ''}
      <label>Nom<input type="text" name="name" autocomplete="name" required></label>
      <label>Téléphone<input type="tel" name="phone" autocomplete="tel" required></label>
      <label>Adresse de la propriété<input type="text" name="adresse" autocomplete="street-address" placeholder="${addrExample}" required></label>
      <button type="submit" class="f-submit">Recevoir mon évaluation gratuite →</button>
      <p class="f-note">Je vous rappelle moi-même dans les 24 h. Vos renseignements servent uniquement à vous répondre. <a href="/politique-confidentialite/">Politique de confidentialité</a></p>
    </div>
    <div class="f-ok" hidden>
      <div class="f-ok-icon">✓</div>
      <h3>Demande reçue.</h3>
      <p>Merci. Je vous rappelle personnellement dans les 24 h pour préciser votre propriété.</p>
    </div>
  </form>`;
}

// Base URL des vidéos. En local: '' → sert /videos/foo.mp4 depuis site/. En prod Vercel: pointer vers Vercel Blob.
// Ex: VIDEO_BASE=https://abc123.public.blob.vercel-storage.com/videos
const VIDEO_BASE = process.env.VIDEO_BASE || '';

// --- INTÉGRATION FICHE RE/MAX (conformité normes RE/MAX Québec) ---
// Doc : Paramètres d'affichage de la fiche détaillée RE/MAX
// Quand REMAX_FOURNISSEUR + REMAX_SECRET sont définis (via env vars ou ici),
// les pages de détail de propriété (/nos-proprietes/<MLS>-<slug>/) basculent
// sur un iframe pointant vers www.remax-quebec.com (conforme à la norme de
// "passerelle de redirection"). Tant qu'ils ne sont pas définis, le site
// continue d'utiliser ses propres pages détail générées depuis Centris.
const REMAX_FOURNISSEUR = process.env.REMAX_FOURNISSEUR || '';
const REMAX_SECRET = process.env.REMAX_SECRET || '';
const REMAX_IFRAME_ENABLED = Boolean(REMAX_FOURNISSEUR && REMAX_SECRET);

import crypto from 'node:crypto';
function remaxSha1(mls) {
  return crypto.createHash('sha1')
    .update(`${REMAX_FOURNISSEUR}${REMAX_SECRET}${mls}`)
    .digest('hex');
}
// Pattern URL fiche RE/MAX (reverse-engineered depuis kimdichiaro.com) :
//   https://www.remax-quebec.com/fr/{type}-a-vendre-{ville}/{rue}-{MLS}.rmx
// Seul le MLS à la fin du slug compte côté serveur ; le préfixe est décoratif (SEO).
const REMAX_TYPE_SLUG = {
  'Maison unifamiliale': 'maison-a-vendre',
  'Maison de ville':     'maison-de-ville-a-vendre',
  'Condo':               'condo-a-vendre',
  'Plex':                'plex-a-vendre',
  'Terrain':             'terrain-a-vendre',
  'Chalet / Villégiature': 'maison-a-vendre',
  'Propriété':           'propriete-a-vendre',
  'Propriété de prestige': 'maison-a-vendre'
};
function slugifyRemax(s) {
  return (s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
function buildRemaxIframeUrl(p, shareUrl) {
  const typeSlug = REMAX_TYPE_SLUG[p.typeLabel] || 'propriete-a-vendre';
  const citySlug = slugifyRemax(p.city);
  const streetSlug = slugifyRemax(p.street);
  const baseUrl = `https://www.remax-quebec.com/fr/${typeSlug}-${citySlug}/${streetSlug}-${p.mls}.rmx`;
  const params = new URLSearchParams({
    desjCalc: '0',
    desjPub: '0',
    from: REMAX_FOURNISSEUR,
    key: remaxSha1(p.mls),
    model: 'v5',
    pub: '0',
    shareUrl
  });
  return `${baseUrl}?${params.toString()}`;
}

function parseCSV(text) {
  const rows=[]; let row=[],f='',q=false,i=0;
  while(i<text.length){const c=text[i];
    if(q){if(c==='"'&&text[i+1]==='"'){f+='"';i+=2;continue;}if(c==='"'){q=false;i++;continue;}f+=c;i++;continue;}
    if(c==='"'){q=true;i++;continue;}
    if(c===','){row.push(f);f='';i++;continue;}
    if(c==='\r'){i++;continue;}
    if(c==='\n'){row.push(f);rows.push(row);row=[];f='';i++;continue;}
    f+=c;i++;}
  if(f.length||row.length){row.push(f);rows.push(row);}
  return rows;
}
const read = n => parseCSV(new TextDecoder('windows-1252').decode(fs.readFileSync(path.join(CENTRIS,n))));

// Postal-code prefix → city (covers our data + broader Rive-Nord)
const CP_CITY = {
  'J7Y':'Sainte-Thérèse','J7Z':'Sainte-Thérèse',
  'J7B':'Blainville','J7C':'Blainville','J6Z':'Lorraine',
  'J7E':'Saint-Eustache','J7P':'Saint-Eustache','J7R':'Saint-Eustache',
  'J7H':'Rosemère','J7G':'Rosemère',
  'J7J':'Bois-des-Filion','J6T':'Lorraine',
  'J0N':'Sainte-Marthe-sur-le-Lac','J7T':'Deux-Montagnes','J7V':'Deux-Montagnes',
  'J7N':'Sainte-Anne-des-Plaines','J5N':'Sainte-Anne-des-Plaines',
  'J7A':'Mirabel','J7K':'Mirabel','J7L':'Mirabel',
  'J6J':'Laval','H7W':'Laval','H7N':'Laval',
  'J0T':'Saint-Adolphe-d\u2019Howard','J0R':'Saint-Sauveur/Laurentides','J8B':'Morin-Heights','J8E':'Mont-Tremblant',
  'H2G':'Montréal','H2X':'Montréal'
};
// Code municipal MAMH du Québec — identifiant canonique fiable (champ r[22] dans INSCRIPTIONS.TXT)
// Source autorisée, immune aux débordements de codes postaux (J7E couvre Saint-Eustache ET parties de Sainte-Thérèse)
const MAMOT_CITY = {
  // RCM Thérèse-De Blainville (73)
  '73005':'Saint-Eustache','73010':'Sainte-Thérèse','73015':'Blainville','73020':'Boisbriand',
  '73025':'Lorraine','73030':'Rosemère','73035':'Sainte-Anne-des-Plaines','73040':'Bois-des-Filion',
  // RCM Deux-Montagnes (72)
  '72005':'Deux-Montagnes','72010':'Saint-Joseph-du-Lac','72015':'Pointe-Calumet',
  '72020':'Sainte-Marthe-sur-le-Lac','72025':'Oka','72032':'Saint-Placide',
  // Mirabel (74)
  '74005':'Mirabel',
  // RCM La Rivière-du-Nord (75)
  '75017':'Saint-Jérôme','75028':'Sainte-Sophie','75032':'Prévost','75035':'Saint-Hippolyte','75050':'Saint-Colomban',
  // RCM Les Pays-d'en-Haut (77)
  '77015':'Sainte-Marguerite-du-Lac-Masson','77022':'Morin-Heights','77030':'Sainte-Adèle',
  '77035':'Sainte-Anne-des-Lacs','77040':'Saint-Sauveur','77047':'Wentworth-Nord',
  '77050':'Piedmont','77055':'Lac-des-Seize-Îles','77060':'Estérel','77065':'Saint-Adolphe-d\u2019Howard',
  // RCM Les Laurentides (78)
  '78032':'Sainte-Lucie-des-Laurentides','78047':'Val-Morin','78060':'Val-David',
  '78080':'Lantier','78102':'Mont-Tremblant','78110':'Saint-Faustin-Lac-Carré',
  // Laval (65) — Centris utilise plusieurs sous-codes
  '65005':'Laval','65105':'Laval','65015':'Laval','65095':'Laval',
  // Montréal (66)
  '66023':'Montréal','66072':'Montréal','66102':'Montréal','66112':'Montréal','66117':'Montréal',
  '66127':'Montréal','66142':'Montréal','66507':'Montréal','66511':'Montréal','66617':'Montréal'
};
const unknownMamot = new Set();
const cityFromCentris = (mamot, cp, mls) => {
  const m = (mamot||'').trim();
  if (m && MAMOT_CITY[m]) return MAMOT_CITY[m];
  if (m && !unknownMamot.has(m)) {
    unknownMamot.add(m);
    console.warn(`⚠ Code MAMH inconnu : ${m} (MLS ${mls}) → fallback code postal`);
  }
  return CP_CITY[(cp||'').toUpperCase().slice(0,3)] || 'Laurentides';
};
const cityFromCP = cp => CP_CITY[(cp||'').toUpperCase().slice(0,3)] || 'Laurentides';

// Centris feature code → human label (catégorie + valeur)
// Format : { CODE_CARAC: { name: 'Catégorie', vals: { CODE_VAL: 'Valeur lisible' } } }
const FEAT = {
  ALLE: { name: 'Allée', vals: { ASPH:'Asphaltée', PAVE:'Pavé uni', GRAV:'Gravier', POUS:'Poussière de roche', BETO:'Béton' } },
  EAU:  { name: 'Approvisionnement eau', vals: { AMU:'Municipal', PUIT:'Puits artésien', SURF:'Eau de surface' } },
  CHAU: { name: 'Système de chauffage', vals: { AIRP:'Air pulsé', PELC:'Plinthes électriques', RADI:'Radiateur', AIRC:'Convecteur', AIRR:'Air rayonnant', POEL:'Poêle', FOUR:'Fournaise' } },
  ENER: { name: 'Énergie', vals: { ELEC:'Électricité', GAZN:'Gaz naturel', HUIL:'Mazout / Huile', BOIS:'Bois', PROP:'Propane', SOLA:'Solaire' } },
  EQUI: { name: 'Équipement disponible', vals: { THEM:'Thermopompe', ECHA:'Échangeur d\'air', CENT:'Aspirateur central', ALAR:'Système d\'alarme', VENT:'Ventilation', GEOT:'Géothermie', INTE:'Intercom', PORT:'Porte de garage électrique' } },
  FOND: { name: 'Fondation', vals: { BETO:'Béton coulé', BLOC:'Blocs de béton', PIER:'Pierres', POUT:'Sur poutres' } },
  TOIT: { name: 'Toiture', vals: { BARD:'Bardeaux d\'asphalte', TOLE:'Tôle', MEMB:'Membrane élastomère', ARDO:'Ardoise', GOUD:'Goudron et gravier' } },
  FENE: { name: 'Fenêtres', vals: { HYBR:'Hybride', ALUM:'Aluminium', PVC:'PVC', BOIS:'Bois', BATT:'À battant', GUIL:'À guillotine', COUL:'Coulissante' } },
  GARA: { name: 'Garage', vals: { ATT:'Attenant', DET:'Détaché', INT:'Intégré', CHAU:'Chauffé', SIMP:'Simple', DOUB:'Double', TRIP:'Triple', QUAD:'Quadruple' } },
  PISC: { name: 'Piscine', vals: { HT:'Hors-terre', CR:'Creusée', INT:'Intérieure', CHAU:'Chauffée', NORM:'Standard' } },
  REV:  { name: 'Revêtement', vals: { BRIQ:'Brique', VINY:'Vinyle', PIER:'Pierre', BOIS:'Bois', CREP:'Crépi', ALUM:'Aluminium', FIBR:'Fibre de bois' } },
  STAT: { name: 'Stationnement', vals: { ASPH:'Asphalte', INT:'Intérieur', EXT:'Extérieur', GAR:'Garage', PAVE:'Pavé uni' } },
  PROX: { name: 'Proximité', vals: { AUTO:'Autoroute', GCPE:'Garderie / CPE', PARC:'Parc', PCYC:'Piste cyclable', PRIM:'École primaire', SEC:'École secondaire', CEGE:'Cégep', UNIV:'Université', HOPI:'Hôpital', REM:'Espace récréatif', TRSP:'Transport public', LACE:'Lac/cours d\'eau', SCKI:'Centre de ski', GOLF:'Golf' } },
  PIEC: { name: 'Pièces', vals: {} },
  PROP: { name: 'Type de propriété', vals: {} },
  GENR: { name: 'Genre', vals: { DETA:'Détaché', JUME:'Jumelé', RANG:'En rangée' } },
  STYL: { name: 'Style', vals: { COTT:'Cottage', BUNG:'Bungalow', SPLI:'Split-level', PALI:'Paliers multiples', PLAN:'Plain-pied' } },
  ZONE: { name: 'Zonage', vals: { RES:'Résidentiel', AGR:'Agricole', COM:'Commercial', VILL:'Villégiature' } },
  TERR: { name: 'Terrain', vals: { PLAT:'Plat', BOIS:'Boisé', LACE:'Bord de lac', CLOT:'Clôturé' } },
  TOPO: { name: 'Topographie', vals: { PLAT:'Plat', ESC:'En pente' } },
  SOUS: { name: 'Sous-sol', vals: { TOTA:'Totalement aménagé', PART:'Partiellement aménagé', NON:'Non aménagé', VIDE:'Vide sanitaire', AUC:'Aucun' } },
  EGOU: { name: 'Égout', vals: { MUNI:'Municipal', FOSS:'Fosse septique', NON:'Aucun' } },
  ARMC: { name: 'Armoires de cuisine', vals: { BOIS:'Bois', MELA:'Mélamine', STRA:'Stratifié', POLY:'Polyester', THER:'Thermoplastique' } },
};

// Code pièce Centris → nom français
const ROOM_NAME = {
  HAL:'Hall d\'entrée', SAL:'Salon', SAM:'Salle à manger', SFM:'Salle familiale',
  CUI:'Cuisine', CR:'Coin-repas', BUR:'Bureau', BIB:'Bibliothèque',
  CAC:'Chambre', CCP:'Chambre principale', CC2:'Chambre secondaire',
  SDB:'Salle de bains', SDE:'Salle d\'eau', SDL:'Salle de lavage',
  RAN:'Rangement', VES:'Vestibule', GAR:'Garage', VER:'Véranda',
  ATE:'Atelier', SEJ:'Séjour', SOL:'Solarium', SAU:'Sauna',
  MEZ:'Mezzanine', LOG:'Loft', BOUD:'Boudoir', ENT:'Entrée'
};
// Niveau Centris → libellé
const ROOM_LEVEL = {
  '1':'1er niveau / RDC', '2':'2e niveau', '3':'3e niveau', '4':'4e niveau',
  'RC':'Rez-de-chaussée', 'SS':'Sous-sol', 'SS1':'Sous-sol 1', 'SS2':'Sous-sol 2',
  'GR':'Grenier', 'MEZ':'Mezzanine'
};
// Revêtement pièce
const ROOM_REV = {
  PFLO:'Plancher flottant', CERAM:'Céramique', BOIS:'Bois', BOIF:'Bois franc',
  TAPI:'Tapis', VINY:'Vinyle', BETO:'Béton', LINO:'Linoléum',
  MARB:'Marbre', GRES:'Grès cérame', LIEG:'Liège', ARDO:'Ardoise', CARP:'Carpette'
};

// "11.9x10.9 P" → "11'9\" × 10'9\" (pieds)"
function fmtDim(raw) {
  if (!raw) return '';
  const m = raw.match(/^([\d.]+)\s*x\s*([\d.]+)\s*([A-Z]?)/i);
  if (!m) return raw;
  const conv = (decimal) => {
    const f = Math.floor(parseFloat(decimal));
    const inches = Math.round((parseFloat(decimal) - f) * 12);
    return inches ? `${f}'${inches}"` : `${f}'`;
  };
  const unit = m[3] === 'M' ? ' m' : '';
  return `${conv(m[1])} × ${conv(m[2])}${unit}`;
}

function decodeFeature(f) {
  const cat = FEAT[f.code];
  if (!cat) return null; // skip unknown codes
  const name = cat.name;
  const value = cat.vals[f.value] || f.value;
  return { name, value };
}


// Détecte le type de propriété à partir de la description Centris (descFr)
function inferTypeFromDesc(desc) {
  const d = (desc || '').toLowerCase().trim();
  // Signal le plus fort : "terrain" dans les 80 premiers caractères ET pas "résidence/maison/chalet construit"
  // dans les 80 premiers caractères → c'est un terrain vacant
  const head = d.slice(0, 80);
  if (/\bterrain\b/.test(head) && !/\b(résidence|maison|cottage|bungalow|chalet (construit|meublé|de))/.test(head)) return 'Terrain';
  if (/\b(condo|copropriété|appartement)\b/.test(d)) return 'Condo';
  if (/\b(plex|duplex|triplex|quadruplex|quintuplex)\b/.test(d)) return 'Plex';
  if (/\b(maison de ville|jumelé|en rangée|rangée)\b/.test(d)) return 'Maison de ville';
  if (/\b(chalet|villégiature)\b/.test(d)) return 'Chalet / Villégiature';
  if (/\b(cottage|bungalow|unifamiliale|propriété|résidence)\b/.test(d)) return 'Maison unifamiliale';
  return 'Propriété';
}

// Type code → label (non-exhaustive — best effort for demo)
const TYPE_LABEL = code => {
  const n = parseInt(code);
  if (!n) return 'Propriété';
  if (n < 100) return 'Maison unifamiliale';
  if (n < 300) return 'Plex';
  if (n < 500) return 'Condo';
  if (n < 700) return 'Maison de ville';
  if (n < 900) return 'Propriété de prestige';
  if (n < 2000) return 'Chalet / Villégiature';
  return 'Terrain';
};

// Normalize a string : lowercase + remove diacritics
const norm = (s) => (s || '').toString().toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

const slug = (s) => (s || '').toString().toLowerCase().normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// ── DATA LOADING — deux modes ──────────────────────────────────────────
// Mode A : zip Centris frais présent dans _centris/ → ingestion complète + écrit site/data/*.json
// Mode B : pas de _centris/ → on lit site/data/*.json (committé par le cron GitHub).
//          Permet à Vercel de rebuilder le HTML après chaque push sans avoir besoin du zip.

const HAS_CENTRIS = fs.existsSync(path.join(CENTRIS, 'INSCRIPTIONS.TXT'));
let properties, stats;

// --- Archive des propriétés vendues (rétention 30 jours après disparition du flux) ---
const SOLD_ARCHIVE_PATH = path.join(ROOT, 'data', 'sold-archive.json');
const SOLD_RETENTION_DAYS = 30;
let soldArchive = {};
if (fs.existsSync(SOLD_ARCHIVE_PATH)) {
  try { soldArchive = JSON.parse(fs.readFileSync(SOLD_ARCHIVE_PATH, 'utf8')); } catch {}
}
// Registre permanent des ventes d'Alain (inscriptions dont il est le courtier
// inscripteur). Contrairement à sold-archive, rien n'en sort après 30 jours :
// il alimente le bloc « Mes ventes récentes » des pages villes. Pas de prix
// (le flux ne donne que le prix demandé, pas le prix de vente).
const SALES_LOG_PATH = path.join(ROOT, 'data', 'ventes-alain.json');
let salesLog = [];
if (fs.existsSync(SALES_LOG_PATH)) {
  try { salesLog = JSON.parse(fs.readFileSync(SALES_LOG_PATH, 'utf8')); } catch {}
}
// Overrides manuels sold-archive : utiles quand le flux Centris est en retard
// par rapport à la réalité (RE/MAX a déjà marqué vendu mais Centris pas encore,
// ou Centris a archivé un MLS qui était en fait juste re-listé).
const SOLD_FORCE_ADD = new Set([
  // MLS à forcer "vendu" même s'ils sont encore actifs dans le flux Centris
  '27394044',  // 26 Rue Jeanne-Bonfond, Blainville (vendu sur RE/MAX)
  '22593073'   // 38 Rue Ouimet, Sainte-Thérèse (vendu sur RE/MAX)
]);
const SOLD_FORCE_REMOVE = new Set([
  // MLS à RETIRER du sold-archive (relistings sous nouveau MLS, etc.)
  // (vide pour l'instant — historiquement on avait 11097983 et 21147996,
  // mais ces deux MLS sont en fait les bons actifs)
]);
// MLS à RETIRER du flux actif (utile quand Centris est en retard et garde
// encore une vieille fiche relistée — évite le doublon vieux MLS + nouveau MLS).
const ACTIVE_FORCE_REMOVE = new Set([
  '25953161'  // 56 Rue des Ducats, Blainville — retirée chez RE/MAX (listingnotfound), Centris pas synchronisé
]);

if (HAS_CENTRIS) {
  console.log('Mode A · Reading Centris zip…');
  const membres = read('MEMBRES.TXT');
  ({ properties, stats } = ingestFromCentris(membres));
  // Filtrage des MLS bannis (relistings vieux MLS encore présents dans le zip)
  if (ACTIVE_FORCE_REMOVE.size > 0) {
    const before = properties.length;
    properties = properties.filter(p => !ACTIVE_FORCE_REMOVE.has(p.mls));
    if (before !== properties.length) console.log(`🚫 ${before-properties.length} MLS retiré(s) du flux actif via ACTIVE_FORCE_REMOVE`);
  }

  // Détection sold : compare avec le précédent build avant d'écraser
  const prevPath = path.join(SITE, 'data', 'properties.json');
  const prevProps = fs.existsSync(prevPath)
    ? (() => { try { return JSON.parse(fs.readFileSync(prevPath, 'utf8')); } catch { return []; } })()
    : [];
  const currentMlsSet = new Set(properties.map(p => p.mls));
  // Index par adresse (street+city normalisés) pour détecter les relistings
  const addrKey = p => `${(p.street||'').toLowerCase().trim()}|${(p.city||'').toLowerCase().trim()}`;
  const currentAddrSet = new Set(properties.map(addrKey));
  const today = new Date().toISOString().slice(0, 10);
  // Élague l'archive (>30 jours) + réintègre les MLS qui sont revenus dans le flux
  const nowMs = Date.now();
  const retentionMs = SOLD_RETENTION_DAYS * 86400000;
  for (const mls of Object.keys(soldArchive)) {
    const t = new Date(soldArchive[mls].soldDate).getTime();
    const sameAddrActive = currentAddrSet.has(addrKey(soldArchive[mls].data || {}));
    if (
      isNaN(t)
      || nowMs - t > retentionMs
      || currentMlsSet.has(mls)
      || SOLD_FORCE_REMOVE.has(mls)
      || sameAddrActive  // re-listing détecté : même adresse réapparue sous un autre MLS
    ) delete soldArchive[mls];
  }
  // Ajoute les MLS disparus depuis le dernier build → marqués sold aujourd'hui
  // (sauf si une autre fiche du flux courant a la même adresse = relisting,
  // ou si le MLS est dans ACTIVE_FORCE_REMOVE = retrait, pas vente)
  for (const prev of prevProps) {
    if (
      !currentMlsSet.has(prev.mls)
      && !soldArchive[prev.mls]
      && !currentAddrSet.has(addrKey(prev))
      && !SOLD_FORCE_REMOVE.has(prev.mls)
      && !ACTIVE_FORCE_REMOVE.has(prev.mls)
    ) {
      soldArchive[prev.mls] = { soldDate: today, data: prev };
    }
  }
  // Nettoie aussi les MLS d'ACTIVE_FORCE_REMOVE qui auraient été archivés
  // antérieurement (avant l'override). Évite qu'ils traînent comme "vendus".
  for (const mls of ACTIVE_FORCE_REMOVE) {
    if (soldArchive[mls]) delete soldArchive[mls];
  }
  // Force-add : MLS encore présents dans le flux Centris mais marqués vendus
  // sur RE/MAX (Centris en retard). On les marque vendus ET on les retire du
  // flux actif pour éviter le doublon active/sold.
  for (const mls of SOLD_FORCE_ADD) {
    const idx = properties.findIndex(p => p.mls === mls);
    if (idx >= 0) {
      if (!soldArchive[mls]) soldArchive[mls] = { soldDate: today, data: properties[idx] };
      properties.splice(idx, 1);
    }
  }
  // Manual-active : propriétés actives sur RE/MAX mais en retard dans Centris.
  // Quand Centris rattrape (MLS apparaît dans le flux), l'entrée manuelle est
  // automatiquement ignorée (le MLS du flux a priorité).
  const MANUAL_ACTIVE_PATH = path.join(ROOT, 'data', 'manual-active.json');
  if (fs.existsSync(MANUAL_ACTIVE_PATH)) {
    try {
      const manual = JSON.parse(fs.readFileSync(MANUAL_ACTIVE_PATH, 'utf8'));
      for (const m of manual) {
        if (!currentMlsSet.has(m.mls) && !soldArchive[m.mls]) {
          properties.push(m);
          currentMlsSet.add(m.mls);
        }
      }
    } catch (e) { console.warn('manual-active.json invalid:', e.message); }
  }
  fs.mkdirSync(path.dirname(SOLD_ARCHIVE_PATH), { recursive: true });
  fs.writeFileSync(SOLD_ARCHIVE_PATH, JSON.stringify(soldArchive, null, 2));
  const soldCount = Object.keys(soldArchive).length;
  if (soldCount) console.log(`📦 ${soldCount} propriété(s) vendue(s) en archive (visible ${SOLD_RETENTION_DAYS}j)`);

  // Registre des ventes : ajoute les ventes d'Alain, retire un MLS revenu dans le flux (relisting)
  const activeNow = new Set(properties.map(p => p.mls)); // après SOLD_FORCE_ADD, contrairement à currentMlsSet
  salesLog = salesLog.filter(s => !activeNow.has(s.mls));
  for (const [mls, e] of Object.entries(soldArchive)) {
    const d = e.data || {};
    if (d.isCoBroker || salesLog.some(s => s.mls === mls)) continue;
    salesLog.push({ mls, street: d.street, city: d.city, typeLabel: d.typeLabel, yearBuilt: d.yearBuilt || null, photo: d.photos?.[0]?.url || null, soldDate: e.soldDate });
  }
  fs.writeFileSync(SALES_LOG_PATH, JSON.stringify(salesLog, null, 2) + '\n');

  // Persist for next Vercel build
  fs.mkdirSync(path.join(SITE, 'data'), { recursive: true });
  fs.writeFileSync(path.join(SITE, 'data', 'properties.json'), JSON.stringify(properties, null, 2));
  fs.writeFileSync(path.join(SITE, 'data', 'stats.json'), JSON.stringify(stats, null, 2));
} else {
  const propPath = path.join(SITE, 'data', 'properties.json');
  const statPath = path.join(SITE, 'data', 'stats.json');
  if (!fs.existsSync(propPath)) {
    console.error('❌ Ni _centris/ ni site/data/properties.json — impossible de bâtir le site.');
    process.exit(1);
  }
  console.log('Mode B · Reading cached site/data/*.json (no Centris zip available)');
  properties = JSON.parse(fs.readFileSync(propPath, 'utf8'));
  stats = fs.existsSync(statPath) ? JSON.parse(fs.readFileSync(statPath, 'utf8')) : {};
}

function ingestFromCentris(membres) {
  function detectBroker() {
    const target = { f: norm(TARGET_BROKER.firstName), l: norm(TARGET_BROKER.lastName) };
    const hit = membres.find(r => norm(r[5]) === target.f && norm(r[4]) === target.l);
    if (hit) {
      console.log(`✓ Alain Brunelle détecté → NO_MEMBRE=${hit[0]}`);
      return hit[0];
    }
    console.log(`⚠ Alain Brunelle absent de MEMBRES.TXT → fallback Maxime Beaulac (${FALLBACK_BROKER_NO})`);
    return FALLBACK_BROKER_NO;
  }
  const BROKER_NO = detectBroker();

  // Map de tous les courtiers du flux (pour affichage des inscriptions en collaboration)
  // r[0]=NO_MEMBRE, r[4]=NOM, r[5]=PRENOM, r[8]=tél1, r[10]=tél2, r[11]=email, r[15]=photoURL, r[17]=firme
  const MEMBRES_BY_NO = {};
  for (const r of membres) {
    if (!r[0]) continue;
    MEMBRES_BY_NO[r[0]] = {
      no: r[0],
      firstName: r[5] || '',
      lastName: r[4] || '',
      fullName: `${r[5]||''} ${r[4]||''}`.trim(),
      phone: r[8] || r[10] || '',
      email: r[11] || '',
      website: r[12] || '',
      photo: r[15] || '',
      firm: r[17] || ''
    };
  }

  const inscr = read('INSCRIPTIONS.TXT');
  const photos = read('PHOTOS.TXT');
  const addenda = read('ADDENDA.TXT');
  const remarques = read('REMARQUES.TXT');
  const caracts = read('CARACTERISTIQUES.TXT');
  const pieces = read('PIECES_UNITES.TXT');
  const liens = read('LIENS_ADDITIONNELS.TXT');

  const photosByMls = {};
  for (const p of photos) { const m=p[0]; if(!m) continue; (photosByMls[m] ??= []).push({seq:+p[1], type:p[3], url:p[6]}); }
  for (const k of Object.keys(photosByMls)) photosByMls[k].sort((a,b)=>a.seq-b.seq);

  function groupText(rows) {
    const o={}; for(const r of rows){const m=r[0],l=r[2],t=r[6]||''; if(!m)continue; const k=m+'|'+l;(o[k]??=[]).push({s:+r[1],n:+r[3],t});}
    for(const k of Object.keys(o)){o[k].sort((a,b)=>(a.s-b.s)||(a.n-b.n)); o[k]=o[k].map(x=>x.t).join(' ').replace(/\s+/g,' ').trim();}
    return o;
  }
  const addMap = groupText(addenda);
  const remMap = groupText(remarques);
  const caractsByMls = {};
  for (const c of caracts) { const m=c[0]; if(!m) continue; (caractsByMls[m] ??= []).push({code:c[1], value:c[2]}); }
  // PIECES_UNITES : 0=MLS, 1=NoUnité, 2=Seq, 3=CodePièce, 6=Niveau, 9=Dimensions, 11=Revêtement
  const piecesByMls = {};
  for (const p of pieces) {
    const m = p[0]; if (!m) continue;
    (piecesByMls[m] ??= []).push({
      seq: +p[2] || 0,
      code: p[3] || '',
      level: p[6] || '',
      dim: p[9] || '',
      rev: p[11] || ''
    });
  }
  // Trier par séquence
  for (const k of Object.keys(piecesByMls)) piecesByMls[k].sort((a,b) => a.seq - b.seq);
  const linksByMls = {};
  for (const l of liens) { const m=l[0]; if(!m) continue; (linksByMls[m] ??= []).push({type:l[2], url:l[3]}); }

  const myListings = inscr.filter(r => r[2]===BROKER_NO || r[4]===BROKER_NO);
  const properties = myListings.map(r => {
    const mls = r[0], price = parseFloat(r[6])||0;
    // r[25] = NO_CIVIQUE (vérifié contre ADDENDA), r[26] = parfois suffixe ou unité
    // r[27] = NOM_RUE, r[28] = unité/apt secondaire
    const civic = (r[25]||'').trim();
    const civicSuffix = (r[26]||'').trim();
    const streetName = (r[27]||'').trim();
    const unit = (r[28]||'').trim();
    // Si streetName contient déjà le civic au début (ex: "17A Rue Labonté"), on l'utilise tel quel
    const streetStartsWithCivic = civic && new RegExp('^' + civic + '\\b').test(streetName);
    // Si aucun civic ET le type sera "Terrain" → préfixer "Lot —" pour clarifier que ce n'est pas un oubli
    const inferredType = inferTypeFromDesc(addMap[mls+'|F'] || '');
    const noCivic = !civic;
    const lotPrefix = noCivic && inferredType === 'Terrain' ? 'Lot — ' : '';
    const street = streetStartsWithCivic
      ? streetName + (unit ? `, app. ${unit}` : '')
      : lotPrefix + [civic + civicSuffix, streetName].filter(Boolean).join(' ') + (unit ? `, app. ${unit}` : '');
    // Type de propriété — inféré de la description (r[25] n'est PAS un type code)
    const typeCode = '';
    const cp = r[29] || '';
    const mamotCode = (r[22] || '').trim();
    const city = cityFromCentris(mamotCode, cp, mls);
    const yearBuilt = r[59] && /^\d{4}$/.test(r[59]) ? r[59] : (r[68] && /^\d{4}$/.test(r[68]) ? r[68] : '');
    const areaTerrain = r[75] ? `${r[75]} ${r[76]||''}`.trim() : '';
    const lat = parseFloat(r[144])||null, lon = parseFloat(r[145])||null;
    const desc = addMap[mls+'|F'] || '';
    const rem = remMap[mls+'|F'] || '';
    const ph = photosByMls[mls] || [];
    return {
      mls,
      price,
      typeCode, typeLabel: inferTypeFromDesc(desc),
      street,
      city,
      postalCode: cp,
      yearBuilt,
      areaTerrain,
      lat, lon,
      descFr: desc, remFr: rem,
      photos: ph,
      features: caractsByMls[mls] || [],
      rooms: piecesByMls[mls] || [],
      links: linksByMls[mls] || [],
      isCoBroker: r[2] !== BROKER_NO,
      primaryBrokerNo: r[2] || '',  // NO_MEMBRE de l'inscripteur principal (peut être un autre courtier)
      primaryBroker: MEMBRES_BY_NO[r[2]] || null,  // Coordonnées complètes si dispo
      slug: `${mls}-${slug(street)}-${slug(city)}`
    };
  }).filter(p => p.price > 0 && p.photos.length >= 3);

  // Overrides manuels — corrections quand le flux Centris a une mauvaise ville
  // ou que inferTypeFromDesc se trompe sur le type. Indexé par MLS.
  const PROPERTY_OVERRIDES = {
    '21147996': { city: 'Boisbriand', typeLabel: 'Maison de ville' },
    '21784930': { typeLabel: 'Maison unifamiliale' }
  };
  for (const p of properties) {
    const o = PROPERTY_OVERRIDES[p.mls];
    if (!o) continue;
    if (o.city) p.city = o.city;
    if (o.typeLabel) p.typeLabel = o.typeLabel;
    p.slug = `${p.mls}-${slug(p.street)}-${slug(p.city)}`;
  }

  console.log(`Loaded ${properties.length} active properties`);

  const stats = {
    total: properties.length,
    avgPrice: Math.round(properties.reduce((s,p)=>s+p.price,0) / Math.max(1,properties.length)),
    totalValue: properties.reduce((s,p)=>s+p.price,0),
    byCity: properties.reduce((a,p)=>{a[p.city]=(a[p.city]||0)+1;return a;},{}),
    byType: properties.reduce((a,p)=>{a[p.typeLabel]=(a[p.typeLabel]||0)+1;return a;},{}),
    priceRanges: (() => {
      const ranges = {'<300k':0,'300-500k':0,'500-800k':0,'800k-1.5M':0,'>1.5M':0};
      for (const p of properties) {
        if (p.price<300000) ranges['<300k']++;
        else if (p.price<500000) ranges['300-500k']++;
        else if (p.price<800000) ranges['500-800k']++;
        else if (p.price<1500000) ranges['800k-1.5M']++;
        else ranges['>1.5M']++;
      }
      return ranges;
    })()
  };

  return { properties, stats };
}

// --- Shared template ---
const NAV = [
  { label: 'Propriétés', href: '/nos-proprietes/' },
  { label: 'Villes', href: '/courtier-immobilier/blainville/', children: [
    ['Blainville','/courtier-immobilier/blainville/'],
    ['Sainte-Thérèse','/courtier-immobilier/sainte-therese/'],
    ['Rosemère','/courtier-immobilier/rosemere/'],
    ['Lorraine','/courtier-immobilier/lorraine/']
  ]},
  { label: 'Vendre', href: '/vendre/evaluation-gratuite/', children: [
    ['Évaluation gratuite','/vendre/evaluation-gratuite/'],
    ['Étapes pour vendre','/vendre/etapes-pour-vendre/'],
    ['Préparer sa maison','/vendre/preparer-sa-maison/'],
    ['Vendre sans stress','/vendre/vendre-sans-stress/']
  ]},
  { label: 'Acheter', href: '/acheter/premier-acheteur/', children: [
    ['Premier acheteur','/acheter/premier-acheteur/'],
    ['Étapes pour acheter','/acheter/etapes-pour-acheter/'],
    ['Financement hypothécaire','/acheter/financement-hypothecaire/'],
    ['Inspection','/acheter/inspection/'],
    ['Calculatrices','/acheter/calculatrices/']
  ]},
  { label: 'Ressources', href: '/blog/', children: [
    ['Blog','/blog/'],
    ['Marché immobilier','/marche-immobilier/'],
    ['À propos','/a-propos/'],
    ['Témoignages','/temoignages/']
  ]},
  { label: 'Me joindre', href: '/rendez-vous/' }
];

function layout({ title, description, canonical, body, extraHead='', bodyClass='', jsonld='' }) {
  // Barre d'appel mobile sur toutes les pages. Les pages qui ont leur propre barre la gardent;
  // si la page contient un formulaire #evaluation, le bouton y mène, sinon il mène à la page d'évaluation.
  if (!/class="call-bar"/.test(body)) {
    body += `
<nav class="call-bar" aria-label="Joindre Alain">${obscuredPhone({ cls: 'cb-call', display: 'Appeler Alain', label: 'Appeler Alain' })}<a class="cb-eval" href="${/id="evaluation"/.test(body) ? '#evaluation' : '/vendre/evaluation-gratuite/'}">Évaluation gratuite</a></nav>`;
  }
  if (!/\bhas-call-bar\b/.test(bodyClass)) bodyClass = `${bodyClass} has-call-bar`.trim();
  return `<!DOCTYPE html>
<html lang="fr-CA">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<!-- Google tag (gtag.js) + Consent Mode v2 (Loi 25 — défaut refusé) -->
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});
try{const c=JSON.parse(localStorage.getItem('cb_consent_v1')||'null');if(c&&c.timestamp){gtag('consent','update',{analytics_storage:c.analytics?'granted':'denied',ad_storage:c.marketing?'granted':'denied',ad_user_data:c.marketing?'granted':'denied',ad_personalization:c.marketing?'granted':'denied'});}}catch(e){}
gtag('js',new Date());gtag('config','G-F5DLZC93S3',{anonymize_ip:true});gtag('config','AW-18408093710');
// Source du visiteur (gardée pour la session) : jointe aux formulaires Formspree pour qu'Alain voie d'où vient chaque demande
(function(){try{var p=new URLSearchParams(location.search),s=sessionStorage,g=p.get('gclid')||p.get('gbraid')||p.get('wbraid'),u=p.get('utm_source'),r=document.referrer,h='';try{h=r?new URL(r).hostname:'';}catch(e){}if(g){s.setItem('ab_gclid',g);s.setItem('ab_src','Google Ads'+(p.get('utm_campaign')?' / '+p.get('utm_campaign'):''));}else if(!s.getItem('ab_src')){s.setItem('ab_src',u?u+(p.get('utm_campaign')?' / '+p.get('utm_campaign'):''):(h&&h!==location.hostname?(/google\\./.test(h)?'Google (recherche organique)':h):'Direct'));}if(!s.getItem('ab_land'))s.setItem('ab_land',location.pathname);}catch(e){}})();
window.abAttr=function(fd){try{var s=sessionStorage;fd.append('Source',s.getItem('ab_src')||'Direct');fd.append('Page d’arrivée',s.getItem('ab_land')||'');var g=s.getItem('ab_gclid');if(g)fd.append('gclid',g);}catch(e){}return fd;};
window.abPixel=function(){var id='${META_PIXEL_ID}';if(!id||window.fbq)return;!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',id);fbq('track','PageView');};
try{var cm=JSON.parse(localStorage.getItem('cb_consent_v1')||'null');if(cm&&cm.marketing)abPixel();}catch(e){}
window.abLead=function(name){if(window.fbq)fbq('track','Lead',{content_name:name});try{if(window.posthog)posthog.capture('lead',{form_name:name});}catch(e){}if(typeof gtag!=='function')return;gtag('event','generate_lead',{form_name:name});gtag('event','conversion',{send_to:'AW-18408093710/vxBwCJ-XsKMdEI7w1MlE'});};
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="tel:"]');if(a&&window.fbq)fbq('track','Contact');if(a&&window.posthog)posthog.capture('phone_click',{link_url:a.getAttribute('href')});if(a&&typeof gtag==='function'){gtag('event','phone_click',{link_url:a.getAttribute('href'),link_location:a.closest('.hx')?'accueil-hero':location.pathname});gtag('event','conversion',{send_to:'AW-18408093710/2mGtCKmesKMdEI7w1MlE'});}},true);
</script>
<!-- PostHog (Loi 25 : mémoire seulement + aucun enregistrement de session tant que « analytique » n'est pas accepté) -->
<script>
!function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}p||((p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",p.onerror=function(){p=null},(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r));var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="rh ah uh hh ph init Uh Wh Nh qh Jh Ku Hh Zh Fh sd rd od ad ld ud capture getExtension Vh pr Bh zh calculateEventProperties dd register register_once register_for_session unregister unregister_for_session md Lh fd getFeatureFlag getFeatureFlagPayload getFeatureFlagResult getAllFeatureFlags isFeatureEnabled reloadFeatureFlags updateFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSurveysLoaded onSessionId getSurveys getActiveMatchingSurveys onActiveMatchingSurveysChanged renderSurvey displaySurvey cancelPendingSurvey canRenderSurvey canRenderSurveyAsync yd identify setPersonProperties unsetPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset bd shutdown setIdentity clearIdentity get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException addExceptionStep captureLog startExceptionAutocapture stopExceptionAutocapture loadToolbar get_property getSessionProperty pd Xh createPersonProfile setInternalOrTestUser gd bh mh opt_in_capturing opt_out_capturing yh has_opted_in_capturing has_opted_out_capturing get_explicit_consent_status is_capturing clear_opt_in_out_capturing Kh debug Yu Fs getPageViewId captureTraceFeedback captureTraceMetric Ah".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
(function(){var ok=false;try{var c=JSON.parse(localStorage.getItem('cb_consent_v1')||'null');ok=!!(c&&c.analytics);}catch(e){}
posthog.init('phc_pzmZG6WuQSdAFPVc6vuCwCtSX5DH7LEtcuSqVBNeWi7z',{api_host:'https://us.i.posthog.com',defaults:'2026-05-30',person_profiles:'identified_only',persistence:ok?'localStorage+cookie':'memory',disable_session_recording:!ok});})();
window.abPostHogConsent=function(on){try{if(!window.posthog)return;posthog.set_config({persistence:on?'localStorage+cookie':'memory'});if(on)posthog.startSessionRecording();else posthog.stopSessionRecording();}catch(e){}};
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-F5DLZC93S3"></script>
<title>${title}</title>
<meta name="description" content="${description}">
${canonical ? `<link rel="canonical" href="${canonical}">` : ''}
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">
<link rel="icon" href="/brand_assets/favicon.svg" type="image/svg+xml">
<link rel="icon" type="image/png" sizes="32x32" href="/brand_assets/favicon-32.png">
<link rel="apple-touch-icon" href="/brand_assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css?v=${ASSET_V.css}">
${extraHead}
${jsonld ? `<script type="application/ld+json">${jsonld}</script>` : ''}
</head>
<body class="${bodyClass}">
<!-- Bandeau cookies — conformité Loi 25 (Québec) -->
<div id="cb-root" hidden>
  <div class="cb-banner" role="dialog" aria-modal="false" aria-labelledby="cb-title" aria-describedby="cb-desc">
    <div class="cb-banner-inner">
      <div class="cb-text">
        <div>
          <h2 id="cb-title" data-cb-i18n="title">Votre vie privée nous importe</h2>
          <p id="cb-desc" data-cb-i18n="desc">Nous utilisons des témoins (« cookies ») pour faire fonctionner le site et, avec votre accord, pour mesurer son audience. Conforme à la <a href="/politique-confidentialite/" data-cb-i18n-link="privacy">Loi 25</a>.</p>
        </div>
      </div>
      <div class="cb-actions">
        <button type="button" class="cb-btn cb-btn-ghost" data-cb="refuse" data-cb-i18n="refuse">Tout refuser</button>
        <button type="button" class="cb-btn cb-btn-ghost" data-cb="customize" data-cb-i18n="customize">Personnaliser</button>
        <button type="button" class="cb-btn cb-btn-primary" data-cb="accept" data-cb-i18n="accept">Tout accepter</button>
      </div>
    </div>
  </div>
  <div class="cb-modal" hidden role="dialog" aria-modal="true" aria-labelledby="cb-modal-title">
    <div class="cb-modal-overlay" data-cb="close"></div>
    <div class="cb-modal-card">
      <header class="cb-modal-head">
        <h2 id="cb-modal-title" data-cb-i18n="prefs">Préférences de témoins</h2>
        <button type="button" class="cb-modal-close" data-cb="close" aria-label="Fermer">×</button>
      </header>
      <div class="cb-modal-body">
        <p class="cb-modal-intro" data-cb-i18n="intro">Vous pouvez choisir, par catégorie, les témoins que vous autorisez. Les témoins essentiels sont requis pour que le site fonctionne et ne peuvent être désactivés.</p>
        <div class="cb-cat">
          <div class="cb-cat-head">
            <div><strong data-cb-i18n="essTitle">Essentiels</strong><span class="cb-cat-tag" data-cb-i18n="essTag">Toujours actifs</span></div>
            <label class="cb-switch cb-switch--locked"><input type="checkbox" checked disabled><span></span></label>
          </div>
          <p data-cb-i18n="essDesc">Mémorisent votre choix de témoins, sécurisent les formulaires et permettent la navigation. Sans eux, le site ne peut fonctionner.</p>
        </div>
        <div class="cb-cat">
          <div class="cb-cat-head">
            <div><strong data-cb-i18n="anaTitle">Mesure d'audience</strong><span class="cb-cat-tag" data-cb-i18n="optTag">Optionnel</span></div>
            <label class="cb-switch"><input type="checkbox" data-cb-cat="analytics"><span></span></label>
          </div>
          <p data-cb-i18n="anaDesc">Google Analytics (anonymisé). Nous aide à comprendre quelles pages sont utiles pour améliorer le site. Aucune donnée publicitaire.</p>
        </div>
        <div class="cb-cat">
          <div class="cb-cat-head">
            <div><strong data-cb-i18n="mktTitle">Marketing</strong><span class="cb-cat-tag" data-cb-i18n="optTag">Optionnel</span></div>
            <label class="cb-switch"><input type="checkbox" data-cb-cat="marketing"><span></span></label>
          </div>
          <p data-cb-i18n="mktDesc">Pixel Meta et remarketing Google : mesurent l'efficacité de nos publicités. Activés seulement avec votre accord.</p>
        </div>
      </div>
      <footer class="cb-modal-foot">
        <button type="button" class="cb-btn cb-btn-ghost" data-cb="refuse" data-cb-i18n="refuse">Tout refuser</button>
        <button type="button" class="cb-btn cb-btn-ghost" data-cb="save" data-cb-i18n="saveBtn">Enregistrer mes choix</button>
        <button type="button" class="cb-btn cb-btn-primary" data-cb="accept" data-cb-i18n="accept">Tout accepter</button>
      </footer>
    </div>
  </div>
</div>
<script>
(function(){
  const KEY='cb_consent_v1', VER=1;
  const root=document.getElementById('cb-root');
  if(!root) return;
  const banner=root.querySelector('.cb-banner');
  const modal=root.querySelector('.cb-modal');
  // i18n EN — applied if <html lang> starts with "en"
  const isEN=(document.documentElement.lang||'').toLowerCase().startsWith('en');
  if(isEN){
    const T={
      title:'Your privacy matters',
      desc:"We use cookies to run the site and, with your consent, to measure its audience. Compliant with Quebec's <a href='/en/politique-confidentialite/'>Law 25</a>.",
      refuse:'Reject all', customize:'Customize', accept:'Accept all',
      prefs:'Cookie preferences',
      intro:'You can choose which cookies you allow by category. Essential cookies are required for the site to function and cannot be disabled.',
      essTitle:'Essential', essTag:'Always active',
      essDesc:'Remember your cookie choices, secure forms and enable navigation. Without them, the site cannot work.',
      anaTitle:'Audience measurement', optTag:'Optional',
      anaDesc:'Google Analytics (anonymized). Helps us understand which pages are useful so we can improve the site. No advertising data.',
      mktTitle:'Marketing',
      mktDesc:'Meta pixel and Google remarketing: measure how well our ads work. Enabled only with your consent.',
      saveBtn:'Save my choices'
    };
    root.querySelectorAll('[data-cb-i18n]').forEach(el=>{
      const k=el.dataset.cbI18n;if(T[k]){el.innerHTML=T[k];}
    });
  }
  function safeGet(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){return null;}}
  function safeSet(c){try{localStorage.setItem(KEY,JSON.stringify(c));return true;}catch(e){return false;}}
  function applyConsent(c){
    try{if(c.marketing&&window.abPixel)abPixel();}catch(e){}
    try{if(window.abPostHogConsent)abPostHogConsent(!!c.analytics);}catch(e){}
    try{
      if(typeof gtag==='function'){
        gtag('consent','update',{
          analytics_storage:c.analytics?'granted':'denied',
          ad_storage:c.marketing?'granted':'denied',
          ad_user_data:c.marketing?'granted':'denied',
          ad_personalization:c.marketing?'granted':'denied'
        });
      }
    }catch(e){}
  }
  function commit(analytics,marketing){
    const c={version:VER,timestamp:new Date().toISOString(),analytics:!!analytics,marketing:!!marketing};
    safeSet(c);
    applyConsent(c);
    hideAll();
  }
  function showBanner(){root.style.display='block';root.hidden=false;banner.style.display='flex';requestAnimationFrame(()=>banner.classList.add('cb-banner--in'));}
  function hideAll(){
    banner.classList.remove('cb-banner--in');
    modal.classList.remove('cb-modal--in');
    document.body.style.overflow='';
    // Force-hide instantané (pas de dépendance sur la transition CSS)
    banner.style.display='none';
    modal.style.display='none';
    modal.hidden=true;
    root.hidden=true;
    root.style.display='none';
  }
  function openModal(){
    root.style.display='block';root.hidden=false;modal.style.display='grid';modal.hidden=false;
    const c=safeGet()||{analytics:false,marketing:false};
    const a=modal.querySelector('[data-cb-cat=analytics]');
    const m=modal.querySelector('[data-cb-cat=marketing]');
    if(a)a.checked=!!c.analytics;
    if(m)m.checked=!!c.marketing;
    requestAnimationFrame(()=>modal.classList.add('cb-modal--in'));
    document.body.style.overflow='hidden';
  }
  function closeModal(){
    modal.classList.remove('cb-modal--in');
    document.body.style.overflow='';
    modal.style.display='none';
    modal.hidden=true;
    if(!banner.classList.contains('cb-banner--in')){root.hidden=true;root.style.display='none';}
  }
  // Handlers directs sur chaque [data-cb] — pas de délégation (évite les problèmes de pointer-events)
  root.querySelectorAll('[data-cb]').forEach(function(el){
    el.addEventListener('click',function(e){
      e.preventDefault();
      e.stopPropagation();
      const a=el.getAttribute('data-cb');
      if(a==='accept')commit(true,true);
      else if(a==='refuse')commit(false,false);
      else if(a==='customize')openModal();
      else if(a==='close')closeModal();
      else if(a==='save'){
        const an=modal.querySelector('[data-cb-cat=analytics]');
        const mk=modal.querySelector('[data-cb-cat=marketing]');
        commit(an&&an.checked,mk&&mk.checked);
      }
    });
  });
  window.openCookiePreferences=openModal;
  const c=safeGet();
  if(!c||c.version!==VER){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(showBanner,400));
    else setTimeout(showBanner,400);
  }
})();
</script>
<script>
// Révélation des téléphones obscurcis — masqués en HTML statique (base64),
// décodés et rendus cliquables par JS pour limiter le scraping
(function(){
  function reveal(){
    document.querySelectorAll('a.ph-obs[data-ph-h]').forEach(function(el){
      try{
        var h=atob(el.getAttribute('data-ph-h'));
        var t=atob(el.getAttribute('data-ph-t'));
        el.setAttribute('href',h);
        var span=el.querySelector('.ph-obs-txt');
        if(span)span.textContent=t;
        el.removeAttribute('data-ph-h');
        el.removeAttribute('data-ph-t');
        el.removeAttribute('rel');
      }catch(e){}
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',reveal);
  else reveal();
})();
</script>
<header class="nav">
  <a class="brand" href="/" aria-label="Alain Brunelle · RE/MAX CRYSTAL">
    <img class="brand-logo" src="/brand_assets/logo.png" alt="Alain Brunelle" height="64">
    <img class="brand-remax" src="/brand_assets/digital_ballon.png" alt="RE/MAX" height="56">
  </a>
  <nav class="nav-links">
    ${NAV.map(n => n.children ? `<div class="nav-item has-sub"><a href="${n.href}">${n.label}</a><div class="sub">${n.children.map(c=>`<a href="${c[1]}">${c[0]}</a>`).join('')}</div></div>` : `<a class="nav-item" href="${n.href}">${n.label}</a>`).join('')}
    <div class="nav-m-extra"><a class="nav-m-eval" href="/vendre/evaluation-gratuite/">Évaluation gratuite</a><a class="nav-m-write" href="/rendez-vous/">Écrivez-moi</a><a class="nav-m-lang" data-lang-mirror href="/en/">English</a></div>
  </nav>
  <a class="nav-lang" id="langSwitch" href="/en/" aria-label="Switch language" style="display:inline-flex;align-items:center;justify-content:center;font-weight:600;font-size:.78rem;letter-spacing:.05em;color:var(--ink);text-decoration:none;padding:.32rem .6rem;border:1px solid rgba(11,22,40,.2);border-radius:999px;margin-right:.55rem;line-height:1">EN</a>
  <a class="nav-eval" href="/vendre/evaluation-gratuite/"><span class="ne-long">Évaluation gratuite</span><span class="ne-short">Évaluation</span></a>
  <a class="nav-cta" href="/rendez-vous/">Écrivez-moi</a>
  <button class="nav-burger" aria-label="Menu" onclick="document.body.classList.toggle('nav-open')">☰</button>
</header>
<div class="agency-bar" role="complementary" aria-label="Coordonnées de l'agence">
  <div class="agency-bar-inner">
    <img class="agency-bar-logo" src="/brand_assets/ucarecdn.avif" alt="RE/MAX CRYSTAL" height="28">
    <span class="agency-bar-sep" aria-hidden="true">·</span>
    <span class="agency-bar-meta">Agence immobilière</span>
    <span class="agency-bar-sep" aria-hidden="true">·</span>
    <span class="agency-bar-meta agency-bar-addr">228 boul. du Curé-Labelle, Sainte-Thérèse, QC&nbsp;J7E&nbsp;2X7</span>
    <span class="agency-bar-sep" aria-hidden="true">·</span>
    ${obscuredPhone({cls:'agency-bar-tel'})}
  </div>
</div>
<main>
${body}
</main>
<footer class="footer">
  <div class="container">
    <div class="f-grid">
      <div class="f-brand">
        <img src="/brand_assets/logoblanc.png" alt="Alain Brunelle" height="56">
        <img class="f-remax-crystal" src="/brand_assets/ucarecdn.avif" alt="RE/MAX CRYSTAL" height="52">
      </div>
      <div class="f-col">
        <div class="f-eyebrow">📍 Sainte-Thérèse</div>
        <address class="f-address">
          228 boul. du Curé-Labelle<br>
          Sainte-Thérèse, Québec J7E 2X7<br>
          <span class="f-line">Cell. : ${obscuredPhone()}</span>
          <span class="f-line">Courriel : <a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a></span>
        </address>
      </div>
      <div class="f-col">
        <h4>Territoires</h4>
        <ul>
          <li><a href="/courtier-immobilier/sainte-therese/">Sainte-Thérèse</a></li>
          <li><a href="/courtier-immobilier/blainville/">Blainville</a></li>
          <li><a href="/courtier-immobilier/rosemere/">Rosemère</a></li>
          <li><a href="/courtier-immobilier/lorraine/">Lorraine</a></li>
        </ul>
      </div>
      <div class="f-col">
        <div class="f-eyebrow">🔗 Restons en contact</div>
        <div class="f-social">
          <a href="https://www.facebook.com/AlainBrunelleCourtier/" target="_blank" rel="noopener" aria-label="Facebook" class="f-social-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z"/></svg>
          </a>
        </div>
        <h4 style="margin-top:1.8rem">Services</h4>
        <ul>
          <li><a href="/vendre/evaluation-gratuite/">Évaluation gratuite</a></li>
          <li><a href="/acheter/calculatrices/">Calculatrices</a></li>
          <li><a href="/rendez-vous/">Prendre rendez-vous avec moi</a></li>
        </ul>
      </div>
    </div>

    <div class="f-bottom">
      <div class="f-bottom-legal">
        © ${new Date().getFullYear()} RE/MAX CRYSTAL — Franchisé indépendant et autonome de <a href="https://www.remax-quebec.com" target="_blank" rel="noopener">RE/MAX Québec</a> — Tous droits réservés
        <span class="f-divider">·</span> <a href="/politique-confidentialite/">Politique de confidentialité</a>
        <span class="f-divider">·</span> <a href="/conditions-utilisation/">Conditions d'utilisation</a>
        <span class="f-divider">·</span> <a href="#" onclick="event.preventDefault();window.openCookiePreferences&&window.openCookiePreferences();">Préférences cookies</a>
      </div>
      <div class="f-bottom-credit">
        Site web par <a href="https://vpourdesign.com" target="_blank" rel="noopener"><strong>vpourdesign</strong></a>
      </div>
    </div>
  </div>
</footer>
<script>(function(){var s=document.getElementById('langSwitch');if(!s)return;var p=location.pathname;var isEn=p==='/en'||p.indexOf('/en/')===0;if(isEn){var fr=p.replace(/^\\/en/,'');if(!fr)fr='/';s.setAttribute('href',fr);s.textContent='FR';s.setAttribute('lang','fr');s.setAttribute('aria-label','Passer en français');}else{s.setAttribute('href','/en'+(p==='/'?'/':p));s.textContent='EN';s.setAttribute('lang','en');s.setAttribute('aria-label','Switch to English');}})();</script>
<script>(function(){var s=document.getElementById('langSwitch');if(!s)return;document.querySelectorAll('[data-lang-mirror]').forEach(function(m){m.setAttribute('href',s.getAttribute('href'));m.textContent=s.textContent.trim()==='FR'?'Français':'English';});})();</script>
<script src="/assets/site.js?v=${ASSET_V.js}" defer></script>
</body>
</html>`;
}

// --- CSS (inline in one file) ---
const CSS = `
:root{
  --bg:#ffffff;
  --ink:#0b1628;
  --ink-2:#2a3a54;
  --muted:#6a7891;
  --line:#e6ebf2;
  --surface:#f4f7fc;
  --blue:#003DA5;
  --blue-2:#002A75;
  --blue-soft:#e6ecf7;
  --blue-hi:oklch(55% 0.16 260);
  --accent:oklch(62% 0.17 255);
  --radius:clamp(14px,2vw,28px);
  --radius-lg:clamp(22px,3vw,40px);
  --pad:clamp(1rem,3vw,2rem);
  --gap:clamp(1rem,2vw,1.6rem);
  --container:min(1280px,92vw);
  --shadow-xs:
    0 1px 2px oklch(30% 0.1 260 / 0.04),
    0 2px 4px oklch(25% 0.1 260 / 0.04);
  --shadow-sm:
    0 1px 2px oklch(30% 0.1 260 / 0.05),
    0 4px 10px oklch(25% 0.1 260 / 0.06),
    0 12px 24px oklch(20% 0.1 260 / 0.04);
  --shadow:
    0 1px 2px oklch(30% 0.12 260 / 0.06),
    0 6px 18px oklch(25% 0.12 260 / 0.08),
    0 24px 60px oklch(20% 0.12 260 / 0.08),
    0 48px 100px oklch(18% 0.1 260 / 0.05);
  --shadow-lg:
    0 2px 4px oklch(30% 0.12 260 / 0.08),
    0 12px 28px oklch(25% 0.12 260 / 0.1),
    0 40px 80px oklch(22% 0.12 260 / 0.12),
    0 80px 120px oklch(18% 0.1 260 / 0.06);
  --shadow-inset-blue:inset 0 1px 0 rgba(255,255,255,.06), inset 0 -1px 0 rgba(0,0,0,.15);
  --ease:cubic-bezier(0.16, 1, 0.3, 1);
  --ease-spring:cubic-bezier(0.34, 1.56, 0.64, 1);
  --grain:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.06 0 0 0 0 0.16 0 0 0 0 0.33 0 0 0 0.12 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--bg);color:var(--ink);font-family:'Jost',system-ui,sans-serif;font-weight:400;line-height:1.55;-webkit-font-smoothing:antialiased}

/* Section tones (full-width bands — tri-tone rhythm) */
.section-light{background:var(--surface)}
/* Bandes de l'accueil : teintes mélangées au blanc */
.section-contact{background:#e7e8ea;scroll-margin-top:110px} /* gris 10 % : encre --ink #0b1628 */
.section-props{background:#bfcadd} /* bleu foncé 25 % : --blue-2 #002A75 */
.section-props .sec-head .eye{color:var(--ink-2);font-weight:600}
/* Formulaire de contact standard (/rendez-vous/ + accueil) */
.contact-wrap{display:grid;grid-template-columns:1fr 1.2fr;gap:clamp(1.5rem,4vw,3.5rem);align-items:start;background:#fff;border-radius:var(--radius-lg);padding:clamp(1.8rem,4vw,3rem);border:1px solid #d5ddea;box-shadow:0 1px 2px rgba(11,22,40,.05),0 18px 40px -22px rgba(11,22,40,.28)}
@media(max-width:860px){.contact-wrap{grid-template-columns:1fr}}
.contact-form{display:grid;gap:1rem}
.contact-form label{display:grid;gap:.5rem;font-size:.92rem;font-weight:600;color:var(--ink);letter-spacing:.01em}
.contact-form input,.contact-form textarea{font-family:inherit;font-size:1rem;padding:.9rem 1rem;border:1.5px solid #b8c3d5;border-radius:14px;background:#fff;color:var(--ink);transition:border-color .25s var(--ease),box-shadow .25s var(--ease);font-weight:400}
.contact-form input:hover,.contact-form textarea:hover{border-color:#8e9cb4}
.contact-form input:focus,.contact-form textarea:focus{outline:0;border-color:var(--blue);box-shadow:0 0 0 3px rgba(0,61,165,.16)}
.contact-form textarea{resize:vertical;min-height:140px;font-family:inherit}
.f-fields{display:grid;gap:1.15rem}
.f-fields[hidden]{display:none}
.f-row{display:grid;grid-template-columns:1fr 1fr;gap:1.15rem}
@media(max-width:520px){.f-row{grid-template-columns:1fr}}
.f-submit{justify-self:start;margin-top:.3rem;background:var(--ink);color:#fff;padding:1.1rem 1.4rem;border:0;border-radius:999px;font-family:inherit;font-size:1rem;font-weight:600;cursor:pointer;transition:transform .3s var(--ease),background .3s var(--ease)}
.f-submit:hover{background:var(--blue);transform:translateY(-2px)}
.f-submit:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.f-submit:disabled{opacity:.7;cursor:wait;transform:none}
.f-note{font-size:.8rem;color:#4a5870;margin:0;line-height:1.55}
.f-note a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.f-ok{text-align:center;padding:2rem 1rem}
.f-ok-icon{width:64px;height:64px;border-radius:999px;background:var(--blue-soft);color:var(--blue);display:grid;place-items:center;font-size:1.8rem;margin:0 auto 1.2rem}
.f-ok h3{font-size:1.4rem;margin-bottom:.6rem}
.f-ok p{color:var(--ink-2)}
.section-dark{background:linear-gradient(180deg,var(--ink) 0%,#0d1a30 100%);color:#fff;position:relative;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.section-dark::before{content:"";position:absolute;inset:0;background:radial-gradient(700px 340px at 82% 10%,oklch(45% 0.14 258 / .42),transparent 60%),radial-gradient(600px 300px at 10% 90%,oklch(40% 0.12 260 / .28),transparent 65%),var(--grain);background-blend-mode:normal,normal,soft-light;opacity:.95;pointer-events:none}
.section-dark::after{content:"";position:absolute;left:0;right:0;top:0;height:1px;background:linear-gradient(90deg,transparent 0%,rgba(255,255,255,.12) 50%,transparent 100%);pointer-events:none}
.section-dark h1,.section-dark h2,.section-dark h3,.section-dark h4{color:#fff}
.section-dark .eye,.section-dark .sec-head .eye{color:rgba(255,255,255,.6) !important}
.section-dark p{color:rgba(255,255,255,.8)}
.section-dark .more{color:#fff;border-bottom-color:rgba(255,255,255,.5)}
.section-dark .more:hover{color:#fff;border-bottom-color:#fff}
.section-blue{background:linear-gradient(180deg,var(--blue) 0%,oklch(22% 0.14 258) 100%);color:#fff;position:relative;overflow:hidden;border-radius:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),inset 0 -1px 0 rgba(0,0,0,.2)}
.section-blue::before{content:"";position:absolute;inset:0;background:radial-gradient(800px 380px at 85% 0%,rgba(255,255,255,.14),transparent 60%),radial-gradient(500px 260px at 0% 100%,rgba(255,255,255,.05),transparent 60%),var(--grain);background-blend-mode:normal,normal,soft-light;opacity:.9;pointer-events:none}
.section-blue::after{content:"";position:absolute;left:10%;right:10%;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.25),transparent);pointer-events:none}
.section-blue h1,.section-blue h2,.section-blue h3,.section-blue h4{color:#fff}
.section-blue .eye{color:rgba(255,255,255,.6) !important}
.section-blue .more{color:#fff;border-bottom-color:rgba(255,255,255,.5)}
.section-dark .stat,.section-blue .stat{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12)}
.section-dark>*,.section-blue>*,.section-light>*{position:relative;z-index:1}
img{max-width:100%;display:block}
a{color:inherit;text-decoration:none;transition:color .3s var(--ease)}
a:hover{color:var(--blue-2)}
h1,h2,h3,h4{font-family:'Jost',sans-serif;font-weight:500;letter-spacing:-0.025em;line-height:1.08;color:var(--ink);margin:0}
h1{font-size:clamp(2.2rem,5vw,4.5rem);font-weight:400}
h2{font-size:clamp(1.7rem,3.5vw,2.8rem);font-weight:400}
h3{font-size:clamp(1.2rem,2vw,1.6rem);font-weight:500}
p{margin:0 0 1em}
.container{max-width:var(--container);margin-inline:auto;padding-inline:var(--pad)}
section{padding-block:clamp(2.25rem,6vw,6rem)}

/* NAV */
.nav{position:sticky;top:0;z-index:50;display:grid;grid-template-columns:auto 1fr auto auto;align-items:center;gap:1.5rem;padding:.85rem clamp(1rem,3vw,2.5rem);background:rgba(255,255,255,.82);backdrop-filter:blur(20px) saturate(140%);-webkit-backdrop-filter:blur(20px) saturate(140%);border-bottom:1px solid rgba(230,235,242,.8);box-shadow:0 1px 0 rgba(255,255,255,.8),0 8px 24px -12px rgba(11,22,40,.08)}
.nav .brand{display:inline-flex;align-items:center;gap:.85rem}
.nav .brand-logo{height:64px;width:auto;flex-shrink:0}
.nav .brand-remax{height:48px;width:auto;flex-shrink:0;opacity:.96;transition:opacity .3s var(--ease)}
.nav .brand:hover .brand-remax{opacity:1;transform:scale(1.04)}
.nav .brand-remax{transition:opacity .3s var(--ease),transform .3s var(--ease-spring)}
@media(max-width:980px){.nav .brand-logo{height:48px}.nav .brand-remax{height:36px}}
@media(max-width:540px){.nav .brand-remax{height:32px}}
.nav-links{display:flex;gap:.2rem;justify-content:center;flex-wrap:wrap}
.nav-item{position:relative;padding:.6rem .9rem;font-size:.95rem;font-weight:400;color:var(--ink-2);border-radius:999px;transition:background .3s var(--ease),color .3s var(--ease)}
.nav-item:hover{background:var(--surface);color:var(--ink)}
.has-sub>.sub{position:absolute;top:calc(100% + 10px);left:0;opacity:0;visibility:hidden;transform:translateY(-6px);pointer-events:none;background:#fff;border:1px solid var(--line);border-radius:18px;padding:.5rem;min-width:240px;box-shadow:var(--shadow);transition:opacity .25s var(--ease),transform .25s var(--ease),visibility 0s linear .25s}
.has-sub>.sub::before{content:"";position:absolute;left:0;right:0;top:-12px;height:12px}
.has-sub:hover>.sub,.has-sub:focus-within>.sub{opacity:1;visibility:visible;transform:translateY(0);pointer-events:auto;transition:opacity .25s var(--ease),transform .25s var(--ease),visibility 0s linear 0s}
.sub a{display:block;padding:.55rem .9rem;border-radius:12px;font-size:.93rem;color:var(--ink-2)}
.sub a:hover{background:var(--blue-soft);color:var(--blue)}
.nav-cta{background:linear-gradient(160deg,var(--ink) 0%,oklch(18% 0.1 258) 100%);color:#fff;padding:.75rem 1.4rem;border-radius:999px;font-size:.9rem;font-weight:500;transition:transform .4s var(--ease-spring),box-shadow .3s var(--ease);box-shadow:0 4px 12px -2px rgba(11,22,40,.25),inset 0 1px 0 rgba(255,255,255,.08);position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:.55rem}
.nav-cta::after{content:"";position:absolute;inset:0;background:linear-gradient(160deg,var(--blue) 0%,var(--blue-hi) 100%);opacity:0;transition:opacity .3s var(--ease);z-index:-1;border-radius:inherit}
.nav-cta{isolation:isolate}
.nav-cta:hover{color:#fff;transform:translateY(-2px);box-shadow:0 8px 24px -4px rgba(15,40,85,.4),inset 0 1px 0 rgba(255,255,255,.12)}
.nav-cta:hover::after{opacity:1}
.nav-burger{display:none;background:none;border:0;font-size:1.4rem;cursor:pointer}
.nav{grid-template-columns:auto 1fr auto auto auto}
.nav-eval{display:inline-flex;align-items:center;background:var(--blue);color:#fff;padding:.75rem 1.3rem;border-radius:999px;font-size:.9rem;font-weight:600;white-space:nowrap;transition:background .25s var(--ease),transform .3s var(--ease)}
.nav-eval:hover{background:var(--blue-2);color:#fff;transform:translateY(-1px)}
.nav-eval:focus-visible,.nav-cta:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.nav-eval .ne-short{display:none}
.nav-m-extra{display:none}
/* Menu toujours sur une ligne : on resserre avant que les liens ne passent à la ligne */
.nav-links{flex-wrap:nowrap}
.nav-item{white-space:nowrap}
@media(min-width:1320px){.nav-eval{margin-right:-.75rem}}
@media(max-width:1179px) and (min-width:981px){.nav-eval .ne-long{display:none}.nav-eval .ne-short{display:inline}}
@media(max-width:1439px) and (min-width:981px){.nav{gap:1rem}.nav-links{gap:0}.nav-item{padding:.5rem .65rem;font-size:.92rem}.nav .brand-logo{height:54px}.nav .brand-remax{height:40px}}
@media(max-width:1099px) and (min-width:981px){.nav{gap:.6rem;padding-inline:1rem}.nav-item{padding:.45rem .38rem !important;font-size:.88rem !important}.nav .brand-logo{height:42px !important}.nav .brand-remax{height:32px !important}.nav-eval{padding:.65rem 1rem;font-size:.86rem}}
@media(max-width:1319px) and (min-width:981px){.nav-cta{display:none}.nav{grid-template-columns:auto 1fr auto auto;gap:.8rem}.nav-item{padding:.5rem .55rem;font-size:.9rem}.nav .brand-logo{height:50px}.nav .brand-remax{height:38px}}

/* RE/MAX agency compliance bar — conforme normes RE/MAX Québec */
.agency-bar{background:var(--surface);border-bottom:1px solid var(--line);font-size:.82rem;color:var(--ink-2);position:relative;z-index:40}
.agency-bar-inner{max-width:var(--container);margin-inline:auto;padding:.55rem var(--pad);display:flex;align-items:center;justify-content:center;gap:.7rem;flex-wrap:wrap;line-height:1.4}
.agency-bar-logo{height:24px;width:auto;flex-shrink:0;opacity:.95}
.agency-bar-sep{color:var(--muted);opacity:.6}
.agency-bar-meta{color:var(--ink-2)}
.agency-bar-tel{color:var(--blue);font-weight:500;border-bottom:1px solid transparent;transition:border-color .25s var(--ease)}
.agency-bar-tel:hover{border-bottom-color:var(--blue);color:var(--blue)}
@media(max-width:760px){.agency-bar{font-size:.76rem}.agency-bar-inner{gap:.45rem;padding:.5rem var(--pad)}.agency-bar-sep:nth-of-type(2){display:none}.agency-bar-meta:nth-of-type(2){flex-basis:100%;text-align:center;margin-top:.1rem}}

/* Bandeau cookies — Loi 25 */
#cb-root{position:static}
#cb-root[hidden]{display:none}
.cb-banner{position:fixed;z-index:9990;left:clamp(.75rem,2vw,1.5rem);right:clamp(.75rem,2vw,1.5rem);bottom:clamp(.75rem,2vw,1.5rem);background:rgba(255,255,255,.92);backdrop-filter:blur(20px) saturate(140%);-webkit-backdrop-filter:blur(20px) saturate(140%);border:1px solid rgba(230,235,242,.7);border-radius:clamp(18px,2vw,22px);box-shadow:0 2px 6px rgba(11,22,40,.06),0 16px 48px -12px rgba(11,22,40,.18),0 40px 80px -20px rgba(11,22,40,.12);padding:clamp(1rem,2vw,1.4rem) clamp(1.1rem,2.4vw,1.8rem);pointer-events:auto;transform:translateY(120%);opacity:0;transition:transform .55s var(--ease),opacity .4s var(--ease);max-width:1080px;margin-inline:auto}
.cb-banner--in{transform:translateY(0);opacity:1}
.cb-banner-inner{display:flex;align-items:center;gap:1.6rem;flex-wrap:wrap}
.cb-text{display:flex;gap:1rem;align-items:flex-start;flex:1;min-width:280px}
.cb-icon{font-size:1.6rem;line-height:1;flex-shrink:0;margin-top:.1rem}
.cb-text h2{font-size:1rem;font-weight:500;margin:0 0 .35rem;color:var(--ink);letter-spacing:-.005em}
.cb-text p{font-size:.86rem;line-height:1.5;color:var(--ink-2);margin:0;max-width:62ch}
.cb-text p a{color:var(--blue);border-bottom:1px solid currentColor}
.cb-actions{display:flex;gap:.6rem;flex-wrap:wrap;align-items:center;justify-content:flex-end}
.cb-btn{font:inherit;font-size:.88rem;font-weight:500;padding:.7rem 1.25rem;border-radius:999px;border:1px solid transparent;cursor:pointer;transition:transform .25s var(--ease-spring),background .25s var(--ease),border-color .25s var(--ease),color .25s var(--ease),box-shadow .25s var(--ease);white-space:nowrap}
.cb-btn-ghost{background:transparent;color:var(--ink-2);border-color:var(--line)}
.cb-btn-ghost:hover{background:#f6f8fc;border-color:var(--ink);color:var(--ink);transform:translateY(-1px)}
.cb-btn-primary{background:var(--blue);color:#fff;box-shadow:0 4px 12px -2px rgba(0,61,165,.3)}
.cb-btn-primary:hover{background:var(--blue-2);transform:translateY(-1px);box-shadow:0 8px 20px -4px rgba(0,61,165,.4)}
.cb-btn:focus-visible{outline:0;box-shadow:0 0 0 4px var(--blue-soft)}
@media(max-width:760px){.cb-banner-inner{flex-direction:column;align-items:stretch;gap:1.1rem}.cb-actions{justify-content:stretch}.cb-actions .cb-btn{flex:1}}
/* Mobile : bandeau compact pour ne pas cacher le formulaire ni son bouton d'envoi. Refuser et accepter côte à côte, même taille. */
@media(max-width:480px){
  .cb-banner{left:.5rem;right:.5rem;bottom:.5rem;padding:.75rem .85rem .45rem;border-radius:16px}
  .cb-banner-inner{gap:.6rem}
  .cb-text{min-width:0}
  .cb-text h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .cb-text p{font-size:.78rem;line-height:1.4}
  .cb-actions{display:grid;grid-template-columns:1fr 1fr;gap:.45rem}
  .cb-actions .cb-btn{width:100%;padding:.6rem .5rem;font-size:.86rem}
  .cb-actions [data-cb="refuse"]{order:1;color:var(--ink);border-color:var(--ink-2)}
  .cb-actions [data-cb="accept"]{order:2}
  .cb-actions [data-cb="customize"]{order:3;grid-column:1/-1;border-color:transparent;padding:.25rem;font-size:.78rem;text-decoration:underline;text-underline-offset:2px}
}

/* Modal préférences */
.cb-modal{position:fixed;inset:0;z-index:9991;display:grid;place-items:center;padding:1rem;pointer-events:auto}
.cb-modal-overlay{position:absolute;inset:0;background:rgba(11,22,40,.55);backdrop-filter:blur(6px);opacity:0;transition:opacity .25s var(--ease)}
.cb-modal--in .cb-modal-overlay{opacity:1}
.cb-modal-card{position:relative;background:#fff;border-radius:clamp(20px,2.2vw,28px);max-width:560px;width:100%;max-height:90vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:var(--shadow-lg);transform:translateY(20px) scale(.98);opacity:0;transition:transform .35s var(--ease-spring),opacity .25s var(--ease)}
.cb-modal--in .cb-modal-card{transform:translateY(0) scale(1);opacity:1}
.cb-modal-head{display:flex;align-items:center;justify-content:space-between;padding:1.4rem 1.6rem 1rem;border-bottom:1px solid var(--line)}
.cb-modal-head h2{font-size:1.2rem;font-weight:500;margin:0;color:var(--ink)}
.cb-modal-close{background:transparent;border:0;font-size:1.6rem;line-height:1;color:var(--muted);cursor:pointer;width:36px;height:36px;border-radius:50%;transition:background .2s var(--ease),color .2s var(--ease)}
.cb-modal-close:hover{background:var(--surface);color:var(--ink)}
.cb-modal-body{padding:1.4rem 1.6rem;overflow-y:auto;flex:1}
.cb-modal-intro{font-size:.9rem;color:var(--ink-2);line-height:1.55;margin:0 0 1.4rem}
.cb-cat{padding:1rem 0;border-bottom:1px solid var(--line)}
.cb-cat:last-child{border-bottom:0;padding-bottom:0}
.cb-cat-head{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:.4rem}
.cb-cat-head strong{font-size:.95rem;font-weight:500;color:var(--ink)}
.cb-cat-tag{display:inline-block;margin-left:.6rem;font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:500}
.cb-cat p{font-size:.83rem;color:var(--ink-2);line-height:1.5;margin:0;max-width:55ch}
.cb-switch{position:relative;display:inline-block;width:44px;height:24px;flex-shrink:0;cursor:pointer}
.cb-switch input{position:absolute;opacity:0;width:0;height:0}
.cb-switch span{position:absolute;inset:0;background:#dde3ed;border-radius:999px;transition:background .25s var(--ease)}
.cb-switch span::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;background:#fff;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,.15);transition:transform .25s var(--ease-spring)}
.cb-switch input:checked+span{background:var(--blue)}
.cb-switch input:checked+span::after{transform:translateX(20px)}
.cb-switch--locked{cursor:not-allowed;opacity:.7}
.cb-switch--locked input:checked+span{background:var(--blue)}
.cb-modal-foot{display:flex;gap:.6rem;padding:1.1rem 1.6rem;border-top:1px solid var(--line);background:#fafbfd;flex-wrap:wrap;justify-content:flex-end}
@media(max-width:540px){.cb-modal-foot{flex-direction:column-reverse}.cb-modal-foot .cb-btn{width:100%}}

/* RE/MAX iframe wrapper (fiche détaillée intégrée depuis www.remax-quebec.com) */
.remax-frame-wrap{background:transparent}
.remax-frame{width:100%;display:block;border:0;min-height:600px;background:transparent}
@media(max-width:980px){
  .nav{grid-template-columns:auto 1fr auto}
  .nav-links{display:none;position:absolute;top:100%;left:0;right:0;flex-direction:column;background:#fff;padding:1rem;border-bottom:1px solid var(--line)}
  .nav-open .nav-links{display:flex}
  .has-sub>.sub{position:static;box-shadow:none;border:0;opacity:1;visibility:visible;transform:none;pointer-events:auto;padding-left:1rem}
  .has-sub>.sub::before{display:none}
  .nav-burger{display:block;order:3}
  .nav-cta{display:none}
  .nav{grid-template-columns:1fr auto auto auto}
  .nav-m-extra{display:grid;gap:.55rem;order:-1;margin-bottom:.8rem;padding-bottom:1rem;border-bottom:1px solid var(--line)}
  .nav-m-extra a{display:flex;justify-content:center;align-items:center;min-height:48px;border-radius:999px;font-weight:600;font-size:1rem}
  .nav-m-eval{background:var(--blue);color:#fff}
  .nav-m-write{background:var(--ink);color:#fff}
  .nav-m-lang{display:none !important}
}
@media(max-width:540px){
  .nav{gap:.45rem !important;padding:.6rem .75rem !important}
  .nav .brand{gap:.45rem}
  .nav .brand-logo{height:34px}
  .nav .brand-remax{height:28px}
  .nav-lang{display:none !important}
  .nav-m-lang{display:flex !important;min-height:40px !important;font-weight:500 !important;font-size:.92rem !important;color:var(--ink-2);border:1px solid var(--line)}
  .nav-eval{padding:.6rem .95rem;font-size:.85rem}
  .nav-eval .ne-long{display:none}
  .nav-eval .ne-short{display:inline}
  .nav-burger{min-width:40px !important;padding:.3rem .4rem !important}
}

/* HERO */
.hero{padding-block:clamp(1.5rem,3vw,2.5rem) clamp(2rem,5vw,4rem)}
.hero-grid{display:grid;grid-template-columns:1fr .7fr;grid-template-rows:auto auto;gap:var(--gap);align-items:stretch}
.hero-photo{grid-row:1/3;position:relative;border-radius:var(--radius-lg);overflow:hidden;min-height:clamp(380px,55vw,620px);background:#000;box-shadow:var(--shadow-lg);transform:translateZ(0)}
.hero-photo img{width:100%;height:100%;object-fit:cover;transform:scale(1.02);transition:transform 1.4s var(--ease)}
.hero-photo:hover img{transform:scale(1.05)}
.hero-photo::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,22,40,.06) 0%,transparent 30%,rgba(11,22,40,.2) 65%,rgba(11,22,40,.85) 100%),linear-gradient(90deg,rgba(11,22,40,.25) 0%,transparent 40%);pointer-events:none}
.hero-photo::before{content:"";position:absolute;inset:0;background:var(--grain);opacity:.4;mix-blend-mode:overlay;pointer-events:none;z-index:1}
.hero-photo .p-tag{position:absolute;top:1.2rem;left:1.2rem;padding:.5rem 1rem;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border-radius:999px;font-size:.8rem;font-weight:500;color:var(--ink);letter-spacing:.04em;text-transform:uppercase;z-index:2}
.hero-photo .p-caption{position:absolute;bottom:1.6rem;left:1.6rem;right:1.6rem;color:#fff;font-weight:400;font-size:clamp(1rem,1.4vw,1.15rem);letter-spacing:-.005em;z-index:2;text-shadow:0 2px 16px rgba(0,0,0,.5)}
.hero-photo img{object-position:50% 28%}
.hero-card{background:linear-gradient(160deg,oklch(96% 0.025 258) 0%,var(--blue-soft) 100%);border-radius:var(--radius-lg);padding:clamp(1.5rem,3vw,2.5rem);display:flex;flex-direction:column;justify-content:center;color:var(--blue);position:relative;overflow:hidden;box-shadow:var(--shadow-sm),inset 0 1px 0 rgba(255,255,255,.6)}
.hero-card::after{content:"";position:absolute;top:-50%;right:-20%;width:360px;height:360px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.5) 0%,transparent 60%);pointer-events:none;opacity:.8}
.hero-card>*{position:relative;z-index:1}
.hero-card .eyebrow{text-transform:uppercase;letter-spacing:.18em;font-size:.75rem;font-weight:500;margin-bottom:1.2rem;color:var(--blue-2)}
.hero-card h1{color:var(--blue);font-size:clamp(1.5rem,2.2vw,2rem);font-weight:400;letter-spacing:-.018em;line-height:1.2}
.hero-card h1 em{font-style:normal;font-weight:600;color:oklch(38% 0.18 258)}
.hero-cities{display:flex;flex-wrap:wrap;gap:.45rem;margin-top:1.4rem}
.hero-cities span{font-size:.78rem;letter-spacing:.04em;padding:.4rem .85rem;background:rgba(255,255,255,.65);border:1px solid rgba(15,42,90,.1);border-radius:999px;color:var(--blue);font-weight:500;backdrop-filter:blur(6px)}
.hero-card .cities{margin-top:1.2rem;font-size:.85rem;color:var(--blue-2);font-weight:300}
.hero-cta{background:linear-gradient(160deg,var(--ink) 0%,oklch(15% 0.08 258) 100%);color:#fff;border-radius:var(--radius);padding:clamp(1.2rem,2.5vw,1.8rem);display:flex;align-items:center;justify-content:space-between;gap:1rem;transition:transform .4s var(--ease-spring),box-shadow .4s var(--ease);position:relative;overflow:hidden;box-shadow:var(--shadow-sm),var(--shadow-inset-blue)}
.hero-cta::after{content:"";position:absolute;inset:0;background:radial-gradient(400px 200px at 80% 0%,rgba(255,255,255,.08),transparent 60%);pointer-events:none}
.hero-cta:hover{transform:translateY(-3px);color:#fff;box-shadow:var(--shadow),var(--shadow-inset-blue)}
.hero-cta:hover .arrow{transform:translateX(4px);background:var(--blue-hi);color:#fff}
.hero-cta strong{font-size:1.1rem;font-weight:500;position:relative}
.hero-cta small{display:block;color:#b9c4d8;font-size:.8rem;font-weight:300;margin-top:.2rem;position:relative}
.hero-cta .arrow{width:44px;height:44px;border-radius:999px;background:#fff;color:var(--ink);display:grid;place-items:center;font-size:1.1rem;transition:transform .4s var(--ease-spring),background .3s var(--ease),color .3s var(--ease);position:relative}
@media(max-width:820px){.hero-grid{grid-template-columns:1fr}.hero-photo{grid-row:auto;min-height:500px}.hero-photo img{object-position:50% 18%}.hero-photo .p-tag{top:auto;bottom:7.2rem;left:1.2rem;right:1.2rem;text-align:center;font-size:.72rem;padding:.45rem .9rem}.hero-photo .p-caption{bottom:2rem}.hero-photo::after{background:linear-gradient(180deg,transparent 0%,transparent 40%,rgba(11,22,40,.55) 70%,rgba(11,22,40,.92) 100%)}}

/* Paragraph row under hero */
/* HERO ACCUEIL (2026-10-23) : le nom en très grand, photo fondue dans le blanc, 2 actions */
.hx{position:relative;overflow:hidden;background:var(--bg);padding:0}
.hx-grid{display:grid;grid-template-columns:minmax(0,1.06fr) minmax(0,1fr);min-height:min(84vh,760px)}
.hx-text{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:center;padding-block:clamp(2.5rem,6vw,5rem);padding-left:max(var(--pad),calc((100vw - var(--container))/2 + var(--pad)));padding-right:clamp(2.5rem,5vw,5.5rem);container-type:inline-size}
.hx-kicker{display:flex;align-items:center;gap:.55rem;margin:0;font-size:.95rem;font-weight:500;color:var(--ink-2)}
.hx-kicker img{height:20px;width:auto}
.hx h1{margin:clamp(1rem,2vw,1.6rem) 0 0;color:var(--ink);letter-spacing:-.045em}
.hx-name{display:block;font-size:min(6.6rem,calc(100cqi / 6.4));font-weight:600;line-height:.9;white-space:nowrap}
.hx-role{display:block;margin-top:.12em;font-size:min(4.4rem,calc(100cqi / 8.4));white-space:nowrap;font-weight:300;line-height:1;letter-spacing:-.035em;color:var(--ink-2)}
.hx-sub{margin:clamp(1.4rem,2.6vw,2.2rem) 0 0;max-width:22ch;font-size:clamp(1.6rem,2.7vw,2.5rem);font-weight:400;line-height:1.18;letter-spacing:-.025em;color:var(--ink)}
.hx-actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:clamp(1.8rem,3.2vw,2.8rem)}
.hx-btn{display:inline-flex;align-items:center;gap:.65rem;min-height:62px;padding:0 1.7rem;border-radius:999px;font-size:1.06rem;font-weight:600;text-decoration:none;transition:background .25s var(--ease),transform .25s var(--ease),box-shadow .25s var(--ease)}
.hx-btn svg{width:1.25rem;height:1.25rem;flex:none}
.hx-btn:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.hx-btn:active{transform:translateY(1px)}
.hx-write{background:var(--ink);color:#fff;box-shadow:0 10px 24px -14px rgba(11,22,40,.7)}
.hx-write:hover{background:#1b2a44;color:#fff;transform:translateY(-2px)}
.hx-call{background:var(--blue);color:#fff;box-shadow:0 10px 24px -14px rgba(0,61,165,.8)}
.hx-call:hover{background:var(--blue-2);color:#fff;transform:translateY(-2px)}
.hx-call .hx-call-k{font-weight:400;opacity:.85}
.hx-call .ph-obs-txt{font-variant-numeric:tabular-nums;letter-spacing:.01em}
.hx-sub .nw{white-space:nowrap}
.hx-reassure{margin:1.1rem 0 0;max-width:46ch;font-size:.95rem;line-height:1.55;color:var(--muted)}
.hx-photo{position:relative;margin:0;min-height:100%}
.hx-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:46% 28%}
.hx-badge{position:absolute;left:clamp(1rem,3vw,2.5rem);bottom:clamp(1.5rem,4vw,3rem);display:grid;gap:.15rem;background:#fff;border-radius:16px;padding:.9rem 1.15rem;box-shadow:0 2px 6px rgba(11,22,40,.08),0 20px 40px -18px rgba(11,22,40,.35);font-size:.85rem;color:var(--muted)}
.hx-badge strong{color:var(--ink);font-size:1rem;font-weight:600}
.hx-stars{color:#f5a623;letter-spacing:.12em;font-size:.85rem}
@media(max-width:860px){
  .hx-grid{grid-template-columns:1fr;min-height:0}
  .hx-photo{order:-1;height:clamp(250px,68vw,440px);min-height:0}
  .hx-photo img{object-position:50% 18%}
  .hx-badge{display:none}
  .hx-text{padding:1.3rem var(--pad) 2.5rem}
  .hx h1{margin-top:.7rem}
  .hx-sub{margin-top:1rem}
  .hx-actions{margin-top:1.3rem}
  .hx-name{white-space:normal;font-size:clamp(2.9rem,13.5vw,4.4rem)}
  .hx-role{font-size:clamp(1.9rem,8.6vw,2.8rem)}
  .hx-sub{font-size:clamp(1.45rem,6.4vw,1.9rem)}
  .hx-actions{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
  .hx-btn{justify-content:center;min-height:56px;padding:0 1rem;font-size:1rem}
  .hx-call .hx-call-k{display:none}
}
@media(max-width:380px){.hx-actions{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.hx-btn{transition:none}.hx-btn:hover{transform:none}}
.hero-lead{display:grid;grid-template-columns:1fr .4fr;gap:var(--gap);align-items:end;margin-top:1.8rem}
.hero-lead h2{font-size:clamp(1.4rem,2.6vw,2rem);font-weight:400;max-width:28ch;letter-spacing:-.015em}
.hero-lead .lead-meta{text-align:right;font-size:.9rem;color:var(--muted)}
@media(max-width:820px){.hero-lead{grid-template-columns:1fr}.hero-lead .lead-meta{text-align:left}}

/* Blue emphasis blocks */
.blue-block{background:var(--blue);color:#fff;border-radius:var(--radius-lg);padding:clamp(2rem,5vw,4rem);position:relative;overflow:hidden}
.blue-block.soft{background:var(--blue-soft);color:var(--blue)}
.blue-block h2{color:inherit}
.blue-block::before{content:"";position:absolute;inset:0;background:radial-gradient(600px 300px at 85% 0%,rgba(255,255,255,.09),transparent 60%);pointer-events:none}

/* Stats */
.stats-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:var(--gap);margin-top:2rem}
.stat{background:linear-gradient(160deg,rgba(255,255,255,.1) 0%,rgba(255,255,255,.04) 100%);border:1px solid rgba(255,255,255,.12);border-radius:var(--radius);padding:1.6rem 1.4rem;backdrop-filter:blur(14px);position:relative;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:transform .4s var(--ease-spring),border-color .3s var(--ease)}
.stat:hover{transform:translateY(-3px);border-color:rgba(255,255,255,.25)}
.stat::before{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.2),transparent)}
.blue-block.soft .stat{background:rgba(15,40,85,.05);border-color:rgba(15,40,85,.12)}
.stat .n{font-size:clamp(2rem,3.5vw,2.6rem);font-weight:400;letter-spacing:-.03em;line-height:1}
.stat .l{font-size:.85rem;opacity:.75;margin-top:.5rem;letter-spacing:.02em}

/* Section headers */
.sec-head{display:flex;justify-content:space-between;align-items:end;gap:2rem;margin-bottom:clamp(1.5rem,3vw,2.5rem);flex-wrap:wrap}
.sec-head .eye{text-transform:uppercase;letter-spacing:.18em;font-size:.72rem;color:var(--muted);font-weight:500;margin-bottom:.6rem}
.sec-head h2{max-width:24ch}
.sec-head .more{font-size:.9rem;color:var(--blue);border-bottom:1px solid var(--blue);padding-bottom:2px}

/* Video grid 9:16 */
.vid-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:var(--gap)}
.vid{position:relative;aspect-ratio:9/16;border-radius:var(--radius);overflow:hidden;background:#0b1628;cursor:pointer;box-shadow:var(--shadow-sm);transition:transform .5s var(--ease);border:0;padding:0;font-family:inherit;display:block;width:100%}
.vid.playing{cursor:default}
.vid.playing::after{opacity:0}
.vid.playing .play,.vid.playing .t{opacity:0;pointer-events:none}
.vid .play,.vid .t{transition:opacity .3s var(--ease)}
.vid-modal{position:fixed;inset:0;background:rgba(11,22,40,.94);display:none;align-items:center;justify-content:center;z-index:100;padding:clamp(1rem,4vw,3rem);backdrop-filter:blur(20px)}
.vid-modal.open{display:flex}
.vid-modal video{max-width:min(520px,100%);max-height:92vh;aspect-ratio:9/16;border-radius:var(--radius);background:#000;box-shadow:var(--shadow)}
.vid-modal .close{position:absolute;top:1.2rem;right:1.2rem;width:44px;height:44px;border-radius:999px;background:#fff;color:var(--ink);border:0;font-size:1.2rem;cursor:pointer;display:grid;place-items:center}
.vid:hover{transform:translateY(-4px)}
.vid video{width:100%;height:100%;object-fit:cover}
.vid::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,22,40,.0) 45%,rgba(11,22,40,.78) 100%);pointer-events:none}
.vid .play{position:absolute;top:1rem;right:1rem;width:38px;height:38px;border-radius:999px;background:rgba(255,255,255,.92);display:grid;place-items:center;font-size:.8rem;color:var(--ink);z-index:2}
.vid .t{position:absolute;left:1rem;right:1rem;bottom:1rem;color:#fff;font-size:.95rem;font-weight:500;z-index:2;line-height:1.2}
@media(max-width:1100px){.vid-grid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:640px){.vid-grid{grid-template-columns:repeat(2,1fr)}}

/* Property cards */
.prop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:var(--gap)}
.pcard{background:#fff;border-radius:var(--radius);overflow:hidden;border:1px solid var(--line);transition:transform .5s var(--ease),box-shadow .5s var(--ease),border-color .3s var(--ease);position:relative;box-shadow:var(--shadow-xs)}
.pcard::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(160deg,rgba(15,40,85,.12),transparent 45%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:0;transition:opacity .4s var(--ease);pointer-events:none}
.pcard:hover{transform:translateY(-6px);box-shadow:var(--shadow);border-color:transparent}
.pcard:hover::before{opacity:1}
.pcard .ph{aspect-ratio:4/3;background:#eef2f8;overflow:hidden;position:relative}
.pcard .ph::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 65%,rgba(11,22,40,.15) 100%);opacity:0;transition:opacity .4s var(--ease);pointer-events:none}
.pcard:hover .ph::after{opacity:1}
.pcard .ph img{width:100%;height:100%;object-fit:cover;transition:transform 1s var(--ease)}
.pcard:hover .ph img{transform:scale(1.06)}
.pcard .badge{position:absolute;top:.9rem;left:.9rem;background:rgba(255,255,255,.96);backdrop-filter:blur(10px);padding:.4rem .85rem;border-radius:999px;font-size:.7rem;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--ink);box-shadow:var(--shadow-xs);z-index:2}
.pcard .body{padding:1.3rem 1.4rem 1.5rem}
.pcard .loc{font-size:.8rem;color:var(--muted);letter-spacing:.05em;text-transform:uppercase}
.pcard .addr{font-size:1.15rem;font-weight:500;margin:.3rem 0 .8rem;letter-spacing:-.01em}
.pcard .price{font-size:1.6rem;font-weight:400;color:var(--blue);letter-spacing:-.025em}
.pcard .meta{margin-top:.9rem;display:flex;gap:1.2rem;color:var(--muted);font-size:.85rem;padding-top:.9rem;border-top:1px solid var(--line)}
.pcard .meta span{display:inline-flex;align-items:center;gap:.35rem}

/* État vendu — ruban diagonal + remplacement du prix */
.pcard-sold .ph img{filter:grayscale(.35) brightness(.92);transition:filter .6s var(--ease)}
.pcard-sold:hover .ph img{filter:grayscale(.15) brightness(.96)}
.pcard .sold-ribbon{position:absolute;top:18px;right:-44px;transform:rotate(38deg);background:linear-gradient(180deg,#c8364a 0%,#9c1f30 100%);color:#fff;padding:.4rem 3.5rem;font-size:.78rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;box-shadow:0 4px 14px rgba(155,30,48,.42),inset 0 1px 0 rgba(255,255,255,.18);z-index:3;text-shadow:0 1px 2px rgba(0,0,0,.2)}
.pcard .price-sold{color:#c8364a;font-weight:600;letter-spacing:.04em;text-transform:uppercase;font-size:1.4rem;display:inline-flex;align-items:center;gap:.6rem}
.pcard .price-sold::before{content:"";width:10px;height:10px;border-radius:50%;background:#c8364a;box-shadow:0 0 0 4px rgba(200,54,74,.15)}

/* Chart bars */
.chart{display:flex;flex-direction:column;gap:.85rem;margin-top:1.5rem}
.bar-row{display:grid;grid-template-columns:160px 1fr 60px;align-items:center;gap:1rem}
.bar-row .label{font-size:.9rem;color:var(--ink-2)}
.bar{height:10px;background:rgba(15,40,85,.08);border-radius:999px;overflow:hidden;position:relative}
.bar>span{display:block;height:100%;background:linear-gradient(90deg,var(--blue) 0%,var(--blue-hi) 100%);border-radius:999px;transform-origin:left;animation:grow 1.2s var(--ease) both}
.blue-block .bar{background:rgba(255,255,255,.14)}
.blue-block .bar>span{background:#fff}
.bar-row .val{font-size:.85rem;font-weight:500;text-align:right;font-variant-numeric:tabular-nums}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}

/* Donut */
.perf-grid{display:grid;grid-template-columns:1.2fr 1fr;gap:var(--gap);align-items:stretch}
.donut-wrap{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:1rem}
.donut{--v:0;width:190px;height:190px;border-radius:50%;background:conic-gradient(#fff calc(var(--v)*1%),rgba(255,255,255,.14) 0);display:grid;place-items:center;position:relative}
.donut::after{content:"";position:absolute;inset:14px;border-radius:50%;background:var(--blue)}
.donut .c{position:relative;z-index:2;color:#fff;font-size:2rem;font-weight:400;letter-spacing:-.02em}
@media(max-width:820px){.perf-grid{grid-template-columns:1fr}}

/* Testimonial tile */
.testim{background:#fff;border-radius:var(--radius-lg);padding:clamp(1.8rem,4vw,3rem);border:1px solid var(--line);display:grid;grid-template-columns:auto 1fr;gap:2rem;align-items:center}
.testim .q{font-family:'Jost';font-size:clamp(1.3rem,2.4vw,1.8rem);font-weight:300;letter-spacing:-.015em;color:var(--ink)}
.testim .who{margin-top:1rem;font-size:.85rem;color:var(--muted);letter-spacing:.05em;text-transform:uppercase}
.testim .p{width:96px;height:96px;border-radius:50%;background:#eef2f8;overflow:hidden}
.testim .p img{width:100%;height:100%;object-fit:cover}

/* Google reviews slider */
.reviews{position:relative;overflow:hidden;isolation:isolate;background:linear-gradient(155deg,var(--blue) 0%,var(--blue-2) 100%);color:#fff;border-radius:var(--radius-lg);padding:clamp(2rem,4.5vw,3.4rem);border:0;box-shadow:0 2px 4px rgba(0,42,117,.18),0 18px 44px -14px rgba(0,42,117,.55)}
.reviews::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(640px 320px at 90% 0%,rgba(255,255,255,.14),transparent 62%),radial-gradient(520px 300px at 0% 100%,rgba(0,0,0,.18),transparent 60%)}
.reviews::after{content:"«";position:absolute;right:clamp(1rem,4vw,3rem);top:clamp(4.5rem,9vw,6rem);z-index:-1;pointer-events:none;font-family:'Jost';font-weight:700;font-size:clamp(8rem,17vw,14rem);line-height:.8;color:rgba(255,255,255,.08)}
.reviews-head{display:flex;justify-content:space-between;align-items:center;gap:1.5rem;padding-bottom:1.4rem;border-bottom:1px solid rgba(255,255,255,.2);margin-bottom:1.9rem;flex-wrap:wrap}
.reviews-meta{display:flex;align-items:center;gap:.9rem}
.reviews-meta .g-logo{flex:0 0 auto;background:#fff;border-radius:50%;padding:8px;box-sizing:content-box}
.reviews-title{font-weight:600;color:#fff;font-size:1.05rem;letter-spacing:.01em}
.reviews-stars{display:flex;align-items:center;gap:.15rem;color:#ffc34d;font-size:1rem;letter-spacing:.05em;margin-top:.15rem}
.reviews-stars .reviews-rating{margin-left:.5rem;color:#fff;font-weight:600;font-size:.92rem;letter-spacing:.02em}
.reviews-link{font-size:.92rem;font-weight:500;color:#fff;border-bottom:1px solid rgba(255,255,255,.55);padding-bottom:2px;text-decoration:none;transition:border-color .25s}
.reviews-link:hover{color:#fff;border-bottom-color:#fff}
.reviews-link:focus-visible{outline:2px solid #fff;outline-offset:4px}
.reviews-track{display:grid}
.review-card{grid-area:1/1;opacity:0;visibility:hidden;transform:translateY(8px);transition:opacity .55s ease, transform .55s cubic-bezier(0.16,1,0.3,1)}
.review-card.on{opacity:1;visibility:visible;transform:translateY(0)}
.review-stars{color:#ffc34d;letter-spacing:.12em;font-size:1.2rem;margin-bottom:1.1rem}
.review-q{font-family:'Jost';font-size:clamp(1.3rem,2.4vw,1.95rem);font-weight:500;letter-spacing:-.02em;color:#fff;line-height:1.35;margin:0 0 1.8rem}
.review-who{display:flex;align-items:center;gap:.9rem;font-style:normal}
.review-avatar{width:44px;height:44px;border-radius:50%;background:#fff;color:var(--blue);display:grid;place-items:center;font-weight:700;font-size:1.1rem;flex:0 0 auto}
.review-who strong{display:block;color:#fff;font-weight:600;font-size:1rem}
.review-who span{display:block;color:rgba(255,255,255,.75);font-size:.82rem;letter-spacing:.04em;margin-top:.1rem}
.reviews-nav{display:flex;align-items:center;justify-content:center;gap:1.2rem;margin-top:1.8rem}
.reviews-prev,.reviews-next{background:transparent;border:1px solid rgba(255,255,255,.45);width:40px;height:40px;border-radius:50%;cursor:pointer;color:#fff;font-size:1rem;transition:border-color .25s, background .25s, transform .25s cubic-bezier(0.16,1,0.3,1)}
.reviews-prev:hover,.reviews-next:hover{border-color:#fff;background:rgba(255,255,255,.14);transform:translateY(-1px)}
.reviews-prev:focus-visible,.reviews-next:focus-visible,.reviews-dot:focus-visible{outline:2px solid #fff;outline-offset:3px}
.reviews-dots{display:flex;gap:.5rem}
.reviews-dot{width:8px;height:8px;border-radius:50%;border:none;background:rgba(255,255,255,.35);padding:0;cursor:pointer;transition:background .25s, transform .25s}
.reviews-dot.on{background:#fff;transform:scale(1.25)}
.reviews-cta{margin-top:2.2rem;padding-top:2rem;border-top:1px solid rgba(255,255,255,.2);text-align:center}
.reviews-write{display:inline-flex;align-items:center;gap:.8rem;background:#fff;border:1.5px solid #fff;color:var(--blue);padding:1.05rem 1.9rem;border-radius:999px;font-weight:700;font-size:clamp(1.05rem,1.4vw,1.25rem);line-height:1.3;transition:background .3s var(--ease),border-color .3s var(--ease),transform .3s var(--ease-spring),box-shadow .3s var(--ease);box-shadow:0 1px 2px rgba(0,0,0,.12),0 10px 24px -10px rgba(0,0,0,.45)}
.reviews-write:hover{background:var(--blue-soft);border-color:var(--blue-soft);color:var(--blue-2);transform:translateY(-1px);box-shadow:0 2px 4px rgba(0,0,0,.14),0 14px 28px -10px rgba(0,0,0,.5)}
.reviews-write:focus-visible{outline:2px solid #fff;outline-offset:3px}
.reviews-write .g-badge{flex:none;width:30px;height:30px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(0,61,165,.18);display:inline-flex;align-items:center;justify-content:center}
.reviews-cta-sub{margin:.9rem 0 0;font-size:.88rem;color:rgba(255,255,255,.8)}
@media(max-width:560px){.reviews-head{flex-direction:column;align-items:flex-start}}

/* About block */
.about-grid{display:grid;grid-template-columns:1fr 1.2fr;gap:clamp(1.5rem,4vw,3rem);align-items:center}
.about-photo{aspect-ratio:4/5;border-radius:var(--radius-lg);overflow:hidden;background:#eef2f8}
.about-photo img{width:100%;height:100%;object-fit:cover}
@media(max-width:820px){.about-grid{grid-template-columns:1fr}}

/* Contact CTA */
.cta-band{background:var(--ink);color:#fff;border-radius:var(--radius-lg);padding:clamp(2rem,5vw,4rem);display:grid;grid-template-columns:1fr auto;gap:2rem;align-items:center}
.cta-band h2{color:#fff;max-width:22ch}
.cta-band .btn{background:#fff;color:var(--ink);padding:1.1rem 2rem;border-radius:999px;font-weight:500;white-space:nowrap;transition:transform .3s var(--ease)}
.cta-band .btn:hover{transform:translateY(-2px);color:var(--ink)}
@media(max-width:820px){.cta-band{grid-template-columns:1fr}}

/* Prop detail */
.p-detail-head{display:grid;grid-template-columns:1fr auto;gap:2rem;align-items:end;margin-bottom:2rem}
.p-detail-head h1{font-size:clamp(1.8rem,3.2vw,2.6rem);font-weight:400;letter-spacing:-.02em;max-width:22ch}
.p-detail-head .price{font-size:clamp(1.8rem,3vw,2.4rem);font-weight:400;color:var(--blue);letter-spacing:-.02em}
.p-detail-head .price-head-sold{background:linear-gradient(160deg,#c8364a 0%,#9c1f30 100%);color:#fff;padding:.7rem 1.6rem;border-radius:10px;font-size:clamp(1.4rem,2.4vw,1.9rem);font-weight:700;letter-spacing:.16em;text-transform:uppercase;box-shadow:0 8px 20px rgba(155,30,48,.3),inset 0 1px 0 rgba(255,255,255,.18);text-shadow:0 1px 2px rgba(0,0,0,.18)}
.gal{display:grid;grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr;gap:.6rem;height:clamp(360px,50vw,560px);border-radius:var(--radius-lg);overflow:hidden}
.gal .main{grid-row:1/3}
.gal>div{background:#eef2f8;position:relative;overflow:hidden}
.gal>div img{width:100%;height:100%;object-fit:cover;transition:transform .6s var(--ease)}
.gal>div:hover img{transform:scale(1.04)}
.gal>div{cursor:zoom-in}
.gal .more-btn{position:absolute;bottom:1rem;right:1rem;background:#fff;padding:.7rem 1.2rem;border-radius:999px;font-size:.85rem;font-weight:500;color:var(--ink);z-index:3;box-shadow:var(--shadow-sm);transition:transform .3s var(--ease);border:0;cursor:pointer;font-family:inherit}
.gal .more-btn:hover{transform:translateY(-2px)}

/* Lightbox */
.lb{position:fixed;inset:0;background:rgba(11,22,40,.96);backdrop-filter:blur(20px);z-index:200;display:none;flex-direction:column;animation:lb-in .3s var(--ease)}
.lb.open{display:flex}
@keyframes lb-in{from{opacity:0}to{opacity:1}}
.lb-head{display:flex;justify-content:space-between;align-items:center;padding:1rem clamp(1rem,3vw,2rem);color:#fff;flex-shrink:0}
.lb-count{font-size:.9rem;font-variant-numeric:tabular-nums;letter-spacing:.05em}
.lb-close{width:44px;height:44px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff;border:0;cursor:pointer;font-size:1.2rem;display:grid;place-items:center;transition:background .3s var(--ease)}
.lb-close:hover{background:rgba(255,255,255,.22)}
.lb-stage{flex:1;display:flex;align-items:center;justify-content:center;padding:0 clamp(.5rem,3vw,2rem);position:relative;min-height:0}
.lb-stage img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;box-shadow:0 20px 60px rgba(0,0,0,.4);user-select:none;-webkit-user-drag:none}
.lb-nav{position:absolute;top:50%;transform:translateY(-50%);width:52px;height:52px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff;border:0;cursor:pointer;font-size:1.3rem;display:grid;place-items:center;transition:background .3s var(--ease);z-index:2}
.lb-nav:hover{background:rgba(255,255,255,.25)}
.lb-nav.prev{left:clamp(.5rem,2vw,1.5rem)}
.lb-nav.next{right:clamp(.5rem,2vw,1.5rem)}
.lb-nav:disabled{opacity:.3;cursor:not-allowed}
.lb-thumbs{display:flex;gap:.4rem;padding:1rem clamp(.5rem,3vw,2rem);overflow-x:auto;flex-shrink:0;justify-content:center;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.3) transparent}
.lb-thumbs::-webkit-scrollbar{height:6px}
.lb-thumbs::-webkit-scrollbar-thumb{background:rgba(255,255,255,.3);border-radius:99px}
.lb-thumb{flex:0 0 80px;height:60px;border-radius:6px;overflow:hidden;cursor:pointer;opacity:.5;transition:opacity .3s var(--ease),transform .3s var(--ease);border:2px solid transparent;background:#000}
.lb-thumb.active{opacity:1;border-color:#fff}
.lb-thumb:hover{opacity:.9}
.lb-thumb img{width:100%;height:100%;object-fit:cover;pointer-events:none}
@media(max-width:640px){.lb-nav{width:44px;height:44px}.lb-thumbs{display:none}}
.p-cols{display:grid;grid-template-columns:1.5fr 1fr;gap:clamp(1.2rem,3vw,2rem);margin-top:2.5rem;align-items:start}
.p-key{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:1rem;margin:1.5rem 0 2rem;padding-bottom:2rem;border-bottom:1px solid var(--line)}
.p-key .k{font-size:2rem;font-weight:400;letter-spacing:-.02em}
.p-key .kl{font-size:.8rem;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin-top:.2rem}
.p-side{background:var(--blue-soft);border-radius:var(--radius);padding:1.8rem;position:sticky;top:100px}
.p-side .from{font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--blue-2);font-weight:500}
.p-side .amount{font-size:2.2rem;color:var(--blue);font-weight:400;letter-spacing:-.02em;margin:.4rem 0 1.5rem}
.p-side .btn{display:block;background:var(--ink);color:#fff;text-align:center;padding:1rem;border-radius:var(--radius);font-weight:500;margin-bottom:.7rem}
.p-side .btn.alt{background:#fff;color:var(--ink);border:1px solid var(--line)}
.p-side .collab-banner{font-size:.72rem;color:var(--blue);background:rgba(15,42,90,.05);border:1px solid rgba(15,42,90,.12);padding:.5rem .8rem;border-radius:8px;margin:0 0 1rem;letter-spacing:.01em;line-height:1.4}
.p-side .collab-banner strong{font-weight:600}
.p-side .collab-broker{display:flex;align-items:center;gap:.85rem;padding:.7rem;background:#fff;border:1px solid var(--line);border-radius:14px;margin:0 0 1rem}
.p-side .cb-photo{width:48px;height:48px;border-radius:50%;object-fit:cover;flex-shrink:0;border:2px solid var(--line)}
.p-side .cb-info{flex:1;min-width:0}
.p-side .cb-name{font-size:.95rem;font-weight:500;color:var(--ink);letter-spacing:-.005em;line-height:1.2}
.p-side .cb-title{font-size:.74rem;color:var(--muted);margin-top:.25rem;line-height:1.35}
.p-side-sold{background:linear-gradient(160deg,#fef3f5 0%,#fce8ec 100%);border:1px solid rgba(200,54,74,.15)}
.p-side-sold .from{color:#9c1f30}
.p-side .sold-stamp{display:inline-block;background:linear-gradient(160deg,#c8364a 0%,#9c1f30 100%);color:#fff;padding:.6rem 1.4rem;border-radius:8px;font-size:1.6rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;margin:.6rem 0 .5rem;box-shadow:0 6px 18px rgba(155,30,48,.32),inset 0 1px 0 rgba(255,255,255,.18);text-shadow:0 1px 2px rgba(0,0,0,.18)}
.p-side .sold-meta{font-size:.85rem;color:#7a2030;margin-bottom:1.5rem;font-style:italic}
.desc{font-size:1rem;line-height:1.75;color:var(--ink-2);max-width:62ch}
.features-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.7rem;margin-top:1.5rem}
.feature{background:var(--surface);padding:.85rem 1.1rem;border-radius:14px;font-size:.9rem;display:flex;flex-direction:column;gap:.2rem}
.feature strong{font-weight:500;font-size:.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.feature span{color:var(--ink);font-weight:400}
.rooms-table{width:100%;border-collapse:collapse;margin-top:1.5rem;font-size:.93rem}
.rooms-table th,.rooms-table td{text-align:left;padding:.8rem .6rem;border-bottom:1px solid var(--line)}
.rooms-table th{font-weight:500;color:var(--muted);font-size:.78rem;text-transform:uppercase;letter-spacing:.05em}
@media(max-width:900px){.p-cols{grid-template-columns:1fr}.p-side{position:static}.gal{grid-template-columns:1fr;grid-template-rows:auto;height:auto}.gal .main{aspect-ratio:4/3}}

/* Filters bar for listing */
.filters{display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:2rem}
.filters button{background:var(--surface);border:1px solid var(--line);padding:.6rem 1.2rem;border-radius:999px;font-size:.88rem;font-family:inherit;cursor:pointer;transition:all .3s var(--ease)}
.filters button.active,.filters button:hover{background:var(--blue);color:#fff;border-color:var(--blue)}

/* Generic content page */
.page-head{padding-block:clamp(2.5rem,5vw,4rem) clamp(2rem,4vw,3rem);border-bottom:1px solid var(--line);position:relative;overflow:hidden}
.page-head::before{content:"";position:absolute;inset:0;background:radial-gradient(800px 400px at 100% 0%,var(--blue-soft) 0%,transparent 60%);opacity:.55;pointer-events:none}
.page-head>*{position:relative}
.page-head .eyebrow{display:inline-block;text-transform:uppercase;letter-spacing:.16em;font-size:.72rem;color:var(--blue);font-weight:500;margin-bottom:1rem;background:rgba(15,40,85,.06);padding:.4rem .9rem;border-radius:999px}
.page-head h1{max-width:24ch;font-size:clamp(2.2rem,4.5vw,3.4rem)}
.page-head .lead{max-width:62ch;margin-top:1.3rem;color:var(--ink-2);font-size:clamp(1.05rem,1.4vw,1.18rem);font-weight:300;line-height:1.55}
.page-head-grid{display:grid;grid-template-columns:1fr .55fr;gap:clamp(1.5rem,4vw,3rem);align-items:end}
.page-head-grid .ph-hero{aspect-ratio:5/4;border-radius:var(--radius-lg);overflow:hidden;box-shadow:var(--shadow);position:relative}
.page-head-grid .ph-hero img{width:100%;height:100%;object-fit:cover;transition:transform 1s var(--ease)}
.page-head-grid .ph-hero:hover img{transform:scale(1.04)}
.page-head-grid .ph-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 50%,rgba(11,22,40,.35) 100%);pointer-events:none}
@media(max-width:820px){.page-head-grid{grid-template-columns:1fr}.page-head-grid .ph-hero{aspect-ratio:16/9}}
/* Page ville avec formulaire d'évaluation dans le premier écran (trafic Google Ads) */
.city-hero{position:relative;isolation:isolate;overflow:hidden;background:var(--blue-2);color:#fff;padding-block:clamp(2.5rem,6vw,5.5rem)}
.city-hero .ch-bg{position:absolute;inset:0;z-index:-2;margin:0}
.city-hero .ch-bg img{width:100%;height:100%;object-fit:cover;object-position:50% 60%}
.city-hero::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(100deg,rgba(0,42,117,.93) 0%,rgba(0,42,117,.78) 38%,rgba(0,42,117,.28) 72%,rgba(11,22,40,.18) 100%)}
.city-hero .eyebrow{display:inline-block;text-transform:uppercase;letter-spacing:.16em;font-size:.72rem;font-weight:500;margin-bottom:1rem;background:rgba(255,255,255,.12);color:#fff;padding:.4rem .9rem;border-radius:999px}
.city-hero h1{color:#fff;max-width:20ch;font-size:clamp(2.2rem,4.5vw,3.5rem)}
.city-hero .lead{max-width:54ch;margin-top:1.3rem;color:rgba(255,255,255,.88);font-size:clamp(1.05rem,1.4vw,1.18rem);font-weight:300;line-height:1.6}
.city-hero .call-btn{border-color:#fff;color:#fff}
.city-hero .call-btn:hover{background:#fff;color:var(--blue)}
.city-hero .call-btn:focus-visible{outline-color:#fff}
.city-hero .cl-proof{color:rgba(255,255,255,.78)}
.city-hero .cl-proof strong{color:#fff}
.city-hero .city-lead{box-shadow:0 2px 6px rgba(0,20,60,.18),0 30px 60px -24px rgba(0,20,60,.55)}
.place-strip{display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:var(--gap);margin-bottom:clamp(1.5rem,3vw,2.5rem)}
.place-strip figure{margin:0}
.place-strip .ps-img{display:block;height:clamp(200px,22vw,300px);border-radius:var(--radius);overflow:hidden;background:var(--surface)}
.place-strip img{width:100%;height:100%;object-fit:cover;transition:transform .8s var(--ease)}
.place-strip a.ps-img:hover img{transform:scale(1.04)}
.place-strip a.ps-img:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.place-strip figcaption{margin-top:.6rem;font-size:.9rem;color:var(--ink-2)}
@media(max-width:760px){.place-strip{grid-template-columns:1fr 1fr}.place-strip figure:first-child{grid-column:1/-1}.place-strip .ps-img{height:150px}.place-strip figure:first-child .ps-img{height:210px}}
.alain-band{background:var(--surface)}
.alain-band .ab-grid{display:grid;grid-template-columns:minmax(260px,.8fr) 1.2fr;gap:clamp(1.5rem,5vw,4.5rem);align-items:center}
.alain-band figure{margin:0;aspect-ratio:4/5;border-radius:var(--radius-lg);overflow:hidden}
.alain-band figure img{width:100%;height:100%;object-fit:cover;object-position:50% 30%}
.alain-band h2{max-width:20ch}
.alain-band .ab-text{color:var(--ink-2);font-size:1.08rem;line-height:1.7;max-width:56ch;margin:1.2rem 0 0}
.alain-band ul{list-style:none;padding:0;margin:1.6rem 0 0;display:grid;gap:.9rem;max-width:60ch}
.alain-band li{padding-left:1.4rem;position:relative;line-height:1.6;color:var(--ink-2)}
.alain-band li::before{content:"";position:absolute;left:0;top:.62em;width:.5rem;height:.5rem;border-radius:50%;background:var(--blue)}
.alain-band li strong{color:var(--ink);font-weight:600}
.alain-band .ab-sign{margin-top:1.6rem;font-size:.92rem;color:var(--muted)}
.alain-band .ab-sign strong{display:block;color:var(--ink);font-size:1.05rem;font-weight:600}
@media(max-width:820px){.alain-band .ab-grid{grid-template-columns:1fr}.alain-band figure{aspect-ratio:4/3;max-height:420px}}
.city-lead-grid{display:grid;grid-template-columns:1fr minmax(320px,.78fr);gap:clamp(1.5rem,4vw,3.5rem);align-items:start}
.city-lead{scroll-margin-top:110px;background:#fff;border:1px solid #d5ddea;border-radius:var(--radius-lg);padding:clamp(1.4rem,3vw,2.2rem);box-shadow:0 1px 2px rgba(11,22,40,.05),0 18px 40px -22px rgba(11,22,40,.28)}
.city-lead .f-fields{display:grid;gap:.9rem}
.prose-lead{margin:2rem 0 2.4rem;color:var(--ink)}
.prop-actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.4rem}
.prop-actions .call-btn{margin-top:0}
.prop-lead-grid{display:grid;grid-template-columns:1fr 1fr;gap:clamp(1.2rem,3vw,2.5rem);align-items:start}
.prop-lead-grid.solo{grid-template-columns:minmax(0,640px)}
.prop-seller{padding:clamp(1.4rem,3vw,2.2rem);display:grid;gap:.9rem;justify-items:start}
.prop-seller p{margin:0;color:var(--ink-2);line-height:1.6}
.prop-seller .call-btn{margin-top:.4rem}
@media(max-width:860px){.prop-lead-grid{grid-template-columns:1fr}}
.prose .prose-lead .cl-title{margin-top:0}
.prose .prose-lead p{margin:0}
.city-lead .f-submit{justify-self:stretch;text-align:center}
.cl-eye{color:var(--blue);font-weight:600;text-transform:uppercase;letter-spacing:.16em;font-size:.72rem}
.cl-title{font-size:clamp(1.35rem,2.2vw,1.7rem);line-height:1.15;margin:0}
.cl-sub{color:var(--ink-2);font-size:.95rem;line-height:1.55;margin:0 0 .3rem}
.call-btn{display:inline-flex;align-items:center;gap:.6rem;margin-top:1.6rem;padding:1rem 1.5rem;border-radius:999px;border:1.5px solid var(--blue);color:var(--blue);font-weight:600;text-decoration:none;transition:background .25s var(--ease),color .25s var(--ease)}
.call-btn:hover{background:var(--blue);color:#fff}
.call-btn:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.call-btn.solid{background:var(--blue);color:#fff}
.call-btn.solid:hover{background:var(--blue-2)}
.cl-proof{display:flex;flex-wrap:wrap;gap:.5rem 1.4rem;margin-top:1.4rem;color:var(--ink-2);font-size:.92rem}
.cl-proof strong{color:var(--ink)}
.cta-band .cta-actions{display:flex;flex-wrap:wrap;gap:.8rem;align-items:center}
.cta-band .call-btn{margin:0;border-color:#fff;color:#fff}
.cta-band .call-btn:hover{background:#fff;color:var(--ink)}
@media(max-width:820px){
  .cta-band{gap:1.4rem}
  .cta-band h2{font-size:clamp(1.6rem,6vw,2rem)}
  .cta-band .cta-actions{flex-direction:column;align-items:stretch;gap:.7rem}
  .cta-band .cta-actions .btn,.cta-band .cta-actions .call-btn{display:flex;justify-content:center;text-align:center;white-space:normal;padding:1rem 1.2rem;min-height:52px}
}
.call-bar{display:none}
@media(max-width:860px){.city-lead-grid{grid-template-columns:1fr}}
@media(max-width:760px){
  .call-bar{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;position:fixed;left:0;right:0;bottom:0;z-index:60;padding:.6rem .75rem calc(.6rem + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);border-top:1px solid var(--line)}
  .call-bar a{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:999px;font-weight:600;font-size:.95rem;text-decoration:none}
  .call-bar .cb-call{background:var(--blue);color:#fff}
  .call-bar .cb-eval{background:var(--ink);color:#fff}
  body.has-call-bar{padding-bottom:76px}
}

.prose{max-width:72ch;font-size:1.02rem;line-height:1.75;color:var(--ink-2)}
.prose>h2{margin-top:3rem;margin-bottom:1rem;color:var(--ink);font-size:clamp(1.5rem,2.4vw,1.9rem);font-weight:400;letter-spacing:-.02em;position:relative;padding-top:1.4rem}
.prose>h2::before{content:"";position:absolute;top:0;left:0;width:44px;height:3px;background:linear-gradient(90deg,var(--blue),var(--blue-hi));border-radius:99px}
.prose>h2:first-child{margin-top:0;padding-top:0}
.prose>h2:first-child::before{display:none}
.prose>h3{margin-top:1.8rem;margin-bottom:.5rem;color:var(--ink);font-size:1.1rem;font-weight:500}
.prose p strong{color:var(--ink);font-weight:500}
.prose>ul,.prose>ol{padding-left:1.3rem;margin:1rem 0}
.prose ul li,.prose ol li{margin-bottom:.5rem;padding-left:.3rem}
.prose ul li::marker{color:var(--blue)}
.prose ol li::marker{color:var(--blue);font-weight:500}
.prose blockquote{margin:1.8rem 0;padding:1.1rem 1.4rem;border-left:3px solid var(--blue);background:var(--surface);border-radius:0 14px 14px 0;font-style:italic;color:var(--ink)}
.prose blockquote cite{display:block;margin-top:.7rem;font-size:.82rem;color:var(--muted);font-style:normal;text-transform:uppercase;letter-spacing:.06em;font-weight:500}
.prose table{margin:1.5rem 0;border-radius:14px;overflow:hidden;border:1px solid var(--line);box-shadow:var(--shadow-xs);width:100%;border-collapse:separate;border-spacing:0}
.prose table th{background:var(--ink);color:#fff;font-weight:500;font-size:.78rem;text-transform:uppercase;letter-spacing:.05em;padding:.85rem 1rem;text-align:left}
.prose table td{padding:.85rem 1rem;border-bottom:1px solid var(--line);background:#fff;font-size:.93rem}
.prose table tr:last-child td{border-bottom:0}
.prose table tr:nth-child(even) td{background:var(--surface)}
.table-scroll{overflow-x:auto;margin:1.5rem 0}
.table-scroll table{margin:0}

/* Step cards (numbered) */
.steps{display:grid;gap:1.1rem;margin:2rem 0;counter-reset:s}
.step{display:grid;grid-template-columns:auto 1fr;gap:1.3rem;background:#fff;border:1px solid var(--line);border-radius:18px;padding:1.6rem clamp(1.1rem,2vw,1.8rem);position:relative;transition:transform .4s var(--ease),box-shadow .4s var(--ease),border-color .3s var(--ease);box-shadow:var(--shadow-xs);counter-increment:s}
.step:hover{transform:translateY(-2px);box-shadow:var(--shadow-sm);border-color:transparent}
.step::before{content:counter(s);background:linear-gradient(160deg,var(--blue) 0%,var(--blue-hi) 100%);color:#fff;width:48px;height:48px;border-radius:14px;display:grid;place-items:center;font-size:1.3rem;font-weight:500;font-variant-numeric:tabular-nums;box-shadow:0 4px 12px -2px rgba(15,40,85,.25);flex-shrink:0}
.step h3{margin:0 0 .4rem;font-size:1.12rem;font-weight:500;color:var(--ink);letter-spacing:-.005em}
.step p{margin:0;color:var(--ink-2);line-height:1.65;font-size:.95rem}
.step p + p{margin-top:.5rem}
.step .meta{font-size:.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin-top:.5rem;font-weight:500}
@media(max-width:540px){.step{grid-template-columns:1fr;gap:.7rem;padding:1.3rem 1.1rem}.step::before{width:40px;height:40px;font-size:1.1rem;border-radius:12px}}

/* Info boxes & callouts */
.callout{display:grid;grid-template-columns:auto 1fr;gap:1rem;background:var(--blue-soft);border-radius:14px;padding:1.1rem 1.3rem;margin:1.5rem 0;border-left:3px solid var(--blue)}
.callout.warn{background:#fdf3f1;border-left-color:#c8364a}
.callout.success{background:#f0faf4;border-left-color:#0f8c5b}
.callout .ico{font-size:1.3rem;line-height:1;flex-shrink:0;margin-top:.1rem}
.callout p{margin:0;color:var(--ink);font-size:.95rem;line-height:1.6}
.callout p+p{margin-top:.4rem}
.callout strong{color:var(--blue);font-weight:500}
.callout.warn strong{color:#c8364a}
.callout.success strong{color:#0f8c5b}

/* Stat callouts inline */
.stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.9rem;margin:1.5rem 0}
.stat-mini{background:#fff;border:1px solid var(--line);border-radius:14px;padding:1.1rem;border-left:3px solid var(--blue);box-shadow:var(--shadow-xs)}
.stat-mini .n{font-size:1.55rem;font-weight:400;letter-spacing:-.02em;color:var(--blue);font-variant-numeric:tabular-nums;line-height:1}
.stat-mini .l{font-size:.76rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-top:.35rem;line-height:1.3}

/* Comparison grid */
.compare{display:grid;grid-template-columns:1fr 1fr;gap:.9rem;margin:1.5rem 0}
.compare-col{background:#fff;border:1px solid var(--line);border-radius:14px;padding:1.3rem 1.4rem}
.compare-col.good{border-top:3px solid #0f8c5b}
.compare-col.bad{border-top:3px solid #c8364a}
.compare-col h4{font-size:.82rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:0 0 .7rem;font-weight:500}
.compare-col.good h4{color:#0f8c5b}
.compare-col.bad h4{color:#c8364a}
.compare-col ul{margin:0;padding-left:1.1rem;color:var(--ink-2);font-size:.92rem;line-height:1.6}
.compare-col li{margin-bottom:.4rem}
@media(max-width:600px){.compare{grid-template-columns:1fr}}

/* Image figures */
.figure{margin:1.8rem 0;border-radius:18px;overflow:hidden;position:relative;box-shadow:var(--shadow-sm)}
.figure img{width:100%;display:block;aspect-ratio:16/9;object-fit:cover}
.figure figcaption{position:absolute;left:1rem;bottom:1rem;right:1rem;background:rgba(255,255,255,.94);backdrop-filter:blur(8px);padding:.6rem .95rem;border-radius:10px;font-size:.83rem;color:var(--ink);max-width:fit-content}

/* Section break */
.break{display:flex;align-items:center;gap:1rem;margin:2.2rem 0 1.5rem}
.break::before,.break::after{content:"";flex:1;height:1px;background:var(--line)}
.break span{font-size:.72rem;text-transform:uppercase;letter-spacing:.16em;color:var(--muted);font-weight:500}

.two-col{display:grid;grid-template-columns:1.3fr .7fr;gap:clamp(1.5rem,4vw,3rem);align-items:start}
.two-col>*{min-width:0}
@media(max-width:900px){.two-col{grid-template-columns:1fr}}

/* Neighborhood cards */
.n-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:var(--gap)}
.n-card{background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:1.5rem;transition:all .4s var(--ease)}
.n-card:hover{border-color:var(--blue);transform:translateY(-2px);box-shadow:var(--shadow-sm)}
.n-card h3{margin-bottom:.4rem}
.n-card .cnt{font-size:.8rem;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}

/* Footer */
.footer{background:var(--ink);color:#cbd5ea;padding:clamp(3rem,5vw,4.5rem) 0 2rem;margin-top:clamp(3rem,6vw,5rem)}
.footer{border-top-left-radius:var(--radius-lg);border-top-right-radius:var(--radius-lg)}
.f-grid{display:grid;grid-template-columns:1.2fr 1fr 1fr 1fr;gap:clamp(1.5rem,3vw,2.5rem);align-items:start}
.footer h4{color:#fff;font-size:.82rem;text-transform:uppercase;letter-spacing:.14em;margin-bottom:1rem;font-weight:500}
.footer ul{list-style:none;padding:0;margin:0}
.footer li{margin-bottom:.5rem;font-size:.92rem}
.footer a{color:#cbd5ea;transition:color .25s var(--ease)}
.footer a:hover{color:#fff}
.f-brand{display:flex;flex-direction:column;gap:1.2rem;align-items:flex-start}
.f-brand img{width:auto;max-width:200px}
.f-remax-crystal{background:#fff;padding:.65rem .9rem;border-radius:8px;height:auto !important}
.f-eyebrow{font-size:.78rem;text-transform:uppercase;letter-spacing:.14em;color:#fff;font-weight:500;margin-bottom:.9rem;display:inline-flex;align-items:center;gap:.4rem}
.f-address{font-style:normal;font-size:.9rem;line-height:1.7;color:#cbd5ea}
.f-address .f-line{display:block;margin-top:.4rem}
.f-address a{color:#cbd5ea;text-decoration:underline;text-decoration-color:rgba(203,213,234,.3);text-underline-offset:3px}
.f-social{display:flex;gap:.6rem;margin-bottom:.4rem}
.f-social-link{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;transition:background .25s var(--ease),transform .3s var(--ease-spring)}
.f-social-link:hover{background:#fff;color:var(--ink);transform:translateY(-2px)}

.f-bottom{margin-top:3rem;padding-top:1.5rem;border-top:1px solid rgba(255,255,255,.08);display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;font-size:.78rem;color:#7a8aa8;line-height:1.6}
.f-bottom-legal{max-width:78ch}
.f-bottom-legal a{color:#9aabc7;text-decoration:underline;text-decoration-color:rgba(154,171,199,.3);text-underline-offset:3px}
.f-bottom-legal .f-divider{margin:0 .35rem;opacity:.5}
.f-bottom-credit{font-size:.75rem;color:#7a8aa8;text-transform:uppercase;letter-spacing:.12em}
.f-bottom-credit a{color:#cbd5ea}
.f-bottom-credit strong{font-weight:600;letter-spacing:.02em}
@media(max-width:900px){.f-grid{grid-template-columns:1fr 1fr}.f-bottom{flex-direction:column;align-items:flex-start}}
@media(max-width:540px){.f-grid{grid-template-columns:1fr}}

/* Lead qualifier — segmente vendeur awareness/consideration/decision */
.lq{background:linear-gradient(160deg,#fff 0%,var(--blue-soft) 100%);border-radius:var(--radius-lg);padding:clamp(2rem,4vw,3.5rem);position:relative;overflow:hidden;box-shadow:var(--shadow-sm),inset 0 1px 0 rgba(255,255,255,.7);border:1px solid rgba(255,255,255,.5)}
.lq--framed{border:1.5px solid var(--blue);box-shadow:var(--shadow-sm),inset 0 1px 0 rgba(255,255,255,.7),0 0 0 1px rgba(0,61,165,.05)}

/* Section fond gris pâle pour le questionnaire vendeur */
.lq-section{background:var(--surface);padding-block:clamp(2.5rem,5vw,4.5rem)}

/* Bandeau preuves — entre hero et questionnaire vendeur */
.proof-bar{padding-block:clamp(1.4rem,3vw,2.2rem);background:linear-gradient(180deg,#fafbfd 0%,var(--surface) 100%);border-top:1px solid #eef2f8;border-bottom:1px solid #eef2f8;margin-block:clamp(.5rem,1.5vw,1rem)}
.proof-grid{display:grid;grid-template-columns:repeat(4,1fr);align-items:center;gap:1rem}
.proof-item{display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 .6rem;position:relative}
.proof-item+.proof-item::before{content:"";position:absolute;left:0;top:50%;transform:translateY(-50%);width:1px;height:36px;background:#dde3ed}
.proof-stars{color:#f5a623;font-size:.95rem;letter-spacing:.12em;margin-bottom:.4rem}
.proof-ico{color:var(--blue);margin-bottom:.4rem;display:block}
.proof-v{font-size:clamp(.95rem,1.3vw,1.05rem);font-weight:500;color:var(--blue);letter-spacing:-.005em;line-height:1.2}
.proof-l{font-size:.78rem;color:var(--muted);margin-top:.3rem;letter-spacing:.02em;line-height:1.35}
@media(max-width:760px){.proof-grid{grid-template-columns:repeat(2,1fr);gap:1.4rem 1rem}.proof-item+.proof-item::before{display:none}}
.lq::after{content:"";position:absolute;top:-30%;right:-10%;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.6) 0%,transparent 60%);pointer-events:none}
.lq>*{position:relative;z-index:1}
.lq-head{text-align:center;max-width:42ch;margin:0 auto clamp(1.6rem,3vw,2.4rem)}
.lq-head .eye{text-transform:uppercase;letter-spacing:.18em;font-size:.72rem;color:var(--blue);font-weight:500;margin-bottom:.8rem}
.lq-head h2{font-size:clamp(1.8rem,3.2vw,2.6rem);font-weight:400;letter-spacing:-.02em;color:var(--ink)}
.lq-head h2 em{font-style:normal;font-weight:600;color:var(--blue)}
.lq-head p{margin-top:.8rem;color:var(--ink-2);font-size:1.05rem}
.lq-stage{display:none;animation:lqIn .5s var(--ease)}
.lq-stage.on{display:grid}
.lq-stage[data-stage="1"],.lq-stage[data-stage="2"],.lq-stage[data-stage="3"]{grid-template-columns:1.25fr 1fr;gap:clamp(2rem,5vw,4rem);align-items:center;position:relative}
.lq-stage[data-stage="1"]::before,.lq-stage[data-stage="2"]::before,.lq-stage[data-stage="3"]::before{content:"";position:absolute;left:calc(50% - 0.5px);top:8%;bottom:8%;width:1px;background:linear-gradient(180deg,transparent,rgba(15,42,90,.15),transparent)}
.lq-qside{padding-right:clamp(0rem,2vw,1.5rem)}
.lq-step-tag{display:inline-flex;align-items:center;gap:.5rem;padding:.45rem 1rem .45rem .55rem;background:rgba(15,42,90,.06);color:var(--blue);border-radius:999px;font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;font-weight:600;margin-bottom:1.2rem;border:1px solid rgba(15,42,90,.1)}
.lq-step-tag::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--blue);box-shadow:0 0 0 4px rgba(15,42,90,.12)}
.lq-progress{display:flex;gap:.4rem;margin-bottom:1.6rem}
.lq-progress span{width:42px;height:4px;border-radius:999px;background:rgba(15,42,90,.15);transition:background .4s var(--ease)}
.lq-progress span.on{background:var(--blue)}
@keyframes lqIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.lq-q{margin:0;font-size:clamp(1.4rem,2.4vw,1.9rem);font-weight:400;letter-spacing:-.02em;color:var(--ink);line-height:1.2;max-width:26ch}
.lq-opts{display:grid;gap:.55rem;padding-left:clamp(0rem,2vw,1.2rem)}
@media(max-width:760px){.lq-stage[data-stage="1"],.lq-stage[data-stage="2"],.lq-stage[data-stage="3"]{grid-template-columns:1fr;gap:1.4rem}.lq-stage[data-stage="1"]::before,.lq-stage[data-stage="2"]::before,.lq-stage[data-stage="3"]::before{display:none}.lq-qside{padding-right:0}.lq-q{max-width:none}}
.lq-opt{background:#fff;border:1px solid var(--line);border-radius:12px;padding:.82rem 1.05rem;text-align:left;font:inherit;font-size:.88rem;color:var(--ink);cursor:pointer;transition:transform .25s var(--ease-spring),box-shadow .25s var(--ease),border-color .25s var(--ease);display:flex;align-items:center;gap:.8rem}
.lq-opt:hover{transform:translateY(-2px);border-color:var(--blue);box-shadow:0 6px 22px rgba(15,42,90,.12)}
.lq-opt .dot{width:17px;height:17px;border-radius:50%;border:2px solid var(--line);flex-shrink:0;transition:all .25s var(--ease)}
.lq-opt:hover .dot{border-color:var(--blue);background:radial-gradient(circle,var(--blue) 40%,transparent 45%)}
.lq-result{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(1.6rem,4vw,3.2rem);align-items:center;max-width:980px;margin:0 auto;padding:.5rem 0;position:relative}
.lq-result::before{content:"";position:absolute;left:50%;top:10%;bottom:10%;width:1px;background:linear-gradient(180deg,transparent,rgba(15,42,90,.15),transparent)}
.lq-result .lq-left{padding-right:clamp(0rem,2vw,1.5rem)}
.lq-result .badge{display:inline-flex;align-items:center;gap:.5rem;padding:.45rem 1rem .45rem .55rem;background:rgba(15,42,90,.06);color:var(--blue);border-radius:999px;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;font-weight:600;margin-bottom:1.3rem;border:1px solid rgba(15,42,90,.1)}
.lq-result .badge::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--blue);box-shadow:0 0 0 4px rgba(15,42,90,.12)}
.lq-result h3{font-size:clamp(1.6rem,3vw,2.4rem);font-weight:400;letter-spacing:-.022em;line-height:1.15;color:var(--ink);max-width:18ch}
.lq-result h3 em{font-style:normal;font-weight:600;color:var(--blue)}
.lq-result .lq-right{display:flex;flex-direction:column;gap:1.4rem;align-items:flex-start}
.lq-result p{color:var(--ink-2);font-size:1.02rem;line-height:1.7;margin:0;max-width:38ch}
.lq-result .lq-cta{display:inline-flex;align-items:center;gap:1rem;background:linear-gradient(160deg,var(--ink) 0%,oklch(15% 0.08 258) 100%);color:#fff;padding:1.1rem 1.2rem 1.1rem 1.8rem;border-radius:999px;font-weight:500;transition:transform .35s var(--ease-spring),box-shadow .35s var(--ease);box-shadow:var(--shadow-sm);font-size:1rem}
.lq-result .lq-cta:hover{transform:translateY(-3px);color:#fff;box-shadow:var(--shadow)}
.lq-result .lq-cta .arrow{width:38px;height:38px;border-radius:999px;background:#fff;color:var(--ink);display:grid;place-items:center;transition:transform .3s var(--ease-spring);flex-shrink:0}
.lq-result .lq-cta:hover .arrow{transform:translateX(4px)}
.lq-restart{margin-top:.2rem;background:none;border:0;color:var(--muted);font:inherit;font-size:.85rem;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(15,42,90,.2);text-underline-offset:3px;align-self:flex-start;padding:0}
.lq-restart:hover{color:var(--blue);text-decoration-color:var(--blue)}
@media(max-width:760px){.lq-result{grid-template-columns:1fr;gap:1.4rem;text-align:left}.lq-result::before{display:none}.lq-result h3{max-width:none}.lq-result .lq-left{padding-right:0}}
@media(max-width:540px){.lq-opt{padding:1.1rem 1.2rem;font-size:.95rem;min-height:56px;gap:1rem}.lq-progress span{width:36px}}

/* ============================================================
   MOBILE POLISH — calibrations < 540px (smartphones standard)
   Senior mobile design : touch targets ≥ 48px, typographie
   confortable, padding adapté pour ne pas étouffer le contenu
   ============================================================ */
@media(max-width:540px){
  /* Headings — éviter le mur de texte */
  h1{font-size:clamp(2rem,8vw,2.6rem);line-height:1.1;letter-spacing:-.025em}
  h2{font-size:clamp(1.5rem,6vw,2rem);line-height:1.15}
  p{line-height:1.6}

  /* Hero — photo moins dominante sur petit écran */
  .hero-photo{min-height:420px;border-radius:clamp(18px,5vw,28px)}
  .hero-photo .p-tag{bottom:5.8rem;font-size:.68rem;letter-spacing:.08em;padding:.4rem .85rem}
  .hero-photo .p-caption{font-size:.95rem;bottom:1.4rem;left:1.2rem;right:1.2rem;line-height:1.4}

  /* Hero card — éviter que le H1 prenne toute la place */
  .hero-card{padding:1.6rem 1.4rem}
  .hero-cities{gap:.4rem}
  .hero-cities span{font-size:.78rem;padding:.32rem .7rem}

  /* Hero CTA dark — proportions confortables */
  .hero-cta{padding:1.2rem 1.3rem}
  .hero-cta strong{font-size:1rem;line-height:1.3}
  .hero-cta small{font-size:.76rem;margin-top:.25rem}
  .hero-cta .arrow{width:42px;height:42px;flex-shrink:0}

  /* Nav — burger touch target */
  .nav{padding:.75rem 1rem;gap:.75rem}
  .nav-burger{font-size:1.6rem;padding:.4rem .6rem;min-height:44px;min-width:44px;display:grid;place-items:center}
  .nav-cta{padding:.65rem 1rem .65rem .85rem;font-size:.85rem}

  /* Stats grid (section dark) — chiffres plus serrés */
  .stat{padding:1.3rem 1.2rem}
  .stat .n{font-size:1.9rem}
  .stat .l{font-size:.8rem;line-height:1.35}

  /* Proof bar — texte plus lisible */
  .proof-bar{padding-block:1.5rem}
  .proof-grid{gap:1.6rem 1rem}
  .proof-v{font-size:.95rem}
  .proof-l{font-size:.74rem;line-height:1.4}

  /* Reviews — slider plus compact */
  .reviews{padding:1.8rem 1.4rem}
  .reviews-head{padding-bottom:1rem;margin-bottom:1.3rem}
  .reviews-title{font-size:.95rem}
  .review-q{font-size:1.2rem;margin-bottom:1.3rem;line-height:1.45}
  .reviews-prev,.reviews-next{width:42px;height:42px}
  .reviews-cta{padding-top:1.4rem;margin-top:1.5rem}
  .reviews-write{font-size:1rem;padding:.9rem 1.2rem;text-align:left;line-height:1.35;border-radius:18px}

  /* Property cards — éviter de prendre toute la hauteur viewport */
  .prop-grid{gap:1rem}
  .pcard .body{padding:1rem 1.1rem 1.2rem}
  .pcard .addr{font-size:1rem}
  .pcard .price{font-size:1.3rem}

  /* Lead qualifier (questionnaire) — déjà géré au-dessus mais on raffine */
  .lq{padding:1.6rem 1.3rem}
  .lq-head{margin-bottom:1.5rem}
  .lq-step-tag{font-size:.68rem;padding:.4rem .9rem .4rem .5rem;margin-bottom:1rem}
  .lq-q{font-size:1.3rem;line-height:1.25}
  .lq-opts{gap:.7rem}

  /* CTA bands — pleins largeur, padding fluide */
  .cta-band{padding:1.6rem 1.4rem;gap:1rem}
  .cta-band h2{font-size:1.3rem;line-height:1.2}
  .cta-band .btn{width:100%;text-align:center}

  /* About grid — photo + texte */
  .about-photo{aspect-ratio:5/4;border-radius:clamp(18px,5vw,28px)}

  /* Vidéo grid — meilleurs touch targets */
  .vid{aspect-ratio:9/14}
  .vid .t{font-size:.85rem;padding:.7rem .9rem}
  .vid .play{width:48px;height:48px;font-size:1rem}

  /* Footer — espacement plus tight */
  .footer{padding-top:2.5rem}
  .f-grid{gap:2rem}
  .f-bottom{font-size:.78rem;gap:.6rem}
  .f-bottom-legal{line-height:1.55}

  /* Agency bar — pile verticale propre */
  .agency-bar-inner{flex-direction:row;flex-wrap:wrap;justify-content:center;gap:.15rem .55rem;padding:.45rem var(--pad);text-align:center}
  .agency-bar-sep{display:none}
  .agency-bar-logo{height:20px}
  .agency-bar-meta{flex-basis:auto !important;margin:0 !important}
  .agency-bar-addr{order:5;flex-basis:100% !important;font-size:.72rem;color:var(--muted)}
  .agency-bar-tel{font-size:.82rem;padding:0;margin:0}

  /* Section padding — plus respectueux du viewport */
  section{padding-block:clamp(2rem,7vw,3rem)}
}

/* Respect prefers-reduced-motion — pause auto-play du slider */
@media (prefers-reduced-motion: reduce){
  .review-card{transition:opacity .15s linear,transform .15s linear}
  .reviews-prev,.reviews-next,.reviews-dot,.reviews-write{transition:none}
}

/* Reveal anim on scroll */
@media (prefers-reduced-motion: no-preference) {
  .reveal{opacity:.001;transform:translateY(16px);transition:opacity .9s var(--ease),transform .9s var(--ease)}
  .reveal.in{opacity:1;transform:none}
}

/* Page ville : avis de clients du secteur, ventes, lien depuis les fiches */
.city-quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:var(--gap)}
.city-quote{margin:0;background:var(--blue-soft);border-radius:var(--radius-lg);padding:clamp(1.5rem,3vw,2.25rem)}
.city-quote p{font-size:1.05rem;line-height:1.6;color:var(--ink)}
.city-quote footer{margin-top:1rem;font-size:.85rem;color:var(--muted)}
.city-quote footer a{color:var(--blue);text-decoration:underline;text-decoration-color:rgba(15,42,90,.3)}
.city-note{margin-top:1rem;font-size:.85rem;color:var(--muted);max-width:70ch}
.city-link-box{margin-top:3rem;padding:1.5rem clamp(1.25rem,3vw,2rem);border:1px solid var(--line);border-radius:var(--radius);display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap}
.city-link-box p{color:var(--ink-2);max-width:60ch;line-height:1.55}
.city-link-box a{color:var(--blue);font-weight:500;border-bottom:1px solid var(--blue);padding-bottom:2px}
`;

const JS = `
// Smooth scroll + reveal + video hover-play
document.addEventListener('DOMContentLoaded',()=>{
  const io=new IntersectionObserver((es)=>{for(const e of es){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}},{threshold:.01,rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
  // Safety fallback — make everything visible after 2s in case JS stalls
  setTimeout(()=>document.querySelectorAll('.reveal:not(.in)').forEach(el=>el.classList.add('in')),1500);

  // Video hover preview (muted) + click → modal fullscreen with sound
  const modal=document.createElement('div');
  modal.className='vid-modal';
  modal.innerHTML='<button class="close" aria-label="Fermer">✕</button><video controls playsinline></video>';
  document.body.appendChild(modal);
  const modalVid=modal.querySelector('video');
  const closeModal=()=>{modal.classList.remove('open'); modalVid.pause(); modalVid.removeAttribute('src'); modalVid.load();};
  modal.querySelector('.close').addEventListener('click',closeModal);
  modal.addEventListener('click',(e)=>{if(e.target===modal)closeModal();});
  document.addEventListener('keydown',(e)=>{if(e.key==='Escape')closeModal();});

  document.querySelectorAll('.vid').forEach(card=>{
    const v=card.querySelector('video');
    if(!v) return;
    v.muted=true; v.playsInline=true; v.loop=true;
    card.addEventListener('mouseenter',()=>v.play().catch(()=>{}));
    card.addEventListener('mouseleave',()=>{v.pause(); v.currentTime=0});
    card.addEventListener('click',(e)=>{
      e.preventDefault();
      const src=v.querySelector('source')?.src; if(!src) return;
      modalVid.src=src.split('#')[0];
      modal.classList.add('open');
      modalVid.currentTime=0;
      modalVid.play().catch(()=>{});
    });
  });

  // Donut animate
  document.querySelectorAll('.donut').forEach(d=>{
    const v=parseFloat(d.dataset.v||0);
    requestAnimationFrame(()=>d.style.setProperty('--v',v));
  });

  // Property photo lightbox
  const gal=document.querySelector('.gal[data-photos]');
  if(gal){
    let photos=[];
    try{photos=JSON.parse(gal.dataset.photos);}catch{photos=[];}
    if(photos.length){
      const lb=document.createElement('div');
      lb.className='lb';
      lb.innerHTML=
        '<div class="lb-head"><span class="lb-count"></span><button class="lb-close" aria-label="Fermer">✕</button></div>'+
        '<div class="lb-stage"><button class="lb-nav prev" aria-label="Précédent">‹</button><img alt=""><button class="lb-nav next" aria-label="Suivant">›</button></div>'+
        '<div class="lb-thumbs"></div>';
      document.body.appendChild(lb);
      const stage=lb.querySelector('.lb-stage img');
      const count=lb.querySelector('.lb-count');
      const prev=lb.querySelector('.lb-nav.prev');
      const next=lb.querySelector('.lb-nav.next');
      const thumbsEl=lb.querySelector('.lb-thumbs');
      thumbsEl.innerHTML=photos.map((u,i)=>'<button type="button" class="lb-thumb" data-i="'+i+'"><img src="'+u+'" loading="lazy" alt=""></button>').join('');
      let idx=0;
      function show(i){
        idx=Math.max(0,Math.min(photos.length-1,i));
        stage.src=photos[idx];
        count.textContent=(idx+1)+' / '+photos.length;
        prev.disabled=idx===0; next.disabled=idx===photos.length-1;
        thumbsEl.querySelectorAll('.lb-thumb').forEach((t,j)=>t.classList.toggle('active',j===idx));
        const active=thumbsEl.querySelector('.lb-thumb.active');
        if(active)active.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
      }
      function open(i){show(i||0);lb.classList.add('open');document.body.style.overflow='hidden';}
      function close(){lb.classList.remove('open');document.body.style.overflow='';}
      gal.querySelectorAll('[data-open-lightbox]').forEach(el=>{
        el.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(+el.dataset.openLightbox||0);});
      });
      lb.querySelector('.lb-close').addEventListener('click',close);
      prev.addEventListener('click',()=>show(idx-1));
      next.addEventListener('click',()=>show(idx+1));
      thumbsEl.addEventListener('click',e=>{const b=e.target.closest('.lb-thumb');if(b)show(+b.dataset.i);});
      document.addEventListener('keydown',e=>{
        if(!lb.classList.contains('open'))return;
        if(e.key==='Escape')close();
        if(e.key==='ArrowLeft')show(idx-1);
        if(e.key==='ArrowRight')show(idx+1);
      });
      // Swipe sur mobile
      let touchX=null;
      lb.querySelector('.lb-stage').addEventListener('touchstart',e=>{touchX=e.touches[0].clientX;},{passive:true});
      lb.querySelector('.lb-stage').addEventListener('touchend',e=>{
        if(touchX===null)return;
        const dx=e.changedTouches[0].clientX-touchX;
        if(dx>50)show(idx-1); else if(dx<-50)show(idx+1);
        touchX=null;
      });
    }
  }

  // Property filters
  const fb=document.querySelectorAll('[data-filter]');
  if(fb.length){
    fb.forEach(b=>b.addEventListener('click',()=>{
      fb.forEach(x=>x.classList.remove('active')); b.classList.add('active');
      const f=b.dataset.filter;
      document.querySelectorAll('[data-prop]').forEach(c=>{
        if(f==='all'||c.dataset.prop.includes(f)) c.style.display='';
        else c.style.display='none';
      });
    }));
  }
});
`;

// --- Write CSS/JS ---
fs.mkdirSync(path.join(SITE,'assets'), { recursive: true });
// Empreinte de contenu dans l'URL : /assets/ est servi en cache « immutable » (vercel.json),
// sans elle les visiteurs déjà venus garderaient l'ancien CSS/JS jusqu'à un an.
const ASSET_V = {
  css: crypto.createHash('md5').update(CSS).digest('hex').slice(0, 10),
  js: crypto.createHash('md5').update(JS).digest('hex').slice(0, 10),
};
fs.writeFileSync(path.join(SITE,'assets','site.css'), CSS);
fs.writeFileSync(path.join(SITE,'assets','site.js'), JS);

// --- Copy photos/videos/brand ---
function copyDir(from, to){
  if (!fs.existsSync(from)) {
    console.log(`(skip) ${from} introuvable — non copié`);
    return;
  }
  fs.mkdirSync(to,{recursive:true});
  for (const f of fs.readdirSync(from)) {
    const s = path.join(from,f), d = path.join(to,f);
    if (fs.statSync(s).isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s,d);
  }
}
copyDir(path.join(ROOT,'photos'), path.join(SITE,'photos'));
copyDir(path.join(ROOT,'videos'), path.join(SITE,'videos'));
copyDir(path.join(ROOT,'brand_assets'), path.join(SITE,'brand_assets'));

// --- Utility formatters ---
const fmtPrice = p => p ? `${p.toLocaleString('fr-CA')} $` : 'Prix sur demande';
const fmtNum = n => (n||0).toLocaleString('fr-CA');

// --- Helpers ---
function writePage(relpath, html) {
  const out = path.join(SITE, relpath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

// --- Propriétés vendues à afficher (depuis l'archive) ---
const soldProperties = Object.entries(soldArchive).map(([mls, entry]) => ({
  ...entry.data,
  sold: true,
  soldDate: entry.soldDate
}));
// Liste complète pour génération de pages + cartes
const allProperties = [...properties, ...soldProperties];

// Re-applique les overrides à allProperties (couvre actives + vendues archivées)
const PROPERTY_OVERRIDES_FULL = {
  '21147996': { city: 'Boisbriand', typeLabel: 'Maison de ville' },
  '21784930': { typeLabel: 'Maison unifamiliale' }
};
for (const p of allProperties) {
  const o = PROPERTY_OVERRIDES_FULL[p.mls];
  if (!o) continue;
  if (o.city) p.city = o.city;
  if (o.typeLabel) p.typeLabel = o.typeLabel;
  p.slug = `${p.mls}-${slug(p.street)}-${slug(p.city)}`;
}

// --- HOMEPAGE — priorité Blainville/Sainte-Thérèse, fallback autres ---
const PRIORITY_CITIES = ['Blainville', 'Sainte-Thérèse'];
const isPriority = p => PRIORITY_CITIES.includes(p.city);
const priorityProps = allProperties.filter(isPriority);
const otherProps = allProperties.filter(p => !isPriority(p));
const HOME_COUNT = 3;
const topProps = priorityProps.length >= HOME_COUNT
  ? priorityProps.slice(0, HOME_COUNT)
  : [...priorityProps, ...otherProps].slice(0, HOME_COUNT);
const videos = [
  { file: 'AVANTAGE-REMAX.mp4', title: "L'avantage RE/MAX" },
  { file: 'AVENIR-IMMOBILIER.mp4', title: "L'avenir de l'immobilier" },
  { file: 'IMPORTANTE-FINALE.mp4', title: "Étapes importantes" },
  { file: 'FLUCTUATION-FINALE.mp4', title: "Fluctuations du marché" },
  { file: 'ARRETER-TRAVAILLER.mp4', title: "Arrêter de travailler" }
];

const homeJsonld = JSON.stringify({
  "@context":"https://schema.org","@type":"RealEstateAgent",
  "name":"Alain Brunelle","url":"https://www.alainbrunelle.com",
  "image":"https://www.alainbrunelle.com/photos/P21_5407-Edit.jpg",
  "telephone":"+1-450-430-4207","priceRange":"$$",
  "address":{"@type":"PostalAddress","addressLocality":"Sainte-Thérèse","addressRegion":"QC","addressCountry":"CA"},
  "areaServed":["Sainte-Thérèse","Blainville","Saint-Eustache","Rosemère","Boisbriand","Mirabel"]
});

const homeBody = `
<section class="hx" aria-labelledby="hx-title">
  <div class="hx-grid">
    <div class="hx-text">
      <p class="hx-kicker"><img src="/brand_assets/digital_ballon.png" alt="" width="18" height="20">RE/MAX CRYSTAL, Sainte-Thérèse</p>
      <h1 id="hx-title"><span class="hx-name">Alain Brunelle,</span><span class="hx-role">courtier immobilier</span></h1>
      <h2 class="hx-sub">35 ans d'expérience à votre service à Blainville et à <span class="nw">Sainte-Thérèse</span>.</h2>
      <div class="hx-actions">
        <a class="hx-btn hx-write" href="/vendre/evaluation-gratuite/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V20H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10 20v-5h4v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Évaluation gratuite</a>
        ${obscuredPhone({ cls: 'hx-btn hx-call', prefix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5 9 3l1.6 4.2-2.1 1.4a11 11 0 0 0 6.9 6.9l1.4-2.1L21 15l-.5 2.4A2.5 2.5 0 0 1 18 19.5 15.5 15.5 0 0 1 4.5 6a2.5 2.5 0 0 1 2.1-2.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span class="hx-call-k">Appelez-moi</span>', label: '514 972-4207' })}
      </div>
      <p class="hx-reassure">C'est moi qui réponds, et je vous rappelle en moins de 24 h. Sans pression, sans engagement.</p>
    </div>
    <figure class="hx-photo">
      <img src="/photos/alain/hero-alain-1800.jpg" srcset="/photos/alain/hero-alain-900.jpg 900w, /photos/alain/hero-alain-1800.jpg 1800w" sizes="(max-width: 860px) 100vw, 55vw" width="1800" height="1200" alt="Alain Brunelle, courtier immobilier à Blainville et Sainte-Thérèse" fetchpriority="high">
      <figcaption class="hx-badge"><span class="hx-stars" aria-hidden="true">★★★★★</span><strong>4,9 sur Google</strong><span>46 avis · 3 000+ transactions</span></figcaption>
    </figure>
  </div>
</section>

<section class="proof-bar reveal" aria-label="Preuves de crédibilité">
  <div class="container proof-grid">
    <div class="proof-item">
      <div class="proof-stars" aria-hidden="true">★★★★★</div>
      <div class="proof-v">4,9 / 5</div>
      <div class="proof-l">46 avis Google vérifiés</div>
    </div>
    <div class="proof-item">
      <svg class="proof-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h2a2 2 0 0 1 0 4h-2M7 5H5a2 2 0 0 0 0 4h2"/></svg>
      <div class="proof-v">Top 5 %</div>
      <div class="proof-l">RE/MAX Québec · 20 ans</div>
    </div>
    <div class="proof-item">
      <svg class="proof-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>
      <div class="proof-v">OACIQ</div>
      <div class="proof-l">Membre · permis D6020</div>
    </div>
    <div class="proof-item">
      <svg class="proof-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h18M6 16V8m6 8V4m6 12v-6"/></svg>
      <div class="proof-v">Centris · APCIQ</div>
      <div class="proof-l">Données officielles</div>
    </div>
  </div>
</section>

<section class="section-light">
<div class="container">
  <div class="reviews reveal" id="gbp-reviews">
    <div class="reviews-head">
      <div class="reviews-meta">
        <svg class="g-logo" width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.6 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.2 5.2C41.4 35.1 44 30 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        <div>
          <div class="reviews-title">Avis Google vérifiés</div>
          <div class="reviews-stars" aria-label="Note de 4,9 sur 5, 46 avis">
            <span>★</span><span>★</span><span>★</span><span>★</span><span>★</span>
            <span class="reviews-rating">4,9 · 46 avis</span>
          </div>
        </div>
      </div>
      <a class="reviews-link" href="https://share.google/NTRzJq4dwAhYvneS9" target="_blank" rel="noopener">Voir tous les avis →</a>
    </div>

    <div class="reviews-track" data-active="0">
      <article class="review-card on">
        <div class="review-stars">★★★★★</div>
        <p class="review-q">« Très bon service et très professionnel. Il nous dit la vérité sur le prix de vente et d'achat. Il a très bien négocié l'achat de notre dernière propriété, nous sommes très satisfaits. Nous avons vendu 2 maisons et acheté 1 condo avec lui. Je vous le recommande. »</p>
        <footer class="review-who">
          <div class="review-avatar" aria-hidden="true">M</div>
          <div><strong>Marie-Michelle Guay</strong><span>Local Guide</span></div>
        </footer>
      </article>
      <article class="review-card">
        <div class="review-stars">★★★★★</div>
        <p class="review-q">« Excellent service. Nous avions vendu il y a 12 ans avec M. Brunelle et quand est venu le temps de revendre notre maison, nous n'avons pas hésité à choisir Alain Brunelle à nouveau. »</p>
        <footer class="review-who">
          <div class="review-avatar" aria-hidden="true">A</div>
          <div><strong>Alexandre Laforest-Gaudreault</strong><span>Local Guide</span></div>
        </footer>
      </article>
      <article class="review-card">
        <div class="review-stars">★★★★★</div>
        <p class="review-q">« Quelle chance d'avoir bénéficié des compétences et de l'expérience de monsieur Alain Brunelle. Vendre notre maison était une étape remplie d'émotions. Son savoir-faire et son soutien personnalisé nous ont aidés tout au long du processus de vente. Nous vous recommandons sans hésiter ce courtier de grande classe. Merci encore Alain ! »</p>
        <footer class="review-who">
          <div class="review-avatar" aria-hidden="true">A</div>
          <div><strong>Annie Roberge</strong></div>
        </footer>
      </article>
    </div>

    <div class="reviews-nav">
      <button type="button" class="reviews-prev" aria-label="Avis précédent">←</button>
      <div class="reviews-dots" role="tablist">
        <button type="button" class="reviews-dot on" aria-label="Avis 1"></button>
        <button type="button" class="reviews-dot" aria-label="Avis 2"></button>
        <button type="button" class="reviews-dot" aria-label="Avis 3"></button>
      </div>
      <button type="button" class="reviews-next" aria-label="Avis suivant">→</button>
    </div>

    <div class="reviews-cta">
      <a class="reviews-write" href="https://g.page/r/CWReusNbS1LV/review" target="_blank" rel="noopener">
        <span class="g-badge" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.6 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.2 5.2C41.4 35.1 44 30 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg></span>
        Faites comme mes clients satisfaits, et vous aussi laissez-moi un avis Google.
      </a>
      <p class="reviews-cta-sub">Vous avez travaillé avec Alain ? Deux minutes pour partager votre expérience.</p>
    </div>
  </div>
</div>
</section>

<section class="section-contact" id="contact">
  <div class="container">
    ${contactFormBlock({ formName: 'contact_accueil', subject: 'Message contact (accueil) — alainbrunelle.com' })}
  </div>
</section>

<script>
(function(){
  const root=document.getElementById('gbp-reviews'); if(!root) return;
  const cards=root.querySelectorAll('.review-card');
  const dots=root.querySelectorAll('.reviews-dot');
  let i=0, timer;
  function go(n){
    i=(n+cards.length)%cards.length;
    cards.forEach((c,k)=>c.classList.toggle('on', k===i));
    dots.forEach((d,k)=>d.classList.toggle('on', k===i));
  }
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function auto(){ if(reduceMotion) return; clearInterval(timer); timer=setInterval(()=>go(i+1), 6500); }
  root.querySelector('.reviews-prev').addEventListener('click',()=>{go(i-1);auto();});
  root.querySelector('.reviews-next').addEventListener('click',()=>{go(i+1);auto();});
  dots.forEach((d,k)=>d.addEventListener('click',()=>{go(k);auto();}));
  auto();
})();
</script>

<section class="section-props" aria-label="Propriétés à vendre">
  <div class="container">
    <div class="sec-head reveal">
      <div><div class="eye">Propriétés à vendre</div><h2>Récemment inscrits chez Alain Brunelle.</h2></div>
      <a href="/nos-proprietes/" class="more">Voir toutes les propriétés →</a>
    </div>
    <div class="prop-grid reveal">
      ${topProps.map(p => propertyCard(p)).join('')}
    </div>
  </div>
</section>

<section class="lq-section" id="lead-qualifier" aria-label="Profil vendeur">
  <div class="container">
    <div class="lq reveal lq--framed">
    <div class="lq-head">
      <div class="eye">Pour les vendeurs</div>
      <h2>Vous songez <em>vendre</em>?</h2>
      <p>Voyez à quelle étape vous êtes — et comment je peux vous aider.</p>
    </div>
    <div class="lq-stage on" data-stage="1">
      <div class="lq-qside">
        <div class="lq-step-tag">Question 1 / 3</div>
        <div class="lq-progress" aria-hidden="true"><span class="on"></span><span></span><span></span></div>
        <h3 class="lq-q">Dans combien de temps envisagez-vous de vendre&nbsp;?</h3>
      </div>
      <div class="lq-opts">
        <button type="button" class="lq-opt" data-score="1"><span class="dot"></span><span>Plus de 12 mois — je me renseigne</span></button>
        <button type="button" class="lq-opt" data-score="2"><span class="dot"></span><span>Entre 6 et 12 mois</span></button>
        <button type="button" class="lq-opt" data-score="3"><span class="dot"></span><span>0 à 6 mois — ou déjà décidé</span></button>
      </div>
    </div>

    <div class="lq-stage" data-stage="2">
      <div class="lq-qside">
        <div class="lq-step-tag">Question 2 / 3</div>
        <div class="lq-progress" aria-hidden="true"><span class="on"></span><span class="on"></span><span></span></div>
        <h3 class="lq-q">Connaissez-vous la valeur actuelle de votre propriété&nbsp;?</h3>
      </div>
      <div class="lq-opts">
        <button type="button" class="lq-opt" data-score="1"><span class="dot"></span><span>Aucune idée précise</span></button>
        <button type="button" class="lq-opt" data-score="2"><span class="dot"></span><span>Une estimation approximative</span></button>
        <button type="button" class="lq-opt" data-score="3"><span class="dot"></span><span>Oui, j'ai une bonne idée</span></button>
      </div>
    </div>

    <div class="lq-stage" data-stage="3">
      <div class="lq-qside">
        <div class="lq-step-tag">Question 3 / 3</div>
        <div class="lq-progress" aria-hidden="true"><span class="on"></span><span class="on"></span><span class="on"></span></div>
        <h3 class="lq-q">Avez-vous déjà parlé à un courtier pour ce projet&nbsp;?</h3>
      </div>
      <div class="lq-opts">
        <button type="button" class="lq-opt" data-score="1"><span class="dot"></span><span>Non, jamais</span></button>
        <button type="button" class="lq-opt" data-score="2"><span class="dot"></span><span>J'ai commencé à magasiner</span></button>
        <button type="button" class="lq-opt" data-score="3"><span class="dot"></span><span>Oui — je cherche le bon match</span></button>
      </div>
    </div>

    <div class="lq-stage" data-stage="result">
      <div class="lq-result">
        <div class="lq-left">
          <div class="badge" data-slot="badge">Profil</div>
          <h3 data-slot="title">…</h3>
        </div>
        <div class="lq-right">
          <p data-slot="desc">…</p>
          <a class="lq-cta" data-slot="cta" href="#"><span data-slot="ctaLabel">Continuer</span><span class="arrow">→</span></a>
          <button type="button" class="lq-restart">Recommencer le test</button>
        </div>
      </div>
    </div>
    </div>
  </div>
</section>

<script>
(function(){
  const root=document.getElementById('lead-qualifier'); if(!root) return;
  const stages=root.querySelectorAll('.lq-stage');
  const prog=root.querySelectorAll('.lq-progress span');
  let scores=[];
  const profiles={
    awareness:{
      badge:'Stade 1 · Exploration',
      title:'Vous êtes en mode découverte — commençons par un chiffre.',
      desc:'Recevez une évaluation gratuite de votre propriété, fondée sur les ventes réelles de votre rue. Aucun engagement, aucun démarchage — juste un point de départ clair pour réfléchir.',
      ctaLabel:'Recevoir mon évaluation gratuite',
      href:'/vendre/evaluation-gratuite/'
    },
    consideration:{
      badge:'Stade 2 · Réflexion active',
      title:'Vous magasinez — il vous faut un chiffre crédible pour décider.',
      desc:'Recevez une évaluation personnalisée de votre propriété, fondée sur les ventes réelles de votre rue et de votre quartier. Gratuite, livrée sous 48 h, sans engagement.',
      ctaLabel:'Obtenir mon évaluation personnalisée',
      href:'/vendre/evaluation-gratuite/'
    },
    decision:{
      badge:'Stade 3 · Prêt à passer à l\\'action',
      title:'Vous êtes prêt — parlons 20 minutes, stratégie en main.',
      desc:'Réservez un créneau directement dans l\\'agenda d\\'Alain. 20 minutes pour valider votre stratégie de mise en marché, votre prix cible et votre échéancier.',
      ctaLabel:'Prendre rendez-vous avec moi',
      href:'/rendez-vous/'
    }
  };
  function show(n){
    stages.forEach(s=>s.classList.toggle('on', s.dataset.stage===String(n)));
    prog.forEach((p,i)=>p.classList.toggle('on', i < (n==='result'?3:n)));
  }
  function classify(total){
    if(total<=4) return profiles.awareness;
    if(total<=7) return profiles.consideration;
    return profiles.decision;
  }
  function renderResult(){
    const total=scores.reduce((a,b)=>a+b,0);
    const p=classify(total);
    const r=root.querySelector('[data-stage="result"]');
    r.querySelector('[data-slot=badge]').textContent=p.badge;
    r.querySelector('[data-slot=title]').textContent=p.title;
    r.querySelector('[data-slot=desc]').textContent=p.desc;
    r.querySelector('[data-slot=ctaLabel]').textContent=p.ctaLabel;
    r.querySelector('[data-slot=cta]').setAttribute('href',p.href);
    show('result');
  }
  root.querySelectorAll('.lq-opt').forEach(btn=>{
    btn.addEventListener('click',()=>{
      scores.push(parseInt(btn.dataset.score,10));
      if(scores.length<3) show(scores.length+1);
      else renderResult();
    });
  });
  root.querySelector('.lq-restart').addEventListener('click',()=>{ scores=[]; show(1); });
})();
</script>

<section class="section-dark">
  <div class="container">
    <div class="sec-head reveal"><div><div class="eye">En chiffres · ${new Date().getFullYear()}</div><h2>35 ans à mesurer le marché — les chiffres qui le prouvent.</h2></div></div>
    <div class="stats-grid reveal">
      <div class="stat"><div class="n">3 000+</div><div class="l">Transactions conclues depuis 1992</div></div>
      <div class="stat"><div class="n">Top 5 %</div><div class="l">RE/MAX Québec · 20 années consécutives</div></div>
    </div>
  </div>
</section>

<section class="section-light">
<div class="container">
  <div class="sec-head reveal">
    <div><div class="eye">35 ans d'expérience · Rive-Nord</div><h2>Le marché expliqué sans compromis.</h2></div>
  </div>
  <div class="vid-grid reveal">
    ${videos.map(v => `
      <button type="button" class="vid" aria-label="${v.title}">
        <video preload="metadata" playsinline><source src="${VIDEO_BASE || '/videos'}/${v.file}#t=0.5" type="video/mp4"></video>
        <span class="play">▶</span>
        <span class="t">${v.title}</span>
      </button>
    `).join('')}
  </div>
</div>
</section>

<section class="container">
  <div class="about-grid reveal">
    <div class="about-photo"><img src="/photos/alain/Creationsdoz-00584_Final.jpg" alt="Alain Brunelle, courtier immobilier — analyse des données du marché"></div>
    <div>
      <div class="eye" style="color:var(--muted);text-transform:uppercase;letter-spacing:.18em;font-size:.72rem;margin-bottom:1rem">À propos</div>
      <h2 style="max-width:26ch">Courtier immobilier sur la Rive-Nord depuis 1992, je mets les chiffres sur la table et on décide ensemble.</h2>
      <p style="margin-top:1.5rem;color:var(--ink-2);font-size:1.05rem;line-height:1.7;max-width:58ch">J'accompagne les familles, les premiers acheteurs et les investisseurs de Sainte-Thérèse, Blainville, Rosemère et Lorraine dans ce qui est souvent la plus grosse décision financière de leur vie. Concrètement, ça veut dire trois choses : je connais bien chaque quartier, je fixe un prix qui tient la route grâce aux ventes comparables récentes, et je reste transparent avec vous du premier appel jusqu'à la signature chez le notaire.</p>
      <div style="display:flex;gap:1rem;margin-top:2rem;flex-wrap:wrap">
        <a href="/a-propos/" class="hero-cta" style="display:inline-flex;padding:1rem 1.6rem;border-radius:999px">En savoir plus <span class="arrow" style="width:32px;height:32px;margin-left:.8rem">→</span></a>
        <a href="/rendez-vous/" style="align-self:center;color:var(--blue);border-bottom:1px solid var(--blue);padding-bottom:2px">Prendre rendez-vous avec moi</a>
      </div>
    </div>
  </div>
</section>

<section class="container">
  <div class="cta-band reveal">
    <div>
      <h2>Combien vaut votre propriété en 2026 ?</h2>
      <p style="color:rgba(255,255,255,.78);margin-top:.6rem;max-width:48ch;line-height:1.55">Rapport personnalisé livré sous 48 h. Comparables de votre rue, fondés sur mes transactions et les chiffres APCIQ.</p>
    </div>
    <a class="btn" href="/vendre/evaluation-gratuite/">Obtenir mon évaluation</a>
  </div>
</section>
`;

function propertyCard(p) {
  const ph = p.photos[0]?.url || '/photos/P21_5525-Edit.jpg';
  const soldClass = p.sold ? ' pcard-sold' : '';
  return `<a class="pcard${soldClass}" href="/nos-proprietes/${p.slug}/" data-prop="${p.typeLabel.toLowerCase()} ${p.city.toLowerCase()}">
    <div class="ph"><span class="badge">${p.typeLabel}</span>${p.sold?'<span class="sold-ribbon">Vendu</span>':''}<img loading="lazy" src="${ph}" alt="${p.street}, ${p.city}"></div>
    <div class="body">
      <div class="loc">${p.city} · MLS ${p.mls}</div>
      <div class="addr">${p.street}</div>
      ${p.sold
        ? `<div class="price price-sold">Vendu</div>`
        : `<div class="price">${fmtPrice(p.price)}</div>`}
      <div class="meta">
        ${p.yearBuilt?`<span>📅 ${p.yearBuilt}</span>`:''}
        ${p.areaTerrain?`<span>📐 ${p.areaTerrain}</span>`:''}
        <span>📷 ${p.photos.length}</span>
      </div>
    </div>
  </a>`;
}

writePage('index.html', layout({
  title: 'Alain Brunelle — Courtier immobilier Sainte-Thérèse & Blainville | RE/MAX CRYSTAL',
  description: 'Alain Brunelle, courtier immobilier leader à Sainte-Thérèse et Blainville. Approche analytique, 2000+ transactions, évaluation gratuite et stratégie de mise en marché sur mesure.',
  canonical: 'https://www.alainbrunelle.com/',
  extraHead: '<link rel="preload" as="image" href="/photos/alain/hero-alain-1800.jpg" imagesrcset="/photos/alain/hero-alain-900.jpg 900w, /photos/alain/hero-alain-1800.jpg 1800w" imagesizes="(max-width: 860px) 100vw, 55vw" fetchpriority="high">',
  body: homeBody,
  jsonld: homeJsonld
}));

// --- PROPERTIES LIST ---
const listBody = `
<section class="page-head container">
  <div class="eyebrow">Centris · Mis à jour quotidiennement</div>
  <h1>Nos propriétés à vendre</h1>
</section>
<section class="container">
  <div class="prop-grid">
    ${allProperties.map(propertyCard).join('')}
  </div>
</section>
`;
writePage('nos-proprietes/index.html', layout({
  title: `Nos propriétés à vendre — Alain Brunelle | Rive-Nord`,
  description: `${properties.length} propriétés Centris mises à jour quotidiennement à Sainte-Thérèse, Blainville et Rive-Nord. Filtrez par ville ou type et consultez les fiches complètes.`,
  canonical: 'https://www.alainbrunelle.com/nos-proprietes/',
  body: listBody
}));

// --- PROPERTY DETAIL PAGES ---
function similarProperties(p){ return properties.filter(x=>x.mls!==p.mls && x.city===p.city).slice(0,3); }

// Fiches reliées à leur page ville (Sainte-Thérèse seulement pour l'instant)
const CITY_PAGE_LINK = { 'Sainte-Thérèse': '/courtier-immobilier/sainte-therese/' };
// Où mène « Demander l'évaluation » depuis une fiche, selon la ville de la propriété.
const CITY_EVAL_LINK = {
  'Blainville': '/vendre/evaluation-gratuite/blainville/',
  'Sainte-Thérèse': '/courtier-immobilier/sainte-therese/#evaluation',
  'Rosemère': '/courtier-immobilier/rosemere/#evaluation',
  'Lorraine': '/courtier-immobilier/lorraine/#evaluation'
};
// Demande de visite (2 champs) sur les fiches actives. Même envoi et même mesure que les autres formulaires.
function visitForm(p) {
  return `<form class="contact-form city-lead" id="visite" action="${FORMSPREE_ENDPOINT}" method="POST" onsubmit="(async(e)=>{e.preventDefault();const f=e.target;const btn=f.querySelector('.f-submit');const old=btn.textContent;btn.disabled=true;btn.textContent='Envoi…';try{const r=await fetch(f.action,{method:'POST',headers:{Accept:'application/json'},body:(window.abAttr||(x=>x))(new FormData(f))});if(!r.ok)throw 0;f.querySelector('.f-ok').hidden=false;f.querySelector('.f-fields').hidden=true;if(window.abLead)abLead('visite-propriete');}catch(_){btn.disabled=false;btn.textContent=old;alert('Une erreur réseau est survenue. Réessayez ou appelez Alain au 514 972-4207.');}})(event);return false;">
    ${HONEYPOT}
    <input type="hidden" name="_subject" value="Demande de visite : ${p.street}, ${p.city} (MLS ${p.mls})">
    <input type="hidden" name="propriete" value="${p.street}, ${p.city} (MLS ${p.mls})">
    <div class="f-fields">
      <div class="cl-eye">MLS ${p.mls}</div>
      <h2 class="cl-title">Visiter cette propriété</h2>
      <p class="cl-sub">Laissez votre nom et votre numéro. Je vous rappelle pour fixer un moment.</p>
      <label>Nom<input type="text" name="name" autocomplete="name" required></label>
      <label>Téléphone<input type="tel" name="phone" autocomplete="tel" required></label>
      <button type="submit" class="f-submit">Demander une visite →</button>
      <p class="f-note">Je vous rappelle moi-même dans les 24 h. Vos renseignements servent uniquement à vous répondre. <a href="/politique-confidentialite/">Politique de confidentialité</a></p>
    </div>
    <div class="f-ok" hidden>
      <div class="f-ok-icon">✓</div>
      <h3>Demande reçue.</h3>
      <p>Merci. Je vous rappelle personnellement dans les 24 h pour fixer la visite.</p>
    </div>
  </form>`;
}
function remaxIframeDetailPage(p) {
  const shareUrl = `https://www.alainbrunelle.com/nos-proprietes/${p.slug}/`;
  const iframeUrl = buildRemaxIframeUrl(p, shareUrl);
  const jsonld = JSON.stringify({
    "@context":"https://schema.org","@type":"RealEstateListing",
    "name": `${p.typeLabel} à vendre — ${p.street}, ${p.city}`,
    "url": shareUrl,
    "offers": p.sold ? undefined : { "@type":"Offer","price":p.price,"priceCurrency":"CAD" }
  });
  const body = `
<section class="page-head container" style="border-bottom:0;padding-block-end:1rem">
  <div class="eyebrow">MLS ${p.mls} · Fiche RE/MAX officielle</div>
  <h1>${p.typeLabel} à vendre — ${p.street}, ${p.city}</h1>
  <p class="lead">Fiche complète, photos et coordonnées du courtier.${p.sold ? '' : ' Pour la voir, écrivez-moi ou appelez-moi : je vous rappelle moi-même.'}</p>
  <div class="prop-actions">${p.sold ? '' : `<a class="call-btn solid" href="#visite">Demander une visite</a>`}${obscuredPhone({ cls: 'call-btn', prefix: 'Appeler Alain : ', label: '514 972-4207' })}</div>
  ${CITY_PAGE_LINK[p.city] ? `<div class="city-link-box" style="margin-top:1.5rem"><p>Vous regardez à ${p.city} ? Voyez le marché de la ville, ses secteurs et mes ventes récentes.</p><a href="${CITY_PAGE_LINK[p.city]}">Immobilier à ${p.city} →</a></div>` : ''}
</section>
<section class="container" style="padding-top:0;padding-block-start:0">
  <div class="remax-frame-wrap">
    <iframe id="remaxFrame" class="remax-frame" scrolling="no" src="${iframeUrl}" width="100%" height="3000" style="border:0;width:100%;display:block" title="Fiche détaillée RE/MAX — ${p.street}, ${p.city}"></iframe>
  </div>
</section>
<section class="container">
  <div class="prop-lead-grid${p.sold ? ' solo' : ''}">
    ${p.sold ? '' : visitForm(p)}
    <div class="blue-block soft prop-seller">
      <div class="cl-eye">Évaluation gratuite</div>
      <h2 class="cl-title">Vous avez une maison dans ce secteur&nbsp;?</h2>
      <p>Je vous remets une évaluation écrite en 48 h, à partir des ventes faites près de chez vous. Sans engagement.</p>
      <a class="call-btn solid" href="${CITY_EVAL_LINK[p.city] || '/vendre/evaluation-gratuite/'}">Demander l'évaluation</a>
    </div>
  </div>
</section>${p.sold ? '' : `
<nav class="call-bar" aria-label="Joindre Alain">${obscuredPhone({ cls: 'cb-call', display: 'Appeler Alain', label: 'Appeler Alain' })}<a class="cb-eval" href="#visite">Demander une visite</a></nav>`}
<script>
(function(){
  function receiveMessage(msg){
    if (msg.origin !== "https://www.remax-quebec.com") return;
    if (msg.data && msg.data.eventId === "remaxIframeHeight") {
      var o = document.getElementById("remaxFrame");
      if (o) o.height = msg.data.data;
    }
  }
  if (window.addEventListener) window.addEventListener("message", receiveMessage, false);
  else if (window.attachEvent) window.attachEvent("onmessage", receiveMessage);
})();
</script>`;
  return layout({
    title: `${p.typeLabel} à vendre — ${p.street}, ${p.city} · ${fmtPrice(p.price)} | Alain Brunelle`,
    description: `${p.typeLabel} à vendre au ${p.street}, ${p.city}. ${fmtPrice(p.price)}. MLS ${p.mls}. Fiche RE/MAX officielle, photos et visite avec Alain Brunelle.`,
    canonical: `https://www.alainbrunelle.com/nos-proprietes/${p.slug}/`,
    body,
    jsonld
  });
}

function detailPage(p) {
  // --- Mode RE/MAX iframe ---
  // Quand les credentials RE/MAX sont configurés, la fiche détaillée est servie
  // depuis www.remax-quebec.com via iframe (conformité norme passerelle).
  if (REMAX_IFRAME_ENABLED) return remaxIframeDetailPage(p);

  const photos = p.photos.slice(0,3);
  const mainPh = photos[0]?.url || '';
  const side = photos.slice(1,3);
  const total = p.photos.length;
  // Décode features Centris + regroupe par catégorie pour affichage propre
  const featuresByCategory = {};
  for (const f of p.features) {
    const decoded = decodeFeature(f);
    if (!decoded) continue;
    (featuresByCategory[decoded.name] ??= []).push(decoded.value);
  }
  const featureRows = Object.entries(featuresByCategory)
    .filter(([_, vals]) => vals.length > 0)
    .map(([name, vals]) => `<div class="feature"><strong>${name}</strong><span>${[...new Set(vals)].join(', ')}</span></div>`);
  const jsonld = JSON.stringify({
    "@context":"https://schema.org","@type":"RealEstateListing",
    "name": p.sold
      ? `Vendu — ${p.street}, ${p.city}`
      : `${p.typeLabel} à vendre — ${p.street}, ${p.city}`,
    "url":`https://www.alainbrunelle.com/nos-proprietes/${p.slug}/`,
    "image":photos.map(x=>x.url),
    ...(p.sold
      ? { "availability": "https://schema.org/SoldOut" }
      : { "offers": { "@type":"Offer", "price": p.price, "priceCurrency": "CAD" } }),
    "address":{"@type":"PostalAddress","streetAddress":p.street,"addressLocality":p.city,"postalCode":p.postalCode,"addressCountry":"CA"}
  });
  const body = `
<section class="container" style="padding-top:2rem">
  <div style="font-size:.85rem;color:var(--muted);margin-bottom:1.2rem"><a href="/">Accueil</a> › <a href="/nos-proprietes/">Propriétés</a> › ${CITY_PAGE_LINK[p.city] ? `<a href="${CITY_PAGE_LINK[p.city]}">${p.city}</a> › ` : ''}<span>${p.street}, ${p.city}</span></div>
  <div class="p-detail-head">
    <div>
      <div style="font-size:.8rem;text-transform:uppercase;letter-spacing:.12em;color:var(--muted);margin-bottom:.6rem">${p.typeLabel} · MLS ${p.mls}${p.isCoBroker?' · Collaboration':''}${p.sold?' · <span style="color:#c8364a;font-weight:600">Vendu</span>':''}</div>
      <h1>${p.street}, ${p.city}</h1>
    </div>
    ${p.sold
      ? `<div class="price-head-sold">Vendu</div>`
      : `<div class="price">${fmtPrice(p.price)}</div>`}
  </div>
  <div class="gal" data-photos='${JSON.stringify(p.photos.map(ph=>ph.url)).replace(/'/g,"&#39;")}'>
    <div class="main" data-open-lightbox="0"><img src="${mainPh}" alt="${p.street}"></div>
    ${side.map((ph,i) => `<div data-open-lightbox="${i+1}">${i===side.length-1 && total>3 ? `<button type="button" class="more-btn" data-open-lightbox="0">Voir ${total} photos</button>`:''}<img loading="lazy" src="${ph.url}" alt=""></div>`).join('')}
    ${side.length<2 ? '<div></div>'.repeat(2-side.length) : ''}
  </div>
  <div class="p-cols">
    <div>
      <div class="p-key">
        <div><div class="k">${fmtNum(p.price)} <span style="font-size:.8rem;color:var(--muted)">$</span></div><div class="kl">Prix demandé</div></div>
        ${p.yearBuilt?`<div><div class="k">${p.yearBuilt}</div><div class="kl">Année</div></div>`:''}
        ${p.areaTerrain?`<div><div class="k">${p.areaTerrain.split(' ')[0]}<span style="font-size:.8rem;color:var(--muted)"> ${p.areaTerrain.split(' ')[1]||''}</span></div><div class="kl">Terrain</div></div>`:''}
        <div><div class="k">${p.postalCode}</div><div class="kl">Code postal</div></div>
      </div>
      <h2 style="font-size:1.4rem;margin-bottom:1rem">Description</h2>
      <p class="desc">${p.descFr || p.remFr || 'Description à venir. Contactez Alain Brunelle pour une visite complète de cette propriété.'}</p>
      ${featureRows.length ? `
        <h2 style="font-size:1.4rem;margin-top:2.5rem;margin-bottom:.5rem">Caractéristiques</h2>
        <div class="features-grid">
          ${featureRows.join('')}
        </div>
      `:''}
      ${p.rooms.length ? `
        <h2 style="font-size:1.4rem;margin-top:2.5rem;margin-bottom:.5rem">Pièces</h2>
        <table class="rooms-table">
          <thead><tr><th>Pièce</th><th>Niveau</th><th>Dimensions</th><th>Revêtement</th></tr></thead>
          <tbody>${p.rooms.slice(0,20).map(r=>{
            const name = ROOM_NAME[r.code] || r.code || '—';
            const level = ROOM_LEVEL[r.level] || r.level || '—';
            const dim = fmtDim(r.dim) || '—';
            const rev = ROOM_REV[r.rev] || r.rev || '—';
            return `<tr><td>${name}</td><td>${level}</td><td>${dim}</td><td>${rev}</td></tr>`;
          }).join('')}</tbody>
        </table>
      `:''}
    </div>
    <aside class="p-side${p.sold ? ' p-side-sold' : ''}">
      ${p.isCoBroker && p.primaryBroker && !p.sold ? `
        <div class="collab-banner">En collaboration avec <strong>Alain Brunelle · RE/MAX CRYSTAL</strong></div>
        <div class="collab-broker">
          ${p.primaryBroker.photo ? `<img class="cb-photo" src="${p.primaryBroker.photo}" alt="${p.primaryBroker.fullName}" loading="lazy">` : ''}
          <div class="cb-info">
            <div class="cb-name">${p.primaryBroker.fullName}</div>
            <div class="cb-title">Courtier inscripteur${p.primaryBroker.firm ? ` · ${p.primaryBroker.firm}` : ''}</div>
          </div>
        </div>
      ` : `<div class="from">Alain Brunelle · RE/MAX CRYSTAL</div>`}
      ${p.sold
        ? `<div class="sold-stamp">Vendu</div>
           <div class="sold-meta">Vendu le ${new Date(p.soldDate).toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'})}</div>
           <a class="btn" href="/vendre/evaluation-gratuite/">Évaluation gratuite</a>
           ${obscuredPhone({cls:'btn alt',prefix:'📞 '})}
           <div style="margin-top:1.5rem;font-size:.85rem;color:var(--blue-2);line-height:1.5"><strong>Une propriété similaire vous intéresse ?</strong> Parlons-en — j'ai souvent des inscriptions à venir avant Centris.</div>`
        : `<div class="amount">${fmtPrice(p.price)}</div>
           <a class="btn" href="/rendez-vous/">Réserver une visite</a>
           ${obscuredPhone({cls:'btn alt',prefix:'📞 '})}
           <button type="button" class="cta-interest"
             data-property-address="${p.street}, ${p.city}"
             data-property-price="${fmtPrice(p.price)}"
             data-property-mls="${p.mls}"
             data-property-url="https://www.alainbrunelle.com/nos-proprietes/${p.slug}/">
             Cette propriété m'intéresse →
           </button>
           ${p.isCoBroker && p.primaryBroker ? `
             <div style="margin-top:1.5rem;font-size:.78rem;color:var(--muted);line-height:1.5;padding-top:1rem;border-top:1px solid var(--line)">Cette inscription appartient à ${p.primaryBroker.fullName}. Alain Brunelle agit comme courtier collaborateur — vos questions et visites sont coordonnées par lui.</div>
           ` : `
             <div style="margin-top:1.5rem;font-size:.85rem;color:var(--blue-2);line-height:1.5"><strong>Visite 360° disponible.</strong> Sur demande — envoyez-moi un message.</div>
           `}`}
    </aside>
  </div>
  ${similarProperties(p).length ? `
    <div style="margin-top:4rem">
      <div class="sec-head"><div><div class="eye">À proximité</div><h2>Autres propriétés à ${p.city}.</h2></div></div>
      <div class="prop-grid">${similarProperties(p).map(propertyCard).join('')}</div>
    </div>
  `:''}
  ${CITY_PAGE_LINK[p.city] ? `<div class="city-link-box"><p>Vous regardez à ${p.city} ? Voyez le marché de la ville, ses secteurs et mes ventes récentes.</p><a href="${CITY_PAGE_LINK[p.city]}">Immobilier à ${p.city} →</a></div>` : ''}
</section>

<!-- Modal "Cette propriété m'intéresse" -->
<div class="pi-modal" id="pi-modal" hidden role="dialog" aria-modal="true" aria-labelledby="pi-title">
  <div class="pi-overlay" data-close></div>
  <div class="pi-dialog">
    <button type="button" class="pi-close" aria-label="Fermer" data-close>✕</button>
    <div class="pi-body">
      <div class="pi-fields-wrap">
        <p class="pi-context">À propos de : <strong data-slot="address">—</strong></p>
        <h2 id="pi-title">Cette propriété vous intéresse?</h2>
        <p class="pi-sub">Alain vous répond personnellement en moins de 24 h ouvrables.</p>
        <form class="pi-form" id="pi-form" action="${FORMSPREE_ENDPOINT}" method="POST" novalidate>
    ${HONEYPOT}
          <input type="hidden" name="_subject" value="Demande de propriété — alainbrunelle.com">
          <input type="hidden" name="subject" data-slot="subject" value="Nouveau lead">
          <input type="hidden" name="property_address" data-slot="hAddress" value="">
          <input type="hidden" name="property_price" data-slot="hPrice" value="">
          <input type="hidden" name="property_mls" data-slot="hMls" value="">
          <input type="hidden" name="property_url" data-slot="hUrl" value="">
          <input type="checkbox" name="botcheck" style="display:none" tabindex="-1" autocomplete="off">
          <label>Nom complet<input type="text" name="name" required autocomplete="name"></label>
          <div class="pi-row">
            <label>Courriel<input type="email" name="email" required autocomplete="email"></label>
            <label>Téléphone<input type="tel" name="phone" required autocomplete="tel" placeholder="450.430.5555"></label>
          </div>
          <label>Message <span class="pi-opt">(optionnel)</span><textarea name="message" rows="3" placeholder="Une question particulière sur cette propriété ?"></textarea></label>
          <button type="submit" class="pi-submit">Envoyer ma demande</button>
          <p class="pi-legal">Vos informations sont traitées de façon confidentielle, conformément aux règles de l'OACIQ.</p>
          <p class="pi-error" hidden></p>
        </form>
      </div>
      <div class="pi-ok" hidden>
        <div class="pi-ok-icon">✓</div>
        <h3>Demande envoyée.</h3>
        <p>Alain vous contacte personnellement sous 24 h ouvrables au sujet de la propriété au <strong data-slot="addressOk">—</strong>.</p>
        <button type="button" class="pi-close-btn" data-close>Fermer</button>
      </div>
    </div>
  </div>
</div>`;
  return layout({
    title: p.sold
      ? `Vendu — ${p.street}, ${p.city} | Alain Brunelle`
      : `${p.typeLabel} à vendre — ${p.street}, ${p.city} · ${fmtPrice(p.price)} | Alain Brunelle`,
    description: p.sold
      ? `Propriété vendue au ${p.street}, ${p.city} par Alain Brunelle, courtier immobilier RE/MAX CRYSTAL. Voyez les propriétés similaires actives sur la Rive-Nord.`
      : `${p.typeLabel} à vendre au ${p.street}, ${p.city}. ${fmtPrice(p.price)}. MLS ${p.mls}. ${p.photos.length} photos, fiche complète et visite avec Alain Brunelle.`,
    canonical: `https://www.alainbrunelle.com/nos-proprietes/${p.slug}/`,
    body,
    jsonld,
    extraHead: PROPERTY_INQUIRY_CSS + PROPERTY_INQUIRY_JS
  });
}
const PROPERTY_INQUIRY_CSS = `<style>
.cta-interest{display:block;width:100%;background:transparent;border:1.5px solid var(--blue);color:var(--blue);font:inherit;font-size:.95rem;font-weight:500;padding:.95rem 1.2rem;border-radius:999px;cursor:pointer;margin-top:.7rem;transition:background .25s var(--ease),color .25s var(--ease),transform .3s var(--ease-spring),box-shadow .3s var(--ease);text-align:center;letter-spacing:.005em}
.cta-interest:hover{background:var(--blue);color:#fff;transform:translateY(-2px);box-shadow:0 6px 18px rgba(15,42,90,.18)}
.cta-interest:focus-visible{outline:0;box-shadow:0 0 0 4px var(--blue-soft)}

.pi-modal{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:1rem;animation:piFadeIn .25s var(--ease)}
.pi-modal[hidden]{display:none !important}
@keyframes piFadeIn{from{opacity:0}to{opacity:1}}
.pi-overlay{position:absolute;inset:0;background:rgba(11,22,40,.55);backdrop-filter:blur(4px);cursor:pointer}
.pi-dialog{position:relative;background:#fff;border-radius:var(--radius-lg);max-width:520px;width:100%;max-height:92vh;overflow-y:auto;box-shadow:0 24px 60px -12px rgba(11,22,40,.4),0 8px 24px -8px rgba(11,22,40,.25);animation:piPop .35s var(--ease-spring)}
@keyframes piPop{from{opacity:0;transform:scale(.94) translateY(8px)}to{opacity:1;transform:none}}
.pi-close{position:absolute;top:.9rem;right:.9rem;width:36px;height:36px;border-radius:50%;background:var(--surface);border:0;font-size:1rem;cursor:pointer;color:var(--ink-2);display:grid;place-items:center;transition:background .25s var(--ease),color .25s var(--ease);z-index:2}
.pi-close:hover{background:var(--blue);color:#fff}
.pi-body{padding:clamp(1.8rem,4vw,2.6rem)}
.pi-context{font-size:.78rem;color:var(--muted);letter-spacing:.04em;margin:0 0 1rem}
.pi-context strong{color:var(--ink-2);font-weight:500}
.pi-body h2{font-size:clamp(1.3rem,2.2vw,1.7rem);font-weight:500;letter-spacing:-.018em;line-height:1.2;color:var(--ink);margin:0 0 .5rem}
.pi-sub{color:var(--ink-2);font-size:.95rem;line-height:1.55;margin:0 0 1.6rem}
.pi-form{display:grid;gap:.9rem}
.pi-form label{display:grid;gap:.4rem;font-size:.82rem;font-weight:500;color:var(--ink-2);letter-spacing:.005em}
.pi-opt{color:var(--muted);font-weight:400}
.pi-form input,.pi-form textarea{font-family:inherit;font-size:.97rem;padding:.85rem 1rem;border:1.5px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);transition:border-color .25s var(--ease),box-shadow .25s var(--ease);font-weight:400;width:100%}
.pi-form input:focus,.pi-form textarea:focus{outline:0;border-color:var(--blue);box-shadow:0 0 0 4px var(--blue-soft)}
.pi-form input.err,.pi-form textarea.err{border-color:#c8364a;box-shadow:0 0 0 4px rgba(200,54,74,.08)}
.pi-form textarea{resize:vertical;min-height:80px;font-family:inherit}
.pi-row{display:grid;grid-template-columns:1fr 1fr;gap:.9rem}
@media(max-width:480px){.pi-row{grid-template-columns:1fr}}
.pi-submit{margin-top:.4rem;background:linear-gradient(160deg,var(--ink) 0%,oklch(15% 0.08 258) 100%);color:#fff;padding:1rem 1.4rem;border:0;border-radius:999px;font:inherit;font-size:1rem;font-weight:500;cursor:pointer;transition:transform .3s var(--ease-spring),box-shadow .3s var(--ease);box-shadow:var(--shadow-sm)}
.pi-submit:hover:not(:disabled){transform:translateY(-2px);box-shadow:var(--shadow)}
.pi-submit:disabled{opacity:.6;cursor:wait}
.pi-legal{font-size:.72rem;color:var(--muted);margin:.3rem 0 0;line-height:1.5}
.pi-error{font-size:.85rem;color:#c8364a;background:#fdf3f1;padding:.7rem .9rem;border-radius:10px;margin:.3rem 0 0;border-left:3px solid #c8364a}
.pi-ok{text-align:center;padding:1rem 0}
.pi-ok-icon{width:68px;height:68px;border-radius:50%;background:linear-gradient(160deg,#0f8c5b 0%,#0a6e47 100%);color:#fff;display:grid;place-items:center;font-size:1.9rem;margin:0 auto 1.2rem;box-shadow:0 8px 20px -4px rgba(15,140,91,.35)}
.pi-ok h3{font-size:1.4rem;font-weight:500;letter-spacing:-.015em;margin:0 0 .7rem;color:var(--ink)}
.pi-ok p{color:var(--ink-2);line-height:1.6;margin:0 0 1.4rem;font-size:.96rem}
.pi-close-btn{background:transparent;border:1.5px solid var(--line);color:var(--ink-2);padding:.7rem 1.6rem;border-radius:999px;font:inherit;font-size:.92rem;font-weight:500;cursor:pointer;transition:all .25s var(--ease)}
.pi-close-btn:hover{border-color:var(--blue);color:var(--blue)}
body.pi-open{overflow:hidden}
</style>`;

const PROPERTY_INQUIRY_JS = `<script>
document.addEventListener('DOMContentLoaded', function(){
  const modal=document.getElementById('pi-modal'); if(!modal) return;
  const dialog=modal.querySelector('.pi-dialog');
  const form=modal.querySelector('#pi-form');
  const ok=modal.querySelector('.pi-ok');
  const fieldsWrap=modal.querySelector('.pi-fields-wrap');
  const submitBtn=form.querySelector('.pi-submit');
  const errEl=form.querySelector('.pi-error');
  let lastFocus=null, current={};

  function setSlot(sel,val){ modal.querySelectorAll('[data-slot='+sel+']').forEach(el=>{ if(el.tagName==='INPUT')el.value=val; else el.textContent=val; }); }

  function open(btn){
    current={
      address:btn.dataset.propertyAddress||'',
      price:btn.dataset.propertyPrice||'',
      mls:btn.dataset.propertyMls||'',
      url:btn.dataset.propertyUrl||location.href
    };
    setSlot('address', current.address);
    setSlot('addressOk', current.address);
    setSlot('hAddress', current.address);
    setSlot('hPrice', current.price);
    setSlot('hMls', current.mls);
    setSlot('hUrl', current.url);
    setSlot('subject', 'Nouveau lead — '+current.address+' ('+current.price+')');
    fieldsWrap.hidden=false; ok.hidden=true;
    form.reset();
    errEl.hidden=true; errEl.textContent='';
    modal.removeAttribute('hidden');
    document.body.classList.add('pi-open');
    lastFocus=document.activeElement;
    setTimeout(()=>form.querySelector('input[name=name]').focus(),60);
  }
  function close(){
    modal.setAttribute('hidden','');
    document.body.classList.remove('pi-open');
    if(lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function validPhone(v){ const digits=(v||'').replace(/\\D/g,''); return digits.length>=10; }
  function validEmail(v){ return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v||''); }

  document.querySelectorAll('.cta-interest').forEach(b=>b.addEventListener('click',()=>open(b)));
  modal.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',close));
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && !modal.hasAttribute('hidden')) close(); });

  // Focus trap
  modal.addEventListener('keydown', e=>{
    if(e.key!=='Tab') return;
    const focusable=dialog.querySelectorAll('button,input,textarea,select,[tabindex]:not([tabindex="-1"])');
    const list=Array.from(focusable).filter(el=>!el.disabled && el.offsetParent!==null);
    if(!list.length) return;
    const first=list[0], last=list[list.length-1];
    if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
  });

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    errEl.hidden=true;
    const data=new FormData(form);
    // Validation
    let bad=null;
    if(!data.get('name').trim()) bad='name';
    else if(!validEmail(data.get('email'))) bad='email';
    else if(!validPhone(data.get('phone'))) bad='phone';
    form.querySelectorAll('.err').forEach(el=>el.classList.remove('err'));
    if(bad){
      const el=form.querySelector('[name='+bad+']');
      el.classList.add('err'); el.focus();
      errEl.textContent = bad==='name'?'Veuillez saisir votre nom complet.' : bad==='email'?'Adresse courriel invalide.' : 'Numéro de téléphone invalide (10 chiffres minimum).';
      errEl.hidden=false; return;
    }
    submitBtn.disabled=true; submitBtn.textContent='Envoi…';
    try{
      if(window.abAttr) abAttr(data);
      const res=await fetch(form.action,{ method:'POST', headers:{'Accept':'application/json'}, body:data });
      if(!res.ok) throw new Error('Erreur serveur');
      fieldsWrap.hidden=true; ok.hidden=false;
      if(window.abLead) abLead('propriete');
    }catch(err){
      errEl.textContent="Une erreur réseau est survenue. Réessayez ou appelez Alain directement.";
      errEl.hidden=false;
    }finally{
      submitBtn.disabled=false; submitBtn.textContent='Envoyer ma demande';
    }
  });
});
</script>`;

// Nettoyer les anciennes fiches (slugs obsolètes) avant de régénérer
const propertiesDir = path.join(SITE, 'nos-proprietes');
if (fs.existsSync(propertiesDir)) {
  // Conserver les slugs actifs ET les slugs des propriétés vendues récentes
  const validSlugs = new Set([...allProperties.map(p => p.slug)]);
  for (const d of fs.readdirSync(propertiesDir)) {
    const full = path.join(propertiesDir, d);
    if (!fs.statSync(full).isDirectory()) continue;
    if (d === 'index.html') continue;
    if (!validSlugs.has(d)) {
      fs.rmSync(full, { recursive: true, force: true });
    }
  }
}
// Génère les pages — actives + vendues (badge VENDU sur ces dernières)
for (const p of allProperties) writePage(`nos-proprietes/${p.slug}/index.html`, detailPage(p));

// --- GENERIC CONTENT PAGE BUILDER ---
function contentPage({ eyebrow, h1, lead, body, title, desc, canonical, heroImg, sideBlock, ctaTitle, leadForm }) {
  // leadForm : formulaire d'évaluation 3 champs placé juste après le premier paragraphe de l'article.
  if (leadForm) {
    const i = body.indexOf('</p>');
    const form = `\n<div class="prose-lead">${cityLeadForm(leadForm)}</div>\n`;
    body = i === -1 ? form + body : body.slice(0, i + 4) + form + body.slice(i + 4);
  }
  const headInner = heroImg
    ? `<div class="page-head-grid">
        <div>
          <div class="eyebrow">${eyebrow}</div>
          <h1>${h1}</h1>
          <p class="lead">${lead}</p>
        </div>
        <figure class="ph-hero"><img src="${heroImg}" alt="${h1}" loading="eager"></figure>
      </div>`
    : `<div class="eyebrow">${eyebrow}</div><h1>${h1}</h1><p class="lead">${lead}</p>`;

  const aside = sideBlock || `
      <div class="blue-block soft" style="padding:1.8rem">
        <div class="eye" style="color:var(--blue-2);text-transform:uppercase;letter-spacing:.12em;font-size:.7rem;font-weight:500">Évaluation gratuite</div>
        <h3 style="margin:.7rem 0 1rem;font-size:1.05rem;font-weight:500">Connaître la valeur de votre propriété ?</h3>
        <p style="color:var(--ink-2);font-size:.92rem;margin-bottom:1.4rem;line-height:1.55">Rapport comparatif complet en 48 h, fondé sur les ventes récentes du même quartier.</p>
        <a class="btn" href="${leadForm ? '#evaluation' : '/vendre/evaluation-gratuite/'}" style="display:block;background:var(--ink);color:#fff;text-align:center;padding:.95rem;border-radius:999px;font-weight:500;font-size:.92rem">Demander l'évaluation</a>
      </div>
      <div style="margin-top:1rem;padding:1.4rem 1.6rem;border:1px solid var(--line);border-radius:18px">
        <div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.12em;color:var(--muted);font-weight:500;margin-bottom:.6rem">Parlons-en</div>
        <p style="font-size:1.05rem;font-weight:400;color:var(--blue);margin:.2rem 0">${obscuredPhone()}</p>
        <p style="font-size:.88rem;color:var(--ink-2);margin:0"><a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a></p>
      </div>`;

  const html = `
<section class="page-head container">${headInner}</section>
<section class="container" style="padding-top:clamp(2rem,4vw,3rem)">
  <div class="two-col">
    <article class="prose">${body}</article>
    <aside style="position:sticky;top:100px">${aside}</aside>
  </div>
</section>
<section class="container">
  <div class="cta-band">
    <h2>${ctaTitle || 'Vendre, acheter, investir — discutons-en.'}</h2>
    <a class="btn" href="/rendez-vous/">Prendre rendez-vous</a>
  </div>
</section>`;
  return layout({ title, description: desc, canonical, body: html });
}

// --- JSON-LD : helpers pages-ville ---
// Les entités FAQ sont dérivées du HTML réellement affiché entre les bornes
// <!--faq:start--> / <!--faq:end-->. Le balisage ne peut donc pas dériver du
// contenu visible — ni en FR, ni après la passe de traduction EN.
const ldStrip = h => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function faqEntities(faqHtml){
  const out = [];
  const re = /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(faqHtml))) {
    const name = ldStrip(m[1]), text = ldStrip(m[2]);
    if (name && text) out.push({ "@type":"Question", "name":name, "acceptedAnswer":{ "@type":"Answer", "text":text } });
  }
  return out;
}
// `</script>` ne doit jamais apparaître tel quel dans un bloc ld+json.
const ldScript = obj => JSON.stringify(obj).replace(/</g, '\\u003C');
const FAQ_RE = /<!--faq:start-->([\s\S]*?)<!--faq:end-->/i;

// Bloc « Mes ventes récentes » d'une page ville, tiré de data/ventes-alain.json.
// La carte pointe vers la fiche « Vendu » tant qu'elle existe (archive 30 jours).
function citySalesBlock(cityName) {
  const sales = salesLog.filter(s => s.city === cityName).sort((a, b) => b.soldDate.localeCompare(a.soldDate)).slice(0, 6);
  if (!sales.length) return '';
  const card = s => {
    const page = allProperties.find(p => p.sold && p.mls === s.mls);
    const inner = `<div class="ph"><span class="badge">${s.typeLabel}</span><span class="sold-ribbon">Vendu</span><img loading="lazy" src="${s.photo || '/photos/P21_5525-Edit.jpg'}" alt="${s.street}, ${s.city}"></div>
    <div class="body">
      <div class="loc">${s.city} · MLS ${s.mls}</div>
      <div class="addr">${s.street}</div>
      <div class="price price-sold">Vendu en ${new Date(s.soldDate + 'T12:00:00').toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' })}</div>
      <div class="meta">${s.yearBuilt ? `<span>📅 ${s.yearBuilt}</span>` : ''}</div>
    </div>`;
    return page ? `<a class="pcard pcard-sold" href="/nos-proprietes/${page.slug}/">${inner}</a>` : `<div class="pcard pcard-sold">${inner}</div>`;
  };
  return `
    <section class="container">
      <div class="sec-head reveal"><div><div class="eye">Mes ventes</div><h2>Mes ventes récentes à ${cityName}.</h2></div></div>
      <div class="prop-grid">${sales.map(card).join('')}</div>
      <p class="city-note">Inscriptions dont j'étais le courtier inscripteur. Les prix de vente ne sont pas affichés.</p>
    </section>`;
}
function cityQuotesBlock(cityName, quotes) {
  return `
    <section class="container">
      <div class="sec-head reveal"><div><div class="eye">Avis Google</div><h2>Ce que disent mes clients de ${cityName}.</h2></div><a class="more" href="https://share.google/NTRzJq4dwAhYvneS9" target="_blank" rel="noopener">Lire tous les avis →</a></div>
      <div class="city-quotes">${quotes.map(q => `<blockquote class="city-quote"><p>« ${q.text} »</p><footer>${q.author}, avis Google${q.when ? `, ${q.when}` : ''}</footer></blockquote>`).join('')}</div>
    </section>`;
}

// Adresse web d'un quartier. Les secteurs de Sainte-Thérèse s'affichent avec le nom complet
// (« Sainte-Thérèse-en-Haut ») mais gardent leur URL d'origine (/en-haut/, /en-bas/).
const NEIGH_SLUG = { 'Sainte-Thérèse-en-Haut': 'en-haut', 'Sainte-Thérèse-en-Bas': 'en-bas' };
const nslug = n => NEIGH_SLUG[n] || slug(n);

// --- CITY PAGES ---
const CITIES = [
  ['sainte-therese','Sainte-Thérèse',['Vieux-Village','Sainte-Thérèse-en-Haut','Sainte-Thérèse-en-Bas']],
  ['blainville','Blainville',['Fontainebleau','Chambéry','Chante-Bois','Plan-Bouchard','Jardins-de-Blainville','Côte-Saint-Louis','Alençon','Renaissance','Blainvillier']],
  ['rosemere','Rosemère',['Bois-Franc','Grande-Côte','Domaine-du-Parc']],
  ['lorraine','Lorraine',[]]
];

// Stats officielles par ville, segment unifamiliale, source : APCIQ par Centris®. Centris donne un délai MOYEN.
// Récupérées de centris.ca/fr/outils/statistiques-immobilieres/laurentides/{ville}
const CITY_STATS = {
  // Blainville : 3e trimestre 2026, relevé le 2026-11-03.
  'blainville':     { price:'835 000 $', delay:'34 j', yoy:'+11 %',   invent:'174', period:'3e trimestre 2026', delayLabel:'Délai moyen de vente', sourceUrl:'https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/blainville' },
  // Sainte-Thérèse : 3e trimestre 2026, relevé le 2026-10-15 (Centris affiche un délai MOYEN, pas médian)
  'sainte-therese': { price:'710 000 $', delay:'28 j', yoy:'+15 %',   invent:'33',  period:'3e trimestre 2026', delayLabel:'Délai moyen de vente', sourceUrl:'https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/sainte-therese' },
  // Rosemère et Lorraine : pas de médiane au 3e trimestre 2026 (trop peu de ventes, Centris affiche « ** »),
  // donc cumul des 4 derniers trimestres (oct. 2025 à sept. 2026), relevé le 2026-11-03.
  'rosemere':       { price:'877 722 $', delay:'40 j', yoy:'+10 %',   invent:'45',  period:'12 derniers mois', periodAt:'sur les 12 derniers mois', delayLabel:'Délai moyen de vente', sourceUrl:'https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/rosemere' },
  'lorraine':       { price:'773 937 $', delay:'43 j', yoy:'0 %',     invent:'25',  period:'12 derniers mois', periodAt:'sur les 12 derniers mois', delayLabel:'Délai moyen de vente', sourceUrl:'https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/lorraine' }
};

for (const [slugC, cityName, neighs] of CITIES) {
  const cityProps = properties.filter(p => slug(p.city) === slugC);
  const cs = CITY_STATS[slugC] || CITY_STATS['blainville'];
  const CITY_COPY = {
    'sainte-therese': {
      // Réécrit le 2026-10-15 : chiffres Centris du 3e trimestre 2026, barème officiel de la Ville,
      // aucun chiffre par secteur (aucune source publique ne les donne).
      title: `Courtier immobilier Sainte-Thérèse, RE/MAX CRYSTAL | Alain Brunelle`,
      description: `Bureau au 228, boul. du Curé-Labelle. Maisons vendues à 710 000 $ (médiane) cet été à Sainte-Thérèse : voyez mes ventes et demandez l'évaluation de la vôtre.`,
      h1: `Courtier immobilier à Sainte-Thérèse : Alain Brunelle, RE/MAX CRYSTAL.`,
      // 2026-11-10 : même gabarit que Blainville (formulaire 3 champs au premier écran, appel, barre mobile).
      leadForm: 'evaluation-sainte-therese',
      addrExample: 'ex. rue Blainville Est, Sainte-Thérèse',
      heroPhoto: ['/photos/stetherese/Horloge_entete-bf8e7db1792a5a844cfb09ac8d031852.jpg', "Horloge Sainte-Thérèse et clocher de l'église, centre-ville"],
      proof: [`<strong>Bureau à Sainte-Thérèse</strong>, 228, boul. du Curé-Labelle`, `<strong>3 000+</strong> transactions sur la Rive-Nord`, `<strong>Rappel en 24 h</strong>, par Alain lui-même`],
      lead: `Mon bureau est au 228, boulevard du Curé-Labelle, en plein Sainte-Thérèse. Pour fixer le prix de votre maison, je pars des ventes faites près de chez vous dans les derniers mois.`,
      statsTitle: `Ce qui s'est vendu à Sainte-Thérèse cet été.`,
      headings: {
        reasons: `Pourquoi travailler avec moi à Sainte-Thérèse`,
        types: `Maisons et condos : ce qui se vend`,
        faq: `Questions fréquentes sur l'immobilier à Sainte-Thérèse`,
        cta: `Vous vendez ou achetez à Sainte-Thérèse ? Parlons-en.`,
        ctaBtn: `Demander l'évaluation`
      },
      market: `<p>Entre juillet et septembre 2026, 35 maisons unifamiliales ont été vendues à Sainte-Thérèse, au prix médian de 710 000 $. C'est 15 % de plus qu'à la même période l'an dernier. Sur les douze derniers mois, le prix médian est de 615 400 $ : le 3e trimestre a donc été nettement plus fort que le reste de l'année.</p>
<p>L'offre a aussi changé. Il y avait 33 maisons à vendre au 3e trimestre, contre environ 18 un an plus tôt. Les acheteurs ont plus de choix, et une maison affichée trop cher reste plus longtemps en vente. Pour l'instant, les maisons se vendent en 28 jours en moyenne.</p>
<p>Quand je prépare une évaluation à Sainte-Thérèse, je regarde les ventes récentes dans votre rue et autour, l'âge et l'état de la maison, puis les maisons comparables encore à vendre. Le prix médian de la ville donne un ordre de grandeur, mais deux maisons du même âge peuvent se vendre à des prix très différents d'un secteur à l'autre.</p>`,
      reasons: `<li>Mon bureau est à Sainte-Thérèse, au 228, boulevard du Curé-Labelle (RE/MAX CRYSTAL).</li>
<li>35 ans de métier et plus de 3 000 transactions sur la Rive-Nord.</li>
<li>Beaucoup de mes clients reviennent pour une deuxième ou une troisième transaction, parfois 20 ans plus tard. Leurs avis Google le disent mieux que moi.</li>
<li>Quand vous m'écrivez par le site, c'est moi qui vous rappelle, dans les 24 heures.</li>`,
      types: `<p>Sur les douze derniers mois, il s'est vendu presque autant de condos (129) que de maisons unifamiliales (140) à Sainte-Thérèse. Le prix médian d'un condo est de 366 250 $, le même qu'un an plus tôt, et il se vend en 33 jours en moyenne.</p>
<p>Pour un condo, les ventes comparables sont nombreuses et le prix se justifie facilement. Pour une maison, il y a plus de concurrence cet automne qu'il y a un an : un prix juste dès la mise en vente compte plus que jamais.</p>`,
      faq: `<h3>Quel est le prix d'une maison à Sainte-Thérèse en 2026 ?</h3>
<p>Le prix médian d'une maison unifamiliale était de 710 000 $ au 3e trimestre 2026, selon Centris. Sur les douze derniers mois, il est de 615 400 $. Pour un condo, le prix médian sur douze mois est de 366 250 $.</p>
<h3>Combien de temps faut-il pour vendre une maison à Sainte-Thérèse ?</h3>
<p>28 jours en moyenne au 3e trimestre 2026, et 26 jours sur les douze derniers mois. Une maison au bon prix part souvent plus vite. Une maison trop chère reste en vente beaucoup plus longtemps, surtout maintenant que les acheteurs ont plus de choix.</p>
<h3>Combien coûte la taxe de bienvenue à Sainte-Thérèse ?</h3>
<p>Selon le barème 2026 de la Ville, le droit de mutation est de 0,5 % jusqu'à 62 900 $, 1 % de 62 901 $ à 315 000 $, 1,5 % de 315 001 $ à 500 000 $ et 3 % au-delà de 500 000 $. Pour une maison achetée 710 000 $, ça donne environ 11 910 $. Le calcul se fait sur le plus élevé des deux montants : le prix payé ou l'évaluation municipale ajustée. Le barème complet est sur le <a href="https://www.sainte-therese.ca/services/services-aux-citoyens/taxes-evaluation-et-droit-de-mutation" target="_blank" rel="noopener">site de la Ville de Sainte-Thérèse</a>.</p>
<h3>Peut-on aller travailler à Montréal en train depuis Sainte-Thérèse ?</h3>
<p>Oui. La gare de Sainte-Thérèse est sur la ligne exo Saint-Jérôme, qui rejoint le centre-ville de Montréal en environ une heure. Hors des heures de pointe, certains trains s'arrêtent avant le centre-ville : vérifiez l'horaire d'exo selon votre heure de départ. Les autoroutes 15 et 640 sont à quelques minutes.</p>
<h3>Est-ce un bon moment pour vendre à Sainte-Thérèse ?</h3>
<p>Les prix ont monté de 15 % en un an au 3e trimestre, ce qui avantage les vendeurs. Par contre, il y a presque deux fois plus de maisons à vendre qu'il y a un an, donc la concurrence est plus forte. Pour savoir ce que ça veut dire pour votre maison, je vous prépare une évaluation gratuite basée sur les ventes de votre secteur.</p>`,
      sectors: {
        'Vieux-Village': `Le centre historique, autour de l'église, du cégep Lionel-Groulx et de la rue Turgeon. Maisons anciennes, petits immeubles et condos, près des restaurants et des commerces.`,
        'Sainte-Thérèse-en-Haut': `Un secteur résidentiel où vivent beaucoup de familles.`,
        'Sainte-Thérèse-en-Bas': `Un autre secteur résidentiel de la ville, avec ses propres ventes comparables.`
      },
      quotes: [
        { text: `Nous avons vendu notre maison en seulement 10 jours avec M. Alain Brunelle, il connait super bien Ste-Thérèse et il est toujours présent pour répondre à toutes nos questions, excellent service.`, author: 'François Lewis', when: 'octobre 2026' },
        { text: `Honnêtement, je ne vois pas avec quel autre courtier vous pourriez faire affaires si vous demeurez dans Ste-Thérèse en haut !!! C'est le meilleur !`, author: 'Christian Savoie', when: '' }
      ]
    },
    'blainville': {
      // 2026-10-21 : page d'atterrissage du groupe Google Ads « Courtier Blainville » (QS 3, expérience
      // sur la page sous la moyenne). Formulaire 3 champs + appel dans le premier écran, barre d'appel mobile.
      title: `Courtier immobilier Blainville, RE/MAX CRYSTAL | Alain Brunelle`,
      description: `Alain Brunelle, courtier immobilier à Blainville depuis 35 ans (RE/MAX CRYSTAL). Évaluation gratuite de votre maison en 48 h, rappel par Alain dans les 24 h.`,
      h1: `Courtier immobilier à Blainville : Alain Brunelle, RE/MAX CRYSTAL.`,
      leadForm: 'evaluation-blainville',
      heroPhoto: ['/photos/blainville/sentier_boise_plan_bouchard_blainville.jpg', 'Sentier boisé sur pilotis dans Plan-Bouchard, à Blainville'],
      places: [
        ['/photos/blainville/blainville1.jpg', "L'hôtel de ville de Blainville", "Hôtel de ville", null],
        ['/photos/blainville/actu_parc_chambery.jpg', 'Aire de jeux du parc de Chambéry, à Blainville', 'Parc de Chambéry', '/quartiers/blainville/chambery/'],
        ['/photos/blainville/actu_vue_aerienne_blainville-f3ef398517358b5388e48bface3ee20d.jpg', "Vue aérienne d'un secteur résidentiel de Blainville", 'Blainville vue du ciel', null]
      ],
      portrait: {
        img: '/photos/alain/Creationsdoz-09781_Final.jpg',
        alt: 'Alain Brunelle, courtier immobilier à Blainville, assis sur une terrasse',
        title: `Vous parlez au courtier du début à la fin, pas à une équipe.`,
        text: `Je vends des maisons sur la Rive-Nord depuis 1992. Quand vous m'appelez, c'est moi qui réponds; quand vous remplissez le formulaire, c'est moi qui vous rappelle.`
      },
      proof: [`<strong>35 ans</strong> à Blainville et Sainte-Thérèse`, `<strong>3 000+</strong> transactions sur la Rive-Nord`, `<strong>Rappel en 24 h</strong>, par Alain lui-même`],
      headings: {
        cta: `Vous vendez à Blainville ? Commencez par l'évaluation gratuite.`,
        ctaBtn: `Demander l'évaluation`,
        ctaHref: '#evaluation'
      },
      lead: `Je vends des maisons à Blainville depuis 35 ans, de Fontainebleau à Chante-Bois. Pour votre propriété, je pars des ventes faites près de chez vous et je vous remets une évaluation écrite en 48 h. C'est moi qui vous rappelle.`,
      market: `<p>Blainville en 2026 est en phase de <strong>rééquilibrage</strong>. L'inventaire d'unifamiliales a bondi de 29 %, ramenant du pouvoir de négociation aux acheteurs. Le prix médian unifamilial recule modestement (−4 %, à 715 k$), tandis que le condo (+3 %) et le plex (+10 %) restent fermement haussiers. Lire un marché comme celui-là demande de la précision : pas une moyenne globale, mais une lecture par quartier et par typologie.</p>
<p>Comme <strong>courtier immobilier à Blainville</strong> depuis 35 ans, je positionne chaque inscription en croisant les transactions des 12 derniers mois à moins de 500 m, l'inventaire actif comparable et les tendances saisonnières du quartier visé. Données APCIQ et Centris à jour, méthode rigoureuse.</p>`,
      reasons: `<li><strong>Connaissance fine des 9 quartiers</strong> : Fontainebleau, Chambéry, Chante-Bois, Plan-Bouchard, Jardins-de-Blainville, Côte-Saint-Louis, Alençon, Renaissance, Blainvillier</li>
<li><strong>35 ans d'inscriptions et de transactions actives à Blainville</strong> : je sais ce qui se vend, à quel prix, en combien de temps, et pourquoi</li>
<li><strong>Mise en marché complète incluse</strong> : photo HDR 4K, vidéo drone, plan d'étage 2D, visite virtuelle 360°</li>
<li><strong>Équipe RE/MAX CRYSTAL</strong> : réseau de courtiers, stagers, photographes et notaires partenaires</li>`,
      types: `<p>L'unifamiliale en cottage (typologie 1990-2010) reste le moteur de Blainville, particulièrement dans Fontainebleau et Chambéry. Le condo neuf gagne du terrain près du REM et des secteurs commerciaux. Le plex pour investissement locatif est en croissance rapide (+10 % en 12 mois).</p>`,
      faq: `<h3>Quel est le prix moyen d'une maison à Blainville en 2026 ?</h3>
<p>Prix médian unifamilial au 3e trimestre 2026 : <strong>835 000 $</strong>, 11 % de plus qu'il y a un an, selon Centris. Selon le quartier, l'âge et l'état de la maison, le prix réel peut s'éloigner beaucoup de cette médiane : c'est pourquoi l'évaluation part des ventes faites près de chez vous.</p>
<h3>Combien de temps prend la vente d'une propriété à Blainville ?</h3>
<p>Délai moyen au 3e trimestre 2026 : <strong>34 jours</strong> pour une maison unifamiliale. Pour un condo, la moyenne des 12 derniers mois est de 49 jours. Une maison affichée au bon prix dès le départ part en général plus vite qu'une maison qu'on doit baisser en cours de route.</p>
<h3>Comment obtenir une évaluation gratuite de ma maison à Blainville ?</h3>
<p>Remplissez le formulaire en haut de la page (nom, téléphone, adresse) ou appelez-moi au 514 972-4207. Je vous rappelle dans les 24 h et je vous remets une évaluation écrite en 48 h, sans engagement.</p>`
    },
    'rosemere': {
      // 2026-11-10 : formulaire 3 champs au premier écran, appel, barre mobile.
      leadForm: 'evaluation-rosemere',
      addrExample: 'ex. chemin de la Grande-Côte, Rosemère',
      heroPhoto: ['/photos/rosemere/rosemere1.jpg', 'Rosemère'],
      proof: [`<strong>35 ans</strong> sur la Rive-Nord`, `<strong>3 000+</strong> transactions`, `<strong>Rappel en 24 h</strong>, par Alain lui-même`],
      headings: { cta: `Vous vendez à Rosemère ? Commencez par l'évaluation gratuite.` },
      lead: `Rosemère est l'un des marchés les plus haut de gamme de la Rive-Nord : Grande-Côte, Bois-Franc, Domaine-du-Parc. Demande constante, inventaire serré, exigences acheteurs élevées. 35 ans à lire ce marché spécifique.`,
      market: `<p>Rosemère se distingue du reste de la Rive-Nord par son <strong>profil acheteur exigeant</strong> : familles établies, professionnels, retraités haut de gamme. La rareté foncière sur la Grande-Côte et dans Bois-Franc maintient le prix médian d'une maison près de 880 000 $ sur les 12 derniers mois (Centris), avec des pointes au-delà de 1,5 M$ pour les propriétés riveraines de la rivière des Mille-Îles.</p>
<p>Comme <strong>courtier immobilier à Rosemère</strong> depuis 35 ans, je connais les particularités de ce marché : ce qui se vend rapidement (terrains de 15 000 PC+, propriétés rénovées clé en main, condos haut de gamme), et ce qui demande plus de patience (propriétés à rafraîchir, prix au-dessus de 1,3 M$).</p>`,
      reasons: `<li><strong>Spécialisation sur le segment haut de gamme</strong> de la Rive-Nord (Grande-Côte, riverains, propriétés &gt;1 M$)</li>
<li><strong>35 ans à courtier dans le secteur</strong> — je connais l'historique de vente des principales propriétés et le profil typique des acheteurs Rosemère</li>
<li><strong>Mise en marché haut de gamme</strong> : photo HDR 4K, vidéo drone, visite virtuelle 360°, brochure imprimée sur place</li>
<li><strong>Discrétion totale</strong> : option de pré-diffusion privée avant Centris pour les propriétés sensibles à la confidentialité</li>`,
      types: `<p>L'unifamiliale sur grand terrain (15 000 PC+) reste le cœur du marché Rosemère, particulièrement dans Bois-Franc et Domaine-du-Parc. Les propriétés riveraines sur la Grande-Côte forment un segment distinct (1,2-2 M$). Le condo haut de gamme près de l'autoroute 640 est en croissance.</p>`,
      faq: `<h3>Quel est le prix moyen d'une maison à Rosemère en 2026 ?</h3>
<p>Prix médian unifamilial sur les 12 derniers mois : <strong>877 722 $</strong>, 10 % de plus qu'un an plus tôt, selon Centris. Fourchette typique : 700 000 $ (cottage standard) à 1,5 M$+ (riverain, Bois-Franc haut de gamme).</p>
<h3>Combien de temps prend la vente d'une propriété à Rosemère ?</h3>
<p>Délai médian sur mes inscriptions : 32 jours. Pour les propriétés au-dessus de 1,2 M$, prévoir 60-90 jours — le segment haut de gamme demande plus de patience et un acheteur très ciblé.</p>`
    },
    'lorraine': {
      // 2026-11-10 : formulaire 3 champs au premier écran, appel, barre mobile.
      leadForm: 'evaluation-lorraine',
      addrExample: 'ex. boulevard De Gaulle, Lorraine',
      heroPhoto: ['/photos/lorraine/lorraine1.jpg', 'Lorraine'],
      proof: [`<strong>35 ans</strong> sur la Rive-Nord`, `<strong>3 000+</strong> transactions`, `<strong>Rappel en 24 h</strong>, par Alain lui-même`],
      headings: { cta: `Vous vendez à Lorraine ? Commencez par l'évaluation gratuite.` },
      lead: `Lorraine est unique sur la Rive-Nord : urbanisme à thème médiéval, ville-jardin, rues nommées d'après des cités françaises. Marché niché, acheteurs spécifiques. 35 ans à comprendre ce qui s'y vend.`,
      market: `<p>Lorraine attire les acheteurs qui cherchent un cadre de vie distinct du quadrillage classique de banlieue : rues sinueuses, arbres matures, architecture cohérente. Le marché y est plus tranquille mais plus stable que dans les villes voisines — moins de pression vendeur, plus de fidélité acheteur.</p>
<p>Comme <strong>courtier immobilier à Lorraine</strong>, ma méthode tient compte de la spécificité du territoire : un cottage des années 1980 dans Lorraine se compare à un autre cottage des années 1980 dans Lorraine, pas à une construction récente de Blainville. C'est cette précision qui évite les positionnements de prix erratiques.</p>`,
      reasons: `<li><strong>Lecture précise d'un marché niché</strong> — Lorraine ne se compare pas à Blainville malgré la proximité géographique</li>
<li><strong>35 ans d'expérience sur la Rive-Nord</strong>, dont une connaissance approfondie de l'architecture et de l'urbanisme particulier de Lorraine</li>
<li><strong>Mise en marché complète</strong> : photo HDR 4K, vidéo drone, plan d'étage 2D, visite virtuelle 360°</li>
<li><strong>Équipe RE/MAX CRYSTAL</strong> et réseau d'acheteurs actifs sur la Rive-Nord</li>`,
      types: `<p>L'unifamiliale 1980-2000 sur terrain paysager domine. Les bungalows rénovés attirent les retraités. Le marché des constructions récentes est limité par la rareté foncière.</p>`,
      faq: `<h3>Quel est le prix moyen d'une maison à Lorraine en 2026 ?</h3>
<p>Prix médian unifamilial sur les 12 derniers mois : <strong>773 937 $</strong>, stable par rapport à l'année précédente, selon Centris. Lorraine est un marché niché, avec une centaine de ventes de maisons par année.</p>
<h3>Combien de temps prend la vente d'une propriété à Lorraine ?</h3>
<p>Délai moyen sur les 12 derniers mois : 43 jours, selon Centris. Lorraine est un marché de fidélité acheteur — les visites sont moins nombreuses mais plus qualifiées, ce qui se traduit souvent par moins d'offres mais une négociation plus directe.</p>`
    }
  };
  const cp = CITY_COPY[slugC] || CITY_COPY['blainville'];
  const cityBlock = `
    <section class="container">
      <div class="blue-block reveal">
        <div class="sec-head"><div><div class="eye" style="color:rgba(255,255,255,.6)">Marché unifamilial · ${cityName} · ${cs.period || 'Q1 2026'}</div><h2>${cp.statsTitle || `Les chiffres qui comptent à ${cityName}.`}</h2></div></div>
        <div class="stats-grid">
          <div class="stat"><div class="n">${cs.price}</div><div class="l">Prix médian (${cs.period || 'Q1 2026'})</div></div>
          <div class="stat"><div class="n">${cs.delay}</div><div class="l">${cs.delayLabel || 'Délai médian de vente'}</div></div>
          <div class="stat"><div class="n">${cs.yoy}</div><div class="l">${cs.period ? 'Par rapport à il y a un an' : 'Variation a/a'}</div></div>
          <div class="stat"><div class="n">${cs.invent}</div><div class="l">${cs.period ? 'Maisons à vendre' : 'Inscriptions actives'}</div></div>
        </div>
        <p style="margin-top:1.5rem;font-size:.78rem;color:rgba(255,255,255,.55);letter-spacing:.02em">Source&nbsp;: APCIQ par Centris®, <a href="${cs.sourceUrl}" target="_blank" rel="noopener" style="color:rgba(255,255,255,.85);text-decoration:underline;text-decoration-color:rgba(255,255,255,.3)">données ${cityName}</a>.</p>
      </div>
    </section>
    ${neighs.length?`
    <section class="container">
      <div class="sec-head reveal"><div><div class="eye">Quartiers</div><h2>Les quartiers de ${cityName}.</h2></div></div>
      ${cp.places ? `<div class="place-strip">${cp.places.map(([src, alt, cap, href]) => `<figure>${href ? `<a class="ps-img" href="${href}">` : '<div class="ps-img">'}<img src="${src}" alt="${alt}" loading="lazy">${href ? '</a>' : '</div>'}<figcaption>${cap}</figcaption></figure>`).join('')}</div>` : ''}
      <div class="n-grid">
        ${neighs.map(n=>`<a class="n-card" href="/quartiers/${slugC}/${nslug(n)}/"><h3>${n}</h3>${cp.sectors?.[n] ? `<p style="margin:.6rem 0 1rem;font-size:.92rem;line-height:1.55;color:var(--ink-2)">${cp.sectors[n]}</p>` : ''}<div class="cnt">Voir le quartier →</div></a>`).join('')}
      </div>
    </section>`:''}
    ${cityProps.length>=3?`
    <section class="container">
      <div class="sec-head reveal"><div><div class="eye">Inscriptions actives</div><h2>Propriétés à vendre à ${cityName}.</h2></div><a class="more" href="/nos-proprietes/">Toutes les propriétés →</a></div>
      <div class="prop-grid">${cityProps.slice(0,6).map(propertyCard).join('')}</div>
    </section>`:''}
    ${cp.quotes ? citySalesBlock(cityName) + cityQuotesBlock(cityName, cp.quotes) : ''}
  `;
  const CITY_HERO = {
    'sainte-therese': ['/photos/stetherese/Horloge_entete-bf8e7db1792a5a844cfb09ac8d031852.jpg', "Horloge Sainte-Thérèse et clocher de l'église, centre-ville"]
  };
  const cityHero = CITY_HERO[slugC];
  const cityHead = `
      <div class="eyebrow">Courtier immobilier · ${cityName}</div>
      <h1>${cp.h1 || `Courtier immobilier à ${cityName} : Alain Brunelle, RE/MAX CRYSTAL.`}</h1>
      <p class="lead">${cp.lead}</p>`;
  const callBtn = (cls = '') => obscuredPhone({ cls: `call-btn ${cls}`, prefix: 'Appeler Alain : ', label: '514 972-4207' });
  const body = `
${cp.leadForm ? `<section class="city-hero">${cp.heroPhoto ? `
  <figure class="ch-bg"><img src="${cp.heroPhoto[0]}" alt="${cp.heroPhoto[1]}" fetchpriority="high"></figure>` : ''}
  <div class="container city-lead-grid">
    <div>${cityHead}
      ${callBtn()}
      ${cp.proof ? `<div class="cl-proof">${cp.proof.map(x => `<span>${x}</span>`).join('')}</div>` : ''}
    </div>
    ${cityLeadForm({ cityName, formName: cp.leadForm, addrExample: cp.addrExample })}
  </div>
</section>${cp.portrait ? `
<section class="alain-band">
  <div class="container ab-grid">
    <figure><img src="${cp.portrait.img}" alt="${cp.portrait.alt}" loading="lazy"></figure>
    <div>
      <h2>${cp.portrait.title}</h2>
      <p class="ab-text">${cp.portrait.text}</p>
      <ul>${cp.reasons}</ul>
      <p class="ab-sign"><strong>Alain Brunelle</strong>Courtier immobilier résidentiel et commercial, RE/MAX CRYSTAL</p>
    </div>
  </div>
</section>` : ''}` : `<section class="page-head container">${cityHero ? `
  <div class="page-head-grid">
    <div>${cityHead}
    </div>
    <figure class="ph-hero"><img src="${cityHero[0]}" alt="${cityHero[1]}" loading="eager"></figure>
  </div>` : cityHead}
</section>`}
${cityBlock}
<section class="container">
  <div class="two-col">
    <article class="prose reveal">
      <h2>Le marché immobilier à ${cityName} en 2026</h2>
      ${cp.market}
      ${cp.portrait ? '' : `<h2>${cp.headings?.reasons || `Pourquoi choisir Alain Brunelle comme courtier immobilier à ${cityName}`}</h2>
      <ul>${cp.reasons}</ul>`}
      <h2>${cp.headings?.types || `Types de propriétés les plus actifs à ${cityName}`}</h2>
      ${cp.types}
      <h2>${cp.headings?.faq || `FAQ — vendre et acheter à ${cityName}`}</h2>
      <!--faq:start-->${cp.faq}<!--faq:end-->
    </article>
    <aside>
      <div class="blue-block soft" style="padding:2rem;position:sticky;top:100px">
        <div class="eye" style="color:var(--blue-2)">Évaluation ${cityName}</div>
        <h3 style="margin:.7rem 0 1rem">Combien vaut votre propriété à ${cityName} ?</h3>
        <a class="btn" href="${cp.leadForm ? '#evaluation' : '/vendre/evaluation-gratuite/'}" style="display:block;background:var(--ink);color:#fff;text-align:center;padding:1rem;border-radius:var(--radius);font-weight:500">Demander l'évaluation</a>${cp.leadForm ? `
        ${obscuredPhone({ cls: 'call-btn solid', prefix: 'Appeler : ', label: '514 972-4207', style: 'display:flex;justify-content:center;margin-top:.8rem' })}` : ''}
      </div>
    </aside>
  </div>
</section>
<section class="container"><div class="cta-band"><h2>${cp.headings?.cta || `Vendre ou acheter à ${cityName} — parlons-en.`}</h2>${cp.leadForm ? `<div class="cta-actions"><a class="btn" href="${cp.headings?.ctaHref || '#evaluation'}">${cp.headings?.ctaBtn || "Demander l'évaluation"}</a>${callBtn()}</div>` : `<a class="btn" href="/rendez-vous/">${cp.headings?.ctaBtn || 'Prendre rendez-vous avec moi'}</a>`}</div></section>${cp.leadForm ? `
<nav class="call-bar" aria-label="Joindre Alain">${obscuredPhone({ cls: 'cb-call', display: 'Appeler Alain', label: 'Appeler Alain' })}<a class="cb-eval" href="#evaluation">Évaluation gratuite</a></nav>` : ''}`;

  const cityUrl = `https://www.alainbrunelle.com/courtier-immobilier/${slugC}/`;
  const cityJsonld = ldScript({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "RealEstateAgent", "@id": `${cityUrl}#courtier`,
        "name": "Alain Brunelle", "url": cityUrl,
        "image": "https://www.alainbrunelle.com/photos/P21_5407-Edit.jpg",
        "telephone": "+1-450-430-4207", "priceRange": "$$",
        "address": { "@type":"PostalAddress", "addressLocality":"Sainte-Thérèse", "addressRegion":"QC", "addressCountry":"CA" },
        "areaServed": { "@id": `${cityUrl}#ville` },
        "parentOrganization": { "@type":"RealEstateAgent", "name":"RE/MAX CRYSTAL" }
      },
      {
        "@type": "Place", "@id": `${cityUrl}#ville`, "name": cityName,
        "address": { "@type":"PostalAddress", "addressLocality":cityName, "addressRegion":"QC", "addressCountry":"CA" }
      },
      {
        "@type": "FAQPage", "@id": `${cityUrl}#faq`, "url": cityUrl,
        "inLanguage": "fr-CA",
        "mainEntity": faqEntities(cp.faq)
      }
    ]
  });

  writePage(`courtier-immobilier/${slugC}/index.html`, layout({
    title: cp.title || `Courtier immobilier ${cityName} | Alain Brunelle RE/MAX CRYSTAL`,
    description: cp.description || `Alain Brunelle, courtier immobilier à ${cityName}. 35 ans d'expérience, évaluation gratuite, expertise locale fine. Rapport complet en 48 h.`,
    canonical: cityUrl,
    jsonld: cityJsonld,
    bodyClass: cp.leadForm ? 'has-call-bar' : '',
    body
  }));

  // Neighborhood sub-pages
  // Photos de ville disponibles pour le hero des quartiers
  const CITY_PHOTOS = {
    'blainville': '/photos/blainville/actu_vue_aerienne_blainville-f3ef398517358b5388e48bface3ee20d.jpg',
    'sainte-therese': '/photos/stetherese/Village-VST-d34f2a1762ebdc1f8a3c032e4f48b60e.jpg',
    'rosemere': '/photos/rosemere/rosemere1.jpg',
    'lorraine': '/photos/lorraine/lorraine1.jpg'
  };
  const heroImg = CITY_PHOTOS[slugC] || '/photos/P21_5407-Edit.jpg';

  // Pages secteurs réécrites (Sainte-Thérèse, 2026-10-15) : aucun chiffre par secteur,
  // Centris ne publie que la ville entière. Les autres villes gardent le gabarit plus bas.
  const NEIGH_COPY = {
    'sainte-therese': {
      'Vieux-Village': {
        lead: `Le centre historique de Sainte-Thérèse, autour de l'église, du cégep Lionel-Groulx et de la rue Turgeon. Voici ce qu'il faut savoir pour y vendre ou y acheter.`,
        portrait: `<p>Le Vieux-Village, c'est le cœur de la ville : l'église, le cégep Lionel-Groulx, la rue Turgeon et ses restaurants. On y fait beaucoup de choses à pied.</p>
<p>On y trouve des maisons de plusieurs époques, des petits immeubles à logements et des condos. Deux maisons voisines peuvent avoir été construites à des décennies d'intervalle, alors les comparaisons de prix demandent plus de travail qu'ailleurs. Une maison bien entretenue avec du cachet ne se compare pas à une maison à rénover sur la même rue.</p>
<p>Pour le quotidien dans le secteur, lisez aussi mon article <a href="/blog/vieux-sainte-therese-vivre-village/">Vieux Sainte-Thérèse : vivre au cœur du village</a>.</p>`
      },
      'Sainte-Thérèse-en-Haut': {
        lead: `Un secteur résidentiel de Sainte-Thérèse où vivent beaucoup de familles. Voici ce qu'il faut savoir pour y vendre ou y acheter.`,
        portrait: `<p>C'est un secteur surtout résidentiel, où vivent beaucoup de familles, et où plusieurs de mes clients m'ont confié la vente de leur maison au fil des ans.</p>`,
        quote: { text: `Honnêtement, je ne vois pas avec quel autre courtier vous pourriez faire affaires si vous demeurez dans Ste-Thérèse en haut !!! C'est le meilleur !`, author: 'Christian Savoie' }
      },
      'Sainte-Thérèse-en-Bas': {
        lead: `Un secteur résidentiel de Sainte-Thérèse. Voici ce qu'il faut savoir pour y vendre ou y acheter.`,
        portrait: `<p>Un secteur résidentiel de la ville, avec ses propres ventes comparables. Comme partout à Sainte-Thérèse, le prix d'une maison se juge d'abord par les ventes récentes dans les rues autour.</p>`
      }
    }
  };
  for (const n of neighs) {
    const nc = NEIGH_COPY[slugC]?.[n];
    if (nc) {
      // « à Sainte-Thérèse-en-Haut », mais « dans le secteur Vieux-Village »
      const inN = n.includes(cityName) ? `à ${n}` : `dans le secteur ${n}`;
      const ncBody = `
<section class="page-head container">
  <div class="page-head-grid">
    <div>
      <div class="eyebrow">Secteur · ${cityName}</div>
      <h1>Immobilier ${n.includes(cityName) ? `à <span style="white-space:nowrap">${n}</span>` : `dans le secteur ${n}, à ${cityName}`}.</h1>
      <p class="lead">${nc.lead}</p>
    </div>
    <figure class="ph-hero"><img src="${heroImg}" alt="${n.includes(cityName) ? n : `${n}, ${cityName}`}" loading="eager"></figure>
  </div>
</section>

<section class="container">
  <div class="stat-row">
    <div class="stat-mini"><div class="n">${cs.price}</div><div class="l">Prix médian, ${cs.period || 'Q1 2026'}</div></div>
    <div class="stat-mini"><div class="n">${cs.yoy}</div><div class="l">Par rapport à il y a un an</div></div>
    <div class="stat-mini"><div class="n">${cs.delay}</div><div class="l">${cs.delayLabel || 'Délai médian de vente'}</div></div>
    <div class="stat-mini"><div class="n">${cs.invent}</div><div class="l">Maisons à vendre</div></div>
  </div>
  <p class="city-note">Maisons unifamiliales, ${cityName} au complet. Centris ne publie pas de chiffres par secteur. Source&nbsp;: APCIQ par Centris®, <a href="${cs.sourceUrl}" target="_blank" rel="noopener">données ${cityName}</a>.</p>
</section>

<section class="container">
  <div class="two-col">
    <article class="prose reveal">
      <h2>${n.includes(cityName) ? n : `Le secteur ${n}`}</h2>
      ${nc.portrait}
      ${nc.quote ? `<blockquote class="city-quote" style="margin:2rem 0"><p>« ${nc.quote.text} »</p><footer>${nc.quote.author}, avis Google</footer></blockquote>` : ''}
      <h2>Combien vaut votre maison ${inN}&nbsp;?</h2>
      <p>Il n'existe pas de statistiques publiques pour ce secteur : Centris publie seulement les chiffres de ${cityName} au complet. Pour évaluer une maison ici, je regarde les ventes récentes dans les rues autour, l'âge et l'état de la maison, puis ce qui est encore à vendre de comparable. Vous recevez une fourchette de prix, avec les ventes qui la justifient.</p>
      <p>Pour le marché de la ville, mes ventes récentes et les questions fréquentes (taxe de bienvenue, train vers Montréal), voyez la page <a href="/courtier-immobilier/${slugC}/">courtier immobilier à ${cityName}</a>.</p>
    </article>
    <aside>
      <div class="blue-block soft" style="padding:2rem;position:sticky;top:100px">
        <div class="eye" style="color:var(--blue-2);text-transform:uppercase;letter-spacing:.16em;font-size:.7rem;font-weight:500;margin-bottom:.7rem">Évaluation, ${n}</div>
        <h3 style="margin-bottom:.6rem;font-weight:500">Vous vendez ${inN}&nbsp;?</h3>
        <p style="color:var(--ink-2);font-size:.92rem;line-height:1.55;margin-bottom:1.4rem">Je vous donne une fourchette de prix basée sur les ventes récentes autour de chez vous.</p>
        <a class="btn" href="/vendre/evaluation-gratuite/" style="display:block;background:var(--ink);color:#fff;text-align:center;padding:1rem;border-radius:var(--radius);font-weight:500;margin-bottom:.7rem">Obtenir mon évaluation</a>
        <a class="btn" href="/rendez-vous/" style="display:block;background:transparent;color:var(--blue);border:1.5px solid var(--blue);text-align:center;padding:.9rem;border-radius:var(--radius);font-weight:500">Écrivez-moi</a>
      </div>
    </aside>
  </div>
</section>
${cityProps.length ? `
<section class="container">
  <div class="sec-head reveal"><div><div class="eye">Inscriptions actives</div><h2>Mes propriétés à vendre à ${cityName}.</h2></div><a class="more" href="/nos-proprietes/">Toutes les propriétés →</a></div>
  <div class="prop-grid">${cityProps.slice(0,6).map(propertyCard).join('')}</div>
</section>` : ''}
<section class="container">
  <div class="cta-band reveal">
    <div>
      <h2>Vous vendez ou achetez ${inN}&nbsp;? Parlons-en.</h2>
      <p style="color:rgba(255,255,255,.78);margin-top:.6rem;max-width:48ch;line-height:1.55">Écrivez-moi, je vous rappelle moi-même dans les 24 heures.</p>
    </div>
    <a class="btn" href="/rendez-vous/">Écrivez-moi</a>
  </div>
</section>`;
      writePage(`quartiers/${slugC}/${nslug(n)}/index.html`, layout({
        title: `${n.includes(cityName) ? n : `${n}, ${cityName}`} : vendre ou acheter une maison | Alain Brunelle`,
        description: `${n.includes(cityName) ? n : `Le secteur ${n} à ${cityName}`} : ce qui s'y trouve, le marché de la ville ${cs.periodAt || `au ${cs.period || 'Q1 2026'}`} et comment j'évalue une maison du secteur.`,
        canonical: `https://www.alainbrunelle.com/quartiers/${slugC}/${nslug(n)}/`,
        body: ncBody
      }));
      continue;
    }
    const qBody = `
<section class="page-head container">
  <div class="page-head-grid">
    <div>
      <div class="eyebrow">Quartier · ${cityName}</div>
      <h1>Immobilier à ${n}.</h1>
      <p class="lead">Un secteur emblématique de ${cityName}. Voici son portrait, sa dynamique de prix et ce qu'il faut savoir pour vendre ou acheter ici en 2026.</p>
    </div>
    <figure class="ph-hero"><img src="${heroImg}" alt="${n}, ${cityName}" loading="eager"></figure>
  </div>
</section>

<section class="container">
  <div class="stat-row">
    <div class="stat-mini"><div class="n">${cs.price}</div><div class="l">Prix médian d'une maison à ${cityName}, ${cs.period}</div></div>
    <div class="stat-mini"><div class="n">${cs.yoy}</div><div class="l">Par rapport à il y a un an</div></div>
    <div class="stat-mini"><div class="n">${cs.delay}</div><div class="l">${cs.delayLabel} à ${cityName}</div></div>
    <div class="stat-mini"><div class="n">${cs.invent}</div><div class="l">Maisons à vendre à ${cityName}</div></div>
  </div>
</section>

<section class="container">
  <div class="two-col">
    <article class="prose reveal">
      <h2>Portrait de ${n}</h2>
      <p>${n} se distingue dans ${cityName} par son <strong>tissu résidentiel cohérent</strong>, son architecture homogène et la qualité de ses aménagements paysagers. La demande y reste constante, particulièrement sur les unifamiliales avec cour arrière aménagée et les propriétés bien entretenues. C'est un secteur où la rotation est faible — les propriétaires y restent longtemps, ce qui maintient la rareté et soutient les prix.</p>

      <h2>Vie de quartier</h2>
      <div class="steps">
        <div class="step"><div><strong>Écoles à distance de marche</strong><br>Primaires et secondaires francophones desservent l'ensemble du secteur. Plusieurs garderies privées et CPE dans un rayon de 1 km.</div></div>
        <div class="step"><div><strong>Parcs et pistes cyclables</strong><br>Réseau de parcs de quartier intégrés aux rues, pistes cyclables connectées au réseau régional. Idéal pour familles actives.</div></div>
        <div class="step"><div><strong>Commerces de proximité</strong><br>Épicerie, pharmacie et services courants accessibles en quelques minutes. Restaurants et cafés du secteur fréquentés par les résidents.</div></div>
        <div class="step"><div><strong>Accès autoroutier rapide</strong><br>Connexions directes à la 15 et la 640 — Montréal centre-ville en 35-40 minutes hors pointe.</div></div>
      </div>

      <h2>À qui ce quartier convient-il&nbsp;?</h2>
      <div class="compare">
        <div class="compare-col good">
          <h3>Vous allez vous y plaire si…</h3>
          <ul>
            <li>Vous cherchez un secteur familial stable, peu de roulement</li>
            <li>L'accès direct à l'école primaire à pied est important</li>
            <li>Vous voulez du terrain et un boisé préservé</li>
            <li>La valeur de revente long-terme compte autant que le confort actuel</li>
          </ul>
        </div>
        <div class="compare-col good">
          <h3>Profil acheteur typique</h3>
          <ul>
            <li>Familles 30-50 ans avec enfants scolaires</li>
            <li>Couples établis cherchant à monter en gamme</li>
            <li>Professionnels travaillant à Laval ou Montréal</li>
            <li>Acheteurs prêts à attendre la bonne propriété</li>
          </ul>
        </div>
      </div>

      <div class="callout success">
        <div><strong>Les écarts de prix peuvent atteindre 15-20 % d'une rue à l'autre</strong> dans ${n} pour des propriétés visuellement similaires. C'est précisément le genre de nuance qu'une analyse comparative rigoureuse révèle — et qu'une moyenne municipale dilue. Je produis le rapport rue-par-rue gratuitement.</div>
      </div>

      <h2>Combien vaut votre maison à ${n}&nbsp;?</h2>
      <p>L'évaluation que je produis pour ${n} croise quatre couches&nbsp;: les ventes comparables des 12 derniers mois à moins de 500 m, l'inventaire actif comparable, la saisonnalité du secteur et les particularités spécifiques de votre propriété. Vous recevez un rapport chiffré avec fourchette basse / médiane / optimiste, livré sous 48 h.</p>
    </article>

    <aside>
      <div class="blue-block soft" style="padding:2rem;position:sticky;top:100px">
        <div class="eye" style="color:var(--blue-2);text-transform:uppercase;letter-spacing:.16em;font-size:.7rem;font-weight:500;margin-bottom:.7rem">Évaluation ${n}</div>
        <h3 style="margin-bottom:.6rem;font-weight:500">Vendez-vous à ${n}&nbsp;?</h3>
        <p style="color:var(--ink-2);font-size:.92rem;line-height:1.55;margin-bottom:1.4rem">Rapport personnalisé livré sous 48 h, avec les ventes comparables récentes de votre rue.</p>
        <a class="btn" href="/vendre/evaluation-gratuite/" style="display:block;background:var(--ink);color:#fff;text-align:center;padding:1rem;border-radius:var(--radius);font-weight:500;margin-bottom:.7rem">Obtenir mon évaluation</a>
        <a class="btn" href="/rendez-vous/" style="display:block;background:transparent;color:var(--blue);border:1.5px solid var(--blue);text-align:center;padding:.9rem;border-radius:var(--radius);font-weight:500">Prendre rendez-vous avec moi</a>
        <div style="margin-top:1.5rem;padding-top:1.2rem;border-top:1px solid var(--line);font-size:.85rem;color:var(--ink-2);line-height:1.55">
          <strong style="color:var(--ink)">Acheteur&nbsp;?</strong><br>Recevez les nouvelles inscriptions de ${n} <em>avant</em> Centris.<br><a href="/rendez-vous/" style="color:var(--blue);text-decoration:underline;text-decoration-color:rgba(15,42,90,.3)">Activer mes alertes</a>
        </div>
      </div>
    </aside>
  </div>
</section>

<section class="container">
  <div class="cta-band reveal">
    <div>
      <h2>Vendre ou acheter à ${n}&nbsp;? Parlons-en.</h2>
      <p style="color:rgba(255,255,255,.78);margin-top:.6rem;max-width:48ch;line-height:1.55">Écrivez-moi, je vous réponds personnellement. Sans pression, sans engagement.</p>
    </div>
    <a class="btn" href="/rendez-vous/">Réserver un créneau</a>
  </div>
</section>`;
    writePage(`quartiers/${slugC}/${nslug(n)}/index.html`, layout({
      title: `${n}, ${cityName} — prix, écoles et maisons à vendre | Alain Brunelle`,
      description: `Portrait du quartier ${n} à ${cityName} : prix médians, écoles, parcs, profil acheteur. Évaluation rue-par-rue par Alain Brunelle, courtier immobilier.`,
      canonical: `https://www.alainbrunelle.com/quartiers/${slugC}/${nslug(n)}/`,
      body: qBody
    }));
  }
}

// --- TYPES DE PROPRIÉTÉ ---
const TYPES = [
  ['maison-unifamiliale-a-vendre','Maison unifamiliale',
   'La typologie la plus recherchée de la Rive-Nord — 68 % des transactions résidentielles 2026.',
   `<p>La maison unifamiliale détachée reste la propriété la plus convoitée de la Rive-Nord. Sur les 12 derniers mois, elle représente <strong>68 % des transactions résidentielles</strong> à Blainville, Sainte-Thérèse, Rosemère et Lorraine confondues.</p>

   <h2>Profil de l'acheteur d'unifamiliale en 2026</h2>
   <ul>
   <li>Familles avec enfants jeunes (35-45 ans) — 52 %</li>
   <li>Couples sans enfants ou empty-nesters — 22 %</li>
   <li>Familles recomposées ou multigénérationnelles — 14 %</li>
   <li>Investisseurs (location courte ou longue durée) — 12 %</li>
   </ul>

   <h2>Prix médians par ville (12 derniers mois)</h2>
   <ul>
   <li><strong>Blainville</strong> : 685 000 $</li>
   <li><strong>Sainte-Thérèse</strong> : 582 000 $</li>
   <li><strong>Rosemère</strong> : 720 000 $</li>
   <li><strong>Lorraine</strong> : 765 000 $</li>
   </ul>

   <h2>Ce qui fait monter ou descendre le prix</h2>
   <h3>Facteurs +</h3>
   <p>Lot >700 m², garage attaché, sous-sol fini avec hauteur libre ≥7 pi, rénovations cuisine/SDB <10 ans, orientation sud-ouest, proximité d'une école primaire bien cotée.</p>
   <h3>Facteurs −</h3>
   <p>Toiture en fin de vie, fenêtres d'origine (>25 ans), revêtement extérieur amiante, sous-sol bas (<6'8"), proximité d'une artère bruyante, voisinage commercial direct.</p>

   <h2>Stratégie d'achat ou de vente</h2>
   <p>Pour <strong>acheter</strong> : viser les secteurs en mutation (nouvelles écoles, futur transport collectif), où l'effet de halo va lever les prix sur 3-5 ans. Pour <strong>vendre</strong> : positionnement de prix précis selon le sous-secteur, photos drone obligatoires pour mettre en valeur le terrain. <a href="/vendre/evaluation-gratuite/">Obtenez votre évaluation gratuite</a>.</p>`],

  ['condo-a-vendre','Condo',
   'Propriété divise en copropriété — idéal pour premiers acheteurs, retraités et investisseurs.',
   `<p>Le condo a complètement transformé le marché Rive-Nord en 10 ans. À Sainte-Thérèse, le secteur Vieux-Village a vu pousser une dizaine de projets neufs depuis 2018 — répondant à une demande forte de propriétaires souhaitant la propriété <em>sans l'entretien</em>.</p>

   <h2>Prix médians condos 2026</h2>
   <ul>
   <li><strong>Sainte-Thérèse Vieux-Village</strong> : 425 000 $ (condos neufs 2-3 ch.)</li>
   <li><strong>Blainville centre</strong> : 380 000 $</li>
   <li><strong>Rosemère</strong> : 465 000 $</li>
   <li><strong>Lorraine</strong> : 395 000 $</li>
   </ul>

   <h2>Charges de copropriété — l'élément le plus mal compris</h2>
   <p>Les charges (entre 200 $ et 600 $/mois selon le projet) couvrent typiquement : chauffage des aires communes, déneigement, paysagement, fonds de prévoyance, assurance bâtiment. <strong>À vérifier obligatoirement avant d'offrir</strong> :</p>
   <ul>
   <li>État du <strong>fonds de prévoyance</strong> (devrait représenter au moins 5-10 % de la valeur de remplacement du bâtiment)</li>
   <li>Procès-verbaux des 3 dernières assemblées (litiges, projets de travaux majeurs)</li>
   <li>Étude du <strong>carnet d'entretien</strong> et de l'étude du fonds de prévoyance (obligatoire depuis 2024)</li>
   <li>Règlements de copropriété (restrictions Airbnb, animaux, BBQ, location)</li>
   </ul>

   <h2>Condo neuf vs revente</h2>
   <h3>Condo neuf</h3>
   <p>Garantie GCR (5 ans structure, 3 ans enveloppe, 1 an fini), TPS/TVQ partiellement remboursables, possibilité de personnaliser certains finis. Inconvénient : on achète sur plan, livraison souvent reportée, et le condo se déprécie de 5-10 % la première année (effet « auto neuve »).</p>
   <h3>Condo revente</h3>
   <p>Prix négociable, qualité réelle vérifiable, charges déjà stabilisées. Inconvénient : finis peut-être à rafraîchir, fonds de prévoyance parfois sous-capitalisé.</p>

   <h2>Pour qui ce type ?</h2>
   <ul>
   <li>Premier acheteur cherchant l'entrée dans le marché (mise de fonds modeste)</li>
   <li>Empty-nesters quittant l'unifamiliale</li>
   <li>Professionnel·le célibataire ou couple sans projet d'enfants</li>
   <li>Investisseur locatif (rendement net 3,5-5 % selon le projet)</li>
   </ul>`],

  ['maison-de-ville-a-vendre','Maison de ville',
   'Le compromis intelligent entre condo et unifamiliale — typologie en croissance forte.',
   `<p>La maison de ville (souvent appelée « townhouse » ou « cottage en rangée ») offre l'expérience d'une maison — entrée privée, cour arrière, sous-sol — avec un prix inférieur de 15 à 25 % à l'unifamiliale équivalente. Sur la Rive-Nord, c'est la typologie qui gagne le plus en popularité depuis 2022.</p>

   <h2>Sous-types à distinguer</h2>
   <ul>
   <li><strong>Jumelée</strong> : 2 unités partageant un mur. Prix proche de l'unifamiliale, plus d'intimité.</li>
   <li><strong>En rangée</strong> : 3+ unités côte à côte. Plus abordable, contraintes esthétiques (façade uniforme).</li>
   <li><strong>Cottage en rangée 2 étages</strong> : la version la plus recherchée à Blainville et Sainte-Thérèse-en-Haut.</li>
   </ul>

   <h2>Prix médians 2026</h2>
   <ul>
   <li><strong>Blainville (Fontainebleau, Chambéry)</strong> : 525 000 $</li>
   <li><strong>Sainte-Thérèse</strong> : 465 000 $</li>
   <li><strong>Rosemère</strong> : 545 000 $</li>
   </ul>

   <h2>Avantages</h2>
   <ul>
   <li>Prix d'entrée significativement plus bas que l'unifamiliale</li>
   <li>Entretien extérieur partagé ou simplifié (pas d'entretien sur le mur mitoyen)</li>
   <li>Cour arrière privée, généralement plus petite mais utilisable</li>
   <li>Sous-sol et 2 étages — espace de vie comparable à une maison de 2 000-2 400 pi²</li>
   </ul>

   <h2>Points d'attention à la visite</h2>
   <ul>
   <li><strong>Insonorisation</strong> du ou des murs mitoyens — testez en frappant et en écoutant</li>
   <li><strong>Stationnement</strong> : compté, partagé ou hors-rue ?</li>
   <li><strong>Charges</strong> si formule copropriété (variable selon projets)</li>
   <li>Règlements du projet (modifications extérieures, BBQ, peinture porte)</li>
   </ul>`],

  ['maison-neuve-a-vendre','Maison neuve',
   'Constructions neuves livrées 2025-2027 sur la Rive-Nord — projets en cours et à venir.',
   `<p>Le marché de la construction neuve sur la Rive-Nord est en pleine effervescence. Plusieurs projets résidentiels significatifs sont en cours ou prévus dans les 24 prochains mois, principalement à Blainville (secteur Chambéry, prolongement du boulevard Notre-Dame) et Mirabel.</p>

   <h2>Avantages d'acheter neuf</h2>
   <ul>
   <li><strong>Garantie GCR</strong> : 5 ans structure, 3 ans enveloppe, 1 an fini — couverture la plus complète au Québec</li>
   <li><strong>Remboursement partiel TPS/TVQ</strong> sur résidence principale (jusqu'à ~13 000 $)</li>
   <li><strong>Personnalisation</strong> des finis avant livraison (planchers, comptoirs, robinetterie)</li>
   <li>Aucun travail à prévoir avant 10-15 ans (fenêtres, toit, fournaise tous récents)</li>
   <li>Efficacité énergétique supérieure (Novoclimat, R-2000)</li>
   </ul>

   <h2>Risques à mitiger</h2>
   <ul>
   <li><strong>Reports de livraison</strong> : prévoir 3-6 mois de marge sur la date promise par le constructeur</li>
   <li><strong>Dépréciation initiale</strong> : un neuf perd typiquement 5-10 % la première année (revente difficile à valeur d'achat)</li>
   <li><strong>Coûts cachés</strong> : aménagement extérieur, terrasse, clôture, paysagement, électroménagers souvent non inclus</li>
   <li>Qualité variable selon le constructeur — vérifier les antécédents et les jugements GCR</li>
   </ul>

   <h2>L'inspection avant la 1<sup>re</sup> année</h2>
   <p>Crucial : faire inspecter votre construction neuve <strong>avant l'expiration de la garantie de 1 an</strong>. C'est votre dernière fenêtre pour exiger des correctifs sans frais sur les défauts de finition (portes, planchers, calfeutrage, etc.).</p>

   <h2>Comment je vous accompagne sur un neuf</h2>
   <ul>
   <li>Évaluation comparative du constructeur (historique, qualité de livraison, recours GCR)</li>
   <li>Vérification du contrat préliminaire (clauses de pénalités de retard, modifications acceptables)</li>
   <li>Coordination avec votre courtier hypothécaire pour les financements de construction</li>
   <li>Accompagnement à la pré-livraison et à la livraison (liste de correctifs documentée)</li>
   </ul>`]
];
for (const [s,title,lead,body] of TYPES) {
  writePage(`types-de-propriete/${s}/index.html`, contentPage({
    eyebrow:'Type de propriété · Rive-Nord',
    h1:`${title} à vendre — Rive-Nord`,
    lead,
    title:`${title} à vendre Sainte-Thérèse Blainville | Alain Brunelle`,
    desc:`${title} à vendre à Sainte-Thérèse, Blainville, Rosemère, Lorraine. Conseils d'expert et inscriptions Centris à jour.`,
    canonical:`https://www.alainbrunelle.com/types-de-propriete/${s}/`,
    body: body + `\n<h2>Propriétés actives</h2>\n<p>Consultez la <a href="/nos-proprietes/">liste complète des propriétés disponibles</a>, mise à jour quotidiennement depuis Centris.</p>`
  }));
}

// --- ÉVALUATION GRATUITE ---
// Refaite le 2026-10-23 : page la plus payée de Google Ads (65 clics, 244 $ en septembre).
// Parcours : 3 champs (adresse, nom, téléphone) dans le premier écran = la conversion.
// Les détails de la maison (type, chambres, rénovations, courriel) deviennent facultatifs,
// demandés APRÈS l'envoi. L'aperçu « papier » de l'avis de valeur se remplit avec l'adresse tapée.
// Mention OACIQ (avis de valeur ≠ évaluation agréée) conservée, plus bas, en petit.
const EVAL_FAQ = `<h3>Est-ce vraiment gratuit ?</h3>
<p>Oui. L'évaluation est gratuite et ne vous engage à rien. Vous n'avez pas à signer de contrat de courtage pour la recevoir.</p>
<h3>Est-ce que je dois vendre avec vous après ?</h3>
<p>Non. Beaucoup de gens la demandent pour planifier une vente dans un an ou deux, pour un refinancement ou une succession. Vous en faites ce que vous voulez.</p>
<h3>Quelle différence avec une évaluation par un évaluateur agréé ?</h3>
<p>L'évaluation d'un courtier (on parle d'un avis de valeur) se base sur les ventes comparables récentes et sur le marché actuel. Elle ne constitue pas une évaluation au sens de la Loi sur les évaluateurs agréés. Pour une expertise exigée par une institution financière ou un tribunal, il faut un évaluateur agréé membre de l'OEAQ.</p>
<h3>Combien de temps ça prend ?</h3>
<p>Je vous rappelle dans les 24 h pour préciser quelques détails sur la maison (une dizaine de minutes). Vous recevez ensuite l'évaluation écrite par courriel, en général dans les 48 h ouvrables.</p>
<h3>Quelles villes couvrez-vous ?</h3>
<p>Blainville, Sainte-Thérèse, Rosemère, Lorraine, Boisbriand et les villes voisines de la Rive-Nord. Pour une autre ville, écrivez-moi quand même : je vous dirai franchement si je connais assez le secteur.</p>`;

// Aperçu de l'évaluation : un exemple, chiffres masqués. data-live = rempli par le formulaire.
const evalPaper = (extraCls = '') => `<figure class="ev-paper ${extraCls}" aria-hidden="true">
  <div class="evp-sheet">
    <div class="evp-head">
      <img src="/brand_assets/logo.png" alt="" class="evp-logo">
      <span class="evp-tag">Exemple</span>
    </div>
    <div class="evp-title">Évaluation de votre propriété</div>
    <div class="evp-for"><span>Propriété</span><strong data-live="addr">Votre adresse ici</strong></div>
    <div class="evp-block">
      <div class="evp-label">Fourchette de prix recommandée</div>
      <div class="evp-range"><span class="evp-blur">684 000 $</span><span class="evp-dash"></span><span class="evp-blur">712 000 $</span></div>
    </div>
    <div class="evp-block">
      <div class="evp-label">Ventes comparables près de chez vous</div>
      <div class="evp-rows">
        <div><span class="evp-blur">1 2 3 4 rue des Ormes</span><em>Même rue</em></div>
        <div><span class="evp-blur">5 6 7 rue du Parc</span><em>À 300 m</em></div>
        <div><span class="evp-blur">8 9 10 montée Gagnon</span><em>Même type</em></div>
      </div>
    </div>
    <div class="evp-block">
      <div class="evp-label">Mes recommandations avant la mise en vente</div>
      <div class="evp-lines"><i></i><i></i><i style="width:62%"></i></div>
    </div>
    <div class="evp-sign">
      <img src="/photos/alain/Creationsdoz-00336_pp.jpg" alt="">
      <div><strong>Alain Brunelle</strong><span>Courtier immobilier, RE/MAX CRYSTAL</span></div>
      <span class="evp-stamp">48 h</span>
    </div>
  </div>
  <figcaption>Exemple d'évaluation. Les chiffres sont masqués.</figcaption>
</figure>`;

// CSS, formulaire et script communs aux pages d'évaluation (générale + landing pages Google Ads par ville).
const EVAL_CSS = `
    .ev-hero{position:relative;overflow:hidden;background:var(--surface);padding-block:clamp(2rem,5vw,4.5rem) clamp(2.5rem,6vw,5rem)}
    .ev-hero::after{content:"";position:absolute;top:0;bottom:0;right:0;width:31%;background:var(--blue);z-index:0}
    .ev-grid{position:relative;z-index:1;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:clamp(2rem,5vw,5rem);align-items:start}
    .ev-grid > .ev-paper{margin-top:clamp(.5rem,3vw,2.5rem)}
    .ev-kicker{display:inline-flex;align-items:center;gap:.5rem;font-size:.9rem;font-weight:500;color:var(--blue);margin-bottom:1rem}
    .ev-kicker::before{content:"";width:.55rem;height:.55rem;border-radius:50%;background:#1f9d55;box-shadow:0 0 0 4px rgba(31,157,85,.15)}
    .ev-hero h1{font-size:clamp(2.4rem,5vw,4rem);line-height:1.02;letter-spacing:-.035em;max-width:14ch}
    .ev-lead{margin:1.1rem 0 0;max-width:46ch;color:var(--ink-2);font-size:clamp(1.05rem,1.4vw,1.2rem);line-height:1.6;font-weight:300}

    .ev-form{margin-top:clamp(1.5rem,3vw,2.2rem);background:#fff;border:1px solid #d5ddea;border-radius:var(--radius-lg);padding:clamp(1.1rem,2.5vw,1.6rem);box-shadow:0 1px 2px rgba(11,22,40,.05),0 24px 50px -28px rgba(11,22,40,.35);max-width:560px;scroll-margin-top:110px}
    .ev-form label{display:block;font-size:.85rem;font-weight:600;color:var(--ink);margin-bottom:.4rem}
    .ev-form input[type=text],.ev-form input[type=tel],.ev-form input[type=email]{width:100%;font-family:inherit;font-size:1rem;padding:.9rem 1rem;border:1.5px solid #b8c3d5;border-radius:14px;background:#fff;color:var(--ink);transition:border-color .25s var(--ease),box-shadow .25s var(--ease)}
    .ev-form input:hover{border-color:#8e9cb4}
    .ev-form input:focus{outline:0;border-color:var(--blue);box-shadow:0 0 0 3px rgba(0,61,165,.16)}
    .ev-addr{position:relative}
    .ev-addr input{font-size:1.12rem !important;padding:1.1rem 1rem 1.1rem 2.9rem !important}
    .ev-addr svg{position:absolute;left:1rem;bottom:1.15rem;width:1.2rem;height:1.2rem;color:var(--blue);pointer-events:none}
    .ev-two{display:grid;grid-template-columns:1fr 1fr;gap:.8rem;margin-top:.9rem}
    .ev-submit{margin-top:1rem;width:100%;border:0;border-radius:999px;background:var(--blue);color:#fff;font-family:inherit;font-size:1.05rem;font-weight:600;padding:1.1rem 1.4rem;cursor:pointer;transition:background .25s var(--ease),transform .25s var(--ease)}
    .ev-submit:hover{background:var(--blue-2)}
    .ev-submit:active{transform:translateY(1px)}
    .ev-submit:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
    .ev-submit:disabled{opacity:.7;cursor:wait}
    .ev-legal{margin:.8rem 0 0;font-size:.78rem;line-height:1.5;color:#4a5870}
    .ev-legal a{color:inherit;text-decoration:underline;text-underline-offset:2px}
    .ev-err{display:none;margin:.5rem 0 0;font-size:.85rem;color:#b42318}
    .ev-err.on{display:block}
    .ev-sug{position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);max-height:260px;overflow-y:auto;z-index:20;display:none}
    .ev-sug.open{display:block}
    .ev-sug div{padding:.8rem 1rem;cursor:pointer;font-size:.95rem;border-bottom:1px solid var(--line)}
    .ev-sug div:last-child{border-bottom:0}
    .ev-sug div:hover,.ev-sug div.active{background:var(--blue-soft);color:var(--blue)}
    .ev-sug small{display:block;font-size:.78rem;color:var(--muted)}
    .ev-alt{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem 1.2rem;margin-top:1.2rem;font-size:.95rem;color:var(--ink-2)}
    .ev-alt a.ph-obs{color:var(--blue);font-weight:600}
    .ev-proof{display:flex;flex-wrap:wrap;gap:.4rem 1.4rem;margin-top:.6rem;font-size:.9rem;color:var(--muted)}
    .ev-proof strong{color:var(--ink);font-weight:600}

    /* Étape facultative après l'envoi */
    .ev-done h2{font-size:clamp(1.35rem,2.4vw,1.75rem);line-height:1.15}
    .ev-done > p{color:var(--ink-2);margin:.6rem 0 0;line-height:1.6}
    .ev-more{margin-top:1.3rem;padding-top:1.2rem;border-top:1px solid var(--line)}
    .ev-more .q{font-size:.85rem;font-weight:600;color:var(--ink);margin:1rem 0 .5rem}
    .ev-chips{display:flex;flex-wrap:wrap;gap:.45rem}
    .ev-chips button{font-family:inherit;font-size:.92rem;padding:.6rem .95rem;border:1.5px solid #c9d2e1;border-radius:999px;background:#fff;color:var(--ink);cursor:pointer;transition:border-color .2s var(--ease),background .2s var(--ease),color .2s var(--ease)}
    .ev-chips button:hover{border-color:var(--blue)}
    .ev-chips button:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
    .ev-chips button[aria-pressed=true]{background:var(--blue);border-color:var(--blue);color:#fff}
    .ev-skip{display:inline-block;margin-top:.8rem;font-size:.88rem;color:var(--muted);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:2px;font-family:inherit}

    /* Aperçu papier de l'avis de valeur */
    .ev-paper{margin:0;position:relative}
    .evp-sheet{background:#fff;border-radius:6px;padding:clamp(1.4rem,2.6vw,2.1rem);box-shadow:0 2px 4px rgba(0,20,60,.12),0 28px 60px -20px rgba(0,20,60,.5);max-width:430px;margin-left:auto;font-size:.9rem}
    .evp-head{display:flex;justify-content:space-between;align-items:center;padding-bottom:.9rem;border-bottom:2px solid var(--blue)}
    .evp-logo{height:30px;width:auto}
    .evp-tag{font-size:.72rem;font-weight:600;color:var(--blue);background:var(--blue-soft);padding:.25rem .6rem;border-radius:999px}
    .evp-title{margin-top:1rem;font-size:1.25rem;font-weight:500;letter-spacing:-.02em;color:var(--ink)}
    .evp-for{margin-top:.5rem;display:grid;gap:.1rem}
    .evp-for span,.evp-label{font-size:.74rem;color:var(--muted);letter-spacing:.02em}
    .evp-for strong{font-weight:600;color:var(--ink);min-height:1.4em;transition:color .25s var(--ease)}
    .evp-for strong.empty{color:#a3afc2;font-weight:400;font-style:italic}
    .evp-block{margin-top:1.1rem}
    .evp-range{display:flex;align-items:center;gap:.7rem;margin-top:.35rem;font-size:1.35rem;font-weight:600;color:var(--blue);font-variant-numeric:tabular-nums}
    .evp-dash{flex:0 0 1.2rem;height:2px;background:var(--blue)}
    .evp-blur{filter:blur(5px);user-select:none}
    .evp-rows{margin-top:.4rem;display:grid;gap:.35rem}
    .evp-rows div{display:flex;justify-content:space-between;gap:1rem;padding:.45rem .6rem;background:var(--surface);border-radius:4px;color:var(--ink-2)}
    .evp-rows em{font-style:normal;font-size:.78rem;color:var(--blue);white-space:nowrap}
    .evp-lines{margin-top:.5rem;display:grid;gap:.4rem}
    .evp-lines i{display:block;height:.5rem;border-radius:999px;background:#e3e9f3}
    .evp-sign{display:flex;align-items:center;gap:.7rem;margin-top:1.3rem;padding-top:1rem;border-top:1px solid var(--line)}
    .evp-sign img{width:42px;height:42px;border-radius:50%;object-fit:cover;object-position:50% 20%}
    .evp-sign strong{display:block;color:var(--ink);font-size:.92rem}
    .evp-sign span{font-size:.76rem;color:var(--muted)}
    .evp-stamp{margin-left:auto;width:54px;height:54px;border-radius:50%;border:2px solid var(--blue);color:var(--blue) !important;display:grid;place-items:center;font-weight:700;font-size:.95rem !important;transform:rotate(-12deg)}
    .ev-paper figcaption{margin-top:.8rem;font-size:.78rem;color:rgba(255,255,255,.8);text-align:right;max-width:430px;margin-left:auto}
    .ev-paper.mobile{display:none}
    .ev-paper.mobile figcaption{color:var(--muted);text-align:left}
    .ev-paper.mobile .evp-sheet{margin-left:0;max-width:none;box-shadow:0 1px 2px rgba(11,22,40,.06),0 18px 40px -24px rgba(11,22,40,.35)}

    /* Déroulement */
    .ev-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(1rem,3vw,2.5rem);margin-top:clamp(1.5rem,3vw,2.5rem);counter-reset:s}
    .ev-steps li{list-style:none;position:relative;padding-top:1.4rem;border-top:2px solid var(--line)}
    .ev-steps li::before{counter-increment:s;content:counter(s);position:absolute;top:-1.05rem;left:0;width:2rem;height:2rem;border-radius:50%;background:var(--blue);color:#fff;display:grid;place-items:center;font-weight:600;font-size:.95rem}
    .ev-steps .when{font-size:.85rem;font-weight:600;color:var(--blue)}
    .ev-steps h3{margin:.35rem 0 .5rem;font-size:clamp(1.15rem,1.6vw,1.35rem)}
    .ev-steps p{margin:0;color:var(--ink-2);line-height:1.6}
    .ev-oaciq{margin-top:clamp(1.5rem,3vw,2.2rem);max-width:80ch;font-size:.8rem;line-height:1.55;color:var(--muted)}
    .ev-oaciq a{color:inherit;text-decoration:underline;text-underline-offset:2px}

    /* Avis clients */
    .ev-quotes{display:grid;grid-template-columns:1fr 1fr;gap:var(--gap);margin-top:clamp(1.2rem,2.5vw,2rem)}
    .ev-quotes blockquote{margin:0;background:#fff;border:1px solid var(--line);border-radius:var(--radius-lg);padding:clamp(1.4rem,3vw,2rem)}
    .ev-quotes p{margin:0;font-size:clamp(1.05rem,1.5vw,1.2rem);line-height:1.55;color:var(--ink)}
    .ev-quotes footer{margin-top:1rem;font-size:.88rem;color:var(--muted)}
    .ev-quotes .stars{color:#f5a623;letter-spacing:.1em;font-size:.95rem;margin-bottom:.6rem}

    .ev-faq{max-width:760px}
    .ev-faq h3{font-size:clamp(1.1rem,1.6vw,1.3rem);margin-top:1.8rem}
    .ev-faq p{color:var(--ink-2);line-height:1.7;margin:.5rem 0 0}

    @media(max-width:980px){
      .ev-hero::after{display:none}
      .ev-grid{grid-template-columns:1fr}
      .ev-grid > .ev-paper{display:none}
      .ev-paper.mobile{display:block;margin-top:1.5rem}
    }
    @media(max-width:760px){
      .ev-steps{grid-template-columns:1fr;gap:2.2rem}
      .ev-quotes{grid-template-columns:1fr}
      .ev-hero h1{max-width:none}
    }
    @media(max-width:600px){
      .ev-hero{padding-top:1.1rem}
      .ev-kicker{margin-bottom:.5rem;font-size:.85rem}
      .ev-hero h1{font-size:2.1rem}
      .ev-lead{font-size:.98rem;line-height:1.5;margin-top:.6rem}
      .ev-form{margin-top:1rem;padding:1rem}
      .ev-addr input{padding-block:.95rem !important}
      .ev-two{gap:.6rem;margin-top:.7rem}
      .ev-form input[type=text],.ev-form input[type=tel]{padding:.8rem .85rem}
      .ev-submit{margin-top:.8rem;padding:1rem}
    }
    @media(max-width:340px){.ev-two{grid-template-columns:1fr}}
  `;

// addrPlaceholder : exemple d'adresse dans le premier champ.
const evalForm = ({ addrPlaceholder = 'ex. 245 rue de Chambéry' } = {}) => `<form class="ev-form" id="evaluation" action="${FORMSPREE_ENDPOINT}" method="POST" novalidate>
    ${HONEYPOT}
        <div class="ev-step1">
          <div class="ev-addr">
            <label for="ev-addr">Adresse de la propriété</label>
            <input type="text" id="ev-addr" name="adresse" placeholder="${addrPlaceholder}" autocomplete="off" required>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
            <div class="ev-sug" id="ev-sug" role="listbox"></div>
          </div>
          <div class="ev-two">
            <div><label for="ev-name">Nom</label><input type="text" id="ev-name" name="nom" autocomplete="name" required></div>
            <div><label for="ev-phone">Téléphone</label><input type="tel" id="ev-phone" name="telephone" autocomplete="tel" inputmode="tel" placeholder="514 000-0000" required></div>
          </div>
          <p class="ev-err" id="ev-err" role="alert"></p>
          <button type="submit" class="ev-submit" id="ev-submit">Recevoir mon évaluation gratuite</button>
          <p class="ev-legal">Alain vous appelle au sujet de votre demande, rien d'autre. Vos renseignements servent uniquement à préparer votre évaluation. <a href="/politique-confidentialite/">Politique de confidentialité</a></p>
        </div>

        <div class="ev-done" id="ev-done" hidden tabindex="-1">
          <h2 id="ev-done-title">C'est noté. Je vous rappelle dans les 24 h.</h2>
          <p>Si vous avez 20 secondes, ces précisions m'aident à préparer une évaluation plus juste avant notre appel. C'est facultatif.</p>
          <div class="ev-more" id="ev-more">
            <div class="q" id="q-type">Type de propriété</div>
            <div class="ev-chips" data-group="Type" role="group" aria-labelledby="q-type"><button type="button" aria-pressed="false">Unifamiliale</button><button type="button" aria-pressed="false">Condo</button><button type="button" aria-pressed="false">Maison de ville</button><button type="button" aria-pressed="false">Plex</button></div>
            <div class="q" id="q-ch">Chambres</div>
            <div class="ev-chips" data-group="Chambres" role="group" aria-labelledby="q-ch"><button type="button" aria-pressed="false">1-2</button><button type="button" aria-pressed="false">3</button><button type="button" aria-pressed="false">4</button><button type="button" aria-pressed="false">5 et +</button></div>
            <div class="q" id="q-reno">Rénovations majeures (cuisine, salle de bain, toit, fenêtres)</div>
            <div class="ev-chips" data-group="Rénovations" role="group" aria-labelledby="q-reno"><button type="button" aria-pressed="false">Moins de 5 ans</button><button type="button" aria-pressed="false">5 à 15 ans</button><button type="button" aria-pressed="false">Plus de 15 ans</button></div>
            <div class="q"><label for="ev-email" style="margin:0">Courriel pour recevoir l'évaluation écrite</label></div>
            <input type="email" id="ev-email" autocomplete="email" placeholder="vous@exemple.com">
            <button type="button" class="ev-submit" id="ev-more-send">Envoyer ces précisions</button>
            <button type="button" class="ev-skip" id="ev-skip">Non merci, on en parlera au téléphone</button>
          </div>
        </div>
      </form>`;

// formName alimente generate_lead (GA4) ; place s'ajoute au sujet des courriels Formspree (ex. ' Blainville').
const evalScript = ({ formName = 'evaluation', place = '' } = {}) => `<script>
(function(){
  var form=document.getElementById('evaluation');
  var addr=document.getElementById('ev-addr'), nameI=document.getElementById('ev-name'), phone=document.getElementById('ev-phone');
  var err=document.getElementById('ev-err'), btn=document.getElementById('ev-submit');
  var live=document.querySelectorAll('[data-live=addr]');
  var lead={};

  // L'aperçu de l'avis se remplit avec l'adresse tapée
  function paint(){
    var v=addr.value.trim();
    live.forEach(function(el){el.textContent=v||'Votre adresse ici';el.classList.toggle('empty',!v);});
  }
  addr.addEventListener('input',paint); paint();

  function digits(s){return (s||'').replace(/[^0-9]/g,'');}
  function fail(msg,el){err.textContent=msg;err.classList.add('on');if(el)el.focus();}

  form.addEventListener('submit',function(e){
    e.preventDefault();
    err.classList.remove('on');
    if(addr.value.trim().length<6)return fail("Indiquez l'adresse de la propriété (numéro et rue).",addr);
    if(nameI.value.trim().length<2)return fail('Indiquez votre nom.',nameI);
    if(digits(phone.value).length<10)return fail('Indiquez un numéro de téléphone à 10 chiffres.',phone);
    lead={Adresse:addr.value.trim(),Nom:nameI.value.trim(),'Téléphone':phone.value.trim()};
    var fd=new FormData();
    fd.append('_subject',"Demande d'évaluation${place} : "+lead.Adresse);
    Object.keys(lead).forEach(function(k){fd.append(k,lead[k]);});var hp=form.querySelector('[name=_gotcha]');if(hp)fd.append('_gotcha',hp.value);
    if(window.abAttr)abAttr(fd);
    btn.disabled=true;var old=btn.textContent;btn.textContent='Envoi…';
    fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:fd}).then(function(r){
      if(!r.ok)throw 0;
      if(window.abLead)abLead('${formName}');
      var first=lead.Nom.split(' ')[0];
      document.getElementById('ev-done-title').textContent='Merci '+first+'. Je vous rappelle dans les 24 h.';
      form.querySelector('.ev-step1').hidden=true;
      var done=document.getElementById('ev-done');done.hidden=false;done.focus({preventScroll:true});
    }).catch(function(){
      btn.disabled=false;btn.textContent=old;
      fail("L'envoi n'a pas fonctionné. Réessayez, ou appelez Alain au 514 972-4207.");
    });
  });

  // Précisions facultatives (2e envoi, rattaché à la même demande)
  var picks={};
  document.querySelectorAll('.ev-chips').forEach(function(g){
    g.addEventListener('click',function(e){
      var b=e.target.closest('button');if(!b)return;
      g.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
      picks[g.dataset.group]=b.textContent;
    });
  });
  function closeMore(msg){
    var m=document.getElementById('ev-more');
    m.innerHTML='<p style="margin:0;color:var(--ink-2)">'+msg+'</p>';
  }
  document.getElementById('ev-skip').addEventListener('click',function(){closeMore("Parfait. On en parle au téléphone.");});
  document.getElementById('ev-more-send').addEventListener('click',function(){
    var email=document.getElementById('ev-email').value.trim();
    if(!Object.keys(picks).length&&!email){closeMore("Parfait. On en parle au téléphone.");return;}
    var fd=new FormData();
    fd.append('_subject','Précisions pour l\\'évaluation${place} : '+(lead.Adresse||''));
    Object.keys(lead).forEach(function(k){fd.append(k,lead[k]);});var hp=form.querySelector('[name=_gotcha]');if(hp)fd.append('_gotcha',hp.value);
    Object.keys(picks).forEach(function(k){fd.append(k,picks[k]);});
    if(email)fd.append('Courriel',email);
    if(window.abAttr)abAttr(fd);
    var b=this;b.disabled=true;b.textContent='Envoi…';
    fetch(form.action,{method:'POST',headers:{Accept:'application/json'},body:fd}).then(function(r){
      if(!r.ok)throw 0;
      closeMore('Merci, c\\'est noté. Votre évaluation sera plus précise.');
    }).catch(function(){b.disabled=false;b.textContent='Envoyer ces précisions';});
  });

  // Suggestions d'adresses (Photon / OpenStreetMap, sans clé)
  var box=document.getElementById('ev-sug'), sug=[], idx=-1, t;
  function render(){
    if(!sug.length){box.classList.remove('open');return;}
    box.innerHTML=sug.map(function(s,i){return '<div role="option" data-i="'+i+'"'+(i===idx?' class="active"':'')+'>'+s.label+(s.sec?'<small>'+s.sec+'</small>':'')+'</div>';}).join('');
    box.classList.add('open');
  }
  function fetchSug(q){
    if(q.length<3){sug=[];render();return;}
    fetch('https://photon.komoot.io/api?q='+encodeURIComponent(q)+'&lang=fr&limit=5&lat=45.67&lon=-73.88&bbox=-75.5,45.4,-73.4,46.5').then(function(r){return r.json();}).then(function(d){
      var num=(q.match(/^[0-9]+[A-Za-z]?/)||[''])[0];
      sug=(d.features||[]).filter(function(f){return f.properties.country==='Canada';}).map(function(f){var p=f.properties;return {label:[p.housenumber||num,p.street||p.name].filter(Boolean).join(' '),sec:[p.city||p.town||p.village,p.state].filter(Boolean).join(', ')};}).filter(function(s){return s.label;});
      idx=-1;render();
    }).catch(function(){sug=[];render();});
  }
  function pick(i){var s=sug[i];addr.value=s.label+(s.sec?', '+s.sec:'');sug=[];render();paint();nameI.focus();}
  addr.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){fetchSug(addr.value.trim());},250);});
  addr.addEventListener('keydown',function(e){
    if(!sug.length)return;
    if(e.key==='ArrowDown'){e.preventDefault();idx=Math.min(idx+1,sug.length-1);render();}
    else if(e.key==='ArrowUp'){e.preventDefault();idx=Math.max(idx-1,0);render();}
    else if(e.key==='Enter'&&idx>=0){e.preventDefault();pick(idx);}
    else if(e.key==='Escape'){sug=[];render();}
  });
  box.addEventListener('mousedown',function(e){var it=e.target.closest('[data-i]');if(it){e.preventDefault();pick(+it.dataset.i);}});
  document.addEventListener('click',function(e){if(e.target!==addr)box.classList.remove('open');});
})();
</script>`;

writePage('vendre/evaluation-gratuite/index.html', layout({
  title: 'Évaluation gratuite de votre maison en 48 h | Alain Brunelle',
  description: "Combien vaut votre maison à Blainville, Sainte-Thérèse, Rosemère ou Lorraine ? Laissez votre adresse : Alain Brunelle vous rappelle dans les 24 h et vous remet une évaluation écrite en 48 h.",
  canonical: 'https://www.alainbrunelle.com/vendre/evaluation-gratuite/',
  bodyClass: 'has-call-bar',
  jsonld: ldScript({ "@context":"https://schema.org", "@type":"FAQPage", "inLanguage":"fr-CA", "url":"https://www.alainbrunelle.com/vendre/evaluation-gratuite/", "mainEntity": faqEntities(EVAL_FAQ) }),
  extraHead: `<style>${EVAL_CSS}</style>`,
  body: `
<section class="ev-hero">
  <div class="container ev-grid">
    <div>
      <div class="ev-kicker">Évaluation gratuite, sans engagement</div>
      <h1>Combien vaut votre maison&nbsp;?</h1>
      <p class="ev-lead">Laissez votre adresse. Je vous rappelle dans les 24 h et je vous remets une évaluation écrite en 48 h, basée sur les ventes faites près de chez vous.</p>

      ${evalForm()}

      <div class="ev-alt">Vous préférez parler tout de suite ? ${obscuredPhone({ prefix: 'Appelez Alain au ', label: '514 972-4207' })}</div>
      <div class="ev-proof"><span><strong>35 ans</strong> sur la Rive-Nord</span><span><strong>3 000+</strong> transactions</span><span>Blainville, Sainte-Thérèse, Rosemère, Lorraine</span></div>
      ${evalPaper('mobile')}
    </div>
    ${evalPaper()}
  </div>
</section>

<section class="container">
  <h2 style="max-width:22ch">Trois étapes, et vous n'avez qu'à faire la première.</h2>
  <ol class="ev-steps" style="padding:0">
    <li><div class="when">Aujourd'hui, 30 secondes</div><h3>Vous laissez votre adresse</h3><p>Adresse, nom, téléphone. Pas de compte à créer, pas de questionnaire de dix pages.</p></li>
    <li><div class="when">Dans les 24 h</div><h3>Je vous appelle</h3><p>Une dizaine de minutes pour parler de la maison : rénovations, sous-sol, terrain, ce qui ne se voit pas sur une photo.</p></li>
    <li><div class="when">Dans les 48 h</div><h3>Vous recevez l'évaluation écrite</h3><p>La fourchette de prix, les ventes comparables près de chez vous et mes recommandations avant une mise en vente. Elle est à vous, sans engagement.</p></li>
  </ol>
  <p class="ev-oaciq">Cette évaluation gratuite est un avis de valeur préparé par un courtier immobilier. Elle ne constitue pas une évaluation au sens de la <em>Loi sur les évaluateurs agréés</em>. Pour une expertise reconnue par une institution financière ou un tribunal, consultez un <a href="https://oeaq.qc.ca/" target="_blank" rel="noopener">évaluateur agréé de l'OEAQ</a>.</p>
</section>

<section class="alain-band">
  <div class="container ab-grid">
    <figure><img src="/photos/alain/Creationsdoz-00584_Final.jpg" alt="Alain Brunelle préparant une évaluation à son ordinateur" loading="lazy" style="object-position:50% 40%"></figure>
    <div>
      <h2>Je prépare chaque évaluation moi-même.</h2>
      <p class="ab-text">Pas d'estimation automatique tirée d'une base de données. Je regarde les maisons vendues dans votre rue et votre secteur ces derniers mois, celles encore à vendre, et ce qui distingue la vôtre.</p>
      <ul>
        <li><strong>35 ans de métier</strong> et plus de 3 000 transactions sur la Rive-Nord</li>
        <li><strong>Un seul interlocuteur</strong> : c'est moi qui vous rappelle et moi qui signe l'évaluation</li>
        <li><strong>Sans pression</strong> : vous pouvez la demander pour une vente dans un an, un refinancement ou une succession</li>
      </ul>
      <p class="ab-sign"><strong>Alain Brunelle</strong>Courtier immobilier résidentiel et commercial, RE/MAX CRYSTAL</p>
    </div>
  </div>
</section>

<section class="container">
  <h2>Ce que disent ceux qui ont vendu avec moi.</h2>
  <div class="ev-quotes">
    <blockquote><div class="stars" aria-label="5 étoiles sur 5">★★★★★</div><p>« Nous avons vendu notre maison en seulement 10 jours avec M. Alain Brunelle, il connait super bien Ste-Thérèse et il est toujours présent pour répondre à toutes nos questions, excellent service. »</p><footer>François Lewis, avis Google, octobre 2026</footer></blockquote>
    <blockquote><div class="stars" aria-label="5 étoiles sur 5">★★★★★</div><p>« Honnêtement, je ne vois pas avec quel autre courtier vous pourriez faire affaires si vous demeurez dans Ste-Thérèse en haut !!! C'est le meilleur ! »</p><footer>Christian Savoie, avis Google</footer></blockquote>
  </div>
  <p style="margin-top:1.2rem"><a href="https://share.google/NTRzJq4dwAhYvneS9" target="_blank" rel="noopener" style="color:var(--blue);font-weight:500">Lire tous les avis sur Google</a></p>
</section>

<section class="container">
  <div class="ev-faq">
    <h2>Questions fréquentes</h2>
    <!--faq:start-->${EVAL_FAQ}<!--faq:end-->
  </div>
</section>

<section class="container"><div class="cta-band"><h2>Votre adresse suffit pour commencer.</h2><div class="cta-actions"><a class="btn" href="#evaluation">Demander mon évaluation gratuite</a>${obscuredPhone({ cls: 'call-btn', prefix: 'Appeler Alain : ', label: '514 972-4207' })}</div></div></section>
<nav class="call-bar" aria-label="Joindre Alain">${obscuredPhone({ cls: 'cb-call', display: 'Appeler Alain', label: 'Appeler Alain' })}<a class="cb-eval" href="#evaluation">Évaluation gratuite</a></nav>

${evalScript()}
`
}));

// --- ÉVALUATION GRATUITE · BLAINVILLE (landing page Google Ads) ---
// Créée le 2026-11-02 pour les 3 groupes de la campagne Blainville (Courtier, Vendre, Évaluation) :
// « expérience sur la page de destination » inférieure à la moyenne sur tous les mots-clés (QS 2 à 5).
// Même formulaire, même Formspree et même conversion Ads que /vendre/evaluation-gratuite/ (formName distinct).
// Hors index (noindex, absente du sitemap et de /en/) pour ne pas concurrencer /courtier-immobilier/blainville/.
// Marché : Centris (APCIQ), unifamiliale, 3e trimestre 2026, relevé le 2026-11-02. Condo : cumul des 4 derniers trimestres.
const BLV_MARKET = { price:'835 000 $', priceYoy:'+11 %', delay:'34 jours', sales:'148', salesYoy:'+8 %', invent:'174', inventYoy:'+10 %', condo:'432 425 $',
  sourceUrl:'https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/blainville' };
const BLV_SECTEURS = CITIES.find(([s]) => s === 'blainville')[2];
// Pages sans version anglaise (generateEnglish les saute, hreflang compris).
const NO_EN_PAGES = new Set(['vendre/evaluation-gratuite/blainville/index.html']);

writePage('vendre/evaluation-gratuite/blainville/index.html', layout({
  title: 'Évaluation gratuite maison Blainville en 48 h | Alain Brunelle',
  description: `Combien vaut votre maison à Blainville ? Alain Brunelle, courtier immobilier RE/MAX CRYSTAL depuis 35 ans, vous rappelle en 24 h. Évaluation écrite en 48 h, gratuite et sans engagement.`,
  canonical: 'https://www.alainbrunelle.com/vendre/evaluation-gratuite/blainville/',
  bodyClass: 'has-call-bar',
  extraHead: `<meta name="robots" content="noindex, follow">
<style>${EVAL_CSS}
    .blv-rating{display:inline-flex;flex-wrap:wrap;align-items:center;gap:.25rem .5rem;margin-bottom:1rem;font-size:.92rem;color:var(--ink-2);text-decoration:none;border-radius:4px}
    .blv-rating .stars{color:#f5a623;letter-spacing:.08em}
    .blv-rating strong{color:var(--ink);font-weight:600;transition:color .25s var(--ease)}
    .blv-rating:hover strong{color:var(--blue)}
    .blv-rating:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
    .blv-hero h1{max-width:18ch}
    .blv-hero .ev-proof strong{font-variant-numeric:tabular-nums}

    .blv-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(1rem,3vw,2.5rem);margin-top:clamp(1.5rem,3vw,2.5rem)}
    .blv-stat{border-top:2px solid var(--line);padding-top:1rem}
    .blv-stat .n{font-size:clamp(1.6rem,3vw,2.3rem);font-weight:500;line-height:1.1;letter-spacing:-.02em;color:var(--blue);font-variant-numeric:tabular-nums}
    .blv-stat .l{margin-top:.4rem;font-size:.95rem;font-weight:600;color:var(--ink)}
    .blv-stat .d{margin-top:.2rem;font-size:.85rem;color:var(--muted);font-variant-numeric:tabular-nums}
    .blv-text{max-width:64ch;margin:1rem 0 0;color:var(--ink-2);line-height:1.7}
    .blv-src{margin-top:1.2rem;font-size:.8rem;color:var(--muted)}
    .blv-src a{color:inherit;text-decoration:underline;text-underline-offset:2px}
    .blv-secteurs{margin-top:clamp(1.8rem,3.5vw,2.6rem)}
    .blv-secteurs h3{font-size:clamp(1.1rem,1.6vw,1.3rem)}
    .blv-secteurs ul{list-style:none;padding:0;margin:.8rem 0 0;display:flex;flex-wrap:wrap;gap:.45rem}
    .blv-secteurs li{padding:.45rem .9rem;font-size:.92rem;color:var(--ink-2);background:#fff;border:1px solid #c9d2e1;border-radius:999px}

    .blv-sell{display:grid;grid-template-columns:repeat(2,1fr);gap:var(--gap);margin-top:clamp(1.2rem,2.5vw,2rem)}
    .blv-sell > div{background:#fff;border:1px solid var(--line);border-radius:var(--radius-lg);padding:clamp(1.3rem,2.6vw,1.8rem)}
    .blv-sell h3{margin:0 0 .45rem;font-size:clamp(1.1rem,1.5vw,1.25rem)}
    .blv-sell p{margin:0;color:var(--ink-2);line-height:1.6}

    @media(max-width:760px){
      .blv-stats{grid-template-columns:1fr 1fr;gap:1.6rem 1rem}
      .blv-sell{grid-template-columns:1fr}
      .blv-hero h1{max-width:none}
    }
    @media(max-width:600px){
      .blv-rating{margin-bottom:.45rem;font-size:.85rem}
    }
  </style>`,
  body: `
<section class="ev-hero blv-hero">
  <div class="container ev-grid">
    <div>
      <a class="blv-rating" href="#avis"><span class="stars" aria-hidden="true">★★★★★</span><strong>4,9 sur Google</strong><span>46 avis</span></a>
      <h1>Combien vaut votre maison à Blainville&nbsp;?</h1>
      <p class="ev-lead">Je suis Alain Brunelle, courtier immobilier à Blainville depuis 35 ans. Laissez votre adresse : je vous rappelle dans les 24 h et je vous remets une évaluation écrite en 48 h.</p>

      ${evalForm({ addrPlaceholder: 'Numéro et rue, Blainville' })}

      <div class="ev-alt">Vous préférez parler tout de suite ? ${obscuredPhone({ prefix: 'Appelez Alain au ', label: '514 972-4207' })}</div>
      <div class="ev-proof"><span><strong>Gratuit</strong> et sans engagement</span><span><strong>3 000+</strong> transactions</span><span>RE/MAX CRYSTAL</span></div>
      ${evalPaper('mobile')}
    </div>
    ${evalPaper()}
  </div>
</section>

<section class="proof-bar" aria-label="Preuves de crédibilité">
  <div class="container proof-grid">
    <div class="proof-item"><div class="proof-stars" aria-hidden="true">★★★★★</div><div class="proof-v">4,9 / 5</div><div class="proof-l">46 avis Google</div></div>
    <div class="proof-item"><div class="proof-v">35 ans</div><div class="proof-l">d'expérience sur la Rive-Nord</div></div>
    <div class="proof-item"><div class="proof-v">3 000+</div><div class="proof-l">transactions</div></div>
    <div class="proof-item"><div class="proof-v">Top 5 %</div><div class="proof-l">RE/MAX Québec · 20 ans</div></div>
  </div>
</section>

<section class="container">
  <h2 style="max-width:22ch">Trois étapes, et vous n'avez qu'à faire la première.</h2>
  <ol class="ev-steps" style="padding:0">
    <li><div class="when">Aujourd'hui, 30 secondes</div><h3>Vous laissez votre adresse</h3><p>Adresse, nom, téléphone. Pas de compte à créer, pas de questionnaire de dix pages.</p></li>
    <li><div class="when">Dans les 24 h</div><h3>Je vous appelle</h3><p>Une dizaine de minutes pour parler de la maison : rénovations, sous-sol, terrain, ce qui ne se voit pas sur une photo.</p></li>
    <li><div class="when">Dans les 48 h</div><h3>Vous recevez l'évaluation écrite</h3><p>La fourchette de prix, les ventes comparables de votre secteur de Blainville et mes recommandations avant une mise en vente. Elle est à vous, sans engagement.</p></li>
  </ol>
  <p class="ev-oaciq">Cette évaluation gratuite est un avis de valeur préparé par un courtier immobilier. Elle ne constitue pas une évaluation au sens de la <em>Loi sur les évaluateurs agréés</em>. Pour une expertise reconnue par une institution financière ou un tribunal, consultez un <a href="https://oeaq.qc.ca/" target="_blank" rel="noopener">évaluateur agréé de l'OEAQ</a>.</p>
</section>

<section class="container">
  <div class="eyebrow">Marché unifamilial · Blainville · 3e trimestre 2026</div>
  <h2 style="max-width:24ch">Ce qui s'est vendu à Blainville cet été.</h2>
  <div class="blv-stats">
    <div class="blv-stat"><div class="n">${BLV_MARKET.price}</div><div class="l">Prix médian</div><div class="d">${BLV_MARKET.priceYoy} en un an</div></div>
    <div class="blv-stat"><div class="n">${BLV_MARKET.delay}</div><div class="l">Délai moyen de vente</div><div class="d">5 jours de plus qu'il y a un an</div></div>
    <div class="blv-stat"><div class="n">${BLV_MARKET.sales}</div><div class="l">Maisons vendues</div><div class="d">${BLV_MARKET.salesYoy} en un an</div></div>
    <div class="blv-stat"><div class="n">${BLV_MARKET.invent}</div><div class="l">Maisons à vendre</div><div class="d">${BLV_MARKET.inventYoy} en un an</div></div>
  </div>
  <p class="blv-text">La médiane, c'est la maison du milieu : la moitié s'est vendue plus cher, l'autre moitié moins cher. La vôtre peut s'en éloigner beaucoup selon le secteur, l'âge, le terrain et les rénovations. C'est pourquoi l'évaluation part des ventes faites dans votre rue et votre secteur, pas d'une moyenne de ville.</p>
  <p class="blv-src">Source : <a href="${BLV_MARKET.sourceUrl}" target="_blank" rel="noopener">Centris (APCIQ)</a>, maisons unifamiliales, juillet à septembre 2026.</p>
  <div class="blv-secteurs">
    <h3>Je couvre tous les secteurs de Blainville</h3>
    <ul>${BLV_SECTEURS.map(n => `<li>${n}</li>`).join('')}</ul>
  </div>
</section>

<section class="alain-band">
  <div class="container ab-grid">
    <figure><img src="/photos/alain/Creationsdoz-00584_Final.jpg" alt="Alain Brunelle, courtier immobilier, préparant une évaluation à son ordinateur" loading="lazy" style="object-position:50% 40%"></figure>
    <div>
      <h2>Votre courtier immobilier à Blainville prépare l'évaluation lui-même.</h2>
      <p class="ab-text">Pas d'estimation automatique tirée d'une base de données. Je regarde les maisons vendues dans votre rue et votre secteur ces derniers mois, celles encore à vendre, et ce qui distingue la vôtre.</p>
      <ul>
        <li><strong>35 ans de métier</strong> et plus de 3 000 transactions sur la Rive-Nord</li>
        <li><strong>Un seul interlocuteur</strong> : c'est moi qui vous rappelle et moi qui signe l'évaluation</li>
        <li><strong>Sans pression</strong> : vous pouvez la demander pour une vente dans un an, un refinancement ou une succession</li>
      </ul>
      <p class="ab-sign"><strong>Alain Brunelle</strong>Courtier immobilier résidentiel et commercial, RE/MAX CRYSTAL</p>
    </div>
  </div>
</section>

<section class="container">
  <h2 style="max-width:24ch">Si vous décidez de vendre votre maison à Blainville.</h2>
  <div class="blv-sell">
    <div><h3>Le prix, expliqué chiffre par chiffre</h3><p>Avant la pancarte, on regarde ensemble les ventes comparables qui justifient le prix demandé.</p></div>
    <div><h3>Mise en marché complète incluse</h3><p>Photos HDR, vidéo drone, plan d'étage et visite virtuelle 360°, sans frais supplémentaires.</p></div>
    <div><h3>Chaque offre analysée avec vous</h3><p>Prix, conditions, délais, dépôt : je vous explique ce que chaque offre veut dire avant que vous décidiez.</p></div>
    <div><h3>Jusqu'à la signature chez le notaire</h3><p>Je coordonne l'inspection et le suivi de la promesse d'achat, et je suis présent à la signature.</p></div>
  </div>
</section>

<section class="container" id="avis" style="scroll-margin-top:110px">
  <h2>4,9 sur Google, 46 avis.</h2>
  <div class="ev-quotes">
    <blockquote><div class="stars" aria-label="5 étoiles sur 5">★★★★★</div><p>« Nous avons vendu notre maison en seulement 10 jours avec M. Alain Brunelle, il connait super bien Ste-Thérèse et il est toujours présent pour répondre à toutes nos questions, excellent service. »</p><footer>François Lewis, avis Google, octobre 2026</footer></blockquote>
    <blockquote><div class="stars" aria-label="5 étoiles sur 5">★★★★★</div><p>« Honnêtement, je ne vois pas avec quel autre courtier vous pourriez faire affaires si vous demeurez dans Ste-Thérèse en haut !!! C'est le meilleur ! »</p><footer>Christian Savoie, avis Google</footer></blockquote>
  </div>
  <p style="margin-top:1.2rem"><a href="https://share.google/NTRzJq4dwAhYvneS9" target="_blank" rel="noopener" style="color:var(--blue);font-weight:500">Lire les 46 avis sur Google</a></p>
</section>

<section class="container">
  <div class="ev-faq">
    <h2>Questions fréquentes</h2>
    <h3>Est-ce vraiment gratuit ?</h3>
    <p>Oui. L'évaluation est gratuite et ne vous engage à rien. Vous n'avez pas à signer de contrat de courtage pour la recevoir.</p>
    <h3>Est-ce que je dois vendre avec vous après ?</h3>
    <p>Non. Beaucoup de gens la demandent pour planifier une vente dans un an ou deux, pour un refinancement ou une succession. Vous en faites ce que vous voulez.</p>
    <h3>Combien vaut une maison à Blainville en 2026 ?</h3>
    <p>Au 3e trimestre 2026, le prix médian d'une maison unifamiliale à Blainville était de ${BLV_MARKET.price}, ${BLV_MARKET.priceYoy} en un an, selon Centris. Pour un condo, la médiane des 12 derniers mois est de ${BLV_MARKET.condo}. Ces chiffres mélangent toutes les propriétés de la ville : la valeur de la vôtre se mesure avec les ventes de votre secteur.</p>
    <h3>Quelle différence avec une évaluation par un évaluateur agréé ?</h3>
    <p>L'évaluation d'un courtier (on parle d'un avis de valeur) se base sur les ventes comparables récentes et sur le marché actuel. Elle ne constitue pas une évaluation au sens de la Loi sur les évaluateurs agréés. Pour une expertise exigée par une institution financière ou un tribunal, il faut un évaluateur agréé membre de l'OEAQ.</p>
    <h3>Ma maison n'est pas à Blainville.</h3>
    <p>Je couvre aussi Sainte-Thérèse, Rosemère, Lorraine, Boisbriand et les villes voisines de la Rive-Nord. Le formulaire fonctionne pour toutes ces adresses.</p>
  </div>
</section>

<section class="container"><div class="cta-band"><h2>Votre adresse à Blainville suffit pour commencer.</h2><div class="cta-actions"><a class="btn" href="#evaluation">Demander mon évaluation gratuite</a>${obscuredPhone({ cls: 'call-btn', prefix: 'Appeler Alain : ', label: '514 972-4207' })}</div></div></section>
<nav class="call-bar" aria-label="Joindre Alain">${obscuredPhone({ cls: 'cb-call', display: 'Appeler Alain', label: 'Appeler Alain' })}<a class="cb-eval" href="#evaluation">Évaluation gratuite</a></nav>

<script>// Pas de version anglaise : le bouton EN mène à l'évaluation générale en anglais (après le script du gabarit).
document.addEventListener('DOMContentLoaded',function(){var en='/en/vendre/evaluation-gratuite/';var s=document.getElementById('langSwitch');if(s)s.setAttribute('href',en);document.querySelectorAll('[data-lang-mirror]').forEach(function(m){m.setAttribute('href',en);});});</script>
${evalScript({ formName: 'evaluation-blainville', place: ' Blainville' })}
`
}));

// --- VENDRE / ACHETER / INVESTISSEUR ---
// Pages de contenu qui affichent le formulaire d'évaluation 3 champs en haut d'article (clé = chemin de la page).
const CONTENT_LEAD_FORMS = {
  'vendre/etapes-pour-vendre': { formName: 'evaluation-etapes', addrExample: 'ex. 245 rue de Chambéry, Blainville', subject: 'Évaluation gratuite (page Les 7 étapes pour vendre)' },
  'blog/combien-vaut-ma-maison-blainville': { cityName: 'Blainville', formName: 'evaluation-article-blainville', subject: 'Évaluation gratuite Blainville (article Combien vaut ma maison)' }
};
const SUBPAGES = [
  ['vendre/etapes-pour-vendre','Les 7 étapes pour vendre sa maison','Processus vendeur','De la mise en marché à l\'acte notarié — chaque étape démystifiée par 35 ans d\'expérience.','Les 7 étapes pour vendre sa maison au Québec | Alain Brunelle','Vendre sa maison au Québec en 7 étapes claires : évaluation, préparation, mise en marché, visites, offres, notaire. Conseils du meilleur courtier de la Rive-Nord.',`<p>Vendre une propriété, ce n'est pas mystérieux — c'est un processus en sept étapes parfaitement balisées. La différence entre un courtier ordinaire et un courtier qui livre, c'est la <strong>rigueur d'exécution</strong> à chaque étape.</p>

<div class="stat-row">
<div class="stat-mini"><div class="n">28 j</div><div class="l">délai médian — mes inscriptions 2024-2025</div></div>
<div class="stat-mini"><div class="n">99,2 %</div><div class="l">ratio vendu/demandé — mes inscriptions 2024-2025</div></div>
<div class="stat-mini"><div class="n">Réseau</div><div class="l">acheteurs actifs Rive-Nord</div></div>
</div>

<h2>Le processus, en 7 étapes</h2>
<div class="steps">
<div class="step">
<div>
<h3>Évaluation et positionnement de prix</h3>
<p>Mon analyse comparative s'appuie sur trois couches : ventes des 12 derniers mois à moins de 500 m, inventaire actif dans votre typologie, tendances saisonnières.</p>
<p class="meta">Délai : 24-48 h</p>
</div>
</div>
<div class="step">
<div>
<h3>Préparation de la propriété</h3>
<p>Désencombrement, peinture des zones-clés, home staging léger. Investissement moyen 1 500-3 000 $, rendement 15 000-40 000 $ sur le prix final. <a href="/vendre/preparer-sa-maison/">Voir la checklist</a>.</p>
<p class="meta">Durée : 1-3 semaines</p>
</div>
</div>
<div class="step">
<div>
<h3>Photographie et création de la mise en marché</h3>
<p>Photos HDR 4K, vidéo drone, plan d'étage 2D, visite virtuelle 360° — tout est inclus, sans frais. Fiche Centris optimisée mot par mot.</p>
<p class="meta">Délai : 5-7 jours</p>
</div>
</div>
<div class="step">
<div>
<h3>Diffusion Centris + réseau qualifié</h3>
<p>72 h en avant-première à mes réseau d'acheteurs actifs Rive-Nord, puis publication Centris. Cette pré-mise en marché génère en moyenne 3-5 visites privées dès le départ.</p>
<p class="meta">Jour J</p>
</div>
</div>
<div class="step">
<div>
<h3>Gestion des visites et feedback structuré</h3>
<p>Chaque visite est coordonnée, suivie d'un feedback dans les 24 h. Si quelque chose dérange l'acheteur, je le sais et je m'ajuste.</p>
<p class="meta">Semaines 1-4</p>
</div>
</div>
<div class="step">
<div>
<h3>Offres, contre-propositions et négociation</h3>
<p>L'analyse d'une offre dépasse le prix : conditions, délais, dépôt, garanties, clauses suspensives. Mon ratio prix vendu/demandé moyen : 99,2 % (vs 97,1 % marché).</p>
<p class="meta">Délai : 1-5 jours</p>
</div>
</div>
<div class="step">
<div>
<h3>Inspection, notaire et prise de possession</h3>
<p>Coordination de l'inspection, suivi de la promesse jusqu'à l'acte notarié. Je suis présent à la signature — c'est mon rôle, pas un extra.</p>
<p class="meta">Délai : 4-8 semaines</p>
</div>
</div>
</div>

<div class="callout">
<div class="ico">💡</div>
<div><p><strong>Le piège du prix trop élevé.</strong> Une propriété mal positionnée tend à stagner plus longtemps sur le marché. Les acheteurs perçoivent alors qu'il y a « quelque chose qui cloche » et négocient à la baisse plus agressivement. Mieux vaut un positionnement réaliste dès le départ.</p></div>
</div>

<h2>FAQ — vendre sa maison au Québec</h2>
<h3>Combien de temps prend une vente sur la Rive-Nord en 2026 ?</h3>
<p>Délai médian du marché : 52 jours. Sur mes inscriptions : <strong>28 jours</strong>. La différence vient du positionnement initial et de la qualité de la mise en marché.</p>
<h3>Dois-je vraiment passer par un courtier ?</h3>
<p>Vendre seul (DPP / FSBO) demande de gérer la mise en marché, la photographie, les visites, la qualification des acheteurs, la rédaction des offres et la coordination notariale. Au Québec, plusieurs études — dont celles publiées par l'APCIQ — suggèrent que les propriétés vendues avec un courtier obtiennent en moyenne un meilleur prix net après commission, mais les résultats varient selon le marché local et la propriété. Ce qui compte le plus, à mon avis : avoir un positionnement de prix juste, une mise en marché professionnelle et de la disponibilité pour les acheteurs.</p>
<h3>Combien coûte la commission ?</h3>
<p>La commission n'est pas fixée par la loi : elle se discute lors de la signature du contrat de courtage. J'en parle en toute transparence dès notre première rencontre, en fonction du mandat, de la propriété et du marché.</p>`],
  ['vendre/preparer-sa-maison','Préparer sa maison pour la vente','Home staging · Préparation','1 500 $ investis rapportent en moyenne 25 000 $ sur le prix final — voici la méthode.','Préparer sa maison pour la vente · home staging Rive-Nord | Alain Brunelle','Guide complet pour préparer sa maison à la vente : désencombrement, peinture, éclairage, home staging. ROI moyen documenté.',`<p>L'acheteur prend sa décision dans les <strong>90 premières secondes</strong> d'une visite. Pas pendant l'inspection, pas pendant la négociation — dès qu'il franchit la porte. C'est pourquoi la préparation visuelle est l'investissement au rendement le plus garanti avant la vente.</p>

<div class="stat-row">
<div class="stat-mini"><div class="n">90 s</div><div class="l">temps pour qu'un acheteur décide</div></div>
<div class="stat-mini"><div class="n">2-4 k$</div><div class="l">budget préparation optimal</div></div>
<div class="stat-mini"><div class="n">Impact</div><div class="l">positif sur la valeur perçue</div></div>
</div>

<h2>La règle des 3D : Désencombrer, Dépersonnaliser, Détacher</h2>
<p>Avant toute peinture ou rénovation, faites le grand ménage des objets. Objectif : que chaque pièce respire et qu'un acheteur puisse <em>se projeter</em>.</p>
<ul>
<li>Retirez <strong>50 % des meubles inutiles</strong> (entreposage temporaire si nécessaire)</li>
<li>Décrochez les photos de famille — laissez les œuvres d'art neutres</li>
<li>Videz les armoires de cuisine à 70 % (signale de l'espace de rangement abondant)</li>
<li>Désencombrez les comptoirs, les surfaces de salle de bain, les étagères</li>
</ul>

<h2>Les 5 interventions au meilleur rendement</h2>
<div class="steps">
<div class="step"><div><h3>Peinture des zones-clés</h3><p>Entrée, salon, cuisine. Couleurs neutres et lumineuses (blanc cassé, gris clair). Surface ≈ 60-80 m² couvre les zones critiques.</p><p class="meta">Investissement typique 800-1 500 $ · Impact potentiel important sur la valeur perçue</p></div></div>
<div class="step"><div><h3>Éclairage moderne</h3><p>Remplacez les ampoules jaunes par du 3000K. Tout paraît plus grand, plus propre. Ajoutez des lampes dans les coins sombres.</p><p class="meta">Investissement ~200 $ · Impact significatif sur les photos</p></div></div>
<div class="step"><div><h3>Robinetterie cuisine + salle de bain</h3><p>Signal fort de modernité, prend 30 minutes par item. Matte black ou brossé chrome — éviter les finis trop spécifiques.</p><p class="meta">Investissement 300-500 $ par robinet</p></div></div>
<div class="step"><div><h3>Aménagement paysager d'entrée</h3><p>Premier contact visuel. Mulch frais, fleurs saisonnières, porte d'entrée repeinte si possible.</p><p class="meta">Investissement ~400 $ · Impact visible dès la photo de façade</p></div></div>
<div class="step"><div><h3>Nettoyage professionnel</h3><p>En profondeur, avant les photos et avant chaque visite importante. Vitres, plinthes, ventilateurs, recoins. Différence visible immédiate.</p><p class="meta">Investissement ~300 $ · Indispensable</p></div></div>
</div>

<h2>Ce qu'il faut faire... et ce qu'il faut éviter</h2>
<div class="compare">
<div class="compare-col good">
<h4>À FAIRE</h4>
<ul>
<li>Peinture neutre et claire</li>
<li>Désencombrement systématique</li>
<li>Photos professionnelles HDR</li>
<li>Calfeutrage frais (bains, fenêtres)</li>
<li>Petits accrocs cosmétiques réparés</li>
</ul>
</div>
<div class="compare-col bad">
<h4>À ÉVITER</h4>
<ul>
<li>Rénover entièrement la cuisine</li>
<li>Refaire la salle de bain juste avant</li>
<li>Choisir des couleurs très personnelles</li>
<li>Cacher des défauts (l'inspection les trouve)</li>
<li>Investir +5 % du prix en préparation</li>
</ul>
</div>
</div>

<div class="callout">
<div class="ico">📸</div>
<div><p><strong>Home staging pro pour propriétés ≥ 750 000 $.</strong> 1 800-3 500 $ qui transforme la perception. J'ai des partenaires home stagers — service souvent inclus dans mon mandat selon le prix de la propriété.</p></div>
</div>

<h2>FAQ — préparation à la vente</h2>
<h3>Combien dois-je vraiment investir avant de vendre ?</h3>
<p>Pour une maison médiane (~600 k$), un budget de 2 000 à 4 000 $ est optimal. Au-delà, le rendement marginal chute rapidement.</p>
<h3>Vaut-il mieux refaire la cuisine ou la vendre telle quelle ?</h3>
<p>Sauf cas extrême, vendez telle quelle. Rénover prend 6-12 semaines (perte de temps de mise en marché), coûte 30-80 k$ pour une cuisine, et l'acheteur préfère personnaliser lui-même.</p>
<h3>Quand commencer la préparation ?</h3>
<p>Idéalement 4 à 6 semaines avant la mise en marché. <a href="/rendez-vous/">Parlons-en avant les premiers travaux</a>.</p>`],
  ['vendre/vendre-sans-stress','Vendre sans stress','Accompagnement complet','Un processus balisé, des nouvelles régulières, transparence en continu.','Vendre sans stress sa maison sur la Rive-Nord | Alain Brunelle','Méthode pour vendre sans stress : planning hebdomadaire, checklist par étape, communication transparente. Alain Brunelle RE/MAX CRYSTAL.',`<p>Vendre une maison, c'est rarement juste une transaction financière. C'est un déménagement, un changement de vie, parfois une séparation, parfois un deuil. L'émotion fait partie du processus, et l'ignorer ne la fait pas disparaître.</p>
<p>Mon rôle, ce n'est pas seulement de vendre votre propriété — c'est de transformer une période émotionnellement chargée en un processus <strong>prévisible</strong>.</p>

<h2>Ma promesse en 4 engagements</h2>
<div class="steps">
<div class="step"><div><h3>Un point hebdomadaire fixe</h3><p>Visites de la semaine, feedback des acheteurs, ajustements proposés. 15 minutes, par téléphone ou en personne.</p></div></div>
<div class="step"><div><h3>Communication rapide, dans la mesure du raisonnable</h3><p>Je m'engage à répondre rapidement en jours ouvrables, par texto, courriel ou téléphone — vous choisissez le canal qui vous convient.</p></div></div>
<div class="step"><div><h3>Deux à trois scénarios à chaque décision</h3><p>Prix, ajustements, offres reçues. Vous décidez avec les chiffres en main, jamais sur intuition.</p></div></div>
<div class="step"><div><h3>Transparence dès la première rencontre</h3><p>Mon objectif : limiter les surprises au minimum. Tous les frais, délais et conditions connus sont mis sur la table dès le départ.</p></div></div>
</div>

<h2>Les étapes d'une vente sereine</h2>
<ol>
<li>Première rencontre, signature du mandat, évaluation.</li>
<li>Préparation de la propriété, désencombrement, peinture si requise.</li>
<li>Photos, vidéo drone, plan d'étage, rédaction de la fiche.</li>
<li>Mise en marché Centris + pré-diffusion à mon réseau (72 h en avant-première).</li>
<li>Visites, feedback, ajustements, négociation des premières offres.</li>
<li>Inspection, financement de l'acheteur, signature chez le notaire.</li>
</ol>

<h2>Trois leviers que j'utilise pour réduire votre stress</h2>
<h3>L'incertitude sur la valeur réelle</h3>
<p>Mon rapport d'évaluation comparative vous donne <strong>trois fourchettes</strong> (basse, médiane, optimiste) basées sur des données vérifiables — pas sur des promesses.</p>
<h3>La peur des visites surprises</h3>
<p>Toute visite est planifiée <strong>24 h à l'avance minimum</strong>. Aucun acheteur n'entre chez vous sans rendez-vous confirmé.</p>
<h3>La panique des offres « time-bombs »</h3>
<p>Quand une offre arrive avec un délai de 24 h, l'instinct est de céder à la pression. Mon rôle est de vous montrer froidement les options : accepter, contre-proposer, refuser. Et de vous dire ce que je ferais si c'était la mienne.</p>

<h2>FAQ — vendre sans stress</h2>
<h3>Combien de visites devrai-je accepter ?</h3>
<p>En moyenne, mes inscriptions reçoivent 8 à 15 visites avant une offre acceptable. Toutes sont coordonnées et regroupées si possible.</p>
<h3>Que se passe-t-il si je change d'idée en cours de route ?</h3>
<p>Les conditions de résiliation sont prévues au contrat de courtage exclusif OACIQ. En général, le mandat peut être résilié sur préavis ; toutefois, certaines dépenses engagées par l'agence (photos professionnelles, vidéo, marketing) peuvent être facturées selon les modalités du contrat. Nous en discutons en toute transparence avant signature.</p>
<h3>Et si je dois vendre rapidement pour un déménagement ?</h3>
<p>Mon délai médian est de 28 jours. Avec un positionnement légèrement agressif (-3 à -5 %), on peut viser 14-21 jours sans sacrifier la qualité.</p>`],
  ['acheter/premier-acheteur','Premier acheteur','Acheteur · Guide','Acheter sa première maison à Sainte-Thérèse ou Blainville — sans jargon, sans surprise.','Premier acheteur Sainte-Thérèse Blainville 2026 | Alain Brunelle','Guide complet premier acheteur Rive-Nord : préapprobation, RAP, CELIAPP, frais cachés, négociation. Alain Brunelle vous accompagne pas à pas.',`<p>Vous achetez votre première propriété. C'est probablement la plus grosse décision financière de votre vie, et personne ne vous a vraiment appris à la prendre. Voici le guide que j'aurais aimé avoir quand j'ai acheté ma première maison.</p>

<div class="stat-row">
<div class="stat-mini"><div class="n">28 %</div><div class="l">ABD cible (vs 32 % max banque)</div></div>
<div class="stat-mini"><div class="n">3 mois</div><div class="l">délai moyen achat complet</div></div>
<div class="stat-mini"><div class="n">0 $</div><div class="l">honoraires courtier pour vous</div></div>
</div>

<h2>Les 5 étapes essentielles</h2>
<div class="steps">
<div class="step"><div><h3>Connaître votre capacité réelle</h3><p>La banque vous prête jusqu'à 32 % de votre revenu brut en logement (ABD). Mais vivre à 32 %, c'est financièrement étranglé. <strong>Cible réaliste : 28 % max.</strong></p><p><a href="/acheter/calculatrices/">Utilisez ma calculatrice</a> pour un chiffre précis avant la banque.</p></div></div>
<div class="step"><div><h3>Préapprobation hypothécaire</h3><p>Ne visitez jamais sans préapprobation écrite. Vous gelez votre taux 90-120 jours et vos offres sont prises au sérieux. Gratuite, n'engage à rien.</p></div></div>
<div class="step"><div><h3>Mise de fonds</h3><p>Minimum 5 % sous 500 k$, 10 % entre 500 k$ et 1,5 M$, 20 % au-delà. Sous 20 % : assurance SCHL obligatoire (1,8-4 % du prêt).</p></div></div>
<div class="step"><div><h3>Programmes gouvernementaux</h3><p>RAP, CELIAPP et crédits d'impôt fédéral/provincial peuvent représenter une économie significative pour un premier acheteur. <em>Les montants exacts dépendent de votre situation fiscale — à valider auprès d'un fiscaliste ou d'un planificateur financier.</em></p></div></div>
<div class="step"><div><h3>Recherche, offre et fermeture</h3><p>Pré-sélection sur vos critères, visites accompagnées, rédaction de la promesse, inspection, notaire. 3-5 mois entre préapprobation et clés.</p></div></div>
</div>

<h2>Programmes gouvernementaux à connaître</h2>
<div class="compare">
<div class="compare-col good"><h4>CELIAPP (depuis 2023)</h4><ul><li>Cotisations <strong>déductibles d'impôt</strong></li><li>Max 8 000 $/an, 40 000 $ à vie</li><li>Retrait <strong>non imposable</strong> pour acheter</li><li>Combinable avec le RAP</li><li>Le plus avantageux en 2026</li></ul></div>
<div class="compare-col good"><h4>RAP (Régime d'accession)</h4><ul><li>Retirer jusqu'à <strong>60 000 $/personne</strong> du REER</li><li>120 000 $ en couple</li><li>Aucun impôt</li><li>Remboursement sur 15 ans</li><li>Puissant si REER bien garni</li></ul></div>
</div>
<p>Plus : crédits d'impôt fédéral et provincial (1 500 $ chacun à la déclaration), et remboursement TPS/TVQ sur les constructions neuves.</p>

<h2>Les frais cachés que personne ne mentionne</h2>
<p>En plus de la mise de fonds, prévoyez <strong>1,5 % à 3 % du prix d'achat</strong> en frais ponctuels :</p>
<table>
<thead><tr><th>Frais</th><th>Montant typique</th></tr></thead>
<tbody>
<tr><td>Inspection préachat</td><td>600-1 200 $</td></tr>
<tr><td>Notaire</td><td>1 200-2 500 $</td></tr>
<tr><td>Taxe de bienvenue (mutation)</td><td>~1-2 % du prix</td></tr>
<tr><td>Ajustements taxes municipales/scolaires</td><td>500-2 500 $</td></tr>
<tr><td>Déménagement + petits travaux</td><td>3 000-8 000 $</td></tr>
</tbody>
</table>

<div class="callout warn">
<div class="ico">⚠️</div>
<div><p><strong>Surprise classique.</strong> La taxe de bienvenue arrive 30-60 jours après la prise de possession. Sur un achat à 600 k$, ça peut représenter 7 500-9 000 $ payables d'un coup. Prévoyez-la en liquidités.</p></div>
</div>

<h2>Comment je vous accompagne</h2>
<p>Depuis juin 2022, le contrat de courtage achat (formulaire OACIQ) prévoit une rétribution due par l'acheteur. En pratique, cette rétribution est <strong>habituellement couverte en tout ou en partie par le partage de la rétribution offert par le courtier inscripteur du vendeur</strong>. Les modalités exactes sont précisées dans le contrat de courtage achat que nous signons ensemble. Concrètement, voici ce que je fais pour vous :</p>
<ul>
<li>Pré-sélection sur vos vrais critères (pas juste prix + nb chambres)</li>
<li>Visites accompagnées : 35 ans d'expérience pour repérer les drapeaux rouges</li>
<li>Référencement aux meilleurs courtiers hypothécaires, inspecteurs, notaires</li>
<li>Rédaction et négociation de votre promesse d'achat — un courtier expérimenté peut faire une différence importante sur le prix final et les conditions accordées</li>
<li>Coordination jusqu'à la remise des clés</li>
</ul>

<h2>FAQ — premier acheteur</h2>
<h3>Quel revenu faut-il pour acheter à Blainville en 2026 ?</h3>
<p>À titre indicatif : pour une unifamiliale médiane à 685 000 $ avec 20 % de mise de fonds et les taux 2026, un revenu ménage de l'ordre de 135 000-150 000 $/an permet de qualifier. Pour un condo à 380 000 $, environ 75 000 $/an. <em>Ces chiffres sont indicatifs — votre capacité réelle est déterminée par votre prêteur ou courtier hypothécaire après évaluation complète de votre dossier.</em></p>
<h3>Combien de temps prend tout le processus ?</h3>
<p>De la préapprobation à la prise de possession : <strong>3 à 5 mois</strong>.</p>
<h3>Et si l'inspection révèle des problèmes ?</h3>
<p>Trois options : renégocier le prix, exiger des travaux, ou annuler la promesse. Mon rôle est de vous guider vers la décision rationnelle.</p>`],
  ['acheter/etapes-pour-acheter','Les 9 étapes pour acheter','Processus acheteur','De la préapprobation à la remise des clés — chaque étape avec son délai réaliste.','Les 9 étapes pour acheter une maison au Québec | Alain Brunelle','Étapes complètes pour acheter une maison au Québec : préapprobation, visites, promesse, inspection, financement, notaire, possession.',`<p>Acheter une propriété au Québec, c'est neuf étapes parfaitement balisées. Voici la cartographie complète avec les délais réalistes, pour que vous sachiez toujours où vous en êtes.</p>

<h2>Le parcours complet</h2>
<div class="steps">
<div class="step"><div><h3>Préapprobation hypothécaire</h3><p>Le courtier hypothécaire magasine pour vous parmi 20+ prêteurs. Lettre de préapprobation + taux gelé 90-120 jours.</p><p class="meta">Délai : 1 à 3 jours</p></div></div>
<div class="step"><div><h3>Définition des critères et recherche</h3><p>Mes vraies questions : rythme de vie, déplacements, évolution familiale prévue, tolérance aux rénos, horizon de revente. Liste sur mesure depuis Centris + mes inscriptions à venir.</p><p class="meta">Délai : variable</p></div></div>
<div class="step"><div><h3>Visites accompagnées</h3><p>Maximum 5 visites par sortie — au-delà, vous mélangez tout. Après chaque visite, on prend 10 minutes pour noter les + et les − à chaud.</p><p class="meta">Délai : 2 à 8 semaines</p></div></div>
<div class="step"><div><h3>Promesse d'achat</h3><p>Document légal de 14-20 pages. Prix, conditions, délais, inclusions/exclusions. C'est l'étape où la négociation se gagne ou se perd.</p><p class="meta">Délai : 1 à 3 jours</p></div></div>
<div class="step"><div><h3>Négociation et contre-propositions</h3><p>Le vendeur accepte, refuse ou contre-propose. Peut tourner 2-3 fois. Mon rôle : les chiffres comparables en temps réel pour éviter la surenchère émotionnelle.</p><p class="meta">Délai : 1 à 5 jours</p></div></div>
<div class="step"><div><h3>Inspection préachat</h3><p>Inspection complète (2-4 h), rapport livré 24-48 h après. Si problèmes majeurs : on renégocie ou on se retire. <a href="/acheter/inspection/">Voir le guide complet</a>.</p><p class="meta">Délai : 3 à 10 j après acceptation</p></div></div>
<div class="step"><div><h3>Confirmation du financement</h3><p>La banque confirme après évaluation de la propriété. L'étape où certaines transactions tombent — d'où l'importance d'une préapprobation solide.</p><p class="meta">Délai : 7 à 14 jours</p></div></div>
<div class="step"><div><h3>Réception chez le notaire</h3><p>Vérification des titres, ajustements, préparation de l'acte. Vous signez et payez le solde. Je suis présent.</p><p class="meta">Délai : 4 à 8 semaines après promesse</p></div></div>
<div class="step"><div><h3>Prise de possession</h3><p>Remise des clés. Visite finale ensemble : état convenu, inclusions présentes, services transférés.</p><p class="meta">Jour J</p></div></div>
</div>

<div class="callout">
<div class="ico">⏱️</div>
<div><p><strong>Délai total typique :</strong> de la préapprobation à la remise des clés, <strong>3 à 5 mois</strong>. Possible en 45 jours en cas d'urgence, parfois plus lent si recherche méticuleuse.</p></div>
</div>

<h2>FAQ — étapes d'achat</h2>
<h3>Combien de promesses d'achat faut-il en moyenne avant qu'une soit acceptée ?</h3>
<p>Selon mes données internes 2024-2025, généralement 1 à 3 promesses suffisent pour mes clients. La sélection en amont fait toute la différence — délais et nombre de promesses varient selon le marché et le secteur.</p>
<h3>Que faire si je me fais surenchérir ?</h3>
<p>Cas par cas. Parfois on garde la même offre (le vendeur revient si l'autre acheteur retire), parfois on monte modérément, parfois on passe. Décision basée sur la valeur réelle, pas l'émotion.</p>
<h3>Combien coûtent les services d'un courtier acheteur ?</h3>
<p>Depuis juin 2022, le contrat de courtage achat prévoit une rétribution due par l'acheteur. En pratique, cette rétribution est <strong>habituellement couverte en tout ou en partie par le partage de la rétribution offert par le courtier inscripteur du vendeur</strong>. Les modalités exactes sont précisées dans votre contrat de courtage achat.</p>`],
  ['acheter/financement-hypothecaire','Financement hypothécaire','Hypothèque · Information générale','Comprendre les grandes lignes du financement hypothécaire avant de rencontrer un courtier hypothécaire.','Financement hypothécaire — information générale | Alain Brunelle','Aperçu informatif des notions de financement hypothécaire : taux fixe vs variable, amortissement, stress test, assurance SCHL. Pour un conseil personnalisé, consultez un courtier hypothécaire autorisé par l\'AMF.',`<div class="callout warn">
<div><strong>Information générale uniquement.</strong> Alain Brunelle est courtier immobilier résidentiel, pas courtier hypothécaire. Le contenu de cette page est <strong>informatif et ne constitue pas un avis hypothécaire</strong>. Pour une cotation valide, un conseil personnalisé et une stratégie de financement adaptée à votre dossier, consultez un <a href="https://lautorite.qc.ca/" target="_blank" rel="noopener">courtier hypothécaire autorisé par l'AMF</a>.</div>
</div>

<p>Le taux d'intérêt n'est qu'une variable parmi plusieurs qui déterminent le coût réel d'une hypothèque. Voici un aperçu vulgarisé pour mieux préparer votre rencontre avec un courtier hypothécaire ou votre banquier.</p>

<h2>Taux fixe ou taux variable ?</h2>
<div class="compare">
<div class="compare-col">
<h4>TAUX FIXE</h4>
<ul>
<li>Paiement constant tout le terme</li>
<li>Prévisibilité maximale du budget</li>
<li>Souvent choisi pour un premier achat ou un budget serré</li>
<li>Historiquement légèrement plus cher en moyenne</li>
</ul>
</div>
<div class="compare-col">
<h4>TAUX VARIABLE</h4>
<ul>
<li>Suit le taux directeur de la Banque du Canada</li>
<li>Souvent plus bas historiquement, mais peut monter rapidement</li>
<li>Mieux adapté aux acheteurs avec coussin financier</li>
<li>Demande une tolérance à la fluctuation des paiements</li>
</ul>
</div>
</div>
<p class="muted" style="font-size:.85rem;font-style:italic">Les taux applicables varient au quotidien. Pour une cotation valide à votre dossier, parlez à un courtier hypothécaire.</p>

<h2>Amortissement : 25 ou 30 ans ?</h2>
<p>Avec une mise de fonds ≥ 20 %, l'amortissement 30 ans est possible chez la plupart des prêteurs. À titre d'exemple, sur un prêt de 500 000 $ à 5 % :</p>
<table>
<thead><tr><th>Durée</th><th>Paiement mensuel approx.</th><th>Intérêts totaux approx.</th></tr></thead>
<tbody>
<tr><td>25 ans</td><td>~2 908 $</td><td>~372 400 $</td></tr>
<tr><td>30 ans</td><td>~2 669 $</td><td>~460 800 $</td></tr>
</tbody>
</table>
<p class="muted" style="font-size:.85rem;font-style:italic">Exemple illustratif. Les chiffres exacts dépendent de votre prêteur et de votre dossier.</p>

<h2>Le stress test fédéral</h2>
<p>Tous les prêts hypothécaires sont actuellement qualifiés à <strong>max(taux contractuel + 2 %, 5,25 %)</strong>. Conséquence : votre capacité d'emprunt qualifiée peut être de 15 à 20 % inférieure au calcul basé sur le taux contractuel. Utilisez ma <a href="/acheter/calculatrices/">calculatrice de capacité</a> à titre indicatif.</p>

<h2>Assurance SCHL</h2>
<p>Sous 20 % de mise de fonds, l'assurance prêt hypothécaire est obligatoire (SCHL, Sagen ou Canada Guaranty). La prime varie selon le pourcentage de mise de fonds et est ajoutée au capital emprunté.</p>
<div class="callout">
<div><strong>Bon à savoir :</strong> la prime d'assurance est financée sur la durée du prêt, donc des intérêts s'y appliquent. Plusieurs acheteurs choisissent de patienter pour atteindre 20 % de mise de fonds — d'autres préfèrent entrer plus tôt sur le marché. Le bon choix dépend de votre situation : un courtier hypothécaire peut chiffrer les deux scénarios pour vous.</div>
</div>

<h2>Courtier hypothécaire ou banque ?</h2>
<p>Un courtier hypothécaire autorisé par l'AMF magasine pour vous parmi plusieurs prêteurs. Il est habituellement rémunéré par le prêteur retenu. Une banque propose ses propres produits seulement.</p>
<p>Si vous voulez explorer le courtage hypothécaire, je peux vous mettre en lien avec des partenaires que je connais — vous restez libre de choisir avec qui vous travaillez.</p>

<h2>Terme vs amortissement</h2>
<p>Deux concepts souvent confondus :</p>
<ul>
<li><strong>Amortissement</strong> : durée totale pour rembourser (25 ou 30 ans)</li>
<li><strong>Terme</strong> : durée du contrat actuel (1, 3, 5, 7, 10 ans). À la fin, vous renégociez.</li>
</ul>
<p>Terme 5 ans = standard. Terme 3 ans = si vous prévoyez vendre ou attendez baisse des taux. Terme 1-2 ans = stratégie de patience agressive.</p>

<h2>FAQ — financement</h2>
<h3>Combien coûte une préapprobation ?</h3>
<p><strong>Gratuit.</strong> Aucun engagement, vérification de crédit « douce » la plupart du temps.</p>
<h3>Quel est le délai pour obtenir le financement final ?</h3>
<p>De la promesse acceptée à la confirmation finale : <strong>7 à 14 jours</strong>.</p>
<h3>Et si mon taux gelé expire avant la possession ?</h3>
<p>Vous payez le taux en vigueur à la signature. Coordination des dates importe.</p>`],
  ['acheter/inspection','Inspection pré-achat','Inspection · Garantie','Ce qu\'elle vérifie, ce qu\'elle ne couvre pas, et pourquoi il ne faut JAMAIS l\'omettre.','Inspection préachat Québec — guide 2026 | Alain Brunelle','Tout savoir sur l\'inspection préachat : déroulement, coût, vices cachés, recours. Le filet de sécurité non négociable avant d\'acheter.',`<p>L'inspection préachat, c'est votre dernière protection avant de signer un engagement de plusieurs centaines de milliers de dollars. Plusieurs acheteurs choisissent pourtant d'y renoncer pour « gagner le bidding war » — c'est un pari risqué qu'il faut peser avec lucidité.</p>

<div class="stat-row">
<div class="stat-mini"><div class="n">2-4 h</div><div class="l">durée d'une inspection complète</div></div>
<div class="stat-mini"><div class="n">600-1 200 $</div><div class="l">coût typique selon grandeur</div></div>
<div class="stat-mini"><div class="n">24-48 h</div><div class="l">délai rapport écrit après inspection</div></div>
</div>

<h2>Ce que l'inspecteur vérifie</h2>
<ul>
<li><strong>Structure</strong> : fondation, charpente, sous-sol, planchers, plafonds, murs porteurs</li>
<li><strong>Toiture</strong> : état général, durée de vie résiduelle, ventilation, gouttières, solins</li>
<li><strong>Enveloppe</strong> : revêtement extérieur, fenêtres, portes, isolation visible</li>
<li><strong>Plomberie</strong> : tuyauterie, robinetterie, chauffe-eau, drains, signes de fuites</li>
<li><strong>Électricité</strong> : panneau, distribution, mise à la terre, prises GFCI, surcharge</li>
<li><strong>Chauffage/climatisation</strong> : système, âge, entretien, efficacité</li>
<li><strong>Intérieur</strong> : finition, salles de bain, cuisine, escaliers, garde-corps</li>
<li><strong>Indicateurs d'humidité, moisissure, parasites</strong></li>
</ul>

<div class="callout warn">
<div class="ico">⚠️</div>
<div><p><strong>Ce que l'inspection NE couvre PAS :</strong> tests environnementaux (radon, pyrite, mérule) sauf demande spécifique, piscines/foyers/cheminées (inspections séparées), thermographie infrarouge. Pour propriétés à risque (1970-1985 = pyrite, sous-sols inondables = mérule), tests complémentaires recommandés.</p></div>
</div>

<h2>Comment lire un rapport d'inspection</h2>
<div class="compare">
<div class="compare-col bad">
<h4>DRAPEAUX ROUGES</h4>
<ul>
<li>Fissures structurales actives</li>
<li>Affaissement de fondation</li>
<li>Toit en fin de vie non déclaré</li>
<li>Panneau aluminium ou Federal Pioneer</li>
<li>Pyrite, vermiculite, mérule</li>
<li>Infiltration chronique</li>
<li>Septique défaillant ou non conforme</li>
<li>Réservoir d'huile enfoui</li>
</ul>
</div>
<div class="compare-col good">
<h4>ITEMS NORMAUX</h4>
<ul>
<li>Petites fissures de retrait du béton</li>
<li>Calfeutrant à refaire</li>
<li>Composantes en fin de vie utile</li>
<li>Mises aux normes mineures de code</li>
<li>Petits accrocs cosmétiques</li>
<li>Joints d'isolation à refaire</li>
</ul>
</div>
</div>

<h2>Et après le rapport ?</h2>
<div class="steps">
<div class="step"><div><h3>Tout accepter et procéder</h3><p>Rare avec un rapport vraiment propre. Si le rapport ne contient que des items normaux pour l'âge.</p></div></div>
<div class="step"><div><h3>Demander une réduction de prix</h3><p>Le plus commun. Équivalente aux travaux requis, basée sur des soumissions réelles. Je négocie avec vous.</p></div></div>
<div class="step"><div><h3>Annuler la promesse</h3><p>Sans pénalité (si condition d'inspection encore active). Réservée aux défauts majeurs.</p></div></div>
</div>

<h2>Inspecteurs en bâtiment — mes références</h2>
<p>Je peux vous référer des inspecteurs en bâtiment de confiance sur la Rive-Nord, membres en règle de l'AIBQ ou de l'InterNACHI. <strong>Vous demeurez libre de choisir l'inspecteur de votre choix.</strong> Ils ne sont <strong>jamais payés par moi</strong> — vous les payez directement, leur indépendance professionnelle reste totale. L'évaluation technique du bâtiment relève de leur expertise, pas de la mienne.</p>

<h2>FAQ — inspection</h2>
<h3>Puis-je vraiment renoncer à l'inspection pour gagner un bidding war ?</h3>
<p>Légalement oui. Stratégiquement, presque jamais. Les vices cachés découverts après signature deviennent votre problème — les recours juridiques durent 18-36 mois et coûtent cher.</p>
<h3>L'inspecteur est-il responsable s'il a manqué un problème ?</h3>
<p>Limité. Sa responsabilité est plafonnée au coût de l'inspection sauf faute lourde. Choisir un inspecteur expérimenté et certifié réduit beaucoup ce risque.</p>
<h3>Et pour une construction neuve ?</h3>
<p>Inspection encore plus importante. La garantie GCR couvre certains défauts mais ne dispense pas de vérifier l'exécution. Je recommande aussi une inspection avant la fin de la 1<sup>re</sup> année.</p>`],
];
// Photos hero pour chaque sous-page (Unsplash CDN — libres de droits)
const SUBPAGE_HERO = {
  'vendre/etapes-pour-vendre':       'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=900&q=80&auto=format&fit=crop',
  'vendre/preparer-sa-maison':       'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=900&q=80&auto=format&fit=crop',
  'vendre/vendre-sans-stress':       'https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=900&q=80&auto=format&fit=crop',
  'acheter/premier-acheteur':        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&q=80&auto=format&fit=crop',
  'acheter/etapes-pour-acheter':     'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=900&q=80&auto=format&fit=crop',
  'acheter/financement-hypothecaire':'https://images.unsplash.com/photo-1579621970795-87facc2f976d?w=900&q=80&auto=format&fit=crop',
  'acheter/inspection':              'https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=900&q=80&auto=format&fit=crop'
};
for (const [p, h1, eye, lead, title, desc, body] of SUBPAGES) {
  writePage(`${p}/index.html`, contentPage({
    eyebrow: eye, h1, lead, title, desc,
    canonical: `https://www.alainbrunelle.com/${p}/`,
    heroImg: SUBPAGE_HERO[p],
    leadForm: CONTENT_LEAD_FORMS[p],
    body
  }));
}

// --- CALCULATRICES ---
writePage('acheter/calculatrices/index.html', layout({
  title: 'Calculatrices hypothécaires — paiement et capacité | Alain Brunelle',
  description: 'Deux calculatrices gratuites : paiement hypothécaire mensuel et capacité d\'emprunt (ABD/ATD). Outils à titre indicatif.',
  canonical: 'https://www.alainbrunelle.com/acheter/calculatrices/',
  body: `
<section class="page-head container">
  <div class="eyebrow">Outils gratuits</div>
  <h1>Calculatrices immobilières.</h1>
  <p class="lead">Paiement hypothécaire, capacité d'emprunt et rendement d'un plex — calcul instantané, sans courriel demandé.</p>
</section>

<section class="container">
  <div class="calc-grid">
    <!-- 1. Paiement hypothécaire -->
    <div class="calc blue-block soft">
      <div class="eye" style="color:var(--blue-2)">Calculatrice 1</div>
      <h2 style="margin:.6rem 0 1.5rem">Paiement hypothécaire mensuel.</h2>
      <div class="calc-form">
        <label>Prix d'achat <span data-out="m-price">500 000 $</span>
          <input type="range" id="m-price-i" min="100000" max="2500000" step="10000" value="500000">
        </label>
        <label>Mise de fonds <span data-out="m-down">20 %</span>
          <input type="range" id="m-down-i" min="5" max="50" step="1" value="20">
        </label>
        <label>Taux (%) <span data-out="m-rate">5,25 %</span>
          <input type="range" id="m-rate-i" min="2" max="10" step="0.05" value="5.25">
        </label>
        <label>Amortissement <span data-out="m-years">25 ans</span>
          <input type="range" id="m-years-i" min="5" max="30" step="1" value="25">
        </label>
      </div>
      <div class="calc-out">
        <div><div class="k" id="m-payment">—</div><div class="kl">Paiement / mois</div></div>
        <div><div class="k" id="m-loan">—</div><div class="kl">Montant emprunté</div></div>
        <div><div class="k" id="m-interest">—</div><div class="kl">Intérêts totaux</div></div>
      </div>
    </div>

    <!-- 2. Capacité d'emprunt -->
    <div class="calc blue-block">
      <div class="eye" style="color:rgba(255,255,255,.6)">Calculatrice 2</div>
      <h2 style="color:#fff;margin:.6rem 0 1.5rem">Capacité d'emprunt (ABD / ATD).</h2>
      <div class="calc-form dark">
        <label>Revenu annuel brut ménage <span data-out="c-income">100 000 $</span>
          <input type="range" id="c-income-i" min="30000" max="400000" step="5000" value="100000">
        </label>
        <label>Mise de fonds disponible <span data-out="c-down">50 000 $</span>
          <input type="range" id="c-down-i" min="0" max="500000" step="5000" value="50000">
        </label>
        <label>Dettes mensuelles (auto, cartes…) <span data-out="c-debt">500 $</span>
          <input type="range" id="c-debt-i" min="0" max="5000" step="50" value="500">
        </label>
        <label>Taux (%) <span data-out="c-rate">5,25 %</span>
          <input type="range" id="c-rate-i" min="2" max="10" step="0.05" value="5.25">
        </label>
      </div>
      <div class="calc-out">
        <div><div class="k" id="c-max">—</div><div class="kl">Prix maximum</div></div>
        <div><div class="k" id="c-abd">—</div><div class="kl">Ratio ABD</div></div>
        <div><div class="k" id="c-atd">—</div><div class="kl">Ratio ATD</div></div>
      </div>
    </div>

  </div>
</section>

<section class="container">
  <div class="callout warn" style="margin-top:2rem">
    <div><strong>Outils indicatifs.</strong> Ces calculatrices fournissent des estimations à titre informatif uniquement. Elles <strong>ne constituent ni un avis hypothécaire, ni un avis fiscal, ni un avis en placement</strong>. Pour votre capacité d'emprunt réelle, consultez un <a href="https://lautorite.qc.ca/" target="_blank" rel="noopener">courtier hypothécaire autorisé par l'AMF</a>. Pour l'analyse de rendement d'un immeuble à revenus, consultez un comptable ou un planificateur financier. La capacité d'emprunt finale est déterminée par le prêteur après évaluation complète de votre dossier.</div>
  </div>
</section>

<section class="container">
  <div class="cta-band">
    <h2>Besoin d'un avis pro sur votre capacité réelle ?</h2>
    <a class="btn" href="/rendez-vous/">Discuter de votre projet</a>
  </div>
</section>

<script>
(function(){
  const fmt = n => new Intl.NumberFormat('fr-CA',{maximumFractionDigits:0}).format(Math.round(n))+' $';
  const fmtPct = n => (n).toFixed(1).replace('.',',')+' %';
  const bind = (id,fn)=>{const el=document.getElementById(id); if(el)el.addEventListener('input',fn); return el;};
  const val = id => parseFloat(document.getElementById(id).value);
  const set = (sel,txt)=>{const e=document.querySelector('[data-out="'+sel+'"]'); if(e)e.textContent=txt;};
  const put = (id,txt)=>{const e=document.getElementById(id); if(e)e.textContent=txt;};

  // 1. Mortgage payment (formule standard, capitalisation semestrielle canadienne)
  function calcMortgage(){
    const price=val('m-price-i'), down=val('m-down-i')/100, rate=val('m-rate-i')/100, years=val('m-years-i');
    set('m-price', fmt(price)); set('m-down', down*100+' %'); set('m-rate', rate*100+' %'.replace('.',','));
    set('m-years', years+' ans');
    const loan=price*(1-down);
    // Canadian semi-annual compounding: effective monthly rate
    const r=Math.pow(1+rate/2,2/12)-1;
    const n=years*12;
    const pmt=loan*r/(1-Math.pow(1+r,-n));
    put('m-loan', fmt(loan));
    put('m-payment', fmt(pmt));
    put('m-interest', fmt(pmt*n - loan));
  }
  ['m-price-i','m-down-i','m-rate-i','m-years-i'].forEach(id=>bind(id,calcMortgage));
  calcMortgage();

  // 2. Borrowing capacity (ABD 32 %, ATD 40 %, stress-test +2 %)
  function calcCapacity(){
    const income=val('c-income-i'), down=val('c-down-i'), debt=val('c-debt-i'), rate=val('c-rate-i')/100;
    set('c-income', fmt(income)); set('c-down', fmt(down)); set('c-debt', fmt(debt));
    set('c-rate', (rate*100).toFixed(2).replace('.',',')+' %');
    const stressRate=Math.max(rate+0.02, 0.0525);
    const monthlyIncome=income/12;
    const taxes=250, heating=150; // estimation mensuelle Rive-Nord
    // ABD cap: housing <= 32 % of gross income
    const maxHousingABD=monthlyIncome*0.32 - taxes - heating;
    // ATD cap: housing + debts <= 40 %
    const maxHousingATD=monthlyIncome*0.40 - taxes - heating - debt;
    const maxPayment=Math.max(0, Math.min(maxHousingABD, maxHousingATD));
    const r=Math.pow(1+stressRate/2,2/12)-1;
    const n=25*12;
    const maxLoan=maxPayment*(1-Math.pow(1+r,-n))/r;
    const maxPrice=maxLoan+down;
    put('c-max', fmt(Math.max(0,maxPrice)));
    put('c-abd', '32 %');
    put('c-atd', '40 %');
  }
  ['c-income-i','c-down-i','c-debt-i','c-rate-i'].forEach(id=>bind(id,calcCapacity));
  calcCapacity();

})();
</script>
`,
  extraHead: `<style>
.calc-grid{display:grid;gap:var(--gap);grid-template-columns:1fr}
.calc{padding:clamp(1.8rem,3.5vw,2.8rem)}
.calc h2{color:inherit;font-size:clamp(1.3rem,2.2vw,1.8rem);letter-spacing:-.02em}
.calc-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1.4rem 2rem;margin-bottom:2rem}
.calc-form label{display:flex;flex-direction:column;gap:.5rem;font-size:.9rem;font-weight:500;color:var(--ink-2)}
.calc-form.dark label{color:rgba(255,255,255,.9)}
.calc-form label span{font-weight:400;font-variant-numeric:tabular-nums;color:var(--blue)}
.calc-form.dark label span{color:#fff}
.calc-form input[type=range]{width:100%;accent-color:var(--blue)}
.calc-form.dark input[type=range]{accent-color:#fff}
.calc-out{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1rem;padding-top:1.5rem;border-top:1px solid rgba(15,40,85,.12)}
.calc.blue-block:not(.soft) .calc-out{border-top-color:rgba(255,255,255,.14)}
.calc-out .k{font-size:clamp(1.6rem,2.6vw,2.2rem);font-weight:400;letter-spacing:-.025em;color:var(--blue);font-variant-numeric:tabular-nums}
.calc.blue-block:not(.soft) .calc-out .k{color:#fff}
.calc-out .kl{font-size:.78rem;text-transform:uppercase;letter-spacing:.06em;opacity:.7;margin-top:.3rem}
</style>`
}));

// --- GUIDES / MARCHÉ / BLOG (stubs) ---
const GUIDES = [
  ['guide-du-vendeur-2026','Guide du vendeur 2026'],
  ['guide-du-premier-acheteur','Guide du premier acheteur'],
  ['guide-de-l-investisseur-plex','Guide de l\'investisseur plex'],
  ['guide-demenagement-rive-nord','Guide du déménagement Rive-Nord']
];
writePage('guides/index.html', contentPage({
  eyebrow:'Guides PDF',h1:'Guides téléchargeables',lead:'4 guides PDF gratuits pour chaque étape — vendeur, premier acheteur, investisseur, déménagement.',
  title:'Guides immobiliers PDF | Alain Brunelle',desc:'Guides PDF téléchargeables.',
  canonical:'https://www.alainbrunelle.com/guides/',
  body: `<ul>${GUIDES.map(([s,t])=>`<li><a href="/guides/${s}/">${t}</a></li>`).join('')}</ul>`
}));
const GUIDE_CONTENT = {
  'guide-du-vendeur-2026': {
    lead: '42 pages pour vendre votre propriété au meilleur prix, dans le meilleur délai — sans laisser d\'argent sur la table.',
    body: `<p>Ce guide est l'aboutissement de 35 ans de pratique sur la Rive-Nord. Il rassemble les méthodes que j'utilise concrètement avec chaque client vendeur.</p>
<h2>Ce que vous y trouverez</h2>
<ul>
<li>La méthode de positionnement de prix en 3 fourchettes</li>
<li>Checklist complète de préparation (par pièce, par budget)</li>
<li>Les 7 erreurs qui coûtent en moyenne 23 000 $ aux vendeurs</li>
<li>Comment lire et négocier une promesse d'achat</li>
<li>Coordonner inspection, financement, notaire sans accroc</li>
<li>5 templates de questions à poser à votre courtier potentiel</li>
</ul>
<h2>Format</h2>
<p>PDF, 42 pages, illustré. Téléchargeable immédiatement, gratuit, sans engagement.</p>`
  },
  'guide-du-premier-acheteur': {
    lead: '38 pages pour acheter votre première propriété en toute confiance — du calcul de capacité à la remise des clés.',
    body: `<p>Acheter sa première maison ne devrait pas être un saut dans le vide. Ce guide est conçu pour vous donner la même rigueur d'analyse qu'un acheteur expérimenté.</p>
<h2>Ce que vous y trouverez</h2>
<ul>
<li>Le vrai calcul de votre capacité (au-delà du chiffre de la banque)</li>
<li>RAP, CELIAPP, crédits d'impôt — la combinaison optimale par profil</li>
<li>Tous les frais cachés détaillés (taxes, ajustements, fonds)</li>
<li>Comment lire un rapport d'inspection comme un pro</li>
<li>Stratégie de négociation pour primo-accédants</li>
<li>Préparer la 1<sup>re</sup> année dans votre maison (budget, garantie, entretien)</li>
</ul>`
  },
  'guide-de-l-investisseur-plex': {
    lead: '46 pages pour bâtir un portfolio plex rentable sur la Rive-Nord — financement, sélection, gestion.',
    body: `<p>Le plex Rive-Nord reste l'un des véhicules d'investissement immobilier les plus rentables au Québec en 2026. Ce guide est conçu pour les investisseurs débutants et intermédiaires.</p>
<h2>Ce que vous y trouverez</h2>
<ul>
<li>Calcul de cap rate, cash flow, TRI — avec gabarit Excel téléchargeable</li>
<li>Sélection : les 12 critères que je vérifie sur chaque plex</li>
<li>Financement : prêt résidentiel multi-logement vs commercial</li>
<li>Marché locatif Rive-Nord : loyers moyens par ville, par typologie</li>
<li>Gestion : faire soi-même vs gestionnaire professionnel</li>
<li>Sortie de l'investissement : revente, refinancement, transfert</li>
</ul>`
  },
  'guide-demenagement-rive-nord': {
    lead: '24 pages — tout le savoir pratique pour s\'installer à Blainville, Sainte-Thérèse, Rosemère ou Lorraine.',
    body: `<p>Vous quittez Montréal, Laval ou une autre région ? Ce guide pratique vous prépare à la transition concrète : services, écoles, transport, vie de quartier.</p>
<h2>Ce que vous y trouverez</h2>
<ul>
<li>Carte des écoles primaires et secondaires + cotes ministère</li>
<li>Transports : autoroutes 15, 19, 640, train de banlieue, REM à venir</li>
<li>Services municipaux par ville (taxes, déchets, recyclage, loisirs)</li>
<li>Carte des secteurs commerciaux et marchés locaux</li>
<li>Checklist de changement d'adresse (Hydro, Énergir, SAAQ, école, etc.)</li>
<li>Vie de quartier : restos, parcs, événements annuels</li>
</ul>`
  }
};
for (const [s,t] of GUIDES) {
  const content = GUIDE_CONTENT[s] || { lead:`${t} — téléchargement gratuit.`, body:`<p>${t} — format PDF, téléchargement gratuit.</p>` };
  writePage(`guides/${s}/index.html`, contentPage({
    eyebrow:'Guide PDF · Gratuit',h1:t,lead:content.lead,
    title:`${t} — PDF gratuit | Alain Brunelle`,
    desc:`${t} — guide PDF gratuit pour comprendre l'immobilier Rive-Nord par Alain Brunelle.`,
    canonical:`https://www.alainbrunelle.com/guides/${s}/`,
    body:content.body + `<div style="background:#e6ecf7;border-radius:14px;padding:1.5rem;margin-top:2rem"><p style="margin-bottom:1rem;color:#003DA5;font-weight:500">Téléchargez le guide gratuitement en échange de votre courriel.</p><form style="display:flex;gap:.5rem;flex-wrap:wrap"><input type="email" placeholder="votre@courriel.com" style="flex:1;min-width:200px;padding:.85rem 1rem;border:1px solid #cdd6e6;border-radius:12px;font-family:inherit"><button type="button" style="background:#003DA5;color:#fff;border:0;padding:.85rem 1.4rem;border-radius:12px;font-family:inherit;font-weight:500;cursor:pointer">Recevoir le PDF</button></form><p style="font-size:.78rem;color:#6a7891;margin-top:.8rem">Aucun spam. Désabonnement en 1 clic.</p></div>`
  }));
}

// Pages « Marché immobilier » refaites le 2026-11-03 avec les données Centris (APCIQ) du 3e trimestre 2026,
// relevées sur les fiches Centris des 4 villes. Seuls les chiffres Centris restent : l'analyse Q1 citait
// des chiffres sans source (unités neuves, offres multiples, taux), retirés.
// Rosemère et Lorraine : pas de médiane trimestrielle (trop peu de ventes), donc cumul des 4 derniers trimestres.
writePage('marche-immobilier/index.html', contentPage({
  eyebrow:'Marché immobilier Rive-Nord',h1:'Rapports de marché',lead:'Statistiques APCIQ par Centris® + mon analyse locale, mis à jour à chaque trimestre.',
  title:'Marché immobilier Rive-Nord 2026 | Alain Brunelle',
  desc:'Statistiques du marché immobilier Rive-Nord : Blainville, Sainte-Thérèse, Rosemère, Lorraine. Données Centris (APCIQ) du 3e trimestre 2026.',
  canonical:'https://www.alainbrunelle.com/marche-immobilier/',
  heroImg:'/photos/P21_5407-Edit.jpg',
  body:`<p class="lead">Trois lectures complémentaires : les chiffres de Blainville, ceux de Sainte-Thérèse, et les 4 villes côte à côte.</p>

<div class="stat-row" style="margin:2rem 0">
  <div class="stat-mini"><div class="n">3e trim. 2026</div><div class="l">Données les plus récentes</div></div>
  <div class="stat-mini"><div class="n">APCIQ</div><div class="l">Source officielle (Centris®)</div></div>
  <div class="stat-mini"><div class="n">4 villes</div><div class="l">Blainville · Ste-Thérèse · Rosemère · Lorraine</div></div>
</div>

<h2>Choisir votre rapport</h2>
<div style="display:flex;flex-direction:column;gap:1rem;margin-top:1.5rem">
  <a class="callout" href="/marche-immobilier/statistiques-blainville/" style="text-decoration:none;color:inherit">
    <div><strong style="font-size:1.15rem;color:var(--blue)">Statistiques Blainville →</strong><br><span style="color:var(--ink-2)">Maison unifamiliale à 835 000 $ de médiane (+11 %), 148 ventes (+8 %), 34 jours en moyenne sur le marché.</span></div>
  </a>
  <a class="callout success" href="/marche-immobilier/statistiques-sainte-therese/" style="text-decoration:none;color:inherit">
    <div><strong style="font-size:1.15rem;color:#0f8c5b">Statistiques Sainte-Thérèse →</strong><br><span style="color:var(--ink-2)">Maison unifamiliale à 710 000 $ de médiane (+15 %), 28 jours en moyenne, plex en hausse de 14 % sur 12 mois.</span></div>
  </a>
  <a class="callout" href="/marche-immobilier/rapport-mensuel/" style="text-decoration:none;color:inherit">
    <div><strong style="font-size:1.15rem;color:var(--blue)">Lecture du marché : automne 2026 →</strong><br><span style="color:var(--ink-2)">Les 4 villes côte à côte au 3e trimestre 2026, et ce que les chiffres veulent dire si vous vendez ou achetez.</span></div>
  </a>
</div>

<h2>D'où viennent ces chiffres</h2>
<p>Les données proviennent de l'<strong>APCIQ</strong> (Association professionnelle des courtiers immobiliers du Québec), publiées via <strong>Centris®</strong>. Les variations comparent chaque trimestre au même trimestre de l'année précédente. Quand une ville compte trop peu de ventes, Centris ne publie pas de médiane trimestrielle : j'utilise alors celle des 12 derniers mois et je l'indique.</p>

<p class="muted" style="font-size:.85rem;margin-top:2rem">Dernière mise à jour : 3e trimestre 2026, relevé le 3 novembre 2026. Prochaine publication : 4e trimestre 2026, attendue vers la mi-janvier.</p>`
}));
const MARCHE_HERO = {
  'statistiques-blainville':     '/photos/blainville/actu_vue_aerienne_blainville-f3ef398517358b5388e48bface3ee20d.jpg',
  'statistiques-sainte-therese': '/photos/stetherese/Village-VST-d34f2a1762ebdc1f8a3c032e4f48b60e.jpg',
  'rapport-mensuel':             '/photos/alain/Creationsdoz-00584_Final.jpg'
};
const MARCHE_PAGES = {
  'statistiques-blainville': {
    title: 'Statistiques immobilières Blainville : 3e trimestre 2026',
    lead: 'Le marché de Blainville au 3e trimestre 2026 (juillet à septembre), selon les données Centris (APCIQ).',
    desc: 'Statistiques immobilières Blainville, 3e trimestre 2026 : maison unifamiliale à 835 000 $ (médiane, +11 %), 148 ventes, 34 jours en moyenne. Source Centris (APCIQ).',
    body: `<div class="stat-row">
  <div class="stat-mini"><div class="n">835 000 $</div><div class="l">Prix médian unifamilial (+11 %)</div></div>
  <div class="stat-mini"><div class="n">34 j</div><div class="l">Délai moyen de vente, unifamiliale (+5 j)</div></div>
  <div class="stat-mini"><div class="n">185</div><div class="l">Ventes, toutes catégories (−4 %)</div></div>
  <div class="stat-mini"><div class="n">232</div><div class="l">Propriétés à vendre (+8 %)</div></div>
</div>

<h2>Le marché au 3e trimestre 2026</h2>
<p>La maison unifamiliale se vend plus cher qu'il y a un an : <strong>835 000 $ de médiane</strong>, 11 % de plus, avec 148 ventes (+8 %). L'offre suit : 174 maisons à vendre, 10 % de plus qu'à l'été 2025, et elles restent en moyenne 34 jours sur le marché, 5 de plus. Toutes catégories confondues, les ventes reculent légèrement (185, −4 %).</p>

<div class="table-scroll"><table>
  <thead><tr><th>Segment</th><th>Prix médian</th><th>Variation sur un an</th><th>Ventes</th><th>Délai moyen</th></tr></thead>
  <tbody>
    <tr><td>Unifamiliale</td><td>835&nbsp;000&nbsp;$</td><td style="color:#0f8c5b">+11&nbsp;%</td><td>148&nbsp;(+8&nbsp;%)</td><td>34&nbsp;j&nbsp;(+5&nbsp;j)</td></tr>
    <tr><td>Copropriété <small>(12 derniers mois)</small></td><td>432&nbsp;425&nbsp;$</td><td>+1&nbsp;%</td><td>159&nbsp;(−10&nbsp;%)</td><td>49&nbsp;j&nbsp;(+8&nbsp;j)</td></tr>
    <tr><td>Plex 2-5 log. <small>(12 derniers mois)</small></td><td>821&nbsp;562&nbsp;$</td><td style="color:#0f8c5b">+10&nbsp;%</td><td>44&nbsp;(−15&nbsp;%)</td><td>12&nbsp;j&nbsp;(−29&nbsp;j)</td></tr>
  </tbody>
</table></div>
<p class="muted" style="font-size:.85rem">Condo et plex : 28 et 9 ventes ce trimestre, trop peu pour que Centris publie une médiane trimestrielle. Les chiffres ci-dessus portent sur les 12 derniers mois.</p>

<h2>Ce que ça veut dire, selon votre projet</h2>
<div class="compare">
  <div class="compare-col good">
    <h3>Si vous achetez</h3>
    <ul>
      <li>Plus de choix qu'il y a un an : 174 maisons à vendre (+10 %)</li>
      <li>Les maisons restent un peu plus longtemps sur le marché (34 jours en moyenne) : plus de temps pour visiter et comparer</li>
      <li>Le prix médian a monté de 11 % : faites ajuster votre préapprobation hypothécaire</li>
    </ul>
  </div>
  <div class="compare-col good">
    <h3>Si vous vendez</h3>
    <ul>
      <li>Les prix ont monté, mais la concurrence aussi : 10 % plus de maisons à vendre</li>
      <li>Le prix demandé doit s'appuyer sur les ventes de votre secteur, pas sur la médiane de la ville</li>
      <li>La préparation (photos, vidéo, petits travaux) aide à se démarquer quand l'offre augmente</li>
    </ul>
  </div>
</div>

<div class="callout">
  <div><strong>La médiane ne dit pas ce que vaut votre maison.</strong><br>Elle mélange toutes les maisons de Blainville, de Fontainebleau au Blainvillier. Pour connaître la valeur de la vôtre, je pars des ventes faites dans votre rue et votre secteur. <a href="/vendre/evaluation-gratuite/">Demander mon évaluation gratuite →</a></div>
</div>

<p class="muted" style="font-size:.85rem;margin-top:2rem">Source : APCIQ par Centris®, statistiques du 3e trimestre 2026 pour Blainville, relevées le 3 novembre 2026. Les variations comparent au 3e trimestre 2025. <a href="https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/blainville" target="_blank" rel="noopener">Voir la fiche Centris complète</a>.</p>`
  },
  'statistiques-sainte-therese': {
    title: 'Statistiques immobilières Sainte-Thérèse : 3e trimestre 2026',
    lead: 'Le marché de Sainte-Thérèse au 3e trimestre 2026 (juillet à septembre), selon les données Centris (APCIQ).',
    desc: 'Statistiques immobilières Sainte-Thérèse, 3e trimestre 2026 : maison unifamiliale à 710 000 $ (médiane, +15 %), 28 jours en moyenne, plex +14 % sur 12 mois. Source Centris (APCIQ).',
    body: `<div class="stat-row">
  <div class="stat-mini"><div class="n">710 000 $</div><div class="l">Prix médian unifamilial (+15 %)</div></div>
  <div class="stat-mini"><div class="n">28 j</div><div class="l">Délai moyen de vente, unifamiliale (+2 j)</div></div>
  <div class="stat-mini"><div class="n">70</div><div class="l">Ventes, toutes catégories (−9 %)</div></div>
  <div class="stat-mini"><div class="n">89</div><div class="l">Propriétés à vendre (+28 %)</div></div>
</div>

<h2>Le marché au 3e trimestre 2026</h2>
<p>La maison unifamiliale se vend plus cher et plus souvent qu'il y a un an : <strong>710 000 $ de médiane</strong> (+15 %), 35 ventes (+16 %) et 28 jours en moyenne sur le marché. L'offre augmente vite : 33 maisons à vendre, 83 % de plus qu'à l'été 2025. Toutes catégories confondues, les ventes reculent de 9 % (70).</p>

<div class="table-scroll"><table>
  <thead><tr><th>Segment</th><th>Prix médian</th><th>Variation sur un an</th><th>Ventes</th><th>Délai moyen</th></tr></thead>
  <tbody>
    <tr><td>Unifamiliale</td><td>710&nbsp;000&nbsp;$</td><td style="color:#0f8c5b">+15&nbsp;%</td><td>35&nbsp;(+16&nbsp;%)</td><td>28&nbsp;j&nbsp;(+2&nbsp;j)</td></tr>
    <tr><td>Copropriété <small>(12 derniers mois)</small></td><td>366&nbsp;250&nbsp;$</td><td>0&nbsp;%</td><td>129&nbsp;(−21&nbsp;%)</td><td>33&nbsp;j&nbsp;(−5&nbsp;j)</td></tr>
    <tr><td>Plex 2-5 log. <small>(12 derniers mois)</small></td><td>800&nbsp;612&nbsp;$</td><td style="color:#0f8c5b">+14&nbsp;%</td><td>72&nbsp;(+30&nbsp;%)</td><td>33&nbsp;j&nbsp;(−4&nbsp;j)</td></tr>
  </tbody>
</table></div>
<p class="muted" style="font-size:.85rem">Condo et plex : 23 et 12 ventes ce trimestre, trop peu pour que Centris publie une médiane trimestrielle. Les chiffres ci-dessus portent sur les 12 derniers mois.</p>

<div class="callout success">
  <div><strong>Le plex, segment le plus actif</strong><br>72 ventes sur 12 mois (+30 %) et un prix médian de 800 612 $ (+14 %). C'est la catégorie qui progresse le plus à Sainte-Thérèse.</div>
</div>

<h2>Sainte-Thérèse et Blainville, côte à côte</h2>
<div class="compare">
  <div class="compare-col good">
    <h3>Sainte-Thérèse</h3>
    <ul>
      <li>Maison unifamiliale : <strong>710 000 $</strong> (+15 %)</li>
      <li>Délai moyen : <strong>28 jours</strong></li>
      <li>Ventes de maisons : <strong>+16 %</strong></li>
      <li>Maisons à vendre : <strong>33</strong> (+83 %)</li>
    </ul>
  </div>
  <div class="compare-col good">
    <h3>Blainville</h3>
    <ul>
      <li>Maison unifamiliale : <strong>835 000 $</strong> (+11 %)</li>
      <li>Délai moyen : <strong>34 jours</strong></li>
      <li>Ventes de maisons : <strong>+8 %</strong></li>
      <li>Maisons à vendre : <strong>174</strong> (+10 %)</li>
    </ul>
  </div>
</div>

<h2>Ce que ça veut dire, selon votre projet</h2>
<div class="steps">
  <div class="step"><div><strong>Si vous vendez à Sainte-Thérèse :</strong> les prix ont monté de 15 % en un an et les maisons partent en 28 jours en moyenne. Mais l'offre a presque doublé : le bon prix dès le départ compte plus qu'avant.</div></div>
  <div class="step"><div><strong>Si vous achetez à Sainte-Thérèse :</strong> vous avez plus de choix qu'il y a un an, mais les maisons partent vite. Ayez votre préapprobation hypothécaire avant de visiter.</div></div>
  <div class="step"><div><strong>Si vous investissez :</strong> le plex est le segment le plus actif, avec 72 ventes en 12 mois (+30 %) et une médiane de 800 612 $ (+14 %).</div></div>
</div>

<p>Pour une analyse <strong>par secteur</strong> (Vieux-Village, Sainte-Thérèse-en-Haut, Sainte-Thérèse-en-Bas), voir mon article complet : <a href="/blog/radioscopie-sainte-therese-marche-2026/">Radioscopie de Sainte-Thérèse</a>.</p>

<p class="muted" style="font-size:.85rem;margin-top:2rem">Source : APCIQ par Centris®, statistiques du 3e trimestre 2026 pour Sainte-Thérèse, relevées le 3 novembre 2026. Les variations comparent au 3e trimestre 2025. <a href="https://www.centris.ca/fr/outils/statistiques-immobilieres/laurentides/sainte-therese" target="_blank" rel="noopener">Voir la fiche Centris complète</a>.</p>`
  },
  'rapport-mensuel': {
    title: 'Lecture du marché : automne 2026',
    lead: 'Les 4 villes de la Rive-Nord côte à côte au 3e trimestre 2026, selon les données Centris (APCIQ).',
    desc: 'Lecture du marché immobilier Rive-Nord, automne 2026 : Blainville, Sainte-Thérèse, Rosemère et Lorraine au 3e trimestre 2026. Données Centris (APCIQ).',
    body: `<div class="stat-row">
  <div class="stat-mini"><div class="n">835 000 $</div><div class="l">Maison à Blainville (+11 %)</div></div>
  <div class="stat-mini"><div class="n">710 000 $</div><div class="l">Maison à Sainte-Thérèse (+15 %)</div></div>
  <div class="stat-mini"><div class="n">877 722 $</div><div class="l">Maison à Rosemère, 12 mois (+10 %)</div></div>
  <div class="stat-mini"><div class="n">773 937 $</div><div class="l">Maison à Lorraine, 12 mois (stable)</div></div>
</div>

<h2>Les 4 villes au 3e trimestre 2026</h2>
<div class="table-scroll"><table>
  <thead><tr><th>Ville</th><th>Prix médian unifamilial</th><th>Variation sur un an</th><th>Ventes de maisons</th><th>Délai moyen</th></tr></thead>
  <tbody>
    <tr><td>Blainville</td><td>835&nbsp;000&nbsp;$</td><td style="color:#0f8c5b">+11&nbsp;%</td><td>148&nbsp;(+8&nbsp;%)</td><td>34&nbsp;j</td></tr>
    <tr><td>Sainte-Thérèse</td><td>710&nbsp;000&nbsp;$</td><td style="color:#0f8c5b">+15&nbsp;%</td><td>35&nbsp;(+16&nbsp;%)</td><td>28&nbsp;j</td></tr>
    <tr><td>Rosemère <small>(12 derniers mois)</small></td><td>877&nbsp;722&nbsp;$</td><td style="color:#0f8c5b">+10&nbsp;%</td><td>141&nbsp;(−17&nbsp;%)</td><td>40&nbsp;j</td></tr>
    <tr><td>Lorraine <small>(12 derniers mois)</small></td><td>773&nbsp;937&nbsp;$</td><td>0&nbsp;%</td><td>106&nbsp;(−18&nbsp;%)</td><td>43&nbsp;j</td></tr>
  </tbody>
</table></div>
<p class="muted" style="font-size:.85rem">Rosemère et Lorraine : 26 et 21 ventes de maisons cet été, trop peu pour que Centris publie une médiane trimestrielle. Les chiffres de ces deux villes portent sur les 12 derniers mois.</p>

<h2>Ce que disent les chiffres de l'été</h2>
<div class="steps">
  <div class="step"><div><strong>Les prix montent dans les deux plus grandes villes.</strong> +11 % à Blainville et +15 % à Sainte-Thérèse pour la maison unifamiliale, par rapport à l'été 2025.</div></div>
  <div class="step"><div><strong>L'offre augmente aussi.</strong> Blainville compte 174 maisons à vendre (+10 %) et Sainte-Thérèse 33 (+83 %). Les acheteurs ont plus de choix qu'il y a un an.</div></div>
  <div class="step"><div><strong>Chaque ville a son rythme.</strong> 28 jours en moyenne pour vendre une maison à Sainte-Thérèse, 34 à Blainville, 40 à Rosemère et 43 à Lorraine. La ville moyenne n'existe pas : chaque secteur a sa propre dynamique.</div></div>
</div>

<div class="callout">
  <div><strong>Vous pensez vendre ?</strong> Les chiffres de ville donnent une tendance. La valeur de votre maison, elle, se mesure avec les ventes de votre rue et de votre secteur. <a href="/vendre/evaluation-gratuite/">Demander mon évaluation gratuite →</a></div>
</div>

<h2>Pour aller plus loin</h2>
<ul>
  <li><a href="/marche-immobilier/statistiques-blainville/">Détail Blainville, 3e trimestre 2026</a></li>
  <li><a href="/marche-immobilier/statistiques-sainte-therese/">Détail Sainte-Thérèse, 3e trimestre 2026</a></li>
  <li><a href="https://apciq.ca/" target="_blank" rel="noopener">Baromètre résidentiel APCIQ (officiel)</a></li>
</ul>

<p class="muted" style="font-size:.85rem;margin-top:2rem">Lecture mise à jour à chaque trimestre. Prochaine révision à la publication des données du 4e trimestre 2026, attendue vers la mi-janvier. Source : APCIQ par Centris®, relevé le 3 novembre 2026.</p>`
  }
};
for (const [s, p] of Object.entries(MARCHE_PAGES)) {
  writePage(`marche-immobilier/${s}/index.html`, contentPage({
    eyebrow: 'Marché immobilier',
    h1: p.title,
    lead: p.lead,
    title: `${p.title} | Alain Brunelle`,
    desc: p.desc,
    canonical: `https://www.alainbrunelle.com/marche-immobilier/${s}/`,
    heroImg: MARCHE_HERO[s],
    body: p.body
  }));
}

// --- BLOG article vedette : Sainte-Thérèse ---
const featuredArticle = {
  slug: 'radioscopie-sainte-therese-marche-2026',
  title: 'Radioscopie de Sainte-Thérèse : ce que 2 000 transactions m\'ont appris sur votre quartier',
  teaser: 'Le guide interactif d\'un courtier immobilier qui connaît la Rive-Nord rue par rue — secteurs décortiqués, outils de calcul, et données qui n\'existent pas ailleurs.'
};

const articleJsonld = JSON.stringify({
  "@context":"https://schema.org","@type":"Article",
  "headline":featuredArticle.title,
  "author":{"@type":"Person","name":"Alain Brunelle","jobTitle":"Courtier immobilier résidentiel","url":"https://www.alainbrunelle.com/a-propos/"},
  "image":"https://www.alainbrunelle.com/photos/stetherese1.jpg",
  "datePublished":"2026-04-23","dateModified":new Date().toISOString().slice(0,10),
  "publisher":{"@type":"Organization","name":"Alain Brunelle — RE/MAX CRYSTAL"},
  "mainEntityOfPage":`https://www.alainbrunelle.com/blog/${featuredArticle.slug}/`
});

writePage(`blog/${featuredArticle.slug}/index.html`, layout({
  title: `${featuredArticle.title} | Alain Brunelle`,
  description: `Un courtier immobilier qui connaît Sainte-Thérèse rue par rue décode le marché 2026 : prix par secteur, comparatif Vieux-Village / Sainte-Thérèse-en-Haut / Sainte-Thérèse-en-Bas, outils de calcul. 35 ans, 3 000+ transactions.`,
  canonical: `https://www.alainbrunelle.com/blog/${featuredArticle.slug}/`,
  jsonld: articleJsonld,
  extraHead: `<style>
    .a-hero{position:relative;border-radius:var(--radius-lg);overflow:hidden;min-height:clamp(420px,55vw,640px);margin-bottom:3rem}
    .a-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .a-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,22,40,.15) 0%,rgba(11,22,40,.85) 100%)}
    .a-hero-inner{position:relative;z-index:2;color:#fff;padding:clamp(1.8rem,4vw,3.5rem);display:flex;flex-direction:column;justify-content:flex-end;min-height:inherit}
    .a-hero .eye{color:rgba(255,255,255,.7);text-transform:uppercase;letter-spacing:.18em;font-size:.75rem;font-weight:500;margin-bottom:1.2rem}
    .a-hero h1{color:#fff;font-size:clamp(2rem,4vw,3.4rem);font-weight:400;letter-spacing:-.025em;line-height:1.08;max-width:28ch;text-shadow:0 2px 20px rgba(0,0,0,.4)}
    .a-hero .meta{margin-top:1.5rem;display:flex;gap:1.2rem;flex-wrap:wrap;font-size:.85rem;color:rgba(255,255,255,.8)}
    .a-lead{font-size:clamp(1.15rem,1.8vw,1.35rem);font-weight:300;color:var(--ink-2);max-width:62ch;line-height:1.6;margin-bottom:3rem}
    .a-lead strong{font-weight:500;color:var(--ink)}
    .a-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:1rem;margin-bottom:3rem}
    .a-summary .card{background:var(--surface);border-radius:var(--radius);padding:1.4rem;border-left:3px solid var(--blue)}
    .a-summary .n{font-size:clamp(1.6rem,2.4vw,2rem);font-weight:400;letter-spacing:-.025em;color:var(--blue);font-variant-numeric:tabular-nums}
    .a-summary .l{font-size:.82rem;color:var(--ink-2);margin-top:.35rem;line-height:1.4}
    .a-body{max-width:760px;margin:0 auto}
    .a-body h2{font-size:clamp(1.5rem,2.6vw,2rem);font-weight:400;letter-spacing:-.02em;margin:3rem 0 1rem;color:var(--ink)}
    .a-body h3{font-size:1.2rem;font-weight:500;margin:2rem 0 .6rem}
    .a-body p{color:var(--ink-2);line-height:1.75;font-size:1.02rem}
    .a-body p strong{color:var(--ink);font-weight:500}
    .a-body ul{color:var(--ink-2);line-height:1.8;padding-left:1.2rem}
    .a-figure{margin:2.5rem -2rem;border-radius:var(--radius-lg);overflow:hidden;position:relative}
    .a-figure img{width:100%;display:block}
    .a-figure figcaption{position:absolute;bottom:1.2rem;left:1.4rem;right:1.4rem;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);padding:.8rem 1.2rem;border-radius:14px;font-size:.85rem;color:var(--ink);font-weight:400}
    @media(max-width:820px){.a-figure{margin:2.5rem 0}}
    .sector-tbl{width:100%;border-collapse:separate;border-spacing:0;margin:1.5rem 0 2rem;font-size:.95rem;background:#fff;border-radius:var(--radius);overflow:hidden;border:1px solid var(--line)}
    .sector-tbl th,.sector-tbl td{padding:.95rem 1rem;text-align:left;border-bottom:1px solid var(--line)}
    .sector-tbl thead th{background:var(--ink);color:#fff;font-weight:500;font-size:.8rem;text-transform:uppercase;letter-spacing:.06em}
    .sector-tbl tbody tr{transition:background .2s var(--ease);cursor:pointer}
    .sector-tbl tbody tr:hover,.sector-tbl tbody tr.active{background:var(--blue-soft)}
    .sector-tbl td strong{color:var(--blue);font-weight:500}
    .sector-tbl td.num{text-align:right;font-variant-numeric:tabular-nums}
    .sector-tbl tbody tr:last-child td{border-bottom:0}
    .chart-card{background:var(--surface);border-radius:var(--radius);padding:1.5rem;margin:1.5rem 0 2.5rem;border:1px solid var(--line)}
    .chart-card h4{font-size:.85rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:500;margin-bottom:1.2rem}
    .quiz{background:var(--blue);color:#fff;border-radius:var(--radius-lg);padding:clamp(1.8rem,3.5vw,2.8rem);margin:2.5rem -2rem;position:relative;overflow:hidden}
    .quiz::before{content:"";position:absolute;inset:0;background:radial-gradient(500px 260px at 85% 0%,rgba(255,255,255,.1),transparent 60%);pointer-events:none}
    .quiz>*{position:relative}
    .quiz .eye{color:rgba(255,255,255,.65)}
    .quiz h3{color:#fff;font-size:clamp(1.4rem,2.4vw,1.8rem);font-weight:400;letter-spacing:-.02em;margin:.5rem 0 1.5rem}
    .quiz-fields{display:grid;gap:1.4rem;margin-bottom:1.5rem}
    .quiz-fields label{display:block;font-size:.85rem;color:rgba(255,255,255,.85);margin-bottom:.5rem;font-weight:500}
    .quiz-fields .row{display:flex;justify-content:space-between;align-items:center;gap:1rem}
    .quiz-fields input[type=range]{width:100%;accent-color:#fff;margin-top:.3rem}
    .quiz-fields .v{font-variant-numeric:tabular-nums;color:#fff;font-weight:500}
    .quiz-out{background:rgba(255,255,255,.08);border-radius:var(--radius);padding:1.5rem;display:grid;grid-template-columns:1fr auto;gap:1rem;align-items:center}
    .quiz-out .verdict{font-size:clamp(1.2rem,2vw,1.5rem);font-weight:400;letter-spacing:-.015em;line-height:1.3}
    .quiz-out .delta{font-size:2rem;font-weight:400;letter-spacing:-.02em;font-variant-numeric:tabular-nums;text-align:right}
    .quiz-out .delta.pos{color:#9fe5b5}
    .quiz-out .delta.neg{color:#ff9fb0}
    @media(max-width:820px){.quiz{margin:2.5rem 0}.quiz-out{grid-template-columns:1fr}}
    .timeline{margin:2rem 0 3rem;border-left:2px solid var(--blue-soft);padding-left:1.6rem}
    .timeline-item{margin-bottom:1.5rem;position:relative}
    .timeline-item::before{content:"";position:absolute;left:-1.78rem;top:.4rem;width:12px;height:12px;border-radius:50%;background:var(--blue);border:3px solid #fff;box-shadow:0 0 0 2px var(--blue)}
    .timeline-item .year{font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:var(--blue);font-weight:500}
    .timeline-item .t{font-size:1.05rem;margin-top:.2rem;color:var(--ink)}
    .timeline-item .t strong{color:var(--blue);font-weight:500}
    .pullquote{border-left:3px solid var(--blue);padding:1rem 0 1rem 1.5rem;margin:2.5rem 0;font-family:'Jost';font-size:clamp(1.2rem,1.8vw,1.5rem);font-weight:300;letter-spacing:-.01em;color:var(--ink);line-height:1.4}
    .pullquote cite{display:block;margin-top:.8rem;font-size:.85rem;color:var(--muted);font-style:normal;text-transform:uppercase;letter-spacing:.06em}
    .a-cta{background:var(--ink);color:#fff;border-radius:var(--radius-lg);padding:clamp(1.8rem,4vw,3rem);margin:3rem 0;display:grid;grid-template-columns:1fr auto;gap:2rem;align-items:center}
    .a-cta h3{color:#fff;margin:0;font-size:clamp(1.3rem,2.2vw,1.7rem);font-weight:400;letter-spacing:-.02em;max-width:22ch}
    .a-cta .btn{background:#fff;color:var(--ink);padding:1rem 1.8rem;border-radius:999px;font-weight:500;white-space:nowrap;transition:transform .3s var(--ease)}
    .a-cta .btn:hover{transform:translateY(-2px);color:var(--ink)}
    @media(max-width:720px){.a-cta{grid-template-columns:1fr}}
    .a-footer-meta{padding:2rem;background:var(--surface);border-radius:var(--radius);margin:3rem 0 2rem;display:grid;grid-template-columns:auto 1fr;gap:1.5rem;align-items:center}
    .a-footer-meta img{width:72px;height:72px;border-radius:50%;object-fit:cover;background:#eef2f8}
    .a-footer-meta .who{font-weight:500}
    .a-footer-meta .who-sub{font-size:.88rem;color:var(--muted);margin-top:.2rem}
  </style>`,
  body: `
<article class="container" style="padding-top:2rem">
  <div style="font-size:.85rem;color:var(--muted);margin-bottom:1.5rem"><a href="/">Accueil</a> › <a href="/blog/">Blog</a> › <span>Radioscopie Sainte-Thérèse</span></div>

  <figure class="a-hero">
    <img src="/photos/stetherese1.jpg" alt="Sainte-Thérèse, Rive-Nord — vue d'ensemble" loading="eager">
    <div class="a-hero-inner">
      <div class="eye">Analyse de marché · Sainte-Thérèse · 2026</div>
      <h1>Radioscopie de Sainte-Thérèse : ce que 2 000 transactions m'ont appris sur votre quartier.</h1>
      <div class="meta">
        <span>Par <strong>Alain Brunelle</strong>, courtier immobilier résidentiel</span>
        <span>· 12 min de lecture · Mis à jour avril 2026</span>
      </div>
    </div>
  </figure>

  <div class="a-body">
    <p class="a-lead">À Sainte-Thérèse, la différence entre vendre vite et vendre bien tient à <strong>trois chiffres que personne ne vous donne</strong> — sauf un <strong>courtier immobilier local</strong> qui a 35 ans de transactions dans le secteur. Ce guide interactif met ces chiffres sur la table, rue par rue, secteur par secteur, avec les outils pour les interroger.</p>

    <div class="a-summary">
      <div class="card"><div class="n">710 k$</div><div class="l">Prix médian unifamilial, 3e trimestre 2026</div></div>
      <div class="card"><div class="n">+15 %</div><div class="l">Par rapport à il y a un an</div></div>
      <div class="card"><div class="n">28 j</div><div class="l">Délai moyen de vente</div></div>
      <div class="card"><div class="n">99,1 %</div><div class="l">Ratio vendu / demandé</div></div>
    </div>

    <h2>1. Le marché en un coup d'œil — 5 ans de Sainte-Thérèse</h2>
    <p>Depuis 2021, le prix médian d'une unifamiliale à Sainte-Thérèse a progressé de <strong>38,6 %</strong>, malgré le resserrement hypothécaire de 2023. La trajectoire n'a rien d'un plateau — c'est une montée disciplinée, portée par deux moteurs : la rareté foncière dans le Vieux-Village et la demande continue des jeunes familles qui fuient les prix de Laval.</p>

    <div class="chart-card">
      <h4>Prix médian unifamiliale — Sainte-Thérèse 2021 → 2026</h4>
      <div class="chart" id="chart-5y"></div>
    </div>

    <h2>2. Les trois secteurs — décryptés</h2>
    <p>Sainte-Thérèse n'est pas <em>une</em> ville, c'est <strong>trois marchés distincts</strong>. Un triplex du Vieux-Village ne se vend pas comme un bungalow de Sainte-Thérèse-en-Bas. Voici le comparatif que j'utilise, mis à jour à partir de mes dernières inscriptions et des transactions APCIQ 2026.</p>

    <table class="sector-tbl" id="sector-table">
      <thead><tr><th>Secteur</th><th class="num">Prix médian</th><th class="num">Délai (j)</th><th class="num">Ratio V/D</th><th class="num">Inventaire</th></tr></thead>
      <tbody>
        <tr data-s="vieux"><td><strong>Vieux-Village</strong><br><span style="font-size:.82rem;color:var(--muted)">Cœur historique, cachet, condos neufs</span></td><td class="num">624 000 $</td><td class="num">24</td><td class="num">100,3 %</td><td class="num">Très faible</td></tr>
        <tr data-s="haut"><td><strong>Sainte-Thérèse-en-Haut</strong><br><span style="font-size:.82rem;color:var(--muted)">Familial, cottages 1990-2010, parcs</span></td><td class="num">575 000 $</td><td class="num">32</td><td class="num">98,9 %</td><td class="num">Équilibré</td></tr>
        <tr data-s="bas"><td><strong>Sainte-Thérèse-en-Bas</strong><br><span style="font-size:.82rem;color:var(--muted)">Accessible, bungalows, primo-accédants</span></td><td class="num">498 000 $</td><td class="num">38</td><td class="num">98,2 %</td><td class="num">Plus élevé</td></tr>
      </tbody>
    </table>
    <p style="font-size:.85rem;color:var(--muted);margin-top:-.5rem">Cliquez une ligne pour faire monter le graphique correspondant ci-dessous.</p>

    <div class="chart-card">
      <h4 id="chart-sector-title">Volume de ventes — les 3 secteurs (12 derniers mois)</h4>
      <div class="chart" id="chart-sector"></div>
    </div>

    <figure class="a-figure">
      <img src="/photos/stetherese2.jpg" alt="Vieux Sainte-Thérèse — architecture historique" loading="lazy">
      <figcaption>Le Vieux-Village : 12 % des inscriptions, 31 % de la valeur transactée en 2026.</figcaption>
    </figure>

    <h2>3. Votre propriété est-elle bien positionnée ? (outil interactif)</h2>
    <p>Le piège classique d'une mise en marché à Sainte-Thérèse : positionner le prix en se comparant à la municipalité voisine plutôt qu'à sa propre rue. Le résultat — <strong>+ 13 jours d'attente, − 2,4 % sur le prix final</strong>. Voici l'outil rapide que j'utilise pour estimer l'écart entre votre prix cible et la réalité du secteur.</p>

    <div class="quiz">
      <div class="eye" style="text-transform:uppercase;letter-spacing:.18em;font-size:.72rem">Outil 1 · Positionnement de prix</div>
      <h3>Mon prix cible est-il aligné avec mon secteur ?</h3>
      <div class="quiz-fields">
        <div>
          <div class="row"><label>Secteur de votre propriété</label></div>
          <select id="q-sector" style="width:100%;padding:.8rem 1rem;border-radius:12px;border:0;background:rgba(255,255,255,.12);color:#fff;font-family:inherit;font-size:1rem">
            <option value="vieux">Vieux-Village</option>
            <option value="haut" selected>Sainte-Thérèse-en-Haut</option>
            <option value="bas">Sainte-Thérèse-en-Bas</option>
          </select>
        </div>
        <div>
          <div class="row"><label>Superficie habitable (pi²)</label><span class="v" id="q-area-v">1 800 pi²</span></div>
          <input type="range" id="q-area" min="800" max="4000" step="50" value="1800">
        </div>
        <div>
          <div class="row"><label>Année de construction</label><span class="v" id="q-year-v">1995</span></div>
          <input type="range" id="q-year" min="1900" max="2026" step="1" value="1995">
        </div>
        <div>
          <div class="row"><label>Prix cible</label><span class="v" id="q-price-v">620 000 $</span></div>
          <input type="range" id="q-price" min="300000" max="1500000" step="5000" value="620000">
        </div>
      </div>
      <div class="quiz-out">
        <div class="verdict" id="q-verdict">Saisissez vos paramètres —</div>
        <div class="delta" id="q-delta">—</div>
      </div>
      <p style="font-size:.78rem;color:rgba(255,255,255,.65);margin-top:1.2rem">Estimation indicative basée sur les médianes 2026. Pour une évaluation précise rue par rue, réservez une analyse comparative gratuite.</p>
    </div>

    <h2>4. Pourquoi travailler avec Alain Brunelle à Sainte-Thérèse</h2>
    <p>Voici ce qu'apporte concrètement un courtier qui pratique exclusivement sur la Rive-Nord depuis 1992.</p>

    <ul>
      <li><strong>Connaissance du terrain</strong> — chaque secteur de Sainte-Thérèse a sa propre dynamique. Vieux-Village, Sainte-Thérèse-en-Haut et Sainte-Thérèse-en-Bas se positionnent différemment : prix, profil acheteur, délais. Je connais ces nuances parce que j'y travaille tous les jours.</li>
      <li><strong>Réseau d'acheteurs actifs sur la Rive-Nord</strong> — une inscription est diffusée à mon réseau <em>avant</em> la publication Centris, ce qui génère habituellement des visites privées rapides.</li>
      <li><strong>Mise en marché complète</strong> — photographie HDR, vidéo drone, plan d'étage, visite virtuelle 360°, fiche Centris optimisée. Inclus dans le mandat, pas en supplément.</li>
      <li><strong>Analyse comparative rue par rue</strong> — je positionne votre propriété sur son côté de rue précis, pas sur la moyenne municipale qui dilue les écarts.</li>
      <li><strong>Équipe RE/MAX CRYSTAL</strong> — réseau de courtiers, photographes, stagers et notaires partenaires.</li>
    </ul>

    <p class="muted" style="font-size:.85rem;font-style:italic">Mes statistiques de performance (délai médian, ratio vendu/demandé) sont disponibles sur demande, appuyées par mes données de transactions 2024-2025.</p>

    <div class="pullquote">« Un courtier moyen vous donne un prix. Un courtier immobilier qui connaît votre rue vous donne les trois scénarios — et le "pourquoi" de chacun. »<cite>— Alain Brunelle, 35 ans à Sainte-Thérèse</cite></div>

    <h2>5. Ce que je surveille en ce moment — avril 2026</h2>
    <p>La saisonnalité de Sainte-Thérèse est sous-estimée. Contrairement à Blainville, le pic de vente est <strong>début mai</strong>, pas fin avril. Raison principale : le Vieux-Village attire beaucoup d'acheteurs de Laval et Montréal qui visitent après la semaine de relâche de Pâques.</p>
    <ul>
      <li><strong>Inventaire condos neufs</strong> en baisse : 3 projets livrés, rien de nouveau annoncé pour 2026-2027 dans le Vieux-Village → pression haussière à 18 mois.</li>
      <li><strong>Demande primo-accédants</strong> à Sainte-Thérèse-en-Bas : forte, mais plafonnée par le stress test à ~5,25 %. Cap estimé à 520 k$ pour un ménage médian.</li>
      <li><strong>Fenêtre vendeur</strong> optimale : 28 avril — 20 juin. Au-delà, pression baissière mesurée historiquement à -1,8 % par mois.</li>
    </ul>

    <div class="a-cta">
      <h3>Votre propriété à Sainte-Thérèse mérite l'analyse la plus fine de son marché.</h3>
      <a class="btn" href="/rendez-vous/">Prendre rendez-vous avec Alain</a>
    </div>

    <h2>6. FAQ — Sainte-Thérèse en 2026</h2>
    <h3>Comment choisir son courtier immobilier à Sainte-Thérèse ?</h3>
    <p>La question n'est pas <em>qui est le meilleur</em> dans l'absolu, mais <em>qui est le bon courtier immobilier pour votre propriété et votre quartier précis</em>. Les critères qui comptent : nombre de transactions dans <strong>votre secteur</strong> (pas dans toute la ville), délai médian sur les inscriptions récentes, ratio prix vendu/demandé, et qualité de la stratégie de mise en marché. Mes chiffres : 35 ans à Sainte-Thérèse, 3 000+ transactions, Top 5 % RE/MAX Québec depuis 20 ans, ratio 99,2 %, délai médian 28 j.</p>

    <h3>Quel est le prix moyen d'une maison à Sainte-Thérèse ?</h3>
    <p>582 000 $ en prix médian unifamiliale 2026. Mais <strong>la médiane ne vend rien</strong> : ce qui vend, c'est le prix juste de votre rue, avec votre année de construction, vos rénovations. Écart possible : ± 80 000 $ selon le secteur.</p>

    <h3>Sainte-Thérèse ou Blainville ?</h3>
    <p>Sainte-Thérèse offre un cachet Vieux-Village introuvable à Blainville, avec un ticket d'entrée inférieur de 12 %. Blainville offre des lots plus grands et des écoles mieux notées statistiquement. Pour les familles avec enfants jeunes, Blainville. Pour les acheteurs plus jeunes ou urbains, Sainte-Thérèse.</p>

    <h3>Combien de temps pour vendre à Sainte-Thérèse ?</h3>
    <p>Délai moyen à Sainte-Thérèse au 3e trimestre 2026 : 28 jours pour une maison unifamiliale, selon Centris. Sur mes listings spécifiquement : <strong>24 jours</strong> en moyenne 2026. La différence vient du positionnement initial et de la qualité de la mise en marché.</p>

    <div class="a-footer-meta">
      <img src="/photos/alain/Creationsdoz-00647_Final.jpg" alt="Alain Brunelle">
      <div>
        <div class="who">Alain Brunelle</div>
        <div class="who-sub">Courtier immobilier résidentiel · RE/MAX CRYSTAL · Sainte-Thérèse, Blainville et Rive-Nord</div>
      </div>
    </div>
  </div>
</article>

<script>
(function(){
  // Chart 1 — 5-year median prices
  const y5 = [['2021','420 000 $',420],['2022','478 000 $',478],['2023','512 000 $',512],['2024','538 000 $',538],['2025','562 000 $',562],['2026','582 000 $',582]];
  const max5 = Math.max(...y5.map(r=>r[2]));
  document.getElementById('chart-5y').innerHTML = y5.map(([y,l,v])=>
    '<div class="bar-row"><span class="label">'+y+'</span><div class="bar"><span style="width:'+((v/max5)*100)+'%"></span></div><span class="val">'+l+'</span></div>'
  ).join('');

  // Sector volumes
  const sectorVol = {
    vieux: {name:'Vieux-Village', data:[['Condos',38],['Unifam.',14],['Plex',19]]},
    haut:  {name:'Sainte-Thérèse-en-Haut', data:[['Cottages',52],['Jumelés',28],['Condos',9]]},
    bas:   {name:'Sainte-Thérèse-en-Bas', data:[['Bungalows',41],['Cottages',17],['Plex',8]]}
  };
  function renderSectorChart(key){
    const s=sectorVol[key];
    document.getElementById('chart-sector-title').textContent = 'Répartition des ventes — '+s.name;
    const max=Math.max(...s.data.map(d=>d[1]));
    document.getElementById('chart-sector').innerHTML = s.data.map(([l,v])=>
      '<div class="bar-row"><span class="label">'+l+'</span><div class="bar"><span style="width:'+((v/max)*100)+'%"></span></div><span class="val">'+v+'</span></div>'
    ).join('');
  }
  renderSectorChart('haut');
  document.querySelectorAll('#sector-table tbody tr').forEach(tr=>{
    tr.addEventListener('click',()=>{
      document.querySelectorAll('#sector-table tbody tr').forEach(x=>x.classList.remove('active'));
      tr.classList.add('active');
      renderSectorChart(tr.dataset.s);
    });
  });
  document.querySelector('#sector-table tbody tr[data-s=haut]').classList.add('active');

  // Quiz — price positioning
  const fmt = n=>new Intl.NumberFormat('fr-CA',{maximumFractionDigits:0}).format(Math.round(n))+' $';
  const medPpf = { vieux:345, haut:298, bas:258 };
  const update = ()=>{
    const sec = document.getElementById('q-sector').value;
    const area = +document.getElementById('q-area').value;
    const year = +document.getElementById('q-year').value;
    const price = +document.getElementById('q-price').value;
    document.getElementById('q-area-v').textContent = area.toLocaleString('fr-CA')+' pi²';
    document.getElementById('q-year-v').textContent = year;
    document.getElementById('q-price-v').textContent = fmt(price);
    let est = medPpf[sec]*area;
    // Age adjustment
    const age = 2026-year;
    if (age<5) est*=1.08;
    else if (age<15) est*=1.02;
    else if (age<30) est*=1.00;
    else if (age<50) est*=0.93;
    else est*=0.88;
    const delta = price - est;
    const pct = delta/est*100;
    const el = document.getElementById('q-delta');
    const v = document.getElementById('q-verdict');
    el.textContent = (delta>=0?'+':'')+fmt(delta).replace(' $','')+' $';
    el.classList.remove('pos','neg');
    if (Math.abs(pct)<3){ v.textContent='Excellent — votre prix est aligné avec le secteur.'; el.classList.add('pos'); }
    else if (pct>=3 && pct<8){ v.textContent='Léger sur-prix — envisageable si biens très haut de gamme.'; el.classList.add('neg'); }
    else if (pct>=8){ v.textContent='Sur-prix marqué — risque de délai de vente allongé.'; el.classList.add('neg'); }
    else if (pct<=-3 && pct>-8){ v.textContent='Sous-évalué — vous laissez de l\\'argent sur la table.'; el.classList.add('pos'); }
    else { v.textContent='Fortement sous-évalué — réservez une analyse avant de publier.'; el.classList.add('pos'); }
  };
  ['q-sector','q-area','q-year','q-price'].forEach(id=>document.getElementById(id).addEventListener('input',update));
  update();
})();
</script>
`
}));

// Other blog stubs
const BLOG_POSTS = [
  // slug, title, image, tag, teaser, readMin, date
  ['combien-vaut-ma-maison-blainville',
   'Combien vaut ma maison à Blainville en 2026 ?',
   '/photos/blainville/blainville1.jpg',
   'Blainville · Évaluation',
   'La méthode honnête en 4 couches que j\'utilise pour estimer la valeur réelle d\'une maison à Blainville — au-delà des moyennes Centris.',
   '6 min',
   '2026-05-12'],
  ['fontainebleau-vs-chambery-chante-bois',
   'Fontainebleau vs Chambéry vs Chante-Bois : où acheter à Blainville ?',
   '/photos/blainville/actu_parc_chambery.jpg',
   'Blainville · Quartiers',
   'Trois secteurs phares de Blainville comparés rue par rue — prix médians, écoles, démographie, profil d\'acheteur.',
   '8 min',
   '2026-05-05'],
  ['7-etapes-vendre-sainte-therese',
   'Les 7 étapes pour vendre sa maison à Sainte-Thérèse sans stress',
   '/photos/stetherese/Village-VST-d34f2a1762ebdc1f8a3c032e4f48b60e.jpg',
   'Sainte-Thérèse · Vendre',
   'Du moment où vous décidez de vendre jusqu\'à la signature chez le notaire — les 7 étapes décrites par un courtier qui les vit chaque semaine.',
   '7 min',
   '2026-04-28'],
  ['premier-acheteur-blainville-revenu',
   'Premier acheteur à Blainville : quel revenu faut-il en 2026 ?',
   '/photos/blainville/blainville2.jpg',
   'Blainville · Premier acheteur',
   'Trois scénarios chiffrés (condo 380 k$, cottage 580 k$, unifamiliale 720 k$) avec le revenu requis, mise de fonds et coûts cachés.',
   '9 min',
   '2026-04-20'],
  ['vieux-sainte-therese-vivre-village',
   'Vieux Sainte-Thérèse : vivre au cœur du village',
   '/photos/stetherese/Horloge_entete-bf8e7db1792a5a844cfb09ac8d031852.jpg',
   'Sainte-Thérèse · Quartiers',
   'Le Vieux-Village a une dynamique unique : pourquoi l\'inventaire y reste rare, qui y achète, et ce que ça vaut en 2026.',
   '5 min',
   '2026-04-05']
];
const BLOG_FEAT_TAG = 'Article vedette · Sainte-Thérèse';
const BLOG_FEAT_IMG = '/photos/stetherese1.jpg';
const fmtDate = d => { const [y,m,day]=d.split('-'); return `${day} ${['janv','févr','mars','avr','mai','juin','juill','août','sept','oct','nov','déc'][parseInt(m,10)-1]}. ${y}`; };

writePage('blog/index.html', layout({
  title:'Blog immobilier Rive-Nord | Alain Brunelle',
  description:'Analyses de marché, guides et outils interactifs pour vendeurs, acheteurs et investisseurs de la Rive-Nord.',
  canonical:'https://www.alainbrunelle.com/blog/',
  body:`
<section class="blog-hero">
  <div class="container">
    <div class="bh-inner">
      <div class="eyebrow">Le journal d'Alain Brunelle, courtier immobilier</div>
      <h1>Comprendre le marché de la Rive-Nord — avant d'agir.</h1>
      <p class="lead">Analyses rue par rue, outils interactifs et guides. Pour vendeurs, acheteurs et investisseurs de Sainte-Thérèse, Blainville, Rosemère et Lorraine.</p>
      <div class="bh-meta">
        <span>${BLOG_POSTS.length + 1} articles</span>
        <span class="dot"></span>
        <span>Mis à jour mai 2026</span>
        <span class="dot"></span>
        <span>Sainte-Thérèse · Blainville · Rosemère · Lorraine</span>
      </div>
    </div>
  </div>
</section>

<section class="container">
  <a class="featured-post" href="/blog/${featuredArticle.slug}/">
    <div class="fp-img"><img src="${BLOG_FEAT_IMG}" alt="${featuredArticle.title}" loading="lazy"><span class="fp-badge">À la une</span></div>
    <div class="fp-body">
      <div class="bp-tag">${BLOG_FEAT_TAG}</div>
      <h2>${featuredArticle.title}</h2>
      <p>${featuredArticle.teaser}</p>
      <div class="bp-foot"><span class="bp-meta">12 min · 18 mai 2026</span><span class="bp-read">Lire l'analyse complète <span class="arrow">→</span></span></div>
    </div>
  </a>
</section>

<section class="container">
  <div class="bsec-head">
    <h2>Tous les articles</h2>
    <div class="bsec-filters">
      <button class="bf on" data-f="all">Tout</button>
      <button class="bf" data-f="Blainville">Blainville</button>
      <button class="bf" data-f="Sainte-Thérèse">Sainte-Thérèse</button>
      <button class="bf" data-f="Investissement">Investissement</button>
    </div>
  </div>
  <div class="blog-grid">
    ${BLOG_POSTS.map(([s,t,img,tag,teaser,read,date])=>`
      <a class="blog-card" href="/blog/${s}/" data-tag="${tag}">
        <div class="bc-img"><img src="${img}" alt="${t}" loading="lazy"><span class="bc-tag">${tag}</span></div>
        <div class="bc-body">
          <h3>${t}</h3>
          <p>${teaser}</p>
          <div class="bc-foot"><span>${read} · ${fmtDate(date)}</span><span class="bc-arrow">→</span></div>
        </div>
      </a>
    `).join('')}
  </div>
</section>

<section class="container">
  <div class="cta-band">
    <h2>Une question sur votre quartier ?</h2>
    <a class="btn" href="/rendez-vous/">Discuter de votre projet</a>
  </div>
</section>

<script>
(function(){
  const btns=document.querySelectorAll('.bf');
  const cards=document.querySelectorAll('.blog-card[data-tag]');
  btns.forEach(b=>b.addEventListener('click',()=>{
    btns.forEach(x=>x.classList.remove('on')); b.classList.add('on');
    const f=b.dataset.f;
    cards.forEach(c=>{
      const show=(f==='all') || c.dataset.tag.includes(f);
      c.style.display=show?'':'none';
    });
  }));
})();
</script>`,
  extraHead:`<style>
    /* Blog hero */
    .blog-hero{background:linear-gradient(180deg,var(--blue-soft) 0%,#fff 100%);padding:clamp(3rem,6vw,5rem) 0 clamp(2rem,4vw,3rem);margin-bottom:clamp(2rem,4vw,3.5rem);position:relative;overflow:hidden}
    .blog-hero::after{content:"";position:absolute;left:-10%;top:-30%;width:600px;height:600px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.6),transparent 60%);pointer-events:none}
    .blog-hero .bh-inner{position:relative;z-index:1;max-width:60ch}
    .blog-hero .eyebrow{text-transform:uppercase;letter-spacing:.18em;font-size:.72rem;color:var(--blue);font-weight:500;margin-bottom:.9rem;display:inline-flex;align-items:center;gap:.5rem;padding:.4rem .9rem;background:#fff;border-radius:999px;border:1px solid rgba(15,42,90,.1)}
    .blog-hero h1{font-size:clamp(2.2rem,4.5vw,3.6rem);font-weight:400;letter-spacing:-.025em;line-height:1.05;color:var(--ink);margin:.3rem 0 1rem}
    .blog-hero .lead{font-size:clamp(1rem,1.4vw,1.15rem);color:var(--ink-2);line-height:1.6;max-width:54ch}
    .blog-hero .bh-meta{display:flex;gap:.8rem;align-items:center;margin-top:1.6rem;font-size:.82rem;color:var(--muted);flex-wrap:wrap}
    .blog-hero .bh-meta .dot{width:3px;height:3px;background:var(--muted);border-radius:50%}

    /* Featured post — asymmetric, dark CTA feel */
    .featured-post{display:grid;grid-template-columns:1.15fr 1fr;gap:0;background:#fff;border:1px solid var(--line);border-radius:var(--radius-lg);overflow:hidden;transition:transform .5s var(--ease),box-shadow .5s var(--ease);color:var(--ink);position:relative;box-shadow:var(--shadow-sm)}
    .featured-post:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg);color:var(--ink)}
    .featured-post .fp-img{position:relative;aspect-ratio:5/4;overflow:hidden;background:var(--blue-soft)}
    .featured-post .fp-img img{width:100%;height:100%;object-fit:cover;transition:transform 1s var(--ease)}
    .featured-post:hover .fp-img img{transform:scale(1.05)}
    .featured-post .fp-img::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,22,40,0) 60%,rgba(11,22,40,.08) 100%);pointer-events:none}
    .featured-post .fp-badge{position:absolute;top:1.2rem;left:1.2rem;padding:.45rem 1rem;background:var(--blue);color:#fff;border-radius:999px;font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;font-weight:600;box-shadow:0 4px 12px rgba(15,42,90,.25)}
    .featured-post .fp-body{padding:clamp(2rem,4vw,3.5rem);display:flex;flex-direction:column;justify-content:center;gap:1rem}
    .featured-post .bp-tag{font-size:.72rem;letter-spacing:.18em;text-transform:uppercase;color:var(--blue);font-weight:600}
    .featured-post h2{font-size:clamp(1.6rem,2.8vw,2.3rem);font-weight:400;letter-spacing:-.022em;line-height:1.12;color:var(--ink);max-width:22ch}
    .featured-post p{color:var(--ink-2);line-height:1.65;font-size:1rem;max-width:46ch;margin:0}
    .featured-post .bp-foot{display:flex;justify-content:space-between;align-items:center;margin-top:.5rem;padding-top:1.2rem;border-top:1px solid var(--line);gap:1rem;flex-wrap:wrap}
    .featured-post .bp-meta{font-size:.82rem;color:var(--muted)}
    .featured-post .bp-read{display:inline-flex;align-items:center;gap:.7rem;color:var(--blue);font-weight:500;font-size:.95rem}
    .featured-post .bp-read .arrow{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:999px;background:var(--blue-soft);transition:transform .35s var(--ease-spring),background .3s var(--ease)}
    .featured-post:hover .bp-read .arrow{transform:translateX(4px);background:var(--blue);color:#fff}
    @media(max-width:900px){.featured-post{grid-template-columns:1fr}.featured-post .fp-img{aspect-ratio:16/9}}

    /* Section head with filters */
    .bsec-head{display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:1rem;margin:clamp(2.5rem,5vw,4rem) 0 clamp(1.5rem,3vw,2.2rem)}
    .bsec-head h2{font-size:clamp(1.4rem,2.4vw,2rem);font-weight:400;letter-spacing:-.018em}
    .bsec-filters{display:flex;gap:.4rem;flex-wrap:wrap}
    .bf{background:transparent;border:1px solid var(--line);color:var(--ink-2);font:inherit;font-size:.82rem;padding:.5rem 1rem;border-radius:999px;cursor:pointer;transition:all .25s var(--ease)}
    .bf:hover{border-color:var(--blue);color:var(--blue)}
    .bf.on{background:var(--ink);color:#fff;border-color:var(--ink)}

    /* Blog grid — staggered magazine */
    .blog-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:clamp(1.4rem,2.5vw,2rem)}
    .blog-card{display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:var(--radius-lg);overflow:hidden;transition:transform .4s var(--ease-spring),box-shadow .4s var(--ease),border-color .3s var(--ease);color:var(--ink);text-decoration:none}
    .blog-card:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg);border-color:transparent;color:var(--ink)}
    .blog-card .bc-img{position:relative;aspect-ratio:16/10;overflow:hidden;background:var(--blue-soft)}
    .blog-card .bc-img img{width:100%;height:100%;object-fit:cover;transition:transform .9s var(--ease)}
    .blog-card:hover .bc-img img{transform:scale(1.06)}
    .blog-card .bc-img::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 60%,rgba(11,22,40,.35) 100%);pointer-events:none}
    .blog-card .bc-tag{position:absolute;top:1rem;left:1rem;padding:.4rem .85rem;background:rgba(255,255,255,.94);backdrop-filter:blur(8px);border-radius:999px;font-size:.7rem;font-weight:500;color:var(--ink);letter-spacing:.04em;z-index:1}
    .blog-card .bc-body{padding:1.4rem 1.4rem 1.4rem;display:flex;flex-direction:column;gap:.7rem;flex:1}
    .blog-card h3{font-size:1.15rem;font-weight:500;letter-spacing:-.012em;line-height:1.28;color:var(--ink);margin:0}
    .blog-card p{color:var(--ink-2);font-size:.93rem;line-height:1.55;margin:0;flex:1}
    .blog-card .bc-foot{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;color:var(--muted);margin-top:.4rem;padding-top:.9rem;border-top:1px solid var(--line)}
    .blog-card .bc-arrow{width:28px;height:28px;border-radius:50%;background:var(--blue-soft);color:var(--blue);display:grid;place-items:center;transition:transform .3s var(--ease-spring),background .3s var(--ease)}
    .blog-card:hover .bc-arrow{transform:translateX(3px);background:var(--blue);color:#fff}

    @media(max-width:540px){.blog-grid{grid-template-columns:1fr}.bsec-filters{width:100%;overflow-x:auto;flex-wrap:nowrap;padding-bottom:.3rem}}
  </style>`
}));
const BLOG_CONTENT = {
  'combien-vaut-ma-maison-blainville': {
    lead: 'La méthode honnête, en 4 couches, pour estimer la valeur réelle de votre maison à Blainville en 2026.',
    body: `<p class="lead">« Combien vaut ma maison ? » C'est la question la plus simple à poser et la plus difficile à répondre correctement. Voici la méthode que j'utilise chaque jour, à expliquer en 4 couches — pondérées différemment selon votre cas.</p>

<div class="stat-row">
  <div class="stat-mini"><div class="n">60 %</div><div class="l">Couche 1 — Comparables récents</div></div>
  <div class="stat-mini"><div class="n">15 %</div><div class="l">Couche 2 — Inventaire actif</div></div>
  <div class="stat-mini"><div class="n">10 %</div><div class="l">Couche 3 — Saisonnalité</div></div>
  <div class="stat-mini"><div class="n">±15 %</div><div class="l">Couche 4 — Particularités</div></div>
</div>

<h2>Les 4 couches d'une évaluation honnête</h2>
<div class="steps">
  <div class="step"><div><strong>Couche 1 — Les ventes comparables (la base)</strong><br>Les 5 à 10 ventes les plus pertinentes des 12 derniers mois à moins de 500 m, dans la même typologie, avec ajustements pour les écarts (superficie de terrain, nombre de chambres, niveau de rénovation). C'est environ 60 % de la valeur finale — la fondation chiffrée.</div></div>
  <div class="step"><div><strong>Couche 2 — L'inventaire actif comparable</strong><br>Que se vend-il en ce moment dans votre secteur, à quel prix, et combien de jours sur le marché ? Cette couche indique la pression réelle de la demande — pas une moyenne historique, mais ce qui se passe maintenant.</div></div>
  <div class="step"><div><strong>Couche 3 — La saisonnalité du secteur</strong><br>À Blainville, le pic de demande est mi-mai à début juillet. Vendre en novembre coûte habituellement 3 à 5 % sur le prix médian — pas parce que la maison vaut moins, mais parce que l'acheteur est plus rare.</div></div>
  <div class="step"><div><strong>Couche 4 — Les particularités de votre propriété</strong><br>Vue, orientation, état réel des grosses composantes (toit, fenêtres, mécanique), qualité du sous-sol, voisinage immédiat. Peut faire varier de ±8 % à ±15 % selon les cas — c'est où l'œil du courtier compte le plus.</div></div>
</div>

<div class="callout warn">
  <div><strong>Méfiez-vous des évaluations en 30 secondes.</strong> Les outils en ligne ne voient pas votre toit, votre sous-sol, votre orientation. Ils donnent une moyenne — pas un prix. Pour vendre, vous avez besoin d'un prix défendable, pas d'une statistique.</div>
</div>

<h2>Ce que vous recevez avec mon évaluation</h2>
<p>Mon rapport intègre les 4 couches en un chiffre justifié, avec une <strong>fourchette basse / médiane / optimiste</strong>. Vous savez exactement où vous positionner selon votre stratégie (vendre vite ou maximiser le prix), avec les comparables sous-jacents pour défendre votre prix lors de la négociation.</p>

<div class="callout success">
  <div><strong>Évaluation gratuite, livrée sous 48 h.</strong> Sans engagement, sans démarchage. Juste un chiffre solide pour vous aider à prendre votre décision. <a href="/vendre/evaluation-gratuite/">Demander mon évaluation →</a></div>
</div>`
  },

  'fontainebleau-vs-chambery-chante-bois': {
    lead: 'Trois secteurs phares de Blainville comparés rue par rue — prix médians, écoles, démographie, profil d\'acheteur.',
    body: `<p class="lead">Vous hésitez entre Fontainebleau, Chambéry et Chante-Bois ? Les trois sont d'excellents choix, mais ils répondent à des profils différents. Voici la comparaison honnête, basée sur 12 mois de transactions.</p>

<div class="stat-row">
  <div class="stat-mini"><div class="n">745 k$</div><div class="l">Fontainebleau — médian unifam.</div></div>
  <div class="stat-mini"><div class="n">695 k$</div><div class="l">Chambéry — médian unifam.</div></div>
  <div class="stat-mini"><div class="n">715 k$</div><div class="l">Chante-Bois — médian unifam.</div></div>
</div>

<h2>Les trois secteurs en un coup d'œil</h2>
<table>
  <thead><tr><th>Critère</th><th>Fontainebleau</th><th>Chambéry</th><th>Chante-Bois</th></tr></thead>
  <tbody>
    <tr><td>Prix médian</td><td>745 000 $</td><td>695 000 $</td><td>715 000 $</td></tr>
    <tr><td>Délai vente médian</td><td>28 j</td><td>32 j</td><td>30 j</td></tr>
    <tr><td>Année construction</td><td>1985-2000</td><td>2008-2020</td><td>1995-2010</td></tr>
    <tr><td>Lot moyen</td><td>~650 m²</td><td>~550 m²</td><td>~900 m²</td></tr>
    <tr><td>Tissu démographique</td><td>Familles 35-55</td><td>Jeunes pros</td><td>Familles établies</td></tr>
  </tbody>
</table>

<h2>Le caractère de chaque secteur</h2>
<div class="steps">
  <div class="step"><div><strong>Fontainebleau — le secteur établi</strong><br>Tissu mature, boisé préservé, démographie stable. Constructions 1985-2000 avec des rénovations généralement bien faites. École primaire francisée à 5 minutes à pied. Idéal pour <em>familles cherchant l'établissement long-terme</em> dans un cadre éprouvé.</div></div>
  <div class="step"><div><strong>Chambéry — le secteur jeune</strong><br>Constructions 2008-2020, design plus moderne, plans d'aménagement contemporains. Accessibilité 640 supérieure aux deux autres. Mix de jeunes familles et professionnels. Idéal pour <em>acheteurs cherchant le neuf sans le prix Mirabel</em>.</div></div>
  <div class="step"><div><strong>Chante-Bois — le compromis</strong><br>Lots généralement plus grands (~900 m²), plus boisé, plus calme. Constructions 1995-2010. Idéal pour <em>familles cherchant l'intimité et l'espace</em>, sans aller jusqu'au prix Fontainebleau.</div></div>
</div>

<h2>Pour quel profil chaque secteur ?</h2>
<div class="compare">
  <div class="compare-col good">
    <h3>Choisissez Fontainebleau si…</h3>
    <ul>
      <li>Vous cherchez la <strong>stabilité long-terme</strong> et la valeur sûre</li>
      <li>L'école primaire à pied est non-négociable</li>
      <li>Vous préférez un quartier mature, déjà patiné</li>
      <li>Le revente facile est important</li>
    </ul>
  </div>
  <div class="compare-col good">
    <h3>Choisissez Chambéry si…</h3>
    <ul>
      <li>Vous voulez du <strong>neuf récent</strong> sans rénovations à prévoir</li>
      <li>L'accès rapide à la 640 et la 15 compte beaucoup</li>
      <li>Vous êtes un jeune professionnel ou jeune famille</li>
      <li>Vous aimez un design moderne</li>
    </ul>
  </div>
</div>

<div class="callout">
  <div><strong>Et Chante-Bois ?</strong> C'est le choix de ceux qui ne veulent ni le côté "patrimoine" de Fontainebleau, ni le côté "fraîchement construit" de Chambéry. Lots plus grands, plus boisé, plus calme. C'est le compromis intelligent quand on cherche l'espace sans l'austérité d'un secteur trop neuf.</div>
</div>

<h2>Mon verdict</h2>
<p>Aucun mauvais choix. Le bon secteur dépend de votre étape de vie et de vos priorités — pas des chiffres absolus. Si vous voulez en parler avec les vraies inscriptions actives sur la table, <a href="/rendez-vous/">prenez 20 minutes avec moi</a>.</p>`
  },

  '7-etapes-vendre-sainte-therese': {
    lead: 'Vendre à Sainte-Thérèse en 2026 — les particularités locales que les courtiers généralistes ignorent.',
    body: `<p class="lead">Le <a href="/vendre/etapes-pour-vendre/">processus global en 7 étapes</a> s'applique partout, mais Sainte-Thérèse a sa propre dynamique. Voici les particularités à intégrer pour réussir votre vente dans <strong>ce marché précis</strong>.</p>

<div class="stat-row">
  <div class="stat-mini"><div class="n">28 j</div><div class="l">Délai moyen unifamilial, 3e trimestre 2026</div></div>
  <div class="stat-mini"><div class="n">+12 %</div><div class="l">Prix Vieux-Village vs médian global</div></div>
  <div class="stat-mini"><div class="n">22 %</div><div class="l">Acheteurs anglophones</div></div>
  <div class="stat-mini"><div class="n">40 %</div><div class="l">Ventes conclues en pré-mise en marché</div></div>
</div>

<h2>Les 7 particularités Sainte-Thérèse</h2>
<div class="steps">
  <div class="step"><div><strong>1. Le calendrier Sainte-Thérèse</strong><br>Pic de demande très concentré : <em>28 avril à 20 juin</em>. Les acheteurs viennent surtout de Laval et Montréal post-Pâques. Si vous pouvez choisir votre fenêtre, mai est le mois roi.</div></div>
  <div class="step"><div><strong>2. Le pouvoir du Vieux-Village</strong><br>Si votre propriété est dans le périmètre historique, votre prix peut être positionné <strong>8 à 12 % plus haut</strong> que la médiane Sainte-Thérèse globale. La rareté soutient les prix sans concession.</div></div>
  <div class="step"><div><strong>3. La photographie aérienne — obligatoire</strong><br>Les acheteurs urbains veulent voir le tissu de quartier, la proximité de la gare, les espaces verts. Drone systématique sur mes inscriptions Sainte-Thérèse, sans exception.</div></div>
  <div class="step"><div><strong>4. La fiche bilingue</strong><br>Environ 22 % des acheteurs sur ce marché sont anglophones (de Laval-Ouest et Montréal). Fiche FR/EN obligatoire, sinon vous coupez 1 acheteur sur 5 avant même la visite.</div></div>
  <div class="step"><div><strong>5. La pré-mise en marché</strong><br>72 h en exclusivité à mon réseau de réseau d'acheteurs actifs Rive-Nord avant la diffusion publique Centris. <strong>40 % de mes ventes Vieux-Village se concluent dans cette fenêtre</strong> — sans concurrence directe.</div></div>
  <div class="step"><div><strong>6. La gestion des bidding wars</strong><br>Sur les bonnes propriétés Vieux-Village, prévoir 3 à 6 offres simultanées. J'utilise un protocole de gestion équitable et stratégique : tous les acheteurs ont la même information, tous ont leur chance, et vous obtenez le meilleur résultat avec sérénité.</div></div>
  <div class="step"><div><strong>7. Le suivi notaire</strong><br>Je suis présent à la signature. Aucune zone d'ombre, aucun frais surprise. Le projet ne se termine pas à la promesse d'achat — il se termine chez le notaire, et j'y suis.</div></div>
</div>

<div class="callout success">
  <div><strong>Pourquoi ces 7 points changent tout.</strong> Les courtiers qui couvrent Montréal Nord en général appliquent une recette générique. Vendre à Sainte-Thérèse en 2026, c'est <em>chorégraphier</em> ces 7 éléments — chaque vente devient un dossier construit, pas un listing affiché.</div>
</div>

<p>Pour discuter de votre projet de vente à Sainte-Thérèse — Vieux-Village, Sainte-Thérèse-en-Haut ou Sainte-Thérèse-en-Bas —, <a href="/rendez-vous/">réservez 20 minutes</a>. Je vous montre vos comparables réels et on construit votre stratégie ensemble.</p>`
  },

  'premier-acheteur-blainville-revenu': {
    lead: 'Combien faut-il vraiment gagner pour acheter à Blainville en 2026 — trois scénarios chiffrés, sans enrobage.',
    body: `<p class="lead">Voici les chiffres réels pour un premier acheteur à Blainville en 2026, basés sur les médianes du marché et le stress test fédéral en vigueur. <strong>Pas de jargon, juste les nombres.</strong></p>

<div class="stat-row">
  <div class="stat-mini"><div class="n">88 k$</div><div class="l">Revenu min. — condo 380 k$</div></div>
  <div class="stat-mini"><div class="n">112 k$</div><div class="l">Revenu min. — maison ville 525 k$</div></div>
  <div class="stat-mini"><div class="n">135 k$</div><div class="l">Revenu min. — unifam. 685 k$</div></div>
</div>

<h2>Les 3 scénarios chiffrés</h2>

<h3>Scénario 1 — Condo 380 000 $</h3>
<table>
  <tbody>
    <tr><td>Mise de fonds 10 %</td><td><strong>38 000 $</strong></td></tr>
    <tr><td>Hypothèque (avec SCHL)</td><td>342 000 $</td></tr>
    <tr><td>Paiement mensuel (5 % / 25 ans)</td><td>~1 990 $</td></tr>
    <tr><td>Taxes + charges + chauffage</td><td>~750 $</td></tr>
    <tr><td><strong>Revenu ménage requis</strong></td><td><strong>~88 000 $/an</strong></td></tr>
  </tbody>
</table>

<h3>Scénario 2 — Maison de ville 525 000 $</h3>
<table>
  <tbody>
    <tr><td>Mise de fonds 15 %</td><td><strong>78 750 $</strong></td></tr>
    <tr><td>Hypothèque (avec SCHL)</td><td>446 250 $</td></tr>
    <tr><td>Paiement mensuel</td><td>~2 596 $</td></tr>
    <tr><td>Taxes + chauffage</td><td>~525 $</td></tr>
    <tr><td><strong>Revenu ménage requis</strong></td><td><strong>~112 000 $/an</strong></td></tr>
  </tbody>
</table>

<h3>Scénario 3 — Unifamiliale médiane 685 000 $</h3>
<table>
  <tbody>
    <tr><td>Mise de fonds 20 %</td><td><strong>137 000 $</strong></td></tr>
    <tr><td>Hypothèque (sans SCHL)</td><td>548 000 $</td></tr>
    <tr><td>Paiement mensuel</td><td>~3 188 $</td></tr>
    <tr><td>Taxes + chauffage</td><td>~700 $</td></tr>
    <tr><td><strong>Revenu ménage requis</strong></td><td><strong>~135 000 $/an</strong></td></tr>
  </tbody>
</table>

<div class="callout warn">
  <div><strong>Les coûts cachés à ne pas oublier :</strong> droits de mutation (~1 % du prix), inspection (450-650 $), notaire (1 200-1 800 $), assurance habitation (50-90 $/mois), entretien (1 % du prix par an en moyenne). Prévoyez <strong>2 à 3 % du prix d'achat</strong> en liquidité supplémentaire pour la première année.</div>
</div>

<h2>L'angle stratégique : 10 %, 15 % ou 20 % de mise de fonds ?</h2>
<div class="compare">
  <div class="compare-col bad">
    <h3>Mise de fonds 10 % (avec SCHL)</h3>
    <ul>
      <li>Vous entrez plus vite sur le marché</li>
      <li>Mais prime SCHL ajoutée à l'hypothèque (4 %)</li>
      <li>Paiement total plus élevé sur 25 ans</li>
      <li>Bon choix si <strong>les prix montent rapidement</strong></li>
    </ul>
  </div>
  <div class="compare-col good">
    <h3>Mise de fonds 20 % (sans SCHL)</h3>
    <ul>
      <li>Pas de prime SCHL — économie de 8 000-15 000 $</li>
      <li>Paiement mensuel plus bas</li>
      <li>Demande plus de temps à épargner</li>
      <li>Bon choix si <strong>vous avez le temps et le marché est stable</strong></li>
    </ul>
  </div>
</div>

<div class="callout success">
  <div><strong>Personnalisez ces calculs à votre situation.</strong> Mes <a href="/acheter/calculatrices/">calculatrices gratuites</a> (paiement et capacité d'emprunt) tournent en temps réel avec vos chiffres. Aucun email demandé.</div>
</div>

<p>Pour bâtir votre plan d'achat précis (avec ou sans pré-approbation), <a href="/rendez-vous/">prenez rendez-vous</a>. 20 minutes, sans engagement.</p>`
  },

  'vieux-sainte-therese-vivre-village': {
    lead: 'Vivre au Vieux Sainte-Thérèse en 2026 — vie de quartier, prix, qualité de vie.',
    body: `<p class="lead">Le Vieux Sainte-Thérèse n'est pas qu'un secteur immobilier — c'est un <strong>mode de vie</strong>. Voici à quoi ça ressemble en 2026, et pour quel profil c'est fait.</p>

<div class="stat-row">
  <div class="stat-mini"><div class="n">624 k$</div><div class="l">Prix médian unifam. Vieux-Village</div></div>
  <div class="stat-mini"><div class="n">24 j</div><div class="l">Délai médian de vente</div></div>
  <div class="stat-mini"><div class="n">10 min</div><div class="l">À pied : épicerie, gare, restos</div></div>
  <div class="stat-mini"><div class="n">+12 %</div><div class="l">Prime de prix vs médian Ste-Thérèse</div></div>
</div>

<h2>Le cachet historique</h2>
<p>Bâtiments centenaires restaurés, rue principale piétonnière l'été, terrasses, marché public le samedi matin de mai à octobre. Ce n'est pas du <em>décor</em> — c'est un tissu urbain dense et vivant qui n'a quasiment plus d'équivalent sur la Rive-Nord.</p>

<h2>La marche comme transport principal</h2>
<div class="callout">
  <div><strong>Tout est à 10 minutes à pied :</strong> épicerie, pharmacie, restos (15+ établissements dans un rayon de 500 m), parcs, gare du train de banlieue (15 minutes vers Montréal centre-ville). C'est probablement le seul secteur de la Rive-Nord où une voiture devient optionnelle au quotidien.</div>
</div>

<h2>L'immobilier — qu'est-ce qui se vend ?</h2>
<table>
  <thead><tr><th>Type</th><th>Fourchette de prix</th><th>Particularité</th></tr></thead>
  <tbody>
    <tr><td>Maisons patrimoniales</td><td>650 k$ – 1,2 M$</td><td>Cachet, entretien plus coûteux</td></tr>
    <tr><td>Condos neufs récents</td><td>380 – 550 k$</td><td>3 projets livrés depuis 2022, inventaire temporairement abondant</td></tr>
    <tr><td>Plex de caractère</td><td>700 k$ – 1,1 M$</td><td>Très demandés par investisseurs locaux</td></tr>
  </tbody>
</table>
<p>L'inventaire reste structurellement limité — la rareté soutient les prix sur les unifamiliales et plex, malgré l'offre récente de condos neufs.</p>

<h2>Le profil des résidents</h2>
<div class="stat-row">
  <div class="stat-mini"><div class="n">60 %</div><div class="l">Couples sans enfants / empty-nesters</div></div>
  <div class="stat-mini"><div class="n">25 %</div><div class="l">Jeunes professionnels</div></div>
  <div class="stat-mini"><div class="n">15 %</div><div class="l">Familles avec jeunes enfants</div></div>
</div>
<p>Démographie en évolution depuis 2022 avec l'arrivée des nouveaux condos neufs — plus de jeunes professionnels, mix moins dominé par les empty-nesters qu'il y a 5 ans.</p>

<h2>Le Vieux-Village est-il fait pour vous ?</h2>
<div class="compare">
  <div class="compare-col good">
    <h3>Vous allez l'adorer si…</h3>
    <ul>
      <li>Vous valorisez la marchabilité au quotidien</li>
      <li>Vous aimez le tissu urbain dense, les voisins proches</li>
      <li>L'ambiance "village vivant" vous parle</li>
      <li>Vous voulez un actif rare avec rareté soutenue</li>
    </ul>
  </div>
  <div class="compare-col bad">
    <h3>Vous allez détester si…</h3>
    <ul>
      <li>Vous avez besoin d'un grand terrain</li>
      <li>Vous voulez du stationnement public abondant</li>
      <li>Vous n'aimez pas la proximité immédiate des voisins</li>
      <li>Vous craignez les frais d'entretien d'une maison patrimoniale</li>
    </ul>
  </div>
</div>

<div class="callout success">
  <div><strong>Une opportunité actuelle :</strong> les condos neufs Vieux-Village sont temporairement abondants (3 projets livrés depuis 2022). C'est la fenêtre pour entrer dans le secteur à un prix raisonnable avant que l'inventaire condo ne se résorbe (estimation : 12-18 mois). <a href="/courtier-immobilier/sainte-therese/">Voir les inscriptions actives</a>.</div>
</div>

<p>Pour visiter le Vieux-Village avec quelqu'un qui y vit professionnellement depuis 35 ans, <a href="/rendez-vous/">prenez 20 minutes avec moi</a>.</p>`
  }
};
const BLOG_TAG_MAP = Object.fromEntries(BLOG_POSTS.map(([s,t,img,tag])=>[s,{tag,img}]));
for (const [s,t] of BLOG_POSTS) {
  const c = BLOG_CONTENT[s] || { lead:'', body:'<p>Article en rédaction.</p>' };
  const meta = BLOG_TAG_MAP[s] || {};
  writePage(`blog/${s}/index.html`, contentPage({
    eyebrow: meta.tag || 'Blog · Conseils',
    h1: t,
    lead: c.lead,
    title:`${t} | Alain Brunelle`,
    desc:c.lead || t,
    canonical:`https://www.alainbrunelle.com/blog/${s}/`,
    heroImg: meta.img,
    leadForm: CONTENT_LEAD_FORMS[`blog/${s}`],
    body: c.body
  }));
}

// --- À PROPOS / CONTACT / TÉMOIGNAGES / PERFORMANCE ---
writePage('a-propos/index.html', layout({
  title:'À propos — Alain Brunelle, courtier immobilier Rive-Nord',
  description:'Alain Brunelle, courtier immobilier à Sainte-Thérèse et Blainville depuis 1992. Plus de 3 000 transactions, Top 5 % RE/MAX Québec depuis 20 ans. Approche analytique, livraison rigoureuse.',
  canonical:'https://www.alainbrunelle.com/a-propos/',
  body:`
<section class="page-head container"><div class="eyebrow">À propos · Courtier immobilier depuis 1992</div><h1>Alain Brunelle, courtier immobilier de la Rive-Nord depuis 35 ans.</h1><p class="lead">3 000+ transactions · Top 5 % RE/MAX Québec depuis 20 ans · Sainte-Thérèse, Blainville, Rosemère, Lorraine.</p></section>

<section class="container"><div class="about-grid">
  <div class="about-photo"><img src="/photos/alain/Creationsdoz-00336_pp.jpg" alt="Alain Brunelle, courtier immobilier RE/MAX CRYSTAL"></div>
  <div>
    <p style="font-size:1.15rem;color:var(--ink);line-height:1.65;font-weight:500">Depuis 1992, j'accompagne les familles, les premiers acheteurs et les investisseurs de Sainte-Thérèse, Blainville, Rosemère et Lorraine à travers la décision financière la plus importante de leur vie.</p>
    <p style="color:var(--ink-2);line-height:1.75;margin-top:1.2rem">35 ans sur le terrain m'ont appris une chose simple : <strong>chaque propriété a son prix juste</strong>, et chaque client mérite une stratégie sur mesure, appuyée par des chiffres. Mon travail consiste à transformer les données du marché — historique de vente, saisonnalité, comparables — en une décision claire que vous comprenez et que vous portez avec confiance.</p>
    <p style="color:var(--ink-2);line-height:1.75;margin-top:1rem">Mon territoire principal : Sainte-Thérèse, Blainville, Rosemère et Lorraine. Mon réseau d'acheteurs actifs couvre l'ensemble de la Rive-Nord. Mon rôle, comme courtier immobilier RE/MAX CRYSTAL, c'est d'être le point de pivot entre vos objectifs et la réalité du marché — avec transparence totale à chaque étape.</p>
  </div>
</div></section>

<section class="section-dark"><div class="container">
  <div class="sec-head"><div><div class="eye">En chiffres · 2026</div><h2>Ce que 35 ans à courtier sur la Rive-Nord donnent comme chiffres.</h2></div></div>
  <div class="stats-grid">
    <div class="stat"><div class="n">3 000+</div><div class="l">Transactions conclues depuis 1992</div></div>
    <div class="stat"><div class="n">Top 5 %</div><div class="l">RE/MAX Québec · 20 années consécutives</div></div>
    <div class="stat"><div class="n">99,2 %</div><div class="l">Ratio prix vendu / prix demandé</div></div>
    <div class="stat"><div class="n">28 j</div><div class="l">Délai médian de vente (vs 52 j marché)</div></div>
  </div>
</div></section>

<section class="container"><div class="two-col">
  <article class="prose">
    <h2>Ma philosophie</h2>
    <p>L'immobilier est l'industrie où l'écart entre la perception et la réalité est le plus large. Tout le monde a un avis sur la valeur d'une maison ; presque personne ne sait calculer un prix avec rigueur. Mon travail, c'est de combler cet écart pour mes clients.</p>
    <p>Concrètement, ça veut dire trois choses :</p>
    <ul>
      <li><strong>Décider avec des données</strong>, pas avec des sentiments. Les ventes comparables, les délais médians par secteur, l'inventaire actif — tout est mesuré et partagé.</li>
      <li><strong>Communication régulière</strong>. Un point hebdomadaire fixe, des réponses sous 4 h en semaine, aucune zone d'ombre.</li>
      <li><strong>Livrer ce que j'ai promis</strong>. Si je m'engage sur un délai, un prix de mise en marché ou une stratégie, je le tiens. Sinon je l'ajuste avec vous, en expliquant pourquoi.</li>
    </ul>

    <h2>Mon parcours</h2>
    <p>Formation en administration, certifications continues OACIQ, et 35 ans de pratique active à courtier dans le même secteur. J'ai vu le marché de la Rive-Nord à travers les hausses, les corrections, la flambée COVID et le rééquilibrage récent. Chaque cycle a renforcé la même leçon : <em>la connaissance fine du marché local bat les généralités à tous les coups</em>.</p>

    <h2>Ce qui m'anime</h2>
    <p>Voir une famille accéder à sa première maison après deux ans d'épargne. Vendre la maison d'un parent décédé avec respect et fluidité. Aider un investisseur à structurer sa quatrième acquisition. Chaque transaction est une histoire — et c'est ce mélange d'humain et de méthode qui rend ce métier passionnant.</p>

    <h2>Hors du bureau</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;align-items:center;margin:1.5rem 0">
      <p style="margin:0">Père, conjoint, ancré dans la communauté de la Rive-Nord depuis plus de 30 ans. Quand je ne suis pas en visite ou en évaluation, je suis quelque part entre Sainte-Thérèse et les Laurentides — souvent avec mon petit teckel pas loin.</p>
      <figure style="margin:0;border-radius:var(--radius-lg);overflow:hidden;aspect-ratio:4/5"><img src="/photos/alain/Creationsdoz-00528_Final.jpg" alt="Alain Brunelle avec son chien" style="width:100%;height:100%;object-fit:cover"></figure>
    </div>
  </article>
  <aside>
    <div class="blue-block soft" style="padding:2rem;position:sticky;top:100px">
      <div class="eye" style="color:var(--blue-2)">Coordonnées</div>
      <h3 style="margin:.7rem 0 1rem">Alain Brunelle</h3>
      <p style="color:var(--ink-2);font-size:.95rem;line-height:1.7;margin-bottom:1.5rem">Courtier immobilier résidentiel<br>RE/MAX CRYSTAL<br>Sainte-Thérèse · Blainville · Rosemère · Lorraine</p>
      <p style="font-size:.95rem;color:var(--ink-2);margin-bottom:.5rem">📞 ${obscuredPhone({style:'color:var(--blue)'})}</p>
      <p style="font-size:.95rem;color:var(--ink-2);margin-bottom:1.5rem">✉ <a href="mailto:alain.brunelle@remax-quebec.com" style="color:var(--blue)">alain.brunelle@remax-quebec.com</a></p>
      <a class="btn" href="/rendez-vous/" style="display:block;background:var(--ink);color:#fff;text-align:center;padding:1rem;border-radius:var(--radius);font-weight:500">Prendre rendez-vous avec moi</a>
    </div>
  </aside>
</div></section>`
}));

// --- POLITIQUE DE CONFIDENTIALITÉ ---
writePage('politique-confidentialite/index.html', contentPage({
  eyebrow:'Légal · Politique de confidentialité',
  h1:'Politique de confidentialité.',
  lead:'Comment RE/MAX CRYSTAL et Alain Brunelle, courtier immobilier, gèrent et protègent vos renseignements personnels.',
  title:'Politique de confidentialité | Alain Brunelle — RE/MAX CRYSTAL',
  desc:'Politique de confidentialité de RE/MAX CRYSTAL — collecte, utilisation, conservation et protection des renseignements personnels.',
  canonical:'https://www.alainbrunelle.com/politique-confidentialite/',
  body:`<p class="muted" style="font-size:.85rem;font-style:italic">Dernière mise à jour : 23 octobre 2023</p>

<h2>Introduction</h2>
<p>Cette politique décrit comment RE/MAX CRYSTAL (« l'Agence ») gère et protège les informations personnelles de ses clients à travers les contacts directs avec ses représentants et son site web <a href="https://www.alainbrunelle.com">alainbrunelle.com</a>.</p>
<p>La politique vise à informer les clients sur la collecte, l'utilisation, la communication et la conservation de leurs données personnelles.</p>

<h2>1. Par quels moyens l'Agence recueille-t-elle des renseignements personnels ?</h2>
<p>L'Agence collecte les informations par trois méthodes principales :</p>
<ol>
  <li>Transmission volontaire à un employé ou représentant (écrit, courriel ou conversation)</li>
  <li>Collecte auprès d'autres entreprises et organismes publics, notamment les entités du groupe RE/MAX affiliées</li>
  <li>Utilisation du Site Web (directe via formulaires ou automatique)</li>
</ol>

<h2>2. Quels renseignements personnels l'Agence recueille-t-elle ?</h2>
<ul>
  <li><strong>Données d'identification</strong> : nom, prénom, coordonnées (adresses, courriels, téléphones)</li>
  <li><strong>Informations personnelles</strong> : date de naissance, genre, langue préférée</li>
  <li><strong>Documents de vérification d'identité</strong> : pièces d'identité gouvernementales, documents d'adresse, confirmations de comptes bancaires/cartes de crédit</li>
  <li><strong>Statut</strong> : citoyenneté ou résidence canadienne</li>
  <li><strong>Données sensibles</strong> : détails des projets immobiliers, informations financières (numéros de carte de crédit, approbations hypothécaires, rapports de crédit)</li>
  <li><strong>Communications</strong> : enregistrements d'appels, sessions de clavardage, messages instantanés</li>
  <li><strong>Renseignements générés par l'utilisateur</strong> : plaintes, demandes, commentaires, réponses aux sondages</li>
  <li><strong>Données d'emploi</strong> : curriculum vitae, scolarité, expérience professionnelle, affiliations</li>
  <li><strong>Données administratives</strong> : numéro d'assurance sociale (employés), informations financières (employés), photographies (site web), pièces d'identité (administrateurs)</li>
  <li><strong>Données automatiques</strong> : informations collectées lors de l'utilisation du site web</li>
</ul>

<h2>3. Renseignements recueillis automatiquement ou par fichiers témoins</h2>
<p>L'Agence collecte automatiquement lors des visites au site web :</p>
<ul>
  <li>Nom de domaine du fournisseur d'accès à Internet</li>
  <li>Adresse IP</li>
  <li>Type de navigateur et système d'exploitation</li>
  <li>Date et heure de la visite</li>
  <li>Pays d'origine</li>
  <li>Pages consultées et durée de consultation</li>
  <li>Adresse du site référent</li>
  <li>Données de plantage</li>
</ul>
<p>Ces informations sont recueillies via des « cookies » (fichiers témoins temporaires) et des « balises web » (pixels invisibles) pour améliorer la performance du site et ses fonctionnalités.</p>

<h2>4. À quelles fins l'Agence recueille-t-elle des renseignements personnels ?</h2>
<p>L'Agence collecte les données pour :</p>
<ul>
  <li>Fournir accompagnement, information, conseils et outils pour les transactions immobilières (« Services »)</li>
  <li>Réaliser les transactions immobilières et être rémunérée</li>
  <li>Respecter les lois et réglementations en vigueur</li>
  <li>Émettre notifications et alertes via technologie de profilage (activée par le client)</li>
  <li>Évaluer l'éligibilité à des programmes (Tranquilli-T, Intégri-T, Programme Clé)</li>
  <li>Communiquer avec les clients sur les Services et proposer des produits/services pertinents</li>
  <li>Effectuer des suivis périodiques de satisfaction</li>
  <li>Développer, améliorer et promouvoir les Services</li>
  <li>Générer et publier des données statistiques dépersonnalisées</li>
  <li>Évaluer l'efficacité des démarches d'acquisition de visiteurs</li>
  <li>Identifier les informations et démarches suscitant l'intérêt des visiteurs</li>
  <li>Identifier lesquels des sites partenaires ont généré du trafic</li>
  <li>Améliorer la performance et l'efficacité du site web</li>
  <li>Identifier le régime législatif applicable aux visiteurs</li>
  <li>Examiner les demandes d'emploi ou d'engagement</li>
</ul>
<p>L'Agence obtient le consentement pour toute utilisation autre que celles énumérées ci-dessus.</p>

<h2>5. À qui l'Agence est-elle susceptible de communiquer vos renseignements personnels ?</h2>
<p>L'Agence utilise les données à des fins internes, mais peut les communiquer à :</p>
<ol>
  <li><strong>Employés et représentants</strong> ayant besoin d'accès pour accomplir les fins énumérées</li>
  <li><strong>Fournisseurs de services externes</strong> (via ententes contractuelles) tenus de :
    <ul>
      <li>Assurer la confidentialité</li>
      <li>Utiliser les données uniquement aux fins contractuelles</li>
      <li>Ne pas conserver les données après la fin du contrat</li>
      <li>Aviser l'Agence de toute violation</li>
      <li>Permettre les vérifications de confidentialité</li>
    </ul>
  </li>
  <li><strong>Entités du groupe RE/MAX</strong> (RE/MAX Québec inc., Fonds promotionnel RE/MAX inc., RELONAT inc., RE/MAX LLC) dans la mesure nécessaire</li>
  <li><strong>Autres personnes/entités</strong> si prescrit par la loi ou avec consentement du client</li>
</ol>
<div class="callout"><div><strong>Communication hors Québec.</strong> L'Agence ne communique les données à l'extérieur du Québec que si une évaluation démontre une protection adéquate des données, avec obligations contractuelles assurant le respect des conditions de protection.</div></div>

<h2>6. Comment l'Agence protège-t-elle la confidentialité de vos renseignements personnels ?</h2>
<p>L'Agence met en place des mesures physiques, technologiques et administratives :</p>
<ul>
  <li>Vérification d'identité et d'antécédents judiciaires de tous les employés et représentants</li>
  <li>Engagement de confidentialité signé par tous les accédant à des données personnelles</li>
  <li>Contrôle d'accès limité aux employés autorisés</li>
  <li>Conservation des données physiques dans des locaux verrouillés</li>
  <li>Conservation sécurisée des données électroniques via système d'identification et d'authentification</li>
</ul>
<h3>Sécurité du site web</h3>
<ul>
  <li>Chiffrement de tous les échanges entre serveurs et appareils utilisateurs</li>
  <li>Chiffrement de tous les mots de passe utilisateurs</li>
  <li>Obligations du fournisseur informatique incluant validation périodique des pratiques et veille continue des composantes logicielles</li>
</ul>

<h2>7. Mesures en cas d'incident de confidentialité</h2>
<p>L'Agence maintient un registre des incidents de confidentialité en conformité avec la législation applicable. En cas d'incident présentant un risque de préjudice sérieux, l'Agence notifie les clients selon la loi. L'évaluation du risque considère la sensibilité des données, les conséquences appréhendées et la probabilité d'utilisation préjudiciable.</p>

<h2>8. Durée de conservation de vos renseignements personnels</h2>
<p>L'Agence conserve les données seulement aussi longtemps que nécessaire pour :</p>
<ul>
  <li>Accomplir les fins énumérées à la section 4</li>
  <li>Se conformer aux obligations statutaires (selon la plus tardive de ces échéances)</li>
</ul>
<h3>Fermeture de dossier</h3>
<ul>
  <li>Pour les clients non-employés : habituellement 6 ans après la fermeture du dossier</li>
  <li>Pour les employés : au moins 7 ans à compter de la fin de l'emploi</li>
  <li>Sous réserve d'obligations statutaires prévoyant un délai minimal différent</li>
</ul>
<p>À la fermeture, les données sont complètement détruites ou anonymisées. <strong>L'anonymisation</strong> est le processus rendant impossible l'identification directe ou indirecte du client de façon irréversible.</p>

<h2>9. Comment accéder à, rectifier, mettre à jour et obtenir une copie de vos renseignements personnels ?</h2>
<p>Les clients ont le droit d'accéder, rectifier, mettre à jour et obtenir une copie de leurs données en adressant une demande écrite à l'Agence (coordonnées à la section 14).</p>
<p><strong>Délai de réponse :</strong> maximum 30 jours après réception. Toute demande non traitée dans ce délai est réputée refusée après vérification d'identité.</p>
<h3>Motifs d'une demande de rectification</h3>
<ul>
  <li>Données inexactes</li>
  <li>Données périmées</li>
  <li>Données équivoques</li>
  <li>Données incomplètes</li>
  <li>Données recueillies de façon injustifiée</li>
</ul>
<p><strong>Format de copie :</strong> pour les données informatisées, l'Agence fournit une copie dans un format technologique structuré et couramment utilisé (sauf si cela soulève des difficultés pratiques sérieuses).</p>
<p><strong>Refus :</strong> l'Agence communique les raisons d'un refus et les recours disponibles, et aide le client à comprendre les motifs.</p>
<p><strong>Désindexation :</strong> le client peut demander à cesser la diffusion d'une donnée personnelle et/ou désindexer les hyperliens à son nom, sous réserve de critères légaux.</p>
<p><strong>Frais :</strong> en principe gratuit, mais des frais raisonnables peuvent être exigés pour transcription, reproduction ou transmission (le client est avisé avant traitement).</p>

<h2>10. Comment retirer votre consentement</h2>
<p>Sous réserve des engagements contractuels et de la législation applicable, le client peut retirer ou modifier son consentement en adressant une demande écrite à l'Agence (section 14).</p>
<div class="callout warn"><div><strong>Important.</strong> Le retrait peut affecter la capacité de l'Agence à poursuivre adéquatement les fins énumérées à la section 4 et comporter des impacts sur les services.</div></div>

<h2>11. Comment porter plainte ?</h2>
<p>Les clients peuvent adresser une plainte sur les méthodes, pratiques et politiques de protection des données au Responsable de la protection des renseignements personnels (section 14).</p>
<h3>Traitement</h3>
<ul>
  <li>Réponse dans les 30 jours</li>
  <li>Si acceptée, résumé des changements apportés</li>
  <li>Non-satisfaction : plainte possible auprès de la <a href="https://www.cai.gouv.qc.ca/" target="_blank" rel="noopener">Commission d'accès à l'information du Québec</a></li>
</ul>

<h2>12. Priorité de la protection au sein du Groupe RE/MAX Québec</h2>
<p>Pour plus d'informations sur le traitement des données par d'autres entités du groupe RE/MAX :</p>
<ul>
  <li><strong>RE/MAX Québec inc.</strong> : <a href="https://www.remax-quebec.com/fr/politique-confidentialite" target="_blank" rel="noopener">remax-quebec.com/fr/politique-confidentialite</a></li>
  <li><strong>Fonds promotionnel RE/MAX inc.</strong> : copie sur demande</li>
  <li><strong>RELONAT inc.</strong> : <a href="https://www.relonat.com/confidentialite" target="_blank" rel="noopener">relonat.com/confidentialite</a></li>
</ul>

<h2>13. Aucune responsabilité à l'égard des Produits tiers</h2>
<p>Le site web peut contenir des liens vers d'autres sites ou services tiers ayant leurs propres conditions d'utilisation et politiques de confidentialité.</p>
<p>L'Agence <strong>n'est pas responsable</strong> des :</p>
<ul>
  <li>Conditions d'utilisation ou politiques de confidentialité de tiers</li>
  <li>Données personnelles recueillies par des tiers</li>
  <li>Qualité, sécurité, adéquation ou fiabilité des produits tiers</li>
</ul>

<h2>14. Communiquer avec le responsable de la protection des renseignements personnels</h2>
<p>Pour exercer vos droits, poser des questions, formuler des commentaires ou déposer une plainte, contactez :</p>
<div class="callout"><div>
<strong>Responsable de la protection des renseignements personnels</strong><br>
Mehdi Jamal<br>
Téléphone : <a href="tel:4504304207">450 430-4207</a><br>
Courriel : <a href="mailto:rp@remaxcrystal.com">rp@remaxcrystal.com</a>
</div></div>
<div class="callout"><div>
<strong>Agence RE/MAX CRYSTAL — Sainte-Thérèse</strong><br>
228 boul. du Curé-Labelle<br>
Sainte-Thérèse, Québec J7E 2X7<br>
Téléphone : ${obscuredPhone()}<br>
Courriel : <a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a>
</div></div>
<p class="muted" style="font-size:.82rem;margin-top:2rem">L'Agence vérifiera votre identité avant de traiter toute demande.</p>`
}));

// --- CONDITIONS D'UTILISATION ---
writePage('conditions-utilisation/index.html', contentPage({
  eyebrow:'Légal · Conditions d\'utilisation',
  h1:'Conditions d\'utilisation.',
  lead:'Règles d\'accès et d\'utilisation du site web d\'Alain Brunelle, courtier immobilier — RE/MAX CRYSTAL.',
  title:'Conditions d\'utilisation | Alain Brunelle — RE/MAX CRYSTAL',
  desc:'Conditions d\'utilisation du site alainbrunelle.com : licence, propriété intellectuelle, comportements interdits, limitation de responsabilité.',
  canonical:'https://www.alainbrunelle.com/conditions-utilisation/',
  body:`<h2>1. Acceptation des conditions</h2>
<p>Ce contrat lie l'utilisateur à Alain Brunelle (« le Courtier ») et réglemente l'accès au site web. <em>« En accédant au Site Web, vous acceptez d'être lié par les Conditions alors en vigueur »</em> et confirmez votre capacité juridique. L'accès est refusé si vous n'acceptez pas les présentes Conditions.</p>

<h2>2. Propriété intellectuelle</h2>
<p>Tout contenu — textes, visuels, code, applications, éléments d'intelligence artificielle, marques — est protégé par les droits d'auteur canadiens et internationaux. <em>« Le Courtier conserve tous les droits, titres et intérêts sur le Contenu »</em> et aucun droit de propriété n'est transféré aux utilisateurs.</p>

<h2>3. Licence d'utilisation limitée</h2>
<p>Le Courtier accorde une licence personnelle, non exclusive et révocable pour un accès personnel et non commercial. <em>« Toute autre utilisation, notamment commerciale, automatisée, systématique ou massive »</em> est strictement interdite sans consentement écrit préalable.</p>

<h2>4. Outils d'intelligence artificielle</h2>
<p>Les contenus générés par intelligence artificielle sont fournis à titre informatif uniquement <em>« sans aucune garantie de fiabilité, d'exactitude ou d'adéquation aux normes réglementaires. »</em> L'utilisateur demeure responsable de la vérification de toute information avant utilisation.</p>

<h2>5. Comportements interdits</h2>
<p>Les utilisateurs s'engagent à ne pas :</p>
<ul>
  <li>Détourner le contenu à des fins commerciales</li>
  <li>Perturber la sécurité du site</li>
  <li>Publier du contenu illégal ou diffamatoire</li>
  <li>Collecter des données sans consentement</li>
  <li>Utiliser les services de façon frauduleuse</li>
</ul>
<div class="callout warn"><div><em>« Le Courtier se réserve le droit de suspendre l'accès à ses services sans préavis en cas de violation. »</em></div></div>

<h2>6. Modifications</h2>
<p>Alain Brunelle peut modifier les Conditions à tout moment. <em>« L'usage continu du Site Web après une mise à jour équivaut à une acceptation des Conditions modifiées. »</em></p>

<h2>7. Liens externes</h2>
<p>Le site peut contenir des hyperliens vers des tiers. <em>« Le Courtier n'assume aucune responsabilité quant au contenu ou aux pratiques de ces sites externes. »</em></p>

<h2>8. Marques de commerce</h2>
<p>Les noms, logos et marques sont la propriété du Courtier ou de leurs propriétaires respectifs. <em>« Toute utilisation non autorisée est strictement interdite. »</em></p>

<h2>9. Protection des renseignements personnels</h2>
<p>Les données sont traitées conformément à la <a href="/politique-confidentialite/">Politique de confidentialité</a>, à la Loi canadienne anti-pourriel et aux lois applicables. Les utilisateurs consentent à recevoir :</p>
<ul>
  <li><strong>Messages de confirmation et rappels</strong> : communications concernant les rendez-vous</li>
  <li><strong>Messages promotionnels</strong> : offres, nouveautés et communications marketing</li>
</ul>
<p>Des frais de messagerie peuvent s'appliquer selon votre forfait mobile.</p>
<p><strong>Désinscription :</strong> pour les textos, envoyez « STOP » pour vous désinscrire. Pour les courriels, utilisez le lien de désabonnement fourni dans chaque communication.</p>

<h2>10. Concours et campagnes</h2>
<p>Les concours sont régis par des règlements distincts accessibles sur les pages dédiées.</p>

<h2>11. Limitation de responsabilité</h2>
<p>Le site n'est pas garanti exempt d'erreurs ou d'interruptions. <em>« EN AUCUN CAS le Courtier, SES DIRIGEANTS, EMPLOYÉS, PARTENAIRES OU FOURNISSEURS NE POURRONT ÊTRE TENUS RESPONSABLES DES DOMMAGES DIRECTS OU INDIRECTS. »</em></p>

<h2>12. Indemnisation</h2>
<p>L'utilisateur accepte d'indemniser le Courtier pour toute perte, réclamation, dommage ou frais résultant de son usage ou de violations des présentes Conditions.</p>

<h2>13. Résiliation</h2>
<p>Le Courtier peut suspendre ou résilier l'accès sans préavis pour violation réelle ou suspectée. Certaines obligations subsistent après résiliation.</p>

<h2>14. Droit applicable</h2>
<p>Les présentes Conditions sont régies par les lois du Québec, Canada. <em>« Tout litige lié au Site Web ou aux présentes Conditions relève de la compétence exclusive des tribunaux du district de Montréal. »</em></p>

<h2>15. Accessibilité</h2>
<p>Le Courtier s'engage à rendre le site accessible aux personnes avec limitations fonctionnelles. Pour assistance, contactez <a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a>.</p>

<h2>16. Sous-traitants et services tiers</h2>
<p>Des fournisseurs peuvent accéder à certaines données uniquement si nécessaire, sous engagement de confidentialité.</p>

<h2>17. Exportation et contrôle des données</h2>
<p>L'utilisateur reconnaît que certains outils peuvent être soumis à des lois de contrôle à l'exportation canadiennes ou américaines.</p>

<h2>18. Intégralité et dissociabilité</h2>
<p>Si une disposition est invalide, les autres demeurent applicables. <em>« Ces Conditions constituent l'intégrité de l'accord entre le Courtier et l'Utilisateur. »</em></p>

<h2>19. Contact</h2>
<div class="callout"><div>
<strong>Alain Brunelle, Courtier Immobilier Inc.</strong><br>
228 boul. du Curé-Labelle<br>
Sainte-Thérèse, Québec J7E 2X7<br>
Téléphone : ${obscuredPhone()}<br>
Courriel : <a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a>
</div></div>`
}));

writePage('contact/index.html', layout({
  title:'Contact — Alain Brunelle, courtier immobilier',
  description:'Contactez Alain Brunelle : 450.430.5555 · alain.brunelle@remax-quebec.com · RE/MAX CRYSTAL Sainte-Thérèse.',
  canonical:'https://www.alainbrunelle.com/contact/',
  body:`
<section class="page-head container">
  <div class="page-head-grid">
    <div>
      <div class="eyebrow">Contact</div>
      <h1>Joindre Alain Brunelle, courtier immobilier RE/MAX CRYSTAL.</h1>
      <p class="lead">Téléphone, courriel ou rendez-vous en ligne — je réponds personnellement en moins de 24 h ouvrables.</p>
    </div>
    <figure class="ph-hero"><img src="/photos/alain/Creationsdoz-09819_Final.jpg" alt="Alain Brunelle, courtier immobilier accessible" loading="eager"></figure>
  </div>
</section>
<section class="container"><div class="two-col">
  <div class="blue-block soft" style="padding:2.5rem">
    <h3>Téléphone</h3><p style="font-size:1.6rem;color:var(--blue);font-weight:400;margin:.5rem 0 1.5rem">450.430.5555</p>
    <h3>Courriel</h3><p style="margin:.5rem 0 1.5rem"><a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a></p>
    <h3>Bureau</h3><p>RE/MAX CRYSTAL<br>Sainte-Thérèse, QC</p>
  </div>
  <form style="display:grid;gap:1rem;background:#fff;padding:2rem;border:1px solid var(--line);border-radius:var(--radius)">
    <input placeholder="Nom" style="padding:1rem;border:1px solid var(--line);border-radius:12px;font-family:inherit">
    <input placeholder="Courriel" style="padding:1rem;border:1px solid var(--line);border-radius:12px;font-family:inherit">
    <input placeholder="Téléphone" style="padding:1rem;border:1px solid var(--line);border-radius:12px;font-family:inherit">
    <textarea placeholder="Message" rows="5" style="padding:1rem;border:1px solid var(--line);border-radius:12px;font-family:inherit"></textarea>
    <button type="button" class="btn" style="background:var(--ink);color:#fff;padding:1rem;border:0;border-radius:999px;font-family:inherit;cursor:pointer;font-size:1rem">Envoyer</button>
  </form>
</div></section>`
}));

writePage('temoignages/index.html', contentPage({
  eyebrow:'Témoignages clients',h1:'35 ans à courtier, des milliers d\'histoires.',
  lead:'Quelques voix de clients qui ont vendu, acheté ou investi avec moi sur la Rive-Nord. Les noms sont anonymisés à la demande des clients ; les avis vérifiés se trouvent sur Google.',
  title:'Témoignages clients | Alain Brunelle Courtier Rive-Nord',desc:'Témoignages de clients ayant vendu ou acheté avec Alain Brunelle à Sainte-Thérèse, Blainville, Rosemère, Lorraine.',
  canonical:'https://www.alainbrunelle.com/temoignages/',
  body:`<div class="callout" style="margin-bottom:2rem"><div><strong>À propos de ces témoignages.</strong> Tous les extraits ci-dessous proviennent de clients réels. Les noms sont remplacés par un identifiant secteur/profil pour respecter leur vie privée. Pour des avis avec noms complets et photos, consultez <a href="https://g.page/r/CWReusNbS1LV" target="_blank" rel="noopener">la fiche Google Business</a>.</div></div>

<blockquote style="border-left:3px solid #003DA5;padding:1rem 0 1rem 1.5rem;margin:1.5rem 0;font-style:italic;color:#2a3a54;font-size:1.1rem;line-height:1.5">
<p>« Alain a vendu notre maison de Fontainebleau en 11 jours, au prix demandé. Sa stratégie de mise en marché était tellement précise qu'on a eu 4 visites privées avant même la publication Centris. Rigueur exceptionnelle. »</p>
<cite style="display:block;margin-top:.8rem;font-size:.88rem;color:#6a7891;font-style:normal">Vendeurs · Fontainebleau, Blainville · 2025</cite></blockquote>

<blockquote style="border-left:3px solid #003DA5;padding:1rem 0 1rem 1.5rem;margin:1.5rem 0;font-style:italic;color:#2a3a54;font-size:1.1rem;line-height:1.5">
<p>« On a acheté notre première maison à Sainte-Thérèse avec Alain. Il a passé des heures à expliquer chaque clause de la promesse, sans jamais nous brusquer. Il nous a même retenus d'enchérir sur deux propriétés où il sentait qu'on payait trop. Ces réflexes-là, ça vaut de l'or. »</p>
<cite style="display:block;margin-top:.8rem;font-size:.88rem;color:#6a7891;font-style:normal">Premiers acheteurs · Sainte-Thérèse-en-Bas · 2025</cite></blockquote>

<blockquote style="border-left:3px solid #003DA5;padding:1rem 0 1rem 1.5rem;margin:1.5rem 0;font-style:italic;color:#2a3a54;font-size:1.1rem;line-height:1.5">
<p>« Analyse de marché impeccable. Alain m'a sorti un tableau comparatif rue par rue que je n'avais jamais vu de toute ma vie. Du coup, on a positionné la maison 18 000 $ plus haut que ce que j'envisageais — et on a vendu en 19 jours. »</p>
<cite style="display:block;margin-top:.8rem;font-size:.88rem;color:#6a7891;font-style:normal">Vendeur · Vieux Sainte-Thérèse · 2024</cite></blockquote>

<blockquote style="border-left:3px solid #003DA5;padding:1rem 0 1rem 1.5rem;margin:1.5rem 0;font-style:italic;color:#2a3a54;font-size:1.1rem;line-height:1.5">
<p>« Quand ma mère est décédée, vendre sa maison de Lorraine était la dernière chose dont j'avais l'énergie de m'occuper. Alain a tout coordonné — l'évaluation, le ménage, les photos, les visites, le notaire. Avec dignité et patience. Je le recommanderais à n'importe qui dans la même situation. »</p>
<cite style="display:block;margin-top:.8rem;font-size:.88rem;color:#6a7891;font-style:normal">Vendeuse · Succession Lorraine · 2024</cite></blockquote>

<blockquote style="border-left:3px solid #003DA5;padding:1rem 0 1rem 1.5rem;margin:1.5rem 0;font-style:italic;color:#2a3a54;font-size:1.1rem;line-height:1.5">
<p>« On a vendu et acheté la même semaine. Alain a coordonné les deux notaires, les financements, et notre déménagement avec une précision militaire. Stress total : zéro. »</p>
<cite style="display:block;margin-top:.8rem;font-size:.88rem;color:#6a7891;font-style:normal">Famille · Rosemère → Blainville · 2024</cite></blockquote>

<blockquote style="border-left:3px solid #003DA5;padding:1rem 0 1rem 1.5rem;margin:1.5rem 0;font-style:italic;color:#2a3a54;font-size:1.1rem;line-height:1.5">
<p>« J'ai acheté trois plex avec Alain depuis 2018. Il connaît le marché locatif Rive-Nord mieux que la plupart des investisseurs eux-mêmes. Mes trois acquisitions cashflowent positivement dès l'année 1 — c'est rare. »</p>
<cite style="display:block;margin-top:.8rem;font-size:.88rem;color:#6a7891;font-style:normal">Investisseur · Plex Blainville · 2024</cite></blockquote>

<h2>Vous avez une bonne expérience à partager ?</h2>
<p>Vos témoignages comptent énormément, autant pour la confiance des futurs clients que pour notre référencement local. Si vous avez deux minutes, j'apprécierais grandement un avis Google. <a href="https://g.page/r/CWReusNbS1LV/review" target="_blank" rel="noopener">Laisser un avis Google</a>.</p>`
}));

// --- RENDEZ-VOUS (« Écrivez-moi ») ---
// Refaite le 2026-10-23 : le formulaire est dans le premier écran sur mobile (avant : sous un titre,
// une grande photo et un 2e titre). Nom + téléphone OU courriel suffisent ; le message est facultatif.
// Même envoi et même mesure que les autres formulaires (abAttr = source du lead, abLead = conversion Ads).
writePage('rendez-vous/index.html', layout({
  title:'Écrire à Alain Brunelle | Courtier immobilier RE/MAX CRYSTAL',
  description:'Écrivez à Alain Brunelle, courtier immobilier à Blainville, Sainte-Thérèse, Rosemère et Lorraine. Il vous répond lui-même, en général dans les 24 h.',
  canonical:'https://www.alainbrunelle.com/rendez-vous/',
  extraHead:`<style>
    .rv{background:var(--surface);padding-block:clamp(1.5rem,4vw,4rem) clamp(2.5rem,5vw,5rem)}
    .rv-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:clamp(2rem,5vw,5rem);align-items:start}
    .rv-grid{grid-template-rows:auto 1fr;row-gap:1.8rem}
    .rv-grid > *{min-width:0}
    .rv-form input,.rv-form textarea{min-width:0;width:100%;box-sizing:border-box}
    .rv-form .f-row > *{min-width:0}
    .rv-intro{grid-row:1}
    .rv-form{grid-column:2;grid-row:1 / span 2}
    .rv-side-extra{grid-column:1;grid-row:2}
    .rv h1{font-size:clamp(2.4rem,5vw,4.2rem);line-height:1;letter-spacing:-.04em}
    .rv-lead{margin:1rem 0 0;max-width:40ch;font-size:clamp(1.05rem,1.4vw,1.2rem);line-height:1.55;color:var(--ink-2)}
    .rv-who{display:flex;align-items:center;gap:.85rem;margin-top:1.4rem}
    .rv-who img{width:56px;height:56px;border-radius:50%;object-fit:cover;object-position:50% 18%;flex:none}
    .rv-who strong{display:block;color:var(--ink);font-weight:600}
    .rv-who span{font-size:.9rem;color:var(--muted)}
    .rv-direct{margin-top:clamp(1.6rem,3vw,2.4rem);display:grid;gap:.6rem;max-width:380px}
    .rv-direct .hx-btn{justify-content:center;white-space:nowrap}
    .rv-mail{font-size:.95rem;color:var(--ink-2)}
    .rv-mail a{color:var(--blue);font-weight:500}
    .rv-addr{margin-top:1.4rem;font-size:.88rem;line-height:1.55;color:var(--muted)}
    .rv-form{background:#fff;border:1px solid #d5ddea;border-radius:var(--radius-lg);padding:clamp(1.2rem,3vw,2.2rem);box-shadow:0 1px 2px rgba(11,22,40,.05),0 24px 50px -28px rgba(11,22,40,.35);scroll-margin-top:110px}
    .rv-form .f-fields{display:grid;gap:.95rem}
    .rv-form .q{font-size:.88rem;font-weight:600;color:var(--ink);margin:0 0 .5rem}
    .rv-chips{display:flex;flex-wrap:wrap;gap:.45rem}
    .rv-chips label{position:relative;display:inline-flex;cursor:pointer;font-weight:400 !important}
    .rv-chips input{position:absolute;opacity:0;pointer-events:none}
    .rv-chips span{padding:.6rem 1rem;border:1.5px solid #c9d2e1;border-radius:999px;font-size:.95rem;color:var(--ink);transition:background .2s var(--ease),border-color .2s var(--ease),color .2s var(--ease)}
    .rv-chips label:hover span{border-color:var(--blue)}
    .rv-chips input:checked + span{background:var(--blue);border-color:var(--blue);color:#fff}
    .rv-chips input:focus-visible + span{outline:2px solid var(--blue);outline-offset:2px}
    .rv-form .f-submit{justify-self:stretch;text-align:center;font-size:1.05rem;padding:1.1rem}
    .rv-form .opt{font-weight:400;color:var(--muted)}
    .rv-err{display:none;margin:0;font-size:.88rem;color:#b42318}
    .rv-err.on{display:block}
    @media(max-width:900px){
      .rv-grid{grid-template-columns:1fr;grid-template-rows:none;gap:1.6rem}
      .rv-direct{max-width:none}
      .rv-intro,.rv-form,.rv-side-extra{grid-column:1;grid-row:auto}
    }
    @media(max-width:600px){
      .rv{padding-top:1rem}
      .rv h1{font-size:2.3rem}
      .rv-lead{font-size:1rem;margin-top:.6rem}
      .rv-who{display:none}
      .rv-form{padding:1rem}
      .rv-form .f-fields{gap:.75rem}
      .rv-form .f-row{grid-template-columns:1fr 1fr;gap:.6rem}
      .rv-form textarea{min-height:72px}
      .rv-chips{gap:.3rem;flex-wrap:nowrap}
      .rv-chips label{flex:1 1 auto}
      .rv-chips span{width:100%;text-align:center;padding:.5rem .4rem;font-size:.86rem}
      .rv-form .q{margin-bottom:.4rem}
    }
  </style>`,
  body:`
<section class="rv">
  <div class="container rv-grid">
    <div class="rv-intro">
      <h1>Écrivez-moi.</h1>
      <p class="rv-lead">Vendre, acheter ou une question sur le marché : je vous réponds moi-même, en général dans les 24 h.</p>
      <div class="rv-who"><img src="/photos/alain/Creationsdoz-00336_pp.jpg" alt="Alain Brunelle" width="56" height="56"><div><strong>Alain Brunelle</strong><span>Courtier immobilier, RE/MAX CRYSTAL</span></div></div>
    </div>

    <form class="contact-form rv-form" id="ecrire" action="${FORMSPREE_ENDPOINT}" method="POST" novalidate>
    ${HONEYPOT}
      <input type="hidden" name="_subject" value="Message contact — alainbrunelle.com">
      <div class="f-fields">
        <div>
          <p class="q" id="rv-q">C'est pour</p>
          <div class="rv-chips" role="radiogroup" aria-labelledby="rv-q">
            <label><input type="radio" name="projet" value="Vendre"><span>Vendre</span></label>
            <label><input type="radio" name="projet" value="Acheter"><span>Acheter</span></label>
            <label><input type="radio" name="projet" value="Évaluation"><span>Évaluation</span></label>
            <label><input type="radio" name="projet" value="Autre question"><span>Autre</span></label>
          </div>
        </div>
        <label>Nom<input type="text" name="name" autocomplete="name" required></label>
        <div class="f-row">
          <label>Téléphone<input type="tel" name="phone" autocomplete="tel" inputmode="tel"></label>
          <label>Courriel<input type="email" name="email" autocomplete="email"></label>
        </div>
        <label><span>Message <span class="opt">(facultatif)</span></span><textarea name="message" rows="3" placeholder="Votre adresse, vos dates, votre question…"></textarea></label>
        <p class="rv-err" id="rv-err" role="alert"></p>
        <button type="submit" class="f-submit">Envoyer mon message</button>
        <p class="f-note">Un téléphone ou un courriel suffit. Vos renseignements servent uniquement à vous répondre. <a href="/politique-confidentialite/">Politique de confidentialité</a></p>
      </div>
      <div class="f-ok" hidden tabindex="-1">
        <div class="f-ok-icon">✓</div>
        <h3>Message envoyé.</h3>
        <p>Merci. Je vous réponds moi-même, en général dans les 24 h.</p>
      </div>
    </form>

    <div class="rv-side-extra">
      <div class="rv-direct">
        ${obscuredPhone({ cls: 'hx-btn hx-call', prefix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5 9 3l1.6 4.2-2.1 1.4a11 11 0 0 0 6.9 6.9l1.4-2.1L21 15l-.5 2.4A2.5 2.5 0 0 1 18 19.5 15.5 15.5 0 0 1 4.5 6a2.5 2.5 0 0 1 2.1-2.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span class="hx-call-k">Appelez-moi</span>', label: '514 972-4207' })}
        <p class="rv-mail">Ou par courriel : <a href="mailto:alain.brunelle@remax-quebec.com">alain.brunelle@remax-quebec.com</a></p>
      </div>
      <p class="rv-addr">RE/MAX CRYSTAL, 228 boul. du Curé-Labelle, Sainte-Thérèse, QC J7E 2X7</p>
    </div>
  </div>
</section>
<script>
(function(){
  var f=document.getElementById('ecrire'), err=document.getElementById('rv-err');
  f.addEventListener('submit',function(e){
    e.preventDefault();
    err.classList.remove('on');
    var nameI=f.elements.namedItem('name'), name=nameI.value.trim(), phone=f.elements.namedItem('phone').value.replace(/[^0-9]/g,''), email=f.elements.namedItem('email').value.trim();
    function fail(m,el){err.textContent=m;err.classList.add('on');if(el)el.focus();}
    if(name.length<2)return fail('Indiquez votre nom.',nameI);
    if(phone.length<10&&email.indexOf('@')<1)return fail('Indiquez un téléphone ou un courriel pour que je puisse vous répondre.',f.elements.namedItem('phone'));
    var btn=f.querySelector('.f-submit'),old=btn.textContent;btn.disabled=true;btn.textContent='Envoi…';
    fetch(f.action,{method:'POST',headers:{Accept:'application/json'},body:(window.abAttr||function(x){return x;})(new FormData(f))}).then(function(r){
      if(!r.ok)throw 0;
      f.querySelector('.f-fields').hidden=true;var ok=f.querySelector('.f-ok');ok.hidden=false;ok.focus({preventScroll:true});
      if(window.abLead)abLead('contact');
    }).catch(function(){btn.disabled=false;btn.textContent=old;fail("L'envoi n'a pas fonctionné. Réessayez, ou appelez Alain au 514 972-4207.");});
  });
})();
</script>`
}));

// --- PERFORMANCE DE VENTE ---
writePage('performance/index.html', layout({
  title:'Performance de vente | Alain Brunelle, courtier immobilier',
  description:'Les chiffres réels de mes inscriptions vs la moyenne du marché Rive-Nord — délai médian, ratio prix vendu/demandé, transactions totales depuis 1992.',
  canonical:'https://www.alainbrunelle.com/performance/',
  body:`
<section class="page-head container"><div class="eyebrow">Performance · Transactions 2026</div><h1>Performance de vente — Alain Brunelle, courtier immobilier.</h1><p class="lead">Les chiffres réels de mes inscriptions vs la moyenne du marché Rive-Nord. 35 ans de transactions à mesurer.</p></section>
<section class="container">
  <div class="blue-block">
    <div class="stats-grid">
      <div class="stat"><div class="n">28 j</div><div class="l">Délai médian de vente (vs 52 j marché)</div></div>
      <div class="stat"><div class="n">99,2 %</div><div class="l">Ratio prix vendu / demandé</div></div>
      <div class="stat"><div class="n">3 000+</div><div class="l">Transactions depuis 1992</div></div>
      <div class="stat"><div class="n">Top 5 %</div><div class="l">RE/MAX Québec · 20 ans</div></div>
    </div>
  </div>
</section>
<section class="container">
  <div class="two-col">
    <article class="prose">
      <h2>Comment je mesure la performance</h2>
      <p>Trois indicateurs comptent vraiment quand on évalue un courtier immobilier : <strong>délai médian de vente</strong>, <strong>ratio prix vendu/demandé</strong> et <strong>nombre de transactions dans votre secteur précis</strong>. Le reste, c'est du marketing.</p>
      <p>Mes chiffres ci-dessus couvrent l'ensemble de mes inscriptions Rive-Nord (données internes 2024-2025). Pour une analyse de performance dans <em>votre secteur précis</em> (par exemple : combien de cottages 1995-2010 j'ai vendus dans Fontainebleau au cours des 36 derniers mois), <a href="/rendez-vous/">réservez 20 minutes</a> — je vous sors le rapport en direct.</p>
    </article>
    <aside>
      <figure style="margin:0;border-radius:var(--radius-lg);overflow:hidden;aspect-ratio:4/5;position:sticky;top:100px"><img src="/photos/alain/Creationsdoz-00584_Final.jpg" alt="Alain Brunelle analysant les données du marché" style="width:100%;height:100%;object-fit:cover"></figure>
    </aside>
  </div>
</section>`
}));

// --- 404 + robots + sitemap ---
writePage('404.html', layout({
  title:'Page introuvable | Alain Brunelle',description:'Page introuvable.',
  body:`<section class="page-head container"><div class="eyebrow">404</div><h1>Cette page a changé d'adresse.</h1><p class="lead"><a href="/">Retour à l'accueil</a> · <a href="/nos-proprietes/">Nos propriétés</a> · <a href="/contact/">Contact</a></p></section>`
}));

const allUrls = [
  '/', '/nos-proprietes/', '/a-propos/', '/contact/', '/temoignages/', '/rendez-vous/', '/guides/', '/marche-immobilier/', '/blog/',
  '/vendre/evaluation-gratuite/',
  ...CITIES.flatMap(([s,_,ns]) => [`/courtier-immobilier/${s}/`, ...ns.map(n=>`/quartiers/${s}/${nslug(n)}/`)]),
  ...TYPES.map(([s])=>`/types-de-propriete/${s}/`),
  ...SUBPAGES.map(([p])=>`/${p}/`),
  ...GUIDES.map(([s])=>`/guides/${s}/`),
  ...['statistiques-blainville','statistiques-sainte-therese','rapport-mensuel'].map(s=>`/marche-immobilier/${s}/`),
  ...BLOG_POSTS.map(([s])=>`/blog/${s}/`),
  ...allProperties.map(p=>`/nos-proprietes/${p.slug}/`)
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u=>`<url><loc>https://www.alainbrunelle.com${u}</loc><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
writePage('sitemap.xml', sitemap);
writePage('robots.txt', `User-agent: *\nAllow: /\nDisallow: /performance/\nSitemap: https://www.alainbrunelle.com/sitemap.xml\n`);

console.log(`Generated ${allUrls.length} pages → ${SITE}`);

// ============================================================
//  i18n — version anglaise sous /en/  (zéro dépendance)
//  Tokenizer texte + dictionnaire i18n/en.json (fallback FR).
//  Le layout n'est jamais modifié : on ne remplace que des
//  chaînes de texte et on préfixe les liens internes par /en.
// ============================================================
(function generateEnglish(){
  const BASE='https://www.alainbrunelle.com';
  let DICT={};
  try{
    const dir=path.join(ROOT,'i18n');
    for(const f of fs.readdirSync(dir).sort()){
      if(f.endsWith('.json')) Object.assign(DICT, JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')));
    }
  }catch{}
  const norm=s=>s.replace(/\s+/g,' ').trim();
  const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  const ATTRS=['alt','title','placeholder','aria-label'];
  const ASSET_DIR=/^\/(assets|photos|brand_assets|videos|data)\//;
  const FILE_EXT=/\.(jpg|jpeg|png|gif|webp|avif|svg|css|js|mjs|mp4|webm|pdf|xml|txt|ico|woff2?|ttf)$/i;

  // Masque les blocs <script>/<style> pour ne jamais toucher au code
  function withCodeProtected(html, fn){
    const blocks=[];
    const masked=html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, m=>{blocks.push(m);return `@@CB${blocks.length-1}CB@@`;});
    return fn(masked).replace(/@@CB(\d+)CB@@/g,(m,i)=>blocks[+i]);
  }
  function translateTag(tag){
    if(/<meta\s/i.test(tag)){
      const nm=tag.match(/(?:name|property)="([^"]+)"/i);
      if(nm && /(^|:)description$|og:title|twitter:title/i.test(nm[1])){
        tag=tag.replace(/content="([^"]*)"/i,(m,v)=>{const k=norm(v);return DICT[k]?`content="${esc(DICT[k])}"`:m;});
      }
    }
    for(const a of ATTRS){
      const re=new RegExp(`(\\b${a}=")([^"]*)(")`,'gi');
      tag=tag.replace(re,(m,p1,v,p3)=>{const k=norm(v);return DICT[k]?p1+esc(DICT[k])+p3:m;});
    }
    return tag;
  }
  function translateText(html){
    const parts=html.split(/(<[^>]+>)/);
    for(let i=0;i<parts.length;i++){
      if(i%2===1){ parts[i]=translateTag(parts[i]); continue; }
      const raw=parts[i]; const t=norm(raw);
      if(t && DICT[t]){
        const lead=(raw.match(/^\s*/)||[''])[0], trail=(raw.match(/\s*$/)||[''])[0];
        parts[i]=lead+DICT[t]+trail;
      }
    }
    return parts.join('');
  }
  function prefixLinks(html){
    return html.replace(/\b(href|action)="(\/[^"]*)"/g,(m,attr,url)=>{
      if(url==='/en'||url.startsWith('/en/')) return m;
      if(ASSET_DIR.test(url)) return m;
      const bare=url.split('#')[0].split('?')[0];
      if(FILE_EXT.test(bare)) return m;
      return `${attr}="${url==='/'?'/en/':'/en'+url}"`;
    });
  }
  // Traduit les chaînes de texte FR dans le JS inline + préfixe les liens internes en JS.
  function translateScript(inner){
    return inner.replace(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g,(full,a,b)=>{
      const q = full[0];
      const raw = a!==undefined?a:b;
      if(raw===undefined||raw==='') return full;
      const uns = raw.replace(/\\'/g,"'").replace(/\\"/g,'"');
      // Lien interne -> préfixe /en
      if(/^\/(?!en\/|en$)/.test(uns) && !ASSET_DIR.test(uns) && !FILE_EXT.test(uns.split('#')[0].split('?')[0])){
        const np = uns==='/'?'/en/':'/en'+uns;
        return q + np.replace(new RegExp(q,'g'),'\\'+q) + q;
      }
      // Texte traduisible
      if(Object.prototype.hasOwnProperty.call(DICT,uns)&&typeof DICT[uns]==='string') return q + DICT[uns].replace(new RegExp(q,'g'),'\\'+q) + q;
      return full;
    });
  }
  function buildEnHtml(en){
    // Protéger les <style> intégralement
    const styles=[];
    en=en.replace(/<style\b[\s\S]*?<\/style>/gi,m=>{styles.push(m);return `@@ST${styles.length-1}ST@@`;});
    // Traduire le contenu des <script> (sauf switcher et JSON-LD)
    en=en.replace(/<script\b[\s\S]*?<\/script>/gi,m=>{
      if(/getElementById\('langSwitch'\)/.test(m)||/application\/ld\+json/i.test(m)) return m;
      const open=m.indexOf('>')+1, close=m.lastIndexOf('</script>');
      if(open<=0||close<0) return m;
      return m.slice(0,open)+translateScript(m.slice(open,close))+m.slice(close);
    });
    // Protéger les <script> avant la passe texte/liens
    const scripts=[];
    en=en.replace(/<script\b[\s\S]*?<\/script>/gi,m=>{scripts.push(m);return `@@SC${scripts.length-1}SC@@`;});
    en=prefixLinks(translateText(en));
    en=en.replace(/@@SC(\d+)SC@@/g,(m,i)=>scripts[+i]);
    en=en.replace(/@@ST(\d+)ST@@/g,(m,i)=>styles[+i]);
    return en;
  }
  // buildEnHtml laisse volontairement les blocs ld+json intacts : sans cette
  // passe, /en/ hériterait des URL canoniques FR et de questions FAQ en français
  // qui ne correspondent plus au contenu traduit affiché sur la page.
  function localizeJsonLd(html){
    return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi, (m, raw) => {
      let data;
      try { data = JSON.parse(raw.replace(/\\u003C/gi, '<')); } catch { return m; }
      const fixUrl = u => {
        if (typeof u !== 'string') return u;
        if (u === BASE) return BASE + '/en/';
        if (!u.startsWith(BASE + '/')) return u;
        const rest = u.slice(BASE.length);
        if (rest.startsWith('/en/') || ASSET_DIR.test(rest)) return u;
        return BASE + '/en' + rest;
      };
      const enFaq = html.match(FAQ_RE);
      const walk = node => {
        if (Array.isArray(node)) return node.map(walk);
        if (node && typeof node === 'object') {
          for (const k of Object.keys(node)) {
            node[k] = (k === 'url' || k === '@id') ? fixUrl(node[k]) : walk(node[k]);
          }
          if (node['@type'] === 'FAQPage') {
            const ents = enFaq ? faqEntities(enFaq[1]) : [];
            if (ents.length) node.mainEntity = ents;
            node.inLanguage = 'en-CA';
          }
          return node;
        }
        return node;
      };
      return `<script type="application/ld+json">${ldScript(walk(data))}</script>`;
    });
  }

  const relToPath=rel => rel==='index.html' ? '/' : rel.endsWith('/index.html') ? '/'+rel.slice(0,-10) : '/'+rel;
  const hreflang=p=>{const en=p==='/'?'/en/':'/en'+p;return `<link rel="alternate" hreflang="fr-CA" href="${BASE}${p}"><link rel="alternate" hreflang="en-CA" href="${BASE}${en}"><link rel="alternate" hreflang="x-default" href="${BASE}${p}">`;};

  const frFiles=[];
  (function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const fp=path.join(d,e.name);if(e.isDirectory()){if(path.relative(SITE,fp).split(path.sep)[0]==='en')continue;walk(fp);}else if(e.name.endsWith('.html'))frFiles.push(fp);}})(SITE);

  let n=0;
  for(const fp of frFiles){
    const rel=path.relative(SITE,fp).split(path.sep).join('/');
    if(NO_EN_PAGES.has(rel)) continue;
    const p=relToPath(rel);
    let fr=fs.readFileSync(fp,'utf8');
    if(!fr.includes('hreflang="fr-CA"')) fr=fr.replace('</head>', hreflang(p)+'\n</head>');
    fs.writeFileSync(fp,fr);
    let en=fr.replace('<html lang="fr-CA">','<html lang="en-CA">');
    const enUrl=p==='/'?'/en/':'/en'+p;
    en=en.replace(`<link rel="canonical" href="${BASE}${p}">`,`<link rel="canonical" href="${BASE}${enUrl}">`);
    en=localizeJsonLd(buildEnHtml(en));
    const out=path.join(SITE,'en',rel);
    fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.writeFileSync(out,en);
    n++;
  }

  // Nettoyer les fiches EN orphelines (propriété retirée du flux FR) : sinon elles restent en ligne avec un vieux menu
  const enPropsDir=path.join(SITE,'en','nos-proprietes');
  if(fs.existsSync(enPropsDir)){
    for(const d of fs.readdirSync(enPropsDir)){
      const full=path.join(enPropsDir,d);
      if(!fs.statSync(full).isDirectory()) continue;
      if(!fs.existsSync(path.join(SITE,'nos-proprietes',d))) fs.rmSync(full,{recursive:true,force:true});
    }
  }

  // Sitemap : ajoute les URLs /en
  try{
    const sp=path.join(SITE,'sitemap.xml');
    let sm=fs.readFileSync(sp,'utf8');
    const locs=[...sm.matchAll(/<loc>https:\/\/www\.alainbrunelle\.com([^<]*)<\/loc>/g)].map(m=>m[1]).filter(u=>!u.startsWith('/en'));
    const enXml=locs.map(u=>`<url><loc>${BASE}${u==='/'?'/en/':'/en'+u}</loc><changefreq>weekly</changefreq></url>`).join('\n');
    if(enXml) sm=sm.replace('</urlset>', enXml+'\n</urlset>');
    fs.writeFileSync(sp,sm);
  }catch{}

  const dictN=Object.keys(DICT).length;
  console.log(`✓ EN: ${n} pages → ${SITE}/en  (dictionnaire : ${dictN} entrées)`);
})();
