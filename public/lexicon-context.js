// Which meaning does a word have in this sentence? One list per dictionary word; the first test that fits wins.
// The general entry (all meanings) stays available in the explanation under "Usually".
// c = { w, i, core, tokens, prev, next, next2, last, place(x), person(x), key, units } - core are the words without punctuation.
const cap = (x) => /^[A-ZÄÖÜ]/.test(x || '');
/** One of these words stands up to `back` words before or `ahead` words after. */
const near = (re, back = 8, ahead = 8) => (c) => { for (let k = Math.max(0, c.i - back); k <= Math.min(c.core.length - 1, c.i + ahead); k++) if (k !== c.i && re.test(c.core[k])) return true; return false; };
const next = (re) => (c) => re.test(c.next), prev = (re) => (c) => re.test(c.prev);
const any = (...t) => (c) => t.some((f) => f(c)), all = (...t) => (c) => t.every((f) => f(c)), not = (t) => (c) => !t(c);
const always = () => true;
const inSentence = (c) => c.core.filter(Boolean).length > 2; // a word standing alone in a list keeps all its meanings
const inflected = (c) => c.key === 'adj';
const ends = (re) => (c) => re.test(c.tokens[c.i] || '');
/** The next word is an adjective without an ending: "so müde", "richtig gut". */
const beforeAdj = (c) => c.units.some((u) => u.a && u.at[0] === c.i + 1 && u.a.pos === 'adj' && u.key !== 'adj');
/** The sentence judges something: "Ich finde das schön." */
const judges = (c) => c.units.some((u) => u.a && u.a.pos === 'adj' && u.key !== 'adj' && Math.abs(u.at[0] - c.i) <= 8);
/** Is there a verb in the sentence? */
const hasVerb = (c) => c.units.some((u) => u.a && u.a.pos === 'verb' && !/^(sein|haben)$/.test(u.a.lemma));
const NUMBER = /^(\d[\d.:–-]*|ein|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|halb|viertel|kurz|wie|\p{L}*(zehn|zig))$/iu;
const CLOTHES = /^(Kleid|Kleider|Kleidung|Hose|Hosen|Jacke|Jacken|Mantel|Pullover|Hemd|Hemden|Bluse|Rock|Schuhe?|Sportschuhe|Stiefel|T-Shirts?|Shirt|Anzug|Krawatte|Jeans|Sneakers?|Mütze|Größe|Umkleidekabine|Socken|Hochzeit)$/;
const EVENT = /^(Essen|Gespräch|Urlaub|Feier|Prüfung|Reise|Party|Hören|Lesen|Sport|Arbeit|Frühstück|Test|Kurs|Unterricht|Film|Konzert|Schlafen|Termin|Mittagessen|Abendessen|Verb|Training)$/;
const PLACES = /^(Haus|Büro|Kino|Bahnhof|Theater|Schrank|Sofa|Tür|Fenster|Bett|Marienplatz|Museum|Hotel|Supermarkt|Café|Restaurant|Kirche|Regal|Tisch|Auto|Computer|Spiegel|Rathaus|Schule|Uni|Bäume|Fernseher|Sessel|Bank)$/;

const RULES = {
  ein: [[next(/^(Uhr|Meter|Euro|Punkt|Prozent|Kilo|Franken|Kilometer)$/), 'one', 'এক'], [inSentence, 'a, an', 'একটি, একজন']],
  gehen: [[any(all(near(/^(es|das|gehts|geht's)$/i, 2, 2), near(/^(dir|Ihnen|mir|euch|uns|ihm|ihr|gut|schlecht|wie)$/i, 3, 4)), near(/^(wie)$/i, 1, 0)), 'to be, to feel (Wie geht es dir?)', '(কেমন) আছে, থাকা (Wie geht es dir?)'], [near(/^(joggen|schwimmen|tanzen|einkaufen|shoppen|essen|schlafen|spazieren|wandern)$/, 3, 3), 'to go (and do something)', '(কিছু করতে) যাওয়া'], [always, 'to go, to walk', 'যাওয়া, হাঁটা']],
  gern: [[near(/^(hätte|hätten|hättest|möchte|möchten)$/, 3, 0), 'would like (hätte gern)', 'চাই (hätte gern)'], [(c) => !hasVerb(c), 'gladly, with pleasure', 'সানন্দে, খুশি হয়ে'], [always, 'to like doing it (with a verb)', 'করতে ভালো লাগে (ক্রিয়ার সাথে)']],
  gerne: [[near(/^(hätte|hätten|hättest|möchte|möchten)$/, 3, 0), 'would like (hätte gerne)', 'চাই (hätte gerne)'], [(c) => !hasVerb(c), 'gladly, with pleasure', 'সানন্দে, খুশি হয়ে'], [always, 'to like doing it (with a verb)', 'করতে ভালো লাগে (ক্রিয়ার সাথে)']],
  oder: [[all(ends(/\?/), (c) => c.i > 1), 'right? (at the end of a sentence)', 'তাই না? (বাক্যের শেষে)'], [always, 'or', 'অথবা, না']],
  von: [[all(not((c) => cap(c.prev) && c.prev !== 'Sie' && c.i > 0), near(/^(erzählen|erzähle|erzählt|berichten|berichte|berichtet|träumen)$/i, 5, 6)), 'about', 'সম্পর্কে'], [any(near(/^bis$/i, 0, 4), near(/^(komme|kommt|kommen|kommst|zurück|weg|weit|Meer|fahren|fährt|fliegt|bekommen|bekommt)$/, 5, 4)), 'from', 'থেকে'], [prev(/^(Buch|Film|Lied|Song|Requiem|Bild|Roman|Musik|Hit|Blog|Text|Foto|Oper)$/), 'by, of', '-এর (লেখা বা তৈরি)'], [inSentence, 'of', '-এর']],
  gut: [[inflected, 'good', 'ভালো'], [near(/^(schlafen|schlafe|schläft|geschlafen|kochen|kocht|koche|kannst|kann|können|sprechen|spricht|spreche|singt|singen|tanzt|tanzen|lernen|kenne|kennen|verstehe|verstehen|gefällt|passt|passen|steht|gesagt|läuft|geklappt|gearbeitet|zuhören)$/, 5, 3), 'well', 'ভালোভাবে'], [always, 'good', 'ভালো']],
  finden: [[any(judges, near(/^wie$/i, 6, 1), all(near(/^(das|den|die|es|sie|ihn)$/i, 2, 2), near(/^(auch|ich)$/i, 2, 3), (c) => !/^wo$/i.test(c.core[0]))), 'to think (have an opinion)', 'মনে করা (মতামত)'], [inSentence, 'to find', 'খুঁজে পাওয়া']],
  aus: [[next(/^(Papier|Holz|Plastik|Glas|Leder|Wolle|Stoff|Metall|Baumwolle|Kartoffeln|Fleisch|Eiern|Mehl|Milch|Käse|Rindfleisch|Gold|Silber|Teig|Gemüse|Obst)$/), 'made of, made from', 'দিয়ে তৈরি'], [all((c) => !c.next, prev(/^(ist|an|sind|oder|licht)$/i)), 'off (switched off)', 'বন্ধ'], [inSentence, 'from, out of', 'থেকে']],
  ja: [[always, 'yes', 'হ্যাঁ']],
  bitte: [[all(near(/^ich$/i, 1, 1), near(/^um$/, 0, 2)), 'ask for (um etwas bitten)', 'চাওয়া, অনুরোধ করা'], [prev(/^wie$/i), 'pardon? (Wie bitte?)', 'কী বললেন? (Wie bitte?)'], [prev(/^hier$/i), 'here you are', 'এই যে, নিন'], [prev(/^(danke|dank)$/i), "you're welcome", 'স্বাগতম'], [next(/^(schön|sehr)$/), "you're welcome, here you are", 'স্বাগতম, এই যে নিন'], [(c) => c.core.length > 1, 'please', 'দয়া করে, প্লিজ']],
  aber: [[always, 'but', 'কিন্তু']],
  zu: [[prev(/^(Fragen?|Informationen|Infos|Notizen|Texte?|Fotos?|Dialoge?|Videos?|Audios?|Tipps?|Wörter|Plakat|Präsentation|Übungen|Sätze|Kontakte?|Aussagen|Gespräch|Beiträge)$/), 'about, on, for (a topic)', 'সম্পর্কে, বিষয়ে, -এর জন্য'], [any(near(/^(Buch|Titel|Aufgabe|Kapitel|Bild|Bildern|Fotos|Thema)$/, 0, 2)), 'for, with, about', '-এর জন্য, -এর সাথে'], [beforeAdj, 'too (more than is good)', 'অতিরিক্ত, বেশি'], [(c) => /^[a-zäöü]+en$/.test(c.next) && c.units.some((u) => u.a && u.a.pos === 'verb' && u.at.includes(c.i + 1)), 'to (before a verb)', '(ক্রিয়ার আগে) -তে'], [inSentence, 'to', '-এ, -এর কাছে']],
  'zu + dem': [[next(/^(Thema)$/), 'on, about (the topic)', '(বিষয়) সম্পর্কে'], [next(/^(Frühstück|Mittagessen|Abendessen|Geburtstag|Beispiel|Download|Mitnehmen|Ausfüllen|Nachtisch|Trinken|Spielen|Lernen|Lesen|Kochen|Anziehen|Glück|Jubiläum|Shoppen|Einkaufen|Backen|Schreiben|Feiern)$/), 'for', '-এর জন্য, -এ'], [any(prev(/^(Informationen|Infos|Fragen|Text|Fotos?|Notizen)$/), next(/^(Experiment|Urlaub)$/)), 'about the', 'সম্পর্কে, নিয়ে'], [inSentence, 'to the', '-এ, -এর কাছে']],
  auf: [[prev(/^(Antwort|Antworten|reagieren|antworten|antwortet)$/i), 'to (an answer to)', '-এর (উত্তর)'], [prev(/^Blick$/), 'of, over (a view of)', '-এর (দৃশ্য)'], [prev(/^(zeigt|zeigen|zeige|zeigst)$/i), 'at (to point at)', '-এর দিকে'], [near(/^(Party|Hochzeit|Konzert|Markt|Bank|Post|Toilette|Feier|Festival|Bauernhof|Messe|Flohmarkt|Amt)$/, 0, 3), 'at, to', '-এ, -তে'], [all((c) => !c.next, ends(/!/)), 'up', 'উঠে, ওপরে'], [near(/^(Tisch|Sofa|Stuhl|Schrank|Boden|Regal|Bett|Tafel|Brot|Zettel|Papier|Feld)$/, 0, 3), 'on, onto', '-এর উপরে'], [inSentence, 'on', '-এ, উপরে']],
  richtig: [[beforeAdj, 'really', 'সত্যিই, খুব'], [next(/^(viel|gern|Spaß|Hunger|Lust|Stress)$/), 'really', 'সত্যিই, খুব'], [always, 'right, correct', 'সঠিক, ঠিক']],
  an: [[near(/^(denken|denkt|denke|denkst|Denken|gedacht|erinnern)$/, 4, 5), 'of, about (denken an)', '-এর কথা (denken an)'], [near(/^(Brief|Mail|E-Mail|Nachricht|SMS|Postkarte|schreibe|geschrieben|schicken|Mails)$/, 4, 0), 'to (a person)', '-কে, -এর কাছে (লেখা)'], [near(/^(Tag|Tagen|Abend|Morgen|Wochenende|Geburtstagen|Geburtstag|Feiertagen|Wochentagen)$/, 0, 3), 'on (a day)', '-এ (দিনে)'], [any(next(/^aus$/), all(prev(/^(ist|Licht|sind)$/), (c) => !c.next)), 'on (switched on)', 'চালু'], [near(/^(Tafel|Wand|Fenster|Decke)$/, 0, 3), 'on, to', '-এ, -এর গায়ে'], [inSentence, 'at, by', '-এ, -এর পাশে']],
  spielen: [[near(/^(Dialoge?|Dialogen|Minidialoge|Situation|Situationen|Szenen?|Gespräche?|Rollen?|Film|Filmen|Serien|Theater|Telefongespräche?|Interview|variieren|Rollenspiel|Rollenkarten?|Small|Schauspieler|Schauspielerin)$/, 8, 9), 'to act, to act out', 'অভিনয় করা'], [near(/^(Gitarre|Klavier|Trompete|Orchester|Band|Musik|Requiem|DJ|Instrument|Geige|Lieder|Songs|tango|Tango)$/, 6, 8), 'to play (music)', 'বাজানো'], [inSentence, 'to play', 'খেলা']],
  bis: [[all(next(/^zum$/), (c) => /\d|^(Herbst|Frühling|Sommer|Winter|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Wochenende|Ende|Abend)/.test(c.next2)), 'until, by', '-এর মধ্যে, পর্যন্ত'], [all((c) => c.i === 0, (c) => c.core.length <= 3, next(/^(bald|morgen|dann|später|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|gleich)$/)), 'see you … (bis bald = see you soon)', 'দেখা হবে … (bis bald)'], [next(/^(zu|zum|zur|nach|ins|an)$/), 'as far as, up to', 'পর্যন্ত'], [always, 'until, to', 'পর্যন্ত']],
  noch: [[prev(/^immer$/i), 'still', 'এখনো'], [next(/^(nicht|nie|kein|keine|keinen|nichts)$/), 'yet (noch nicht = not yet)', 'এখনো (noch nicht = এখনো না)'], [next(/^(besser|länger|größer|schöner|mehr|teurer|kleiner|schneller|billiger)$/), 'even (noch besser = even better)', 'আরও'], [any(ends(/\?/), next(/^(ein|eine|einen|einmal|zwei|drei|vier|fünf|andere|anderen|etwas|\d+)$/), near(/^(was|sonst|welche|welcher|welches|wen|wer|wo)$/i, 6, 0)), 'more, another, else', 'আরও, আর'], [near(/^(brauche|brauchen|brauchst|nehme|möchte|möchtest|möchten|kaufen|ergänzt|telefoniert|fehlt|Fragen|zeigen|auch)$/, 3, 3), 'also, more', 'আরও, এখনো'], [inSentence, 'still', 'এখনো']],
  'bei + dem': [[(c) => /^(Essen|Lesen|Hören|Einkaufen|Einkauf|Ausgehen|Sport|Waschen|Sprechen|Schreiben|Kochen|Kleiderkauf|Ticketkauf|Frühstück|Spielen|Laufen|Joggen|Lernen|Tanzen|Kaffeetrinken|Kauf|Umzug|Duschen|Aufräumen|Schwimmen|Fahren)$/.test(c.next), 'while, when (doing)', '-এর সময়'], [inSentence, "at (the), at the … 's", '-এর কাছে, -এ']],
  alle: [[(c) => /^alles$/i.test(c.w), 'everything, all', 'সবকিছু'], [(c) => cap(c.next), 'all', 'সব'], [inSentence, 'all, everyone', 'সবাই, সব']],
  kurz: [[all(next(/^(vor|nach)$/), (c) => !!c.next2), 'just, shortly', 'সামান্য, একটু'], [inflected, 'short', 'ছোট, সংক্ষিপ্ত'], [near(/^(lang|langer|lange|Vokale?|klar|Haare|Röcke|ist|zu)$/i, 4, 3), 'short', 'ছোট, সংক্ষিপ্ত'], [inSentence, 'briefly, for a moment', 'সংক্ষেপে, একটু সময়ের জন্য']],
  ab: [[next(/^(in|nach|ins|zum)$/), 'off (to)', 'চলো …'], [(c) => !!c.next && !/^(an|auf|aus|ein)-?$/.test(c.next) && !/-$|[!.]$/.test(c.tokens[c.i]), 'from … on', 'থেকে (শুরু করে)']],
  stehen: [[all(near(/^(dir|mir|ihm|ihr|Ihnen|euch)$/, 3, 2), near(CLOTHES, 5, 5)), 'suits (clothes)', 'মানায় (পোশাক)'], [near(/^(Text|Liste|Schild|Schilder|Schildern|Kalender|Texte|Artikel|Verb|Verben|Subjekt|Position|Brief|Wörter|Satz|Wort|Modalverb|Partizip|Infinitiv|Ende|Informationen|Plural|Anzeige|Was|was|Endung|Akkusativ|Dativ|Nominativ|Präfix|Pronomen)$/, 6, 6), 'to be, to be written', 'থাকা, লেখা থাকা'], [inSentence, 'to stand, to be (somewhere)', 'দাঁড়ানো, থাকা']],
  Entschuldigung: [[any(prev(/^(um|eine|keine|die)$/)), 'apology', 'ক্ষমা, দুঃখপ্রকাশ'], [always, 'Excuse me! Sorry!', 'মাফ করবেন! দুঃখিত!']],
  Stunde: [[inSentence, 'hour', 'ঘণ্টা']],
  stellen: [[near(/^(Fragen?|gestellt)$/, 8, 5), 'to ask (eine Frage stellen)', '(প্রশ্ন) করা'], [inSentence, 'to put, to place', 'রাখা (দাঁড় করিয়ে)']],
  nach: [[all((c) => cap(c.next), near(/^(fahren|fährt|fahre|fliegen|fliegt|reisen|reist|Reise|Zug|gefahren|geflogen|Weg|ziehen|möchten|möchte)$/, 8, 6)), 'to (a town or country)', '-এ (শহর বা দেশ)'], [near(/^(fragen|fragt|frage|gefragt|Fragen|Partnerin|Partner)$/i, 7, 5), 'about, for (fragen nach = to ask about)', 'সম্পর্কে (fragen nach = জিজ্ঞেস করা)'], [prev(/^(vor|oder)$/), 'after', 'পরে'], [inSentence, 'after', 'পরে']],
  über: [[near(/^(Straße|Brücke|Platz|Kopf|Tisch|Sofa|Bett|hinter|neben|Haus|Wasser|Fluss)$/, 3, 4), 'over, above', 'উপরে, উপর দিয়ে'], [inSentence, 'about', 'সম্পর্কে, নিয়ে']],
  ganz: [[any(inflected, (c) => c.place(c.next)), 'whole, all of', 'পুরো, সারা'], [next(/^gut$/), 'quite', 'মোটামুটি, বেশ'], [inSentence, 'very, completely', 'একদম, খুব']],
  'auf|stehen': [[always, 'to get up', 'ওঠা, উঠে দাঁড়ানো']],
  vor: [[near(PLACES, 0, 3), 'in front of', 'সামনে'], [near(EVENT, 0, 4), 'before', 'আগে'], [prev(/^(stehst|steht|stehen|sitzt|liegt|links|rechts)$/), 'in front of', 'সামনে'], [inSentence, 'before', 'আগে']],
  wählen: [[near(/^(Nummer|Telefonnummer)$/, 6, 6), 'to dial', '(নম্বর) ডায়াল করা'], [always, 'to choose', 'বেছে নেওয়া']],
  um: [[(c) => NUMBER.test(c.next), 'at (clock time)', '-টায় (ঘড়ির সময়)'], [near(/^(Tisch|See|Haus|Stadt|Ecke|Park|Hals|Welt)$/, 0, 3), 'around', 'চারপাশে'], [near(/^(geht|dreht|bitte|bitten|kümmern|kümmert|Entschuldigung)$/i, 4, 4), 'for, about (goes with the verb)', 'জন্য, নিয়ে (ক্রিয়ার সাথে বসে)']],
  verbinden: [[any(all(near(/^ich$/i, 1, 1), not(near(/^(Sätze|Wörter)$/))), near(/^(Moment|Augenblick)$/, 5, 5)), 'to put through (on the phone)', '(ফোনে) সংযোগ দেওয়া'], [always, 'to connect, to match', 'যুক্ত করা, মেলানো']],
  groß: [[near(/^(bist|bin|Personen|Person|Mann|Meter|eins|zwei|cm|Zentimeter|schwer|alt)$/, 5, 5), 'tall', 'লম্বা (উচ্চতা)'], [always, 'big, large', 'বড়']],
  gleich: [[inflected, 'same', 'একই'], [any(near(/^(ähnlich|sind|Welche)$/, 3, 0), prev(/^(immer|man)$/)), 'the same', 'একই'], [next(/^(am|an|neben|um|bei|im|in)$/), 'right, straight', 'ঠিক, সোজা'], [always, 'soon, in a moment', 'একটু পরেই, এখনই']],
  einfach: [[any(inflected, prev(/^(ganz|sehr|so|nicht|zu|recht|ist)$/)), 'easy, simple', 'সহজ'], [inSentence, 'simply, just', 'এমনিই, শুধু']],
  so: [[any(beforeAdj, next(/^(weh|viel|viele)$/)), 'so, that (much)', 'এত'], [prev(/^stimmt$/i), 'like this (Stimmt so. = Keep the change.)', 'ঠিক আছে (Stimmt so. = বাকিটা রাখুন)'], [next(/^etwas$/), 'something like this', 'এ রকম কিছু'], [next(/^(um|gegen)$/), 'around, about', 'প্রায়'], [always, 'like this, this way', 'এভাবে, এমন']],
  laufen: [[near(/^(das|es)$/i, 2, 1), 'to go (things)', '(কাজ) চলা'], [near(/^(schnell|Sportschuhe|Marathon|Sport|joggen|raus|Kilometer|km)$/, 6, 6), 'to run', 'দৌড়ানো'], [always, 'to walk, to run', 'হাঁটা, দৌড়ানো']],
  führen: [[near(/^(Gespräche?|Telefongespräche?|Interviews?|Small|Dialoge?|Kleiderkauf|sprechen)$/, 7, 5), 'to have, to hold (a conversation)', '(কথাবার্তা) বলা, চালানো'], [inSentence, 'to lead', 'নিয়ে যাওয়া']],
  Mann: [[all((c) => c.i === 0, ends(/,/)), 'oh man!', 'আরে!'], [near(/^(verheiratet|Kinder|Tochter|heißt)$/, 5, 3), 'husband', 'স্বামী'], [always, 'man', 'পুরুষ, লোক']],
  also: [[(c) => c.i === 0 || /[.!?:(]$|^\(/.test(c.tokens[c.i - 1] || ''), 'so, well …', 'আচ্ছা, তাহলে'], [always, 'so, that means', 'তাই, মানে']],
  Bad: [[near(/^(Müllersches|schwimmen|seit|Architekt|Jugendstil)$/, 6, 6), 'swimming baths', 'সুইমিং পুল ভবন'], [inSentence, 'bathroom', 'বাথরুম']],
  besonders: [[all((c) => !c.next || /^(an|bei)$/.test(c.next), near(/^(ist|war)$/, 3, 0)), 'special', 'বিশেষ, আলাদা'], [always, 'especially, particularly', 'বিশেষ করে']],
  Platz: [[any(next(/^für$/i), prev(/^(mehr|viel|wenig|haben|kein|genug)$/)), 'space, room', 'জায়গা'], [any(prev(/(er|am|dem|den)$/), near(/^(Gebäude|Straße|Straßen|Kirche|Rathaus)$/, 3, 3)), 'square (in a town)', 'চত্বর'], [near(/^(frei|reservieren|besetzt|nehmen|Reihe)$/, 4, 4), 'seat', 'আসন, সিট']],
  frei: [[near(/^(Zimmer|Wohnung|WG-Zimmer|ab|Termin|Platz|nichts|etwas|WG|Balkon|sofort)$/i, 7, 2), 'available, free', 'খালি, ফাঁকা'], [near(/^(Tag|heute|morgen|habe|Montag|Freitag|Woche|arbeiten)$/, 3, 1), 'off (no work), free', 'ছুটি, ফাঁকা'], [near(/^Nase$/, 5, 5), 'clear', 'পরিষ্কার'], [near(/^(Sprechen|sprechen|erzählen)$/, 3, 0), 'freely', 'নিজের মতো করে'], [inflected, 'free', 'মুক্ত, স্বাধীন']],
  'an|ziehen': [[all(near(/^(sich|mich|dich|uns)$/, 4, 4), not(near(CLOTHES, 5, 5))), 'to get dressed (sich anziehen)', 'পোশাক পরা (sich anziehen)'], [always, 'to put on (clothes)', '(পোশাক) পরা']],
  halb: [[all((c) => /^halb$/i.test(c.w), (c) => NUMBER.test(c.next)), 'half past the hour before (halb acht = 7:30)', 'সাড়ে (halb acht = সাড়ে সাতটা)'], [inSentence, 'half', 'অর্ধেক, আধা']],
  ziehen: [[near(/^(Karten?|Zettel|Nummer|Los)$/, 5, 6), 'to draw, to pick', '(কার্ড) তোলা, টানা'], [near(/^(Wohnung|Haus|WG|nach|umgezogen)$/, 5, 5), 'to move (house)', 'বাসা বদলানো']],
  bestimmt: [[any(near(/^(Artikel|Artikeln|unbestimmter|unbestimmten|unbestimmte|Dativ|Akkusativ|maskulin)$/, 4, 4)), 'definite (der, die, das)', 'নির্দিষ্ট (der, die, das)'], [inflected, 'certain, particular', 'নির্দিষ্ট, বিশেষ'], [inSentence, 'certainly, surely', 'নিশ্চয়ই']],
  Punkt: [[near(/^(ät|at|de|com|minus|www)$/i, 4, 3), 'dot', 'ডট'], [any(inSentence, (c) => /\d/.test(c.prev)), 'point', 'পয়েন্ট, নম্বর']],
  klar: [[near(/^(kurz|Wasser|deutlich)$/, 3, 3), 'clear', 'পরিষ্কার, স্পষ্ট'], [always, 'of course, sure', 'অবশ্যই, নিশ্চয়ই']],
  Glas: [[near(/^(Marmelade|Honig|Gurken|Oliven|Becher|Dose)$/, 3, 3), 'jar', 'বয়াম'], [always, 'glass', 'গ্লাস']],
  echt: [[inflected, 'real', 'আসল'], [always, 'really', 'সত্যিই']],
  zeigen: [[next(/^auf$/), 'to point at', 'আঙুল দিয়ে দেখানো'], [always, 'to show', 'দেখানো']],
  mal: [[prev(/^(schon|noch)$/), 'ever, before', 'কখনো, আগে'], [any(inSentence, prev(/^(schau|sieh|guck|sag|hör|warte|versuch|komm)$/i)), 'just (makes it friendlier)', 'একটু (কথা নরম করে)']],
  Karte: [[near(/^(zahlen|zahle|zahlt|bar)$/i, 8, 6), 'card (bank card)', 'ব্যাংক কার্ড'], [any(near(/^(vorne|Süden|Norden|Welt|Landkarte)$/, 5, 5), all(next(/^(von|der)$/), (c) => c.place(c.next2)), all(prev(/^der$/), (c) => /^auf$/i.test(c.core[c.i - 2] || ''))), 'map', 'মানচিত্র'], [any(next(/^für$/), near(/^(Preis|Ticket|kaufen|gekauft|Vorstellung)$/, 5, 5)), 'ticket', 'টিকিট'], [near(/^(spielen|spielt|gespielt)$/, 4, 4), 'playing card', 'তাস'], [near(/^(Kellner|Kellnerin|bringen|Restaurant|bestellen|Speisen|Essen|bitte)$/, 5, 5), 'menu', 'মেনু'], [near(/^(schreibe|schreibt|schreiben|Schreiben|Nomen|Personalpronomen|Ziehen|Urlaub|Grüße)$/, 6, 6), 'card', 'কার্ড']],
  früh: [[prev(/^morgen$/i), 'in the morning', 'সকালে'], [always, 'early', 'তাড়াতাড়ি, ভোরে']],
  persönlich: [[near(/^(kommen|treffen|vorbeikommen|abholen)$/, 5, 4), 'in person', 'নিজে, সরাসরি'], [always, 'personal', 'ব্যক্তিগত']],
  Herr: [[prev(/^(geehrter|Lieber|lieber|geehrten)$/), 'Mr (title)', 'জনাব, মিস্টার (নামের আগে)'], [prev(/^(der|dem|den|ein|einem|junge|ältere)$/), 'gentleman', 'ভদ্রলোক'], [(c) => cap(c.next), 'Mr (title)', 'জনাব, মিস্টার (নামের আগে)']],
  Saft: [[near(/^(gegen|Husten|Tablette|Tabletten|Arzt|Medikament)$/, 4, 5), 'syrup (medicine)', 'সিরাপ (ওষুধ)'], [any(inSentence, near(/^(Wasser|Apfel|Brot|Kaffee|Milch)$/, 3, 3)), 'juice', 'জুস, ফলের রস']],
  laden: [[near(/^(Akku|Handy|Smartphone|Batterie)$/, 5, 5), 'to charge', 'চার্জ দেওয়া'], [near(/^(Audios?|Videos?|App|Datei|Klett-Augmented-App|speichern|abgespielt)$/, 6, 6), 'to load, to download', 'লোড করা, ডাউনলোড করা']],
  schwer: [[near(/^(Personen|Person|Kilo|kg|Koffer|Tasche|alt|wiegt)$/, 5, 5), 'heavy', 'ভারী'], [prev(/^wie$/i), 'heavy', 'ভারী'], [inSentence, 'difficult, hard', 'কঠিন']],
  Eis: [[any(inSentence, near(/^(Sahne|essen|Schokolade|Welches)$/, 3, 3)), 'ice cream', 'আইসক্রিম']],
  los: [[prev(/^viel$/), 'going on (viel los = busy, lively)', '(viel los) জমজমাট, অনেক কিছু চলছে'], [near(/^was$/i, 5, 0), 'the matter (Was ist los? = What is wrong?)', '(Was ist los?) কী হয়েছে?'], [near(/^(geht|gehts|geht's|ging)$/i, 4, 0), "off (Los geht's! = Let's go!)", "শুরু (Los geht's! = চলো শুরু করি!)"], [next(/^(geht|gehts|geht's|geht’s)$/), "off (Los geht's! = Let's go!)", "শুরু (Los geht's! = চলো শুরু করি!)"]],
  schlecht: [[near(/^(mir|dir|ihm|ihr)$/i, 3, 0), 'sick, unwell (Mir ist schlecht.)', 'বমি বমি, অসুস্থ (Mir ist schlecht.)'], [always, 'bad', 'খারাপ']],
  Tasche: [[any(inSentence, near(CLOTHES, 3, 3)), 'bag', 'ব্যাগ']],
  tragen: [[any(near(CLOTHES, 7, 7), near(/^(meistens|gern|gerne|heute|Farben?)$/, 3, 3)), 'to wear', '(পোশাক) পরা'], [near(/^(Koffer|Tasche|Kiste|Kisten|Einkauf|Kartons?)$/, 5, 5), 'to carry', 'বহন করা']],
  Post: [[near(/^(zur|bei|gehen|die|Bank|arbeite|geöffnet|Paketdienst)$/, 3, 2), 'post office, postal service', 'পোস্ট অফিস, ডাক বিভাগ'], [near(/^(bekommt|bekomme|bekommen|meine|hole|Brief|Briefe)$/, 5, 4), 'mail, letters', 'চিঠিপত্র']],
  weit: [[any(near(CLOTHES, 6, 6), all(prev(/^zu$/), not(near(/^(zur|zum|von|weg|nach)$/, 0, 3)))), 'wide, loose', 'ঢিলা, চওড়া'], [inSentence, 'far', 'দূরে']],
  Stelle: [[near(/^(der|Stelle|dieser)$/, 2, 0), 'job, position, place', 'চাকরি, পদ, জায়গা'], [inSentence, 'job, position', 'চাকরি, পদ']],
  'aus|ziehen': [[near(/^(Wohnung|Zimmer|WG|Eltern)$/, 6, 6), 'to move out', 'বাসা ছেড়ে যাওয়া'], [inSentence, 'to take off (clothes)', '(পোশাক) খোলা']],
  Glück: [[any(inSentence, prev(/^(kein|ein|viel)$/i)), 'luck', 'ভাগ্য, সৌভাগ্য']],
  süß: [[near(/^(Hund|Otto|Kind|Baby|Katze|sweet|Mädchen|Junge|Foto)$/, 5, 4), 'cute, sweet', 'কিউট, মিষ্টি দেখতে'], [near(/^(Schokolade|schmeckt|essen|Kuchen|Tee|Kaffee|trinken|salzig|nicht)$/, 4, 4), 'sweet', 'মিষ্টি (স্বাদ)']],
  dazu: [[near(/^(Lust|passt|gehört)$/, 4, 6), 'for that, to that', 'এর জন্য, এর সাথে'], [near(/^(Brötchen|Brot|Salat|Reis|Kartoffeln|trinken|Wasser|essen|Pommes)$/, 4, 4), 'with it', 'সাথে'], [inSentence, 'about it, to it', 'এ বিষয়ে, এর সাথে']],
  werden: [[(c) => c.units.some((u) => u.a && u.key === 'part' && Math.abs(u.at[0] - c.i) <= 3), 'be (passive: werden + participle)', 'হয়, হওয়া (কর্মবাচ্য)'], [next(/^(\d+|dreißig|vierzig|fünfzig|zwanzig|achtzehn)$/), 'turns (an age)', 'বয়স হবে'], [inSentence, 'to become', 'হওয়া']],
  gerade: [[inSentence, 'right now, just', 'এই মুহূর্তে, এইমাত্র']],
  Rezept: [[near(/^(Suppe|Hühnersuppe|kochen|Kuchen|Zutaten|Gericht|backen|Zwiebel|Salat)$/, 4, 8), 'recipe', 'রেসিপি'], [any(inSentence, near(/^(Salbe|Tabletten|Tablette|Arzt|Pflaster)$/, 5, 5)), 'prescription', 'প্রেসক্রিপশন']],
  Angebot: [[inSentence, 'offer', 'অফার, প্রস্তাব, সুযোগ']],
  Arbeitsplatz: [[near(/^(suchen|suche|neue[nr]?|gefunden|verlieren)$/, 4, 4), 'job', 'চাকরি'], [always, 'workplace', 'কর্মস্থল']],
  gegen: [[near(/^(Schmerz|Schmerzen|Kopfschmerzen|Husten|Erkältung|Krankheiten|Schnupfen|Fieber|Halsschmerzen)$/, 1, 4), 'for, against (an illness)', '-এর জন্য (রোগের বিরুদ্ধে)'], [next(/^(\d|zehn|acht|neun|sieben|elf|zwölf)/), 'around (a time)', 'প্রায় (সময়)'], [inSentence, 'against', 'বিরুদ্ধে']],
  freuen: [[near(/^auf$/, 0, 4), 'to look forward to (sich freuen auf)', '(sich freuen auf) সাগ্রহে অপেক্ষা করা'], [all(next(/^mich$/), (c) => c.core.length <= 3), 'pleased to meet you (Freut mich.)', 'পরিচিত হয়ে ভালো লাগল (Freut mich.)'], [always, 'to be happy, to be glad', 'খুশি হওয়া']],
  'los|gehen': [[near(/^es$/, 3, 3), 'to start', 'শুরু হওয়া'], [inSentence, 'to set off, to leave', 'রওনা দেওয়া']],
  als: [[any(near(/^(ander(e[nrs]?|s))$/, 2, 0)), 'than', 'চেয়ে, থেকে'], [next(/^(ich|er|sie|wir|es|du|ihr|der|die|das)$/), 'when (in the past)', 'যখন (অতীতে)']],
  Ziel: [[near(/^(Start|Spiel|Mal|Würfel|Feld)$/, 5, 5), 'finish', 'শেষ ঘর, গন্তব্য'], [near(/^(ist|Reise|Zug|Bahn|Stadt)$/, 3, 3), 'destination', 'গন্তব্য']],
  geehrt: [[near(/^(sehr)$/i, 1, 0), 'Dear … (formal letter)', 'মাননীয় (চিঠির শুরুতে)']],
  Größe: [[near(/^(Alter|Gewicht|Meter|cm|alt)$/, 4, 4), 'height', 'উচ্চতা'], [inSentence, 'size', 'সাইজ, মাপ']],
  eng: [[near(/^(Straße|Straßen|Wohnung|Zimmer|Küche)$/, 5, 5), 'narrow, cramped', 'সরু, ঘিঞ্জি'], [any(inSentence, prev(/^zu$/)), 'tight', 'টাইট, আঁটসাঁট']],
  Anhang: [[near(/^(Mail|E-Mail|Datei|schicke|Fotos)$/, 7, 5), 'attachment', 'সংযুক্তি (ইমেইলে)'], [any(prev(/^(im|Kursbuch-?|den)$/), next(/^(Grammatikübersicht|Thematische)$/)), 'appendix (at the back of the book)', 'পরিশিষ্ট (বইয়ের শেষে)']],
  erst: [[inSentence, 'only, not until', 'কেবল, তার আগে নয়']],
  lösen: [[near(/^(Ticket|Fahrkarte|Fahrschein)$/, 5, 5), 'to buy (a ticket)', '(টিকিট) কাটা'], [always, 'to solve, to do (a task)', 'সমাধান করা']],
  Plan: [[any(prev(/^(den|dem)$/), near(/^(Weg|Gebäude|Stadt|Wohnung)$/, 6, 4)), 'map, plan (drawing)', 'নকশা, মানচিত্র'], [(c) => /^Pl(äne|änen)$/.test(c.w), 'plans', 'পরিকল্পনা']],
  Lust: [[always, 'desire (Lust haben = to feel like it)', 'ইচ্ছা (Lust haben = ইচ্ছা করা)']],
  sicher: [[inSentence, 'surely, certainly', 'নিশ্চয়ই']],
  Bäcker: [[prev(/^(beim|zum|vom)$/), "the baker's, the bakery", 'বেকারি'], [always, 'baker', 'রুটি প্রস্তুতকারক, বেকার']],
  Mahlzeit: [[ends(/!/), 'Enjoy your meal!', 'খাবার উপভোগ করুন!'], [(c) => c.key === 'pl', 'meals', 'খাবার, আহার']],
  ciao: [[always, 'bye', 'বিদায়, চাও']],
  leicht: [[inSentence, 'easy', 'সহজ']],
  Decke: [[near(/^(hohe|hoch|Holz|Lampe|Wand)$/, 5, 5), 'ceiling', '(ঘরের) ছাদ'], [near(/^(Bett|Sofa|warm|kalt)$/, 5, 5), 'blanket', 'কম্বল']],
  Art: [[near(/^Weise$/, 0, 3), 'manner (Art und Weise = way)', 'ধরন, পদ্ধতি'], [near(/^(offene|sympathische|deine|nette)$/, 5, 0), 'manner, way', 'আচরণ, স্বভাব']],
  Geschichte: [[near(/^(studiert|studieren|Französisch|Germanistik|Fach|Kunst|Museum)$/, 5, 5), 'history', 'ইতিহাস'], [any(inSentence), 'story', 'গল্প']],
  meinen: [[near(/^(welch\p{L}*|was)$/iu, 4, 0), 'to mean', 'বোঝানো'], [always, 'to think', 'মনে করা']],
  Feld: [[inSentence, 'square, box (in a game)', 'ঘর (খেলার ছকে)']],
  Hals: [[near(/^(Schmerzen|weh|tut|rot|Entzündung|Salbei|gurgeln)$/, 5, 5), 'throat', 'গলা'], [near(/^(Kopf|Bauch|Arm|Hand|Bein|Körper)$/, 5, 5), 'neck', 'গলা, ঘাড়']],
  Blick: [[near(/^(auf|aus)$/, 0, 2), 'view', 'দৃশ্য']],
  Figur: [[near(/^(Spieler|Zettel|Spielfiguren|Feld|Reihe|Legen|gewinnt|Münzen)$/, 6, 6), 'piece (in a game)', 'ঘুঁটি']],
  Technik: [[any(inSentence, near(/^(Computer|Chat)$/, 3, 3)), 'technology', 'প্রযুক্তি']],
  eilig: [[near(/^(es|habe|hatte|haben)$/, 5, 0), 'in a hurry (es eilig haben)', 'তাড়ায় (es eilig haben)']],
  melden: [[near(/^(Telefon|Namen|sich)$/i, 6, 7), 'to answer (the phone)', '(ফোন) ধরা, সাড়া দেওয়া']],
  streichen: [[near(/^(Wand|Wände|Zimmer|Wohnung|Farbe)$/, 5, 5), 'to paint (a wall)', '(দেয়াল) রং করা'], [near(/^(Wort|Wörter|Sätze|Satz|falsche|Sie)$/, 5, 6), 'to cross out', 'কেটে দেওয়া']],
  Reihe: [[prev(/^der$/), 'turn (an der Reihe sein)', 'পালা (an der Reihe sein)'], [prev(/^(einer|ersten|letzten)$/), 'row', 'সারি']],
  besetzt: [[near(/^(Telefon|Nummer|Leitung|anrufen|Anschluss)$/, 7, 5), 'busy, engaged (phone)', 'ব্যস্ত (ফোন)'], [near(/^(Platz|Stuhl|Tisch|Toilette)$/, 5, 5), 'taken, occupied', 'দখল করা']],
  Tuch: [[near(CLOTHES, 6, 6), 'scarf, shawl', 'স্কার্ফ, ওড়না']],
  Nelke: [[near(/^(Versuch|Zahnschmerzen|Zahn|Hausmittel|helfen)$/, 6, 6), 'clove (spice)', 'লবঙ্গ']],
  extra: [[(c) => inflected(c) || cap(c.next), 'extra', 'অতিরিক্ত'], [inSentence, 'specially, extra', 'বিশেষভাবে, অতিরিক্ত']],
  böse: [[inSentence, 'angry', 'রাগী, রাগান্বিত']],
  halten: [[near(/^(Bus|Zug|Bahn|Haltestelle|Straßenbahn)$/, 5, 5), 'to stop', 'থামা'], [inSentence, 'to hold, to keep', 'ধরা, রাখা']],
  Vorstellung: [[near(/^(Theater|Kino|Karten?|Uhr|beginnt|Oper)$/, 6, 6), 'performance', 'প্রদর্শনী, শো']],
  Schloss: [[near(/^(Besuch|besichtigen|Park|Museum|besuchen|König|Stadt|Neuschwanstein)$/, 6, 6), 'castle, palace', 'দুর্গ, প্রাসাদ']],
  dabei: [[inSentence, 'with it, there', 'সাথে, সেখানে']],
  hin: [[always, 'there (away from the speaker)', 'সেদিকে (বক্তা থেকে দূরে)']],
  reichen: [[inSentence, 'to be enough', 'যথেষ্ট হওয়া']],
  darum: [[inSentence, "that's why", 'সেজন্য']],
  doch: [[always, 'after all, but', 'তবু, কিন্তু']],
  seit: [[always, 'since, for', 'থেকে, ধরে']],
  Aufnahme: [[near(/^(hören|Hören|Text|Audio|spielen)$/, 6, 6), 'recording', 'রেকর্ডিং']],
};
const LISTS = new Map(Object.entries(RULES));
/** The meaning of a dictionary word in its sentence, or null when the sentence does not decide. */
export function inContext(lemma, c) {
  const hit = (LISTS.get(lemma) || []).find(([test]) => test(c));
  return hit ? { en: hit[1], bn: hit[2] } : null;
}
