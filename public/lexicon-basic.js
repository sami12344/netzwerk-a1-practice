// Basic German words written for this site (not taken from any book): grammar words with every form they appear in,
// and everyday A1 words the course vocabulary does not list. English and Bengali meanings are AI-written.

const B = [];
/** forms: "form=english note=bengali note; ..." */
const word = (lemma, pos, en, bn, forms) => forms.split(';').map((x) => x.trim()).filter(Boolean).forEach((x) => {
  const [form, ne, nb] = x.split('=');
  B.push({ form, lemma, pos, en, bn, note: ne ? { en: ne, bn: nb || '' } : null });
});

// ------------------------------------------------------------------ articles
word('der/die/das', 'art', 'the', '(নির্দিষ্ট আর্টিকেল) টি/টা', 'der=masculine nominative; also feminine dative=পুংলিঙ্গ কর্তা; স্ত্রীলিঙ্গ ডেটিভও'.replace('; also', ', also').replace('; স্ত্রী', ', স্ত্রী')
  + ';die=feminine or plural=স্ত্রীলিঙ্গ বা বহুবচন;das=neuter=ক্লীবলিঙ্গ;den=masculine accusative, or plural dative=পুংলিঙ্গ কর্ম (Akkusativ), বা বহুবচন ডেটিভ;dem=masculine/neuter dative=পুং/ক্লীবলিঙ্গ ডেটিভ;des=masculine/neuter genitive=পুং/ক্লীবলিঙ্গ জেনিটিভ');
const EIN = (stem, lemma, pos, en, bn, zero = true) => word(lemma, pos, en, bn, [
  zero ? `${stem}=masculine nominative or neuter=পুংলিঙ্গ কর্তা বা ক্লীবলিঙ্গ` : '', `${stem}e=feminine or plural=স্ত্রীলিঙ্গ বা বহুবচন`, `${stem}en=masculine accusative, or plural dative=পুংলিঙ্গ কর্ম (Akkusativ), বা বহুবচন ডেটিভ`,
  `${stem}em=masculine/neuter dative=পুং/ক্লীবলিঙ্গ ডেটিভ`, `${stem}er=feminine dative (or masculine ending)=স্ত্রীলিঙ্গ ডেটিভ (বা পুংলিঙ্গ প্রত্যয়)`, `${stem}es=neuter ending, or genitive=ক্লীবলিঙ্গ প্রত্যয়, বা জেনিটিভ`].join(';'));
EIN('ein', 'ein', 'art', 'a, an; one', 'একটি, এক');
EIN('kein', 'kein', 'art', 'no, not a', 'কোনো … না, নয়');
EIN('mein', 'mein', 'pron', 'my', 'আমার'); EIN('dein', 'dein', 'pron', 'your (informal)', 'তোমার'); EIN('sein', 'sein', 'pron', 'his, its', 'তার (পুং), এর');
EIN('ihr', 'ihr', 'pron', 'her, their', 'তার (স্ত্রী), তাদের'); EIN('Ihr', 'Ihr', 'pron', 'your (formal)', 'আপনার'); EIN('unser', 'unser', 'pron', 'our', 'আমাদের');
word('euer', 'pron', 'your (to several friends)', 'তোমাদের', 'euer=masculine or neuter=পুং বা ক্লীবলিঙ্গ;eure=feminine or plural=স্ত্রীলিঙ্গ বা বহুবচন;euren=masculine accusative=পুংলিঙ্গ কর্ম;eurem=dative=ডেটিভ;eurer=feminine dative=স্ত্রীলিঙ্গ ডেটিভ');
EIN('dies', 'dieser', 'pron', 'this, these', 'এই, এগুলো', false); EIN('jed', 'jeder', 'pron', 'every, each', 'প্রতি, প্রত্যেক', false); EIN('welch', 'welcher', 'q', 'which', 'কোন', false);
EIN('ander', 'anderer', 'adj', 'other', 'অন্য', false); EIN('all', 'alle', 'pron', 'all', 'সব, সবাই', false); EIN('viel', 'viel', 'adj', 'much, many', 'অনেক', false); EIN('beid', 'beide', 'pron', 'both', 'দুজনেই, উভয়', false);

// ------------------------------------------------------------------ pronouns
word('ich', 'pron', 'I', 'আমি', 'mich=accusative: me=কর্ম: আমাকে;mir=dative: to/for me=ডেটিভ: আমাকে, আমার জন্য');
word('du', 'pron', 'you (informal)', 'তুমি', 'dich=accusative: you=কর্ম: তোমাকে;dir=dative: to/for you=ডেটিভ: তোমাকে, তোমার জন্য');
word('er', 'pron', 'he', 'সে (পুং)', 'ihn=accusative: him=কর্ম: তাকে;ihm=dative: to/for him=ডেটিভ: তাকে');
word('sie', 'pron', 'she', 'সে (স্ত্রী)', 'ihr=dative: to/for her=ডেটিভ: তাকে (স্ত্রী)');
word('sie', 'pron', 'they', 'তারা', 'ihnen=dative: to/for them=ডেটিভ: তাদের');
word('wir', 'pron', 'we', 'আমরা', 'uns=us; accusative and dative=আমাদের (কর্ম ও ডেটিভ)'.replace('us; ', 'us, '));
word('ihr', 'pron', 'you (several friends)', 'তোমরা', 'euch=you, accusative and dative=তোমাদের (কর্ম ও ডেটিভ)');
word('Sie', 'pron', 'you (formal)', 'আপনি', 'Ihnen=dative: to/for you (formal)=ডেটিভ: আপনাকে');
word('sich', 'pron', 'himself, herself, themselves, yourself (formal)', 'নিজেকে, নিজেদের', 'sich=reflexive: the action goes back to the subject=আত্মবাচক: কাজ নিজের উপর');
word('wer', 'q', 'who', 'কে', 'wen=accusative: whom=কর্ম: কাকে;wem=dative: to/with whom=ডেটিভ: কাকে, কার সাথে;wessen=genitive: whose=কার');

// ------------------------------------------------------------------ preposition + article in one word
for (const [f, a, en, bn] of [['am', 'an + dem', 'on, at (the)', 'এ, তে, পাশে'], ['im', 'in + dem', 'in the', 'মধ্যে, ভিতরে'], ['ins', 'in + das', 'into the', 'ভিতরের দিকে'], ['ans', 'an + das', 'to the', 'এর কাছে'], ['zum', 'zu + dem', 'to the; for', 'এর কাছে, এর জন্য'],
  ['zur', 'zu + der', 'to the', 'এর কাছে, এর দিকে'], ['vom', 'von + dem', 'from the, of the', 'থেকে, এর'], ['beim', 'bei + dem', 'at the; while', 'এর কাছে; করার সময়'], ['aufs', 'auf + das', 'onto the', 'এর উপরে'], ['fürs', 'für + das', 'for the', 'এর জন্য'], ['ums', 'um + das', 'around the', 'এর চারপাশে']]) {
  word(a, 'prep', en, bn, `${f}=short for ${a}=${a}-এর সংক্ষিপ্ত রূপ`);
}

// ------------------------------------------------------------------ irregular verbs in all everyday forms
const conj = (lemma, en, bn, map) => word(lemma, 'verb', en, bn, Object.entries(map).map(([f, [n, b]]) => `${f}=${n}=${b}`).join(';'));
const P = { ich: ['ich-form', '“ich”-এর রূপ'], du: ['du-form', '“du”-এর রূপ'], er: ['er/sie/es-form', '“er/sie/es”-এর রূপ'], wir: ['wir/sie/Sie-form', '“wir/sie/Sie”-এর রূপ'], ihr: ['ihr-form', '“ihr”-এর রূপ'], ier: ['ich- and er/sie/es-form', '“ich” ও “er/sie/es”-এর রূপ'],
  pi: ['past, ich/er/sie/es', 'অতীত: ich/er/sie/es'], pd: ['past, du', 'অতীত: du'], pw: ['past, wir/sie/Sie', 'অতীত: wir/sie/Sie'], pr: ['past, ihr', 'অতীত: ihr'], pt: ['past participle', 'পার্টিসিপ II (অতীত)'], po: ['polite form: would/could', 'ভদ্র রূপ: পারতাম/চাইতাম'], im: ['command form', 'আদেশসূচক রূপ'] };
conj('sein', 'to be', 'হওয়া, আছে', { bin: P.ich, bist: P.du, ist: P.er, sind: P.wir, seid: P.ihr, sei: P.im, seien: P.im, war: P.pi, warst: P.pd, waren: P.pw, wart: P.pr, gewesen: P.pt, wäre: P.po, wären: P.po });
conj('haben', 'to have', 'থাকা (কাছে), আছে', { habe: P.ich, hab: P.ich, hast: P.du, hat: P.er, habt: P.ihr, hatte: P.pi, hattest: P.pd, hatten: P.pw, hattet: P.pr, gehabt: P.pt, hätte: P.po, hätten: P.po, hättest: P.po });
conj('werden', 'to become; will', 'হওয়া (পরিণত হওয়া)', { werde: P.ich, wirst: P.du, wird: P.er, werdet: P.ihr, wurde: P.pi, wurden: P.pw, geworden: P.pt, würde: P.po, würden: P.po, würdest: P.po });
conj('können', 'can, to be able to', 'পারা', { kann: P.ier, kannst: P.du, könnt: P.ihr, konnte: P.pi, konntest: P.pd, konnten: P.pw, könnte: P.po, könnten: P.po, könntest: P.po });
conj('müssen', 'must, to have to', 'অবশ্যই করতে হওয়া', { muss: P.ier, musst: P.du, müsst: P.ihr, musste: P.pi, musstest: P.pd, mussten: P.pw });
conj('dürfen', 'may, to be allowed to', 'অনুমতি থাকা', { darf: P.ier, darfst: P.du, dürft: P.ihr, durfte: P.pi, durften: P.pw });
conj('sollen', 'should, to be supposed to', 'উচিত', { soll: P.ier, sollst: P.du, sollt: P.ihr, sollte: P.pi, sollten: P.pw });
conj('wollen', 'to want', 'চাওয়া', { will: P.ier, willst: P.du, wollt: P.ihr, wollte: P.pi, wolltest: P.pd, wollten: P.pw });
conj('mögen', 'to like', 'পছন্দ করা', { mag: P.ier, magst: P.du, mögt: P.ihr, mochte: P.pi });
conj('möchten', 'would like', 'চাই (ভদ্রভাবে)', { möchte: P.ier, möchtest: P.du, möchten: P.wir, möchtet: P.ihr });
conj('wissen', 'to know (a fact)', 'জানা', { weiß: P.ier, weißt: P.du, wisst: P.ihr, wusste: P.pi, gewusst: P.pt });
conj('geben', 'to give; es gibt = there is', 'দেওয়া; es gibt = আছে', { gab: P.pi, gaben: P.pw }); conj('gehen', 'to go', 'যাওয়া', { ging: P.pi, gingen: P.pw }); conj('kommen', 'to come', 'আসা', { kam: P.pi, kamen: P.pw });
conj('tun', 'to do', 'করা', { tue: P.ich, tust: P.du, tut: P.er }); conj('finden', 'to find; to think', 'খুঁজে পাওয়া; মনে করা', { fand: P.pi, fanden: P.pw });

export const BASIC = B;

// ------------------------------------------------------------------ everyday words missing from the course list
// noun:  article Word|Plural (or - for no plural)|english|bengali      verb/other:  word|pos|english|bengali[|er-form|participle]
const X = [];
export const addExtra = (nouns, others) => {
  for (const line of nouns.trim().split('\n')) {
    const [h, pl, en, bn] = line.split('|').map((s) => s.trim());
    if (!bn) continue;
    const sp = h.indexOf(' ');
    X.push({ pos: 'noun', article: h.slice(0, sp), lemma: h.slice(sp + 1), pluralWord: pl === '-' || pl === 'Pl' ? null : pl, number: pl === 'Pl' ? 'Pl' : pl === '-' ? 'Sg' : null, en, bn });
  }
  for (const line of others.trim().split('\n')) {
    const [lemma, pos, en, bn, er, part] = line.split('|').map((s) => s.trim());
    if (!bn) continue;
    X.push({ lemma: pos === 'verb' ? lemma.replace('/', '|') : lemma, pos, en, bn, er: er || null, part: part || null });
  }
};
export const EXTRA = X;

addExtra(`
das Café|Cafés|café|ক্যাফে
das Verkehrsmittel|Verkehrsmittel|means of transport|যানবাহন
das Gebäude|Gebäude|building|ভবন, দালান
das Handy|Handys|mobile phone|মোবাইল ফোন
der Einwohner|Einwohner|inhabitant|বাসিন্দা, অধিবাসী
die Einwohnerin|Einwohnerinnen|inhabitant (f)|বাসিন্দা (নারী)
die Durchsage|Durchsagen|announcement (loudspeaker)|ঘোষণা (মাইকে)
die Wohnungseinrichtung|Wohnungseinrichtungen|furnishings of a flat|ফ্ল্যাটের আসবাব ও সাজসজ্জা
die Einrichtung|Einrichtungen|furnishings|আসবাব ও সাজসজ্জা
die Bezahlung|Bezahlungen|payment, pay|পারিশ্রমিক, মূল্য পরিশোধ
der Klick|Klicks|click|ক্লিক
das Feld|Felder|field; box (in a table)|মাঠ; ঘর (ছকের)
das Mehl|-|flour|ময়দা, আটা
der Tagesablauf|Tagesabläufe|daily routine|দৈনন্দিন রুটিন
der Ablauf|Abläufe|sequence, course of events|ধারা, কাজের ক্রম
das Kompliment|Komplimente|compliment|প্রশংসা
die Mitteilung|Mitteilungen|message, notice|বার্তা, বিজ্ঞপ্তি
das Forum|Foren|forum|ফোরাম
die Reihe|Reihen|row; turn|সারি; পালা
der Bauernhof|Bauernhöfe|farm|খামারবাড়ি
der Tourist|Touristen|tourist|পর্যটক
die Touristin|Touristinnen|tourist (f)|পর্যটক (নারী)
der Spieler|Spieler|player|খেলোয়াড়
die Spielerin|Spielerinnen|player (f)|খেলোয়াড় (নারী)
der Experte|Experten|expert|বিশেষজ্ঞ
die Expertin|Expertinnen|expert (f)|বিশেষজ্ঞ (নারী)
die Radtour|Radtouren|bike tour|সাইকেল ভ্রমণ
die Soße|Soßen|sauce, gravy|সস, ঝোল
der Blogbeitrag|Blogbeiträge|blog post|ব্লগ পোস্ট
der Beitrag|Beiträge|post, contribution|পোস্ট, অবদান
die Wand|Wände|wall|দেয়াল
die Figur|Figuren|figure; character|আকৃতি; চরিত্র
der Chat|Chats|chat|চ্যাট
die Ansage|Ansagen|announcement|ঘোষণা
die Gewohnheit|Gewohnheiten|habit|অভ্যাস
das Rätsel|Rätsel|puzzle, riddle|ধাঁধা
der Wortakzent|Wortakzente|word stress|শব্দের জোর
der Akzent|Akzente|accent, stress|জোর, উচ্চারণভঙ্গি
die Meinung|Meinungen|opinion|মতামত
die Erkältung|Erkältungen|cold (illness)|সর্দি
die Vorbereitung|Vorbereitungen|preparation|প্রস্তুতি
die Umfrage|Umfragen|survey|জরিপ
das Radio|Radios|radio|রেডিও
der Wein|Weine|wine|ওয়াইন
die Hauptstraße|Hauptstraßen|main street|প্রধান সড়ক
das Selfie|Selfies|selfie|সেলফি
die Agentur|Agenturen|agency|এজেন্সি
die Organisation|Organisationen|organisation|সংগঠন, আয়োজন
das Kleidungsstück|Kleidungsstücke|item of clothing|পোশাক (একটি)
die Ferien|Pl|holidays (school)|ছুটি (স্কুলের)
das Material|Materialien|material|উপকরণ
die Info|Infos|info|তথ্য
das Schloss|Schlösser|castle, palace; lock|প্রাসাদ; তালা
die Vorstellung|Vorstellungen|introduction; performance|পরিচয়; প্রদর্শনী
die Backwaren|Pl|baked goods|রুটি-বিস্কুটজাতীয় খাবার
das Kärtchen|Kärtchen|small card|ছোট কার্ড
der Landwirt|Landwirte|farmer|কৃষক
die Landwirtin|Landwirtinnen|farmer (f)|কৃষক (নারী)
die Mama|Mamas|mum|মা, আম্মু
der Papa|Papas|dad|বাবা, আব্বু
die Erfahrung|Erfahrungen|experience|অভিজ্ঞতা
der Gegenstand|Gegenstände|object, thing|বস্তু, জিনিস
der Parkplatz|Parkplätze|parking space|গাড়ি রাখার জায়গা
der Klassiker|Klassiker|classic|ক্লাসিক, চিরায়ত
die Mimik|-|facial expressions|মুখের ভাব
die Gestik|-|gestures|অঙ্গভঙ্গি
die Ausbildung|Ausbildungen|training, apprenticeship|পেশাগত প্রশিক্ষণ
das Musical|Musicals|musical|মিউজিক্যাল (গীতিনাট্য)
die Katze|Katzen|cat|বিড়াল
die Sprechblase|Sprechblasen|speech bubble|কথার বুদ্বুদ
das Geschlecht|Geschlechter|gender, sex|লিঙ্গ
die Linde|Linden|lime tree|লিন্ডেন গাছ
das Quiz|Quiz|quiz|কুইজ
die Rundfahrt|Rundfahrten|round trip, tour|ঘুরে দেখার ভ্রমণ
das Dach|Dächer|roof|ছাদ
die Aussicht|Aussichten|view|দৃশ্য
die Show|Shows|show|শো, প্রদর্শনী
das Album|Alben|album|অ্যালবাম
der Musiker|Musiker|musician|সংগীতশিল্পী
der Österreicher|Österreicher|Austrian|অস্ট্রীয় ব্যক্তি
der Schweizer|Schweizer|Swiss person|সুইস ব্যক্তি
die Bedeutung|Bedeutungen|meaning|অর্থ
die Wendung|Wendungen|phrase, expression|বাগধারা, প্রকাশভঙ্গি
die Wortliste|Wortlisten|word list|শব্দ তালিকা
der Wortschatz|Wortschätze|vocabulary|শব্দভান্ডার
die Übersicht|Übersichten|overview|সারসংক্ষেপ, এক নজরে
die Lücke|Lücken|gap, blank|শূন্যস্থান
die Spalte|Spalten|column|কলাম
die Zeile|Zeilen|line|লাইন, সারি
die Silbe|Silben|syllable|সিলেবল, শব্দাংশ
die Notiz|Notizen|note|নোট
die Prüfung|Prüfungen|exam|পরীক্ষা
die Landeskunde|-|regional studies, culture|দেশ ও সংস্কৃতি পরিচিতি
die Strategie|Strategien|strategy|কৌশল
die Plattform|Plattformen|platform (review section)|প্ল্যাটফর্ম (পুনরালোচনা অংশ)
der Vegetarier|Vegetarier|vegetarian|নিরামিষভোজী
der Führerschein|Führerscheine|driving licence|ড্রাইভিং লাইসেন্স
die Fremdsprache|Fremdsprachen|foreign language|বিদেশি ভাষা
die Ordnung|Ordnungen|order|শৃঙ্খলা, ক্রম
der Vergleich|Vergleiche|comparison|তুলনা
die Kreuzung|Kreuzungen|crossroads|চৌরাস্তা
die Ampel|Ampeln|traffic light|ট্রাফিক লাইট
der Bürgermeister|Bürgermeister|mayor|মেয়র
das Fitnessstudio|Fitnessstudios|gym|জিম
die Fitness|-|fitness|শারীরিক সুস্থতা
die Entfernung|Entfernungen|distance|দূরত্ব
der Spitzname|Spitznamen|nickname|ডাকনাম
die Telefonzentrale|Telefonzentralen|switchboard|টেলিফোন কেন্দ্র
der Hauptbahnhof|Hauptbahnhöfe|main station|প্রধান রেলস্টেশন
die Halle|Hallen|hall|হলঘর
die Ostsee|-|Baltic Sea|বাল্টিক সাগর
die Nordsee|-|North Sea|উত্তর সাগর
die Alpen|Pl|the Alps|আল্পস পর্বতমালা
der Bodensee|-|Lake Constance|বোডেনজে হ্রদ
der Rhein|-|the Rhine (river)|রাইন নদী
die Elbe|-|the Elbe (river)|এলবে নদী
die Donau|-|the Danube (river)|দানিউব নদী
die Currywurst|Currywürste|curried sausage|কারি সসেজ
die Spätzle|Pl|Swabian egg noodles|স্পেৎসলে (জার্মান নুডলস)
`, `
Ach|intj|oh (surprise, regret)|আহা, ওহ
Oh|intj|oh|ওহ
Ah|intj|ah, I see|আচ্ছা, আহ
Na|intj|well, so|তা, আচ্ছা
Oje|intj|oh dear|হায় হায়
Aua|intj|ouch|উফ, আহ (ব্যথা)
Hm|intj|hm (thinking)|হুম
Ähm|intj|um, er|উম…
nee|intj|nope (informal no)|না (কথ্য)
außerdem|adj|besides, also|তাছাড়া
spannend|adj|exciting, interesting|রোমাঞ্চকর, আকর্ষণীয়
je|adj|each, per|প্রতিটি, করে
fast|adj|almost|প্রায়
möglich|adj|possible|সম্ভব
gemeinsam|adj|together, shared|একসাথে, যৌথভাবে
telefonisch|adj|by phone|ফোনে
drinnen|adj|inside|ভেতরে
unfreundlich|adj|unfriendly|অবন্ধুসুলভ
damit|adj|with it, with that|এটা দিয়ে
dabei|adj|with it, there; in the process|সাথে, সেই সময়ে
sonntags|adj|on Sundays|রবিবারে
montags|adj|on Mondays|সোমবারে
dienstags|adj|on Tuesdays|মঙ্গলবারে
mittwochs|adj|on Wednesdays|বুধবারে
donnerstags|adj|on Thursdays|বৃহস্পতিবারে
freitags|adj|on Fridays|শুক্রবারে
extra|adj|extra; specially|অতিরিক্ত; বিশেষভাবে
inklusive|adj|included|সহ, অন্তর্ভুক্ত
ziemlich|adj|quite, fairly|বেশ
vorbei|adj|over, past|শেষ, পেরিয়ে
korrekt|adj|correct|সঠিক
linke|adj|left (side)|বাম দিকের
rechte|adj|right (side)|ডান দিকের
riesig|adj|huge|বিশাল
beste|adj|best|সেরা
per|prep|by, via|মাধ্যমে
dass|conj|that|যে
wenn|conj|if, when|যদি, যখন
weil|conj|because|কারণ
sondern|conj|but rather|বরং
benennen|verb|to name|নাম বলা|benennt|benannt
beginnen|verb|to begin|শুরু হওয়া|beginnt|begonnen
trinken|verb|to drink|পান করা|trinkt|getrunken
lösen|verb|to solve; to buy (a ticket)|সমাধান করা; (টিকিট) কাটা
organisieren|verb|to organise|আয়োজন করা
aus/drucken|verb|to print out|প্রিন্ট করা
gewinnen|verb|to win|জেতা|gewinnt|gewonnen
rufen|verb|to call, to shout|ডাকা|ruft|gerufen
steigen|verb|to climb, to rise|ওঠা, বাড়া|steigt|gestiegen
drehen|verb|to turn; to shoot (a film)|ঘোরানো; (ছবি) তোলা
üben|verb|to practise|অনুশীলন করা
besprechen|verb|to discuss|আলোচনা করা|bespricht|besprochen
sortieren|verb|to sort|সাজানো, বাছাই করা
produzieren|verb|to produce|উৎপাদন করা
bedanken|verb|to say thank you (sich bedanken)|ধন্যবাদ জানানো
ab/sagen|verb|to cancel|বাতিল করা
zu/sagen|verb|to accept (an invitation)|সম্মতি দেওয়া
laden|verb|to load; to charge|লোড করা; চার্জ দেওয়া|lädt|geladen
streichen|verb|to paint (a wall); to cross out|রং করা; কেটে দেওয়া|streicht|gestrichen
behandeln|verb|to treat|চিকিৎসা করা
diktieren|verb|to dictate|বলে লেখানো
leihen|verb|to lend, to borrow|ধার দেওয়া/নেওয়া|leiht|geliehen
heiraten|verb|to marry|বিয়ে করা
lachen|verb|to laugh|হাসা
weinen|verb|to cry|কাঁদা
putzen|verb|to clean|পরিষ্কার করা
legen|verb|to lay, to put (flat)|শুইয়ে রাখা, রাখা
hängen|verb|to hang|ঝোলা, ঝোলানো|hängt|gehangen
stecken|verb|to put (into); to be (inside)|ঢোকানো; ভেতরে থাকা
bauen|verb|to build|নির্মাণ করা
starten|verb|to start|শুরু করা
springen|verb|to jump|লাফ দেওয়া|springt|gesprungen
werfen|verb|to throw|ছোড়া|wirft|geworfen
teilen|verb|to share, to divide|ভাগ করা
wünschen|verb|to wish|কামনা করা
geboren|adj|born|জন্মগ্রহণ করেছে
zu dritt|phrase|in a group of three|তিনজন মিলে
zu viert|phrase|in a group of four|চারজন মিলে
zu zweit|phrase|in pairs|দুজন মিলে
zum Beispiel|phrase|for example|যেমন, উদাহরণস্বরূপ
Alles Gute|phrase|all the best|শুভকামনা
Viele Grüße|phrase|best wishes (end of a letter)|অনেক শুভেচ্ছা
Liebe Grüße|phrase|love, warm wishes (end of a letter)|ভালোবাসা ও শুভেচ্ছা
Guten Rutsch|phrase|Happy New Year (good slide)|নববর্ষের শুভেচ্ছা
Herzlichen Glückwunsch|phrase|congratulations|আন্তরিক অভিনন্দন
Vielen Dank|phrase|many thanks|অনেক ধন্যবাদ
Entschuldigen Sie|phrase|excuse me (formal)|মাফ করবেন
richtig oder falsch|phrase|true or false|সঠিক না ভুল
`);

/** Common first names and places in the German-speaking world, so they are not shown as unknown words. */
export const PEOPLE = new Set(`Max Anna Daniel Luca Laura Julia Bea Tom Nina Sofia Mara Tina Jan Carla Alex Kaan Florian Lena Anne Leela Eva Maria Hannes Andreas Niklas Ben Pia Marc Leon Peter Sophie Mario Lina Annika Lisa Lea Katharina Andrea Noah Johanna Sven Marie Betty Markus Michel Emma Timo Jakob Marco Boris Felix Lukas Mark Claudia Johannes Klara Emilia Sarah Sara Agim Lara Elena Paula Leo Adnan Maximilian Hanna Valentin Aylin Mia Jens Carina Milena Dalia Veronika Lia Oliver Magda Amina Fabian Nikolaj Annalisa Otto Sebastian Susi Fabio Toni Tim Jonah Mila Helena Kira Dana Florin Finn Elisa Gabriel Olivia Alessia Saki Kateb Jonathan Christoph Anke Lars Nadine Svetlana Lucas Michaela Vanessa Kim Jana Rosa Gerd Bernd Miguel Tobias Beate Nils Elias Frederik Moritz Sandra Tobi Ella Paul Ali Heike Ines Esra Matteo Anja Lili Basir Nadim Katja Daniela Natalie Johann Alexa Britta Robin Ana Cristina Alexis Selina Pedro Wolfgang Philippe Olaf Birgit Yvonne Katrin Laurin Fiona Freddy Kilian Rosi Nico Lisa Simon Jonas Stefan Thomas Martin Michael Karl Hans Klaus Sabine Petra Monika Ursula Christian Alexander Mehmet Ahmed Fatima Aysel Carlos Pablo Isabella Marta Pavel Igor Olga Irina Natascha Eric Erik Emil Ida Greta Theo Oskar Anton Clara Charlotte Mathilda Frieda Weber Hansen Müller Schmidt Keller Kowalski Schneider Fischer Meyer Meier Wagner Becker Schulz Hoffmann Koch Bauer Richter Klein Wolf Schröder Neumann Schwarz Zimmermann Braun Krüger Hofmann Hartmann Lange Werner Krause Lehmann Köhler Maier Huber Kaiser Fuchs Lang Scholz Möller Beck Vogel Steiner Gruber Mozart Beethoven Bach Baumann Baumer Brenda Beata Boch Bolle Böhm Carlo Caro Caroline Charlie Chris Christiane Christina Christine Conny David Dengler Detlef Dieter Dina Dobart Dusan Elio Elnur Emily Engelke Ernst Esther Fatih Foxx Francesco Francisco Franz Frida Friedrichs Garcia Geiger Georg Gerhard Gilbert Gregor Harry Harwardt Helen Helge Henriette Henry Hernandez Hochner Hofer Holger Höflinger Ilse Inge Ingo Irene Iris Jack Jacob Jane Jansen Jelena Jenny Jessica Joachim John Jojo Jovanovic Juan Kai Karin Kathi Kathrin Kati Käthi Kehlmann Kehrer Kevin Klimke Kottke Kowalczyk Krämer Kreutner Kroner Kügow Kühler Küppers Kutschera Lando Leal Linda Lorena Lorenz Luis Luisa Lund Magdalena Mahler Maike Maja Marge Mary Matilda Matt Maurer Mayr Mazin Meerer Meitner Merrer Meyle Miller Milan Mimi Mira Miriam Miro Momo Mona Moser Nadia Nagar Nestor Nicolas Niko Nowakowski Okeke Oscar Paolo Pascal Patrick Patrizia Perez Peschl Petersen Petrovic Philipp Pichler Pohl Pohn Rainer Ralph Ramona Reiter Reuter Rico Rina Rita Roger Roland Roman Rusch Sabrina Sami Santos Saskia Schmitt Schmitz Schöpf Schumacher Selmicz Sergey Sieber Silke Silvia Simpson Skrypalle Stefanie Steinig Stella Stephan Susanna Susannah Susanne Sylvia Tamara Tanaka Tanja Tarek Tauchel Therese Tilly Tuchel Ulrike Uschi Vasco Veigel Verena Victoria Volker Walter Wanner Welch Wimmer Wolan Wörner Yasin Yasmin Zorro Alan Albert Alexandra Alina Andrey Angelika Annette Annerose Annekatrin Armin Arnold Augustin Barbara Bella Benedikt Benno Bianca Brahim Chantal Claire Federer Giehse Haas Kohl Krauner Lambert Magali Mautner Vega Walder Zimmerer Cem Clueso Coldplay Sheeran Ed Kroos Toledo Hesse Graf Dad Eli Hatto Fox Seeler Greiber Greber Schäfer Schäler Köhne Paweł Pawel Rajesh Ravi Priya Noor Amir Hassan Yusuf Layla Leyla Samira Omar Karim Nadja Vera Doris Renate Helga Ingrid Günter Günther Jürgen Heinz Dirk Uwe Ralf Jörg Kerstin Anita Maren Merle Ole Till Lotte Lilli Marlene Alfred Arthur Bruno Edgar Emilio Enrico Gustav Hugo Ingeborg Isabel Jasmin Julian Kristina Leonie Luise Manuel Marcel Marion Matthias Melanie Mirko Nele Norbert Rebecca Rudolf Simone Sonja Tatjana Teresa Ute Viktor Vincent Zoe Michi Maya König Amadeus Herbert Hubert Nora Lotta Mats Malte Jule Ronja Neumann Baumann Buchheim`.split(/\s+/));
export const PLACES = new Set(`Berlin Hamburg München Köln Frankfurt Stuttgart Leipzig Dresden Hannover Bremen Düsseldorf Dortmund Essen Nürnberg Augsburg Freiburg Heidelberg Bonn Mainz Kassel Rostock Lübeck Kiel Erfurt Weimar Potsdam Aachen Münster Mannheim Karlsruhe Regensburg Würzburg Ulm Konstanz Trier Jena Halle Magdeburg Stralsund Usedom Rügen Sylt Bayern Hessen Sachsen Thüringen Schwaben Wien Graz Linz Salzburg Innsbruck Bregenz Klagenfurt Tirol Zürich Basel Bern Genf Luzern Lugano Lausanne Winterthur Zermatt Paris London Rom Madrid Barcelona Valencia Lissabon Warschau Prag Budapest Istanbul Ankara Moskau Kiew Athen Oslo Kopenhagen Stockholm Helsinki Amsterdam Brüssel Dublin Tokio Peking Delhi Dhaka Kairo York Hollywood Europa Kanada Ungarn Dänemark Schweden Norwegen Finnland Niederlande Belgien Tschechien Rumänien Bulgarien Kroatien Serbien Syrien Iran Irak Indien Bangladesch Pakistan China Vietnam Korea Ägypten Marokko Tunesien Kenia Argentinien Chile Peru Kolumbien Australien Liechtenstein Luxemburg Alster Isar Weser England Rheinland Neuenburg Rotenberg Asien Afrika Amerika Südamerika Nordamerika Bangladesh Bhutan Nepal Jemen Libanon Neuseeland Slowakei Irland Schottland Island Polen Russland Ukraine Spanien Italien Frankreich Portugal Griechenland Mexiko Japan Kuba Brasilien Bielefeld Pforzheim Gösnitz Nidderau Berchtesgaden Garmisch Garmisch-Partenkirchen Chiemsee Titisee Schwarzwald Ruhrgebiet Süddeutschland Hafencity Elbphilharmonie Reichstag Pergamonmuseum Marienplatz Viktualienmarkt Alexanderplatz Kurfürstendamm Alsterbrücke Landungsbrücken Michaeliskirche Millerntor Stephansdom Schönbrunn Prater Burgtheater Gewandhaus Thomaskirche Nikolaikirche Schauspielhaus Schaubühne Striezelmarkt Zürichsee Jungfernheide Hasenheide Tegel Arlberg Isartor Theatinerkirche Nymphenburg Waltherplatz Centralbahnplatz Olympiahalle Sevilla Verona Toledo Wolga Seehausen Hafen-City Altona Hamburg-Altona Taunus Harz Eifel Allgäu Franken Pfalz Saarland Saarbrücken Brandenburg Mecklenburg Holstein Schleswig Westfalen Niedersachsen Nordrhein-Westfalen Baden Württemberg Baden-Württemberg Oberammergau Rothenburg Bamberg Passau Lindau Meersburg Friedrichshafen Tübingen Göttingen Braunschweig Wolfsburg Oldenburg Osnabrück Bochum Wuppertal Duisburg Gelsenkirchen Krefeld Zwickau Chemnitz Cottbus Görlitz Meißen Eisenach Wittenberg Dessau Schwerin Greifswald Wismar Flensburg Husum Cuxhaven Bremerhaven Vaduz Davos Interlaken Thun Biel Fribourg Neuchâtel Chur Schaffhausen Villach Eisenstadt Bozen Meran Südtirol Vorarlberg Steiermark Kärnten Burgenland Niederösterreich Oberösterreich Thailand Indonesien Philippinen Malaysia Singapur Israel Jordanien Afghanistan Usbekistan Kasachstan Georgien Armenien Aserbaidschan Albanien Bosnien Slowenien Nordmazedonien Montenegro Kosovo Moldau Belarus Litauen Lettland Estland Malta Zypern Nigeria Ghana Senegal Kamerun Äthiopien Eritrea Somalia Südafrika Algerien Libyen Sudan Venezuela Ecuador Bolivien Uruguay Paraguay Mumbai Karatschi Lahore Chittagong Sylhet Kalkutta Kathmandu Shanghai Hongkong Seoul Bangkok Jakarta Manila Sydney Melbourne Toronto Montreal Chicago Boston Washington Mailand Venedig Florenz Neapel Turin Porto Odessa Riga Vilnius Tallinn Krakau Danzig Breslau Posen Bratislava Ljubljana Zagreb Belgrad Sofia Bukarest Tirana Sarajevo Skopje Teheran Bagdad Damaskus Beirut Jerusalem Kabul Lagos Nairobi Casablanca Tunis Algier England Rheinland Salzburg Neuenburg Rotenberg Freiburg Maistraße Parkstraße Karl-Liebknecht-Straße Niederlande Niederlanden`.split(/\s+/));

addExtra(`
die Beschreibung|Beschreibungen|description|বর্ণনা
der Unterschied|Unterschiede|difference|পার্থক্য
der Pfeil|Pfeile|arrow|তীরচিহ্ন
die Klammer|Klammern|bracket|বন্ধনী
der Schüler|Schüler|pupil|ছাত্র (স্কুলের)
die Schülerin|Schülerinnen|pupil (f)|ছাত্রী (স্কুলের)
die Vermutung|Vermutungen|guess, assumption|অনুমান
die Münze|Münzen|coin|মুদ্রা
der Pfannkuchen|Pfannkuchen|pancake|প্যানকেক
die Region|Regionen|region|অঞ্চল
die Paprika|Paprikas|bell pepper|ক্যাপসিকাম
die Limo|Limos|lemonade, soft drink|লেমনেড, কোমল পানীয়
die Kerze|Kerzen|candle|মোমবাতি
das Kissen|Kissen|pillow, cushion|বালিশ
der Trainer|Trainer|coach|প্রশিক্ষক
der Daumen|Daumen|thumb|বুড়ো আঙুল
der Spiegel|Spiegel|mirror|আয়না
der Spruch|Sprüche|saying|উক্তি, প্রবাদ
die Flagge|Flaggen|flag|পতাকা
die Gesundheit|-|health; (after a sneeze) bless you|স্বাস্থ্য
die Runde|Runden|round|দফা, চক্কর
die Abteilung|Abteilungen|department|বিভাগ
der Schwimmer|Schwimmer|swimmer|সাঁতারু
die Checkliste|Checklisten|checklist|চেকলিস্ট
der Prüfer|Prüfer|examiner|পরীক্ষক
die Schrift|Schriften|writing, script|লেখা, লিপি
die Speise|Speisen|dish, food|খাবার, পদ
die Reservierung|Reservierungen|reservation|রিজার্ভেশন, বুকিং
das Dokument|Dokumente|document|নথি
das Komma|Kommas|comma|কমা
die Klasse|Klassen|class|শ্রেণি, ক্লাস
das Tier|Tiere|animal|প্রাণী
das Haustier|Haustiere|pet|পোষা প্রাণী
der Lift|Lifte|lift, elevator|লিফট
der Nichtraucher|Nichtraucher|non-smoker|অধূমপায়ী
die Bahn|Bahnen|train, railway|ট্রেন, রেল
die Ausrüstung|Ausrüstungen|equipment|সরঞ্জাম
der Anrufbeantworter|Anrufbeantworter|answering machine|উত্তরদাতা যন্ত্র (ফোনের)
das Poster|Poster|poster|পোস্টার
die Vergangenheit|-|past|অতীত
der Rucksack|Rucksäcke|backpack|পিঠের ব্যাগ
der Käufer|Käufer|buyer|ক্রেতা
die Regierung|Regierungen|government|সরকার
das Parlament|Parlamente|parliament|সংসদ
der Bär|Bären|bear|ভালুক
der Löwe|Löwen|lion|সিংহ
das Turnier|Turniere|tournament|প্রতিযোগিতা
die Medaille|Medaillen|medal|পদক
der Hit|Hits|hit (song)|জনপ্রিয় গান
die Literatur|Literaturen|literature|সাহিত্য
der Dom|Dome|cathedral|গির্জা (বড়)
das Basilikum|-|basil|তুলসী (ব্যাসিল)
der Flyer|Flyer|leaflet|প্রচারপত্র
der Babysitter|Babysitter|babysitter|শিশু দেখাশোনাকারী
`, `
los|adj|(was ist los?) going on; off you go|(was ist los?) কী হয়েছে; শুরু করো
spazieren|verb|to stroll (spazieren gehen = to go for a walk)|হাঁটতে বের হওয়া
weg|adj|away, gone|দূরে, চলে গেছে
schwierig|adj|difficult|কঠিন
nötig|adj|necessary|প্রয়োজনীয়
eben|adj|just (now)|এইমাত্র
nämlich|adj|namely, you see|আসলে, মানে
wahrscheinlich|adj|probably|সম্ভবত
überhaupt|adj|at all|আদৌ, মোটেই
beruflich|adj|for work, professional|পেশাগত
schriftlich|adj|in writing|লিখিত
mündlich|adj|spoken, oral|মৌখিক
privat|adj|private|ব্যক্তিগত
farbig|adj|coloured|রঙিন
mehrmals|adj|several times|কয়েকবার
sauer|adj|sour; angry|টক; রাগান্বিত
arm|adj|poor|গরিব, বেচারা
sympathisch|adj|likeable|মিশুক, ভালো লাগার মতো
niemand|pron|nobody|কেউ না
manche|pron|some|কিছু, কেউ কেউ
einige|pron|a few, some|কয়েকটি
worum|q|what about|কী নিয়ে
wovon|q|about what, from what|কী সম্পর্কে, কী থেকে
backen|verb|to bake|বেক করা|bäckt|gebacken
halten|verb|to hold; to stop|ধরা; থামা|hält|gehalten
erkennen|verb|to recognise|চিনতে পারা|erkennt|erkannt
entscheiden|verb|to decide|সিদ্ধান্ত নেওয়া|entscheidet|entschieden
an/geben|verb|to state, to give (details)|(তথ্য) দেওয়া|gibt an|angegeben
verteilen|verb|to hand out|বিতরণ করা
mieten|verb|to rent|ভাড়া নেওয়া
ein/ziehen|verb|to move in|(বাসায়) ওঠা|zieht ein|eingezogen
chatten|verb|to chat|চ্যাট করা
kommentieren|verb|to comment|মন্তব্য করা
bestehen|verb|to pass (an exam); to consist|(পরীক্ষায়) পাস করা; গঠিত হওয়া|besteht|bestanden
strukturieren|verb|to structure|গুছিয়ে সাজানো
nutzen|verb|to use|ব্যবহার করা
erfragen|verb|to find out by asking|জিজ্ঞেস করে জানা
bitten|verb|to ask for, to request|অনুরোধ করা|bittet|gebeten
schreien|verb|to shout|চিৎকার করা|schreit|geschrien
`);
