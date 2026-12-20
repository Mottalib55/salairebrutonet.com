const PSS_MENSUEL = 4005;
const PSS_ANNUEL = 48060;
const SMIC_MENSUEL_BRUT = 1897.35; // 12,51 EUR/h depuis le 1er decembre 2026
const SMIC_MENSUEL_JANVIER = 1823.03; // SMIC du 1er janvier, reference de la reduction generale
function calculerCotisationsSalariales(brutMensuel, statut, options) {
options = options || {};
const isCadre = statut === 'cadre';
const isAlsaceMoselle = options.alsaceMoselle || false;
const PSS = options.pss || PSS_MENSUEL; // plafond de l'annee : 4075 annonce pour 2027
const t1 = Math.min(brutMensuel, PSS);
// Tranche 2 : de 1 à 8 plafonds ; CSG-CRDS : abattement de 1,75 % dans la limite de 4 plafonds (service-public F2302)
const t2 = Math.min(Math.max(0, brutMensuel - PSS), 7 * PSS);
const assietteCsgCrds = Math.min(brutMensuel, 4 * PSS) * 0.9825 + Math.max(0, brutMensuel - 4 * PSS);
const cotisations = {
vieillessePlafonnee: { taux: 0.069, montant: t1 * 0.069, label: 'Vieillesse plafonnée', assiette: 'Tranche 1' },
vieillesseDeplafonee: { taux: 0.004, montant: brutMensuel * 0.004, label: 'Vieillesse déplafonnée', assiette: 'Totalité' },
agircArrcoT1: { taux: 0.0315, montant: t1 * 0.0315, label: 'AGIRC-ARRCO T1', assiette: 'Tranche 1' },
agircArrcoT2: { taux: 0.0864, montant: t2 * 0.0864, label: 'AGIRC-ARRCO T2', assiette: 'Tranche 2' },
cegT1: { taux: 0.0086, montant: t1 * 0.0086, label: 'CEG T1', assiette: 'Tranche 1' },
cegT2: { taux: 0.0108, montant: t2 * 0.0108, label: 'CEG T2', assiette: 'Tranche 2' },
csgDeductible: { taux: 0.068, montant: assietteCsgCrds * 0.068, label: 'CSG déductible', assiette: '98,25% du brut (jusqu\'à 4 PASS)' },
csgNonDeductible: { taux: 0.024, montant: assietteCsgCrds * 0.024, label: 'CSG non déductible', assiette: '98,25% du brut (jusqu\'à 4 PASS)' },
crds: { taux: 0.005, montant: assietteCsgCrds * 0.005, label: 'CRDS', assiette: '98,25% du brut (jusqu\'à 4 PASS)' },
};
if (brutMensuel > PSS) {
cotisations.cet = { taux: 0.0014, montant: (t1 + t2) * 0.0014, label: 'CET', assiette: 'Tranches 1 et 2' };
}
if (isCadre) {
cotisations.apec = { taux: 0.00024, montant: Math.min(brutMensuel, PSS * 4) * 0.00024, label: 'APEC (cadre)', assiette: 'Jusqu\'à 4 PSS' };
}
if (isAlsaceMoselle) {
cotisations.alsaceMoselle = { taux: 0.013, montant: brutMensuel * 0.013, label: 'Maladie Alsace-Moselle', assiette: 'Totalité' };
}
let total = 0;
for (const key in cotisations) {
total += cotisations[key].montant;
}
return { detail: cotisations, total };
}
function calculerCotisationsPatronales(brutMensuel) {
const t1 = Math.min(brutMensuel, PSS_MENSUEL);
const t2 = Math.min(Math.max(0, brutMensuel - PSS_MENSUEL), 7 * PSS_MENSUEL);
const cotisations = {
maladie: { taux: 0.13, montant: brutMensuel * 0.13, label: 'Maladie', assiette: 'Totalité' },
vieillessePlafonnee: { taux: 0.0855, montant: t1 * 0.0855, label: 'Vieillesse plafonnée', assiette: 'Tranche 1' },
vieillesseDeplafonee: { taux: 0.0211, montant: brutMensuel * 0.0211, label: 'Vieillesse déplafonnée', assiette: 'Totalité' },
allocFamiliales: { taux: 0.0525, montant: brutMensuel * 0.0525, label: 'Allocations familiales', assiette: 'Totalité' },
chômage: { taux: 0.0425, montant: Math.min(brutMensuel, PSS_MENSUEL * 4) * 0.0425, label: 'Chômage et AGS', assiette: 'Jusqu\'à 4 PSS' },
agircArrcoT1: { taux: 0.0472, montant: t1 * 0.0472, label: 'AGIRC-ARRCO T1', assiette: 'Tranche 1' },
agircArrcoT2: { taux: 0.1295, montant: t2 * 0.1295, label: 'AGIRC-ARRCO T2', assiette: 'Tranche 2' },
atmp: { taux: 0.01, montant: brutMensuel * 0.01, label: 'AT/MP (taux moyen)', assiette: 'Totalité' },
cegT1: { taux: 0.0129, montant: t1 * 0.0129, label: 'CEG T1', assiette: 'Tranche 1' },
cegT2: { taux: 0.0162, montant: t2 * 0.0162, label: 'CEG T2', assiette: 'Tranche 2' },
cet: { taux: 0.0021, montant: brutMensuel > PSS_MENSUEL ? (t1 + t2) * 0.0021 : 0, label: 'CET', assiette: 'Tranches 1 et 2' },
};
// Reduction generale degressive unique (2026) : en dessous de 3 SMIC
if (brutMensuel > 0 && brutMensuel < SMIC_MENSUEL_JANVIER * 3) {
const coef = Math.min(0.3981, 0.02 + 0.3781 * Math.pow(0.5 * (3 * SMIC_MENSUEL_JANVIER / brutMensuel - 1), 1.75));
cotisations.reductionGenerale = { taux: -coef, montant: -brutMensuel * coef, label: 'Réduction générale dégressive', assiette: 'Totalité' };
}
let total = 0;
for (const key in cotisations) {
total += cotisations[key].montant;
}
return { detail: cotisations, total };
}
function estimerImpotRevenu(netImposableAnnuel, nbParts, partsBase) {
nbParts = nbParts || 1;
partsBase = partsBase || 1;
const tranches = [
{ min: 0, max: 11600, taux: 0 },
{ min: 11600, max: 29579, taux: 0.11 },
{ min: 29579, max: 84577, taux: 0.30 },
{ min: 84577, max: 181917, taux: 0.41 },
{ min: 181917, max: Infinity, taux: 0.45 },
];
var revenuParPart = netImposableAnnuel / nbParts;
var impotParPart = 0;
for (var i = 0; i < tranches.length; i++) {
var tranche = tranches[i];
if (revenuParPart <= tranche.min) break;
var base = Math.min(revenuParPart, tranche.max) - tranche.min;
impotParPart += base * tranche.taux;
}
var impotQF = impotParPart * nbParts;
// Plafonnement du quotient familial : calcul sans QF (avec partsBase seulement)
var demiPartsSupp = nbParts - partsBase;
if (demiPartsSupp > 0) {
var revenuParPartBase = netImposableAnnuel / partsBase;
var impotSansQF = 0;
for (var j = 0; j < tranches.length; j++) {
var tr = tranches[j];
if (revenuParPartBase <= tr.min) break;
var b = Math.min(revenuParPartBase, tr.max) - tr.min;
impotSansQF += b * tr.taux;
}
impotSansQF = impotSansQF * partsBase;
// Plafond : 1 807 EUR par demi-part supplémentaire
var plafondReduction = 1807 * (demiPartsSupp / 0.5);
var reductionQF = impotSansQF - impotQF;
if (reductionQF > plafondReduction) {
impotQF = impotSansQF - plafondReduction;
}
}
// Decote : 897 EUR (personne seule) ou 1 483 EUR (couple) moins 45,25 % de l'impot
var decote = (partsBase >= 2 ? 1483 : 897) - 0.4525 * impotQF;
if (decote > 0) impotQF = Math.max(0, impotQF - decote);
return Math.max(0, Math.round(impotQF));
}
function calculerNbParts(situation, nbEnfants) {
situation = situation || 'single';
nbEnfants = nbEnfants || 0;
var partsBase = situation === 'couple' ? 2 : 1;
var partsEnfants = 0;
if (nbEnfants <= 2) {
partsEnfants = nbEnfants * 0.5;
} else {
partsEnfants = 1 + (nbEnfants - 2) * 1;
}
return { nbParts: partsBase + partsEnfants, partsBase: partsBase };
}
function calculerBrutVersNet(brutMensuel, statut, tempsTravail, options) {
statut = statut || 'non-cadre';
tempsTravail = tempsTravail != null ? tempsTravail : 1;
options = options || {};
var nbParts = options.nbParts || 1;
var partsBase = options.partsBase || 1;
const brutEffectif = brutMensuel * tempsTravail;
const salariales = calculerCotisationsSalariales(brutEffectif, statut, options);
const patronales = calculerCotisationsPatronales(brutEffectif);
const netAvantImpot = brutEffectif - salariales.total;
const csgNonDed = salariales.detail.csgNonDeductible.montant;
const crds = salariales.detail.crds.montant;
const netImposableMensuel = brutEffectif - salariales.total + csgNonDed + crds;
const netImposableAnnuel = netImposableMensuel * 12;
const abattement = Math.min(Math.max(netImposableAnnuel * 0.1, 509), 14555);
const netImposableApresAbattement = netImposableAnnuel - abattement;
const impotAnnuel = estimerImpotRevenu(netImposableApresAbattement, nbParts, partsBase);
const impotMensuel = Math.round(impotAnnuel / 12);
const netApresImpot = netAvantImpot - impotMensuel;
const coutEmployeur = brutEffectif + patronales.total;
return {
brutMensuel: brutEffectif,
brutAnnuel: brutEffectif * 12,
netAvantImpot: Math.round(netAvantImpot * 100) / 100,
netApresImpot: Math.round(netApresImpot * 100) / 100,
netImposableMensuel: Math.round(netImposableMensuel * 100) / 100,
impotMensuel,
impotAnnuel,
coutEmployeur: Math.round(coutEmployeur * 100) / 100,
detailCotisationsSalariales: salariales.detail,
detailCotisationsPatronales: patronales.detail,
totalSalarial: Math.round(salariales.total * 100) / 100,
totalPatronal: Math.round(patronales.total * 100) / 100,
tauxCotisationsSalariales: Math.round((salariales.total / brutEffectif) * 1000) / 10,
};
}
// Net avant impôt d'une prime ajoutée à un salaire mensuel. La prime est lissée sur 12 mois,
// comme la régularisation annuelle du plafond de la Sécurité sociale.
function calculerPrimeNette(primeBrute, salaireBrutMensuel, statut, options) {
var net = function (b) { return b - calculerCotisationsSalariales(b, statut, options).total; };
return Math.round((net(salaireBrutMensuel + primeBrute / 12) - net(salaireBrutMensuel)) * 12 * 100) / 100;
}
// Bulletin du mois de versement, sans puis avec la prime, et leur écart ligne à ligne.
// Même hypothèse que calculerPrimeNette (prime lissée sur 12 mois). tauxPas : 0,075 pour 7,5 %, ou null.
// Comme sur un bulletin, les cotisations sont arrondies au centime et le net est le brut moins les
// cotisations ; « avec » = « sans » + « écart » : l'écart affiché est exactement la différence des deux bulletins.
function calculerFichePrime(primeBrute, salaireBrutMensuel, statut, tauxPas) {
var c2 = function (x) { return Math.round(x * 100 + 1e-7) / 100; }; // demi-centime arrondi vers le haut, malgré les flottants
var ligne = function (b) {
var c = calculerCotisationsSalariales(b, statut);
return { brut: b, cotisations: c.total, net: b - c.total,
imposable: b - c.total + c.detail.csgNonDeductible.montant + c.detail.crds.montant };
};
var base = ligne(salaireBrutMensuel), lisse = ligne(salaireBrutMensuel + primeBrute / 12);
var sans = {}, avec = {}, ecart = {};
['brut', 'cotisations', 'imposable'].forEach(function (k) {
sans[k] = c2(base[k]);
ecart[k] = c2((lisse[k] - base[k]) * 12);
});
sans.net = c2(sans.brut - sans.cotisations);
ecart.net = c2(ecart.brut - ecart.cotisations);
var avecPas = typeof tauxPas === 'number' && isFinite(tauxPas);
sans.impot = avecPas ? c2(sans.imposable * tauxPas) : null;
ecart.impot = avecPas ? c2(ecart.imposable * tauxPas) : null;
sans.netApresImpot = avecPas ? c2(sans.net - sans.impot) : null;
ecart.netApresImpot = avecPas ? c2(ecart.net - ecart.impot) : null;
Object.keys(sans).forEach(function (k) { avec[k] = sans[k] === null ? null : c2(sans[k] + ecart[k]); });
return { sans: sans, avec: avec, ecart: ecart };
}
function calculerNetVersBrut(netMensuelCible, statut, tempsTravail, options) {
statut = statut || 'non-cadre';
tempsTravail = tempsTravail != null ? tempsTravail : 1;
options = options || {};
let brutEstime = netMensuelCible * 1.3;
for (let i = 0; i < 50; i++) {
const résultat = calculerBrutVersNet(brutEstime, statut, tempsTravail, options);
const diff = résultat.netAvantImpot - netMensuelCible;
if (Math.abs(diff) < 0.01) break;
brutEstime -= diff * 0.7;
}
return calculerBrutVersNet(brutEstime, statut, tempsTravail, options);
}
function calculerNetApresImpotVersBrut(netApresImpotCible, statut, tempsTravail, options) {
statut = statut || 'non-cadre';
tempsTravail = tempsTravail != null ? tempsTravail : 1;
options = options || {};
let brutEstime = netApresImpotCible * 1.5;
for (let i = 0; i < 80; i++) {
const résultat = calculerBrutVersNet(brutEstime, statut, tempsTravail, options);
const diff = résultat.netApresImpot - netApresImpotCible;
if (Math.abs(diff) < 0.01) break;
brutEstime -= diff * 0.5;
}
return calculerBrutVersNet(brutEstime, statut, tempsTravail, options);
}
function formatMoney(val) {
if (val == null || isNaN(val)) return '0 €';
return Math.round(val).toLocaleString('fr-FR') + ' €';
}
function formatMoneyPrecis(val) {
if (val == null || isNaN(val)) return '0,00 €';
return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}
