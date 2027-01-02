// Long German words taken apart: "Geburtstagskalender" = der Geburtstag + der Kalender. Every split is written by hand,
// because a rule would also cut Kar-toffel and Ant-wort. Notation: printed piece, "(s)" = linking letters, "base:piece" = the
// dictionary word behind a piece ("schlafen:Schlaf"), "+A/B/C" = the same beginning with several endings.
const LIST = `
Abend+Essen/Kleidung ab:Ab+Fahrt Advent(s)+Markt allgemein:Allgemein+Medizin all:All+Tag Alltag(s)+Gespräch Alster+Brücke alt:Alt+Bau+Wohnung alt:Alt+Stadt Anrede+Formel Anruf+beantworten:Beantworter Antwort+Bogen/Möglichkeit Anzeige#2:Anzeige+Tafel
Apfel+Kuchen/Saft/Schorle Apfel+Saft+Schorle Arbeit(s)+Alltag/Anweisung/Kleidung/Ort/Platz#2:Platz/Schuh/Tag/Welt/Zeit/Zimmer Artikel+Bild/Wort Arzt+Besuch/Praxis Audio+Datei Auge(n)+Ärztin aus:Aus+Fahrt/Flug/Gang/Land/Blick/Sicht Aussage+Satz Auto+Bahn/Fahrer
backen:Back+Ware:Waren baden:Bade+Anzug/Hose/Mode/Sache:Sachen/Urlaub Bahn+Hof/Steig Balkon+Fenster bauen:Bau+Arbeit:Arbeiten/Meister/Stelle#2:Stelle/Zeit Bauch+Schmerz:Schmerzen/Weh Bauer(n)+Hof Beispiel+Satz Berg+Tour Beruf(s)+Wahl Bewerbung(s)+Gespräch Bier+Garten Bild+Agentur/Erkennung/Geschichte Blei+Stift Blog+Beitrag/Eintrag Bord+Bistro braten:Brat+Kartoffel:Kartoffeln Brief+Standard Buch+Laden/Seite Burg+Theater Bus+Fahrer/Haltestelle Butter+Brot Bürger+Büro Büro+Alltag
Camping+Urlaub Check+Liste Club+Raum Computer+Arbeit/Firma/Problem/Spiel Curry+Wurst Dame(n)+Mode Datum(s)+Angabe demonstrativ:Demonstrativ+Artikel denken:Denk+Blase Design+Fan deutsch:Deutsch+Buch/Kurs Dienst+Leistung(s)+Marke Donner(s)+Tag doppelt:Doppel+Zimmer duschen:Dusch+Gel
Ehe+Frau/Mann#2:Mann ein:Ein+Gang Einkauf(s)+Wagen/Zettel Einweihung(s)+Feier Einwohner+Zahl einzeln:Einzel+Zimmer Elektro+Gerät Erde:Erd+Geschoss essen:Ess+Gewohnheit/Zimmer Europa+Meister
Fachwerk+Haus fahren:Fahr+Gast/Karte/Rad Fahrrad+Sache:Sachen/Tour/Unfall Familie(n)+Feier/Foto/Name Feier+Abend/Tag Ferien+Club/Wohnung fern:Fern+sehen:Sehen/sehen:Seher Fernsehen:Fernseh+Produktion Fest+Spiel Film+Fan/Festival/Firma/Nacht/Preis#2:Preis/Produktion/Welt Firma:Firmen+Ausflug Fisch+Gericht/Suppe Fitness+Gerät Fleisch+Produkt Flug+Gast/Hafen/Zeug Forum(s)+Beitrag Foto+Album/Kurs/Zubehör Frage+Wort Freitag+Nachmittag/Abend frei:Frei+Zeit Freizeit+Aktivität/Kleidung fremd:Fremd+Sprache Frucht:Früchte+Kompott früh:Früh+Stück Fuß+Ball Fuß+Ball+Spiel
Geburt(s)+Datum/Ort/Tag Geburtstag(s)+Fest/Kalender gegen:Gegen+Satz/Teil Geige(n)+Unterricht Germ+Knödel Gespräch(s)+Thema Gestaltung(s)+Konzept Gesundheit(s)+Tipp Getränk:Getränke+Karte Glück+Wunsch Grammatik+Übersicht grillen:Grill+Fest/Party groß:Groß+Eltern/Mutter/Stadt/Vater Gruß+Formel Gast:Gäste+Buch
halb:Halb+Marathon Hals+Schmerz:Schmerzen halten#2:Halte+Stelle#2:Stelle Hand+Schuh/Tasche/Tuch#2:Tuch Hand+Werker/Werkerin Handy+Nummer haupt:Haupt+Bahnhof/Stadt/Straße Haus+Aufgabe/Meister/Meisterin/Mittel#2:Mittel/Nummer/Tier/Verwaltung/Frau/Mann Haushalt(s)+Ware:Waren Herr:Herren+Mode Hilfe:Hilfs+Verb Himmel(s)+Richtung hinter:Hinter+Haus hoch:Hoch+Haus/Zeit Hotel+Chef/Chefin/Reservierung Husten+Saft hören:Hör+Datei Huhn:Hühner+Suppe
Imperativ+Satz Information(s)+Text Info+Text intensiv:Intensiv+Trainer interrogativ:Interrogativ+Artikel Jahr(es)+Treffen/Zeit Job+Suche Jugend+Herberge
Kaffee+Haus/Maschine Kaiser+Schmarrn Kartoffel+Salat/Suppe Kasse(n)+Zettel kaufen:Kauf+Haus Kind:Kinder+Garten/Zimmer Kino+Ticket Kirsche:Kirsch+Torte Kleid:Kleider+Geschäft/Kauf Kleidung(s)+Stück klein:Klein+Anzeige kochen:Koch+Kurs Koffer+packen:Packen Konto+Nummer Konzert+Beginn/Haus/Karte Kopf+Schmerz:Schmerzen/Weh krank:Kranken+Haus/Pfleger/Pflegerin Kredit+Karte Kugel+Schreiber Kultur+Festival/Programm Kunde(n)+Besuch Kunst+Halle Kurs+Buch/Plakat/Raum/Sprache/Statistik kurz:Kurz+Form Käse+Fondue/Spätzle Körper+Teil Küche(n)+Sache:Sachen kühl:Kühl+Schrank
Land(es)+Kunde#2:Kunde Layout+Konzeption leben:Leben(s)+Mittel Lehrer+Handbuch lernen:Lern+Karte/Wortschatz lernen:Lern+Wortschatz+Seite Liebling(s)+Farbe/Kuchen/Ort/Zimmer Land:Länder+Name/Quiz Lösung(s)+Wort
Mahl+Zeit Mail+Box Markt+Platz#2:Platz Maß+Einheit Milch+Kaffee/Produkt Mist+Wetter mit:Mit+Arbeiter/Arbeiterin/Spieler/Spielerin Mitte:Mit+Tag Mittag+Essen Mittag(s)+Pause Mitte:Mitt+Woche:woch Mittwoch+Abend modal:Modal+Verb Mode+Designer/Designerin/Fan/Schule Modell+Eisenbahn Eisen+Bahn Mond:Mon+Tag Motor+Rad Museum(s)+Insel/Nacht Musik+Festival/Gruppe/Produktion/Schule/Stadt Mutter+Sprache Möbel+Geschäft
Nachbar+Land nach:Nach+Mittag/Name/Teil Name(ns)+Spiel neben:Neben+Kosten Negation(s)+Artikel Netz+Werk#2:Werk neu:Neu+Eröffnung nicht:Nicht+Raucher Norden:Nord+See#2:See Osten:Ost+See#2:See Not+Arzt/Dienst/Ärztin Nudel+Suppe Oktober+Fest Olympia+Halle/Park/Stadion Orange(n)+Limonade/Saft ordinal:Ordinal+Zahl Organisation(s)+Team Ort(s)+Angabe/Veränderung
Paket+Dienst Pass+Wort Perfekt+Form personal:Personal+Pronomen Person(en)+Name Pfanne:Pfann+Kuchen Phonetik+Clip platt:Platt+Form Plural+Endung/Form Pop+Musik possessiv:Possessiv+Artikel Post#2:Post+Karte Post#2:Post+leiten:Leit+Zahl Probe+wohnen:Wohnen Prüfung(s)+Aufgabe/Situation/Teil/Training Quadrat+Meter Quelle(n)+Verzeichnis Quiz+Frage
Rad+fahren:Fahren/Tour radieren:Radier+Gummi Radio+Sendung raten:Rate+Bild Rat+Haus reden:Rede+Mittel Regen+Jacke/Schirm/Tag Reihe(n)+Folge#2:Folge/Haus Reise+Bericht/Führer/Führerin/Quiz/Tasche/Team/Vorbereitung/Ziel Rock#2:Rock+Musik Rolle(n)+Karte/Spiel Rücken:Ruck+Sack rund:Rund+Fahrt Rücken+Schmerz:Schmerzen
Saft+Schorle Samstag+Abend/Mittag/Nachmittag Satz+Ende/Kasten/Klammer/Melodie schauen:Schau+Bühne/Spieler#2:Spieler/Spielerin#2:Spielerin/Spiel#2:Spiel Schauspiel+Haus schlafen:Schlaf+Sack/Tablette/Zimmer Schloss+Park Schmerz+Tablette schreiben:Schreib+Aufforderung/Tisch/Ware:Waren Schuh+Fan/Geschäft/Laden Schule:Schul+Heft schwimmen:Schwimm+Bad#2:Bad See#2:See+Hafen segeln:Segel+Lehrer/Lehrerin sehen:Sehen(s)+Würdigkeit selbst:Selbst+Bedienung Silbe(n)+Anfang Ski+fahren:Fahren/Tour/Urlaub Sommer+Fest Sonne(n)+Brille/Creme Sonne:Sonn+Tag Sonntag+Abend/Nachmittag spazieren:Spazier+Gang Speise+Karte/Wagen Spieler+Paar Spiel+Figur/Platz#2:Platz/Ware:Waren Sport+Club/Hose/Kleidung/Schuh/Typ
Sprache:Sprach+Erfahrung/handeln:Handeln/Institut/Kontakt/Kurs/Nachricht/Schule/Vergleich sprechen:Sprech+Blase/Zeit spülen:Spül+Maschine Stadt+Fest/Führung/Halle/Information/Park/Plan/Tour/Urlaub/Viertel#2:Viertel Star+Gast Stelle(n)+Anzeige Stich+Punkt Strand+Bar/Urlaub Straße(n)+Bahn Student(en)+wohnen:Wohn+Heim Stadt:Städte+Reise suchen:Such+Anzeige Suppe(n)+Huhn super:Super+Markt Süden:Süd+Bahnhof
Tafel+Bild Tag(es)+Ablauf/Ticket/Zeit Taxi+Fahrer/Fahrerin/Fahrt Technik+Abteilung Telefon+Ansage/Gespräch/Nummer Tennis+Club/Kurs/Platz#2:Platz/Spieler Termin+Kalender/Vorschlag Test+Heft Text+bauen:Bau+Stein Text+Sorte Ticket+Box/Kauf/Preis Tier+Garten/Park Titel+Bild Tomate(n)+Suppe top:Top+Film Tourist(en)+Attraktion Traum+Job/Urlaub treffen:Treff+Punkt#2:Punkt Trend+Stadt trinken:Trink+Geld Trompete(n)+Unterricht
Uhr+Zeit um:Um+Frage Umschlag+Gestaltung Uni+Café unter:Unter+Geschoss/Schrift/Strich Unterricht(s)+Paket Urlaub(s)+Art/Gruß/Nachricht/Ort/Tag/Ziel Veranstaltung(s)+Tipp Verb+Teil Verkehr(s)+Mittel Video+Datei Violine:Violin+Konzert Volk(s)+Bad#2:Bad/Park Volk(s)+Kunst+Museum vor:Vor+Liebe/Mittag/Name/Speise/Teil Vorspeise+Platte
waschen:Wasch+Maschine Wasser+Fest/Fontäne Wechsel+Präposition Weg+Beschreibung Weihnachten:Weihnacht(s)+Markt Werk#2:Werk+Statt Wetter+Bericht Wiederholung(s)+Spiel Winter+Camping/Jacke Woche(n)+Ende/Kalender/Markt/Tag wohnen:Wohn+Fläche/Form/Gemeinschaft/Ort/Typ/Zimmer Wohnung(s)+Anzeige/Einrichtung/Suche Wort+Akzent/Anfang/Ende/Gruppe/Innere/Liste/Paar/Schatz/Schlange/Spiel/Stellung/Teil Wort:Wörter+Buch/Treppe
Zahn+Arzt/Ärztin/Schmerz:Schmerzen Zeit+Adverb/Angabe/Schrift Zug+Fahrt zu:Zu+Haus(e) Zug+Reisende Öffnung(s)+Zeit:Zeiten Überraschung(s)+Tag über:Über+Schrift Übung(s)+Buch
super+nett/toll top+aktuell Kosten:kosten+los#2:los Pause:pause(n)+los#2:los Arbeit:arbeit(s)+los#2:los deutsch+sprachig Wunder:wunder+schön vor+gestern gerade+aus Ziel:ziel+sicher`;

/** What the first half of a separable verb adds. */
const PREFIX = { ab: ['off, away', 'দূরে, আলাদা'], an: ['on, at', 'উপরে, গায়ে'], auf: ['up, open', 'উপরে, খোলা'], aus: ['out, off', 'বাইরে, বন্ধ'], ein: ['in, into', 'ভেতরে'], mit: ['with, along', 'সাথে'], nach: ['after', 'পরে'], vor: ['before, in front', 'আগে, সামনে'], zu: ['to, closed', 'দিকে, বন্ধ'],
  um: ['around, over to', 'ঘুরিয়ে, বদলে'], los: ['off, starting', 'শুরু, রওনা'], weg: ['away', 'দূরে'], hin: ['there, down', 'ওখানে'], her: ['here', 'এদিকে'], raus: ['out', 'বাইরে'], runter: ['down', 'নিচে'], hinein: ['into it', 'ভেতরে'], hoch: ['up', 'উপরে'], weiter: ['further, on', 'আরও, চালিয়ে'], wieder: ['again, back', 'আবার, ফেরত'],
  zurück: ['back', 'ফিরে'], zusammen: ['together', 'একসাথে'], fern: ['far', 'দূরে'], dazu: ['to it', 'এর সাথে'] };

/** "Geburt(s)+Ort/Tag" -> Map "Geburtsort" -> [{ base, piece, link }] */
function read(text) {
  const out = new Map();
  const piece = (t) => { const m = t.match(/^(?:([^:]+):)?([^(]+)(?:\(([^)]+)\))?$/); return { base: m[1] || m[2], piece: m[2], link: m[3] || '' }; };
  for (const item of text.trim().split(/\s+/)) {
    const cols = item.split('+').map((c) => c.split('/').map(piece)), heads = cols.slice(0, -1).map((c) => c[0]);
    for (const last of cols.at(-1)) { const ps = [...heads, last], word = ps.map((p, i) => (i ? p.piece.toLowerCase() : p.piece) + p.link).join(''); out.set(word, ps); }
  }
  return out;
}
const WORDS = read(LIST);

/** Meanings of parts the dictionary does not have, or where a part means something special inside these words (#2). "article|English|Bengali" */
const GLOSS = Object.fromEntries(`
ab|-|off, away|দূরে, রওনা
aus|-|out|বাইরে
ein|-|in|ভেতরে
gegen|-|against, opposite|বিপরীত
hinter|-|behind, at the back|পিছনে
mit|-|with, together|সাথে
nach|-|after|পরে
neben|-|beside, extra|পাশে, বাড়তি
selbst|-|oneself|নিজে
um|-|around|চারদিকে
unter|-|under|নিচে
vor|-|before, in front|আগে, সামনে
zu|-|at, to|-এ, দিকে
über|-|over, above|উপরে
rund|-|round|গোল, ঘুরে
früh|-|early|সকাল সকাল
halb|-|half|আধা
gerade|-|straight|সোজা
all|-|every, all|প্রতি, সব
allgemein|-|general|সাধারণ
demonstrativ|-|pointing (this, that)|নির্দেশক
deutsch|-|German|জার্মান
einzeln|-|single|একক
Elektro|-|electric|বৈদ্যুতিক
fremd|-|foreign, strange|বিদেশি, অচেনা
haupt|-|main|প্রধান
interrogativ|-|asking|প্রশ্নবোধক
kühl|-|cool|ঠান্ডা
modal|-|modal (can, must, want)|মোডাল
ordinal|-|showing the order|ক্রমবাচক
personal|-|personal (I, you, he)|ব্যক্তিবাচক
platt|-|flat|সমতল
possessiv|-|showing whose it is|সম্বন্ধবাচক
los#2|-|without, -less|ছাড়া, -হীন
sprachig|-|speaking|-ভাষী
braten|-|to fry, to roast|ভাজা
halten#2|-|to stop|থামা
handeln|-|to act|কাজ করা
leiten|-|to guide, to direct|পরিচালনা করা
radieren|-|to rub out|মোছা
spülen|-|to wash up|ধোয়া (বাসন)
Deutsch|das|German (language)|জার্মান ভাষা
Englisch|das|English (language)|ইংরেজি ভাষা
Online|-|online|অনলাইন
Extra|-|extra|অতিরিক্ত
Mini|-|very small|খুব ছোট
City|die|city centre|শহরের কেন্দ্র
Portal|das|website, portal|ওয়েবসাইট
Advent|der|Advent, the weeks before Christmas|বড়দিনের আগের সপ্তাহগুলো
Medizin|die|medicine|চিকিৎসাবিদ্যা
Bau|der|building, construction|নির্মাণ, ভবন
Formel|die|formula, set phrase|সূত্র, বাঁধা কথা
Bogen|der|sheet (of paper)|কাগজের পাতা
Anzeige#2|die|display|প্রদর্শন
Gang|der|walk, way|হাঁটা, পথ
Sicht|die|view, sight|দৃষ্টি, দৃশ্য
Fahrer|der|driver (m)|চালক (পুরুষ)
Fahrerin|die|driver (f)|চালক (নারী)
Seher|der|someone who sees|যে দেখে
Steig|der|path, platform|সরু পথ
Weh|das|ache|ব্যথা
Bauer|der|farmer|কৃষক
Wahl|die|choice|পছন্দ, বাছাই
Bier|das|beer|বিয়ার
Erkennung|die|recognition|শনাক্ত করা
Blei|das|lead (metal)|সীসা
Bord|der|board (on a ship or train)|জাহাজ বা ট্রেনের ভেতর
Bistro|das|bistro, small restaurant|ছোট রেস্তোরাঁ
Standard|der|standard|মান, নিয়ম
Bürger|der|citizen|নাগরিক
Camping|das|camping|ক্যাম্পিং
Check|der|check|যাচাই
Curry|der/das|curry|কারি
Blase|die|bubble|বুদবুদ
Dienst|der|service|সেবা
Leistung|die|performance, service|কাজ, সেবা
Donner|der|thunder|বজ্রধ্বনি
Gel|das|gel|জেল
Ehe|die|marriage|বিবাহ
Frau|die|woman, wife|নারী, স্ত্রী
Mann#2|der|man, husband|পুরুষ, স্বামী
Wagen|der|car, cart|গাড়ি
Einweihung|die|opening, housewarming|উদ্বোধন, গৃহপ্রবেশ
Erde|die|earth, ground|মাটি, পৃথিবী
Geschoss|das|floor, storey|তলা
Europa|das|Europe|ইউরোপ
Fachwerk|das|timber framing|কাঠের কাঠামো
Rad|das|wheel, bike|চাকা, সাইকেল
Zeug|das|stuff, gear|জিনিসপত্র, যন্ত্র
Zubehör|das|accessories|আনুষঙ্গিক জিনিস
Preis#2|der|prize, award|পুরস্কার
Frucht|die|fruit|ফল
Kompott|das|stewed fruit|সেদ্ধ মিষ্টি ফল
Geburt|die|birth|জন্ম
Germ|der|yeast (Austria)|ইস্ট (অস্ট্রিয়া)
Knödel|der|dumpling|ডাম্পলিং
Gestaltung|die|design, layout|নকশা, সাজানো
Konzept|das|concept, plan|ধারণা, পরিকল্পনা
Werker|der|someone who works|যে কাজ করে
Werkerin|die|someone who works (f)|যে কাজ করে (নারী)
Meisterin|die|master, champion (f)|ওস্তাদ (নারী)
Mittel|das|means, something that helps|উপায়, মাধ্যম
Mittel#2|das|remedy|ওষুধ, প্রতিকার
Verwaltung|die|management|ব্যবস্থাপনা
Herr|der|gentleman, man|ভদ্রলোক
Himmel|der|sky|আকাশ
Husten|der|cough|কাশি
Huhn|das|chicken|মুরগি
Treffen|das|meeting|সাক্ষাৎ, সভা
Suche|die|search|খোঁজা
Jugend|die|youth|তরুণ বয়স, তরুণেরা
Herberge|die|hostel, inn|সরাইখানা
Kaiser|der|emperor|সম্রাট
Schmarrn|der|torn pancake|টুকরা করা প্যানকেক
Kirsche|die|cherry|চেরি
Torte|die|cake (with cream)|ক্রিম কেক
Kauf|der|purchase|কেনা
Pflegerin|die|nurse, carer (f)|সেবিকা
Kredit|der|credit, loan|ঋণ
Kugel|die|ball, sphere|গোল বল
Schreiber|der|writer, pen|লেখক, কলম
Kunde#2|die|knowledge, study|জ্ঞান, বিদ্যা
Layout|das|layout|লেআউট
Konzeption|die|concept, design|পরিকল্পনা
Handbuch|das|handbook|নির্দেশিকা বই
Liebling|der|favourite, darling|সবচেয়ে প্রিয়
Mahl|das|meal|খাবার
Box|die|box|বাক্স
Einheit|die|unit|একক
Mist|der|rubbish|বাজে জিনিস
Arbeiter|der|worker (m)|কর্মী (পুরুষ)
Arbeiterin|die|worker (f)|কর্মী (নারী)
Eisenbahn|die|railway|রেলগাড়ি
Eisen|das|iron|লোহা
Mond|der|moon|চাঁদ
Motor|der|engine, motor|ইঞ্জিন
Negation|die|negation|না-বোধক
Netz|das|net|জাল
Werk#2|das|work|কাজ
Eröffnung|die|opening|উদ্বোধন
Raucher|der|smoker|ধূমপায়ী
See#2|die|sea|সমুদ্র
Osten|der|east|পূর্ব
Olympia|das|the Olympics|অলিম্পিক
Orange|die|orange|কমলা
Veränderung|die|change|পরিবর্তন
Pfanne|die|pan|কড়াই
Clip|der|clip|ক্লিপ
Post#2|die|post, mail|ডাক
Probe|die|trial, test|পরীক্ষামূলক
Quadrat|das|square|বর্গ
Verzeichnis|das|list, index|তালিকা
Gummi|der|rubber|রাবার
Sendung|die|broadcast|সম্প্রচার
Rat|der|council, advice|পরিষদ, পরামর্শ
Schirm|der|umbrella, screen|ছাতা
Folge#2|die|sequence|ক্রম
Führer|der|guide (m)|পথপ্রদর্শক (পুরুষ)
Führerin|die|guide (f)|পথপ্রদর্শক (নারী)
Rock#2|der|rock music|রক সংগীত
Sack|der|sack, bag|বস্তা, থলে
Kasten|der|box|বাক্স
Melodie|die|melody|সুর
Bühne|die|stage|মঞ্চ
Spieler#2|der|player (m)|খেলোয়াড় (পুরুষ)
Spielerin#2|die|player (f)|খেলোয়াড় (নারী)
Spiel#2|das|play|খেলা, অভিনয়
Schauspiel|das|play, drama|নাটক
Würdigkeit|die|being worth it|যোগ্যতা
Bedienung|die|service|পরিবেশন
Brille|die|glasses|চশমা
Creme|die|cream|ক্রিম
Typ|der|type|ধরন
Platz#2|der|place, square|জায়গা, চত্বর
Institut|das|institute|ইনস্টিটিউট
Führung|die|guided tour|গাইডসহ ভ্রমণ
Viertel#2|das|quarter, district|এলাকা, পাড়া
Stelle#2|die|place, spot|জায়গা
Stich|der|stab, prick|খোঁচা
Punkt#2|der|point|বিন্দু
Tennis|das|tennis|টেনিস
Stein|der|stone, brick|পাথর, ইট
Sorte|die|kind, sort|ধরন
Trend|der|trend|ট্রেন্ড
Tuch#2|das|cloth|কাপড়
Uhr|die|clock, watch|ঘড়ি
Umschlag|der|cover, envelope|মলাট, খাম
Verkehr|der|traffic, transport|যানবাহন চলাচল
Volk|das|people|জনগণ
Bad#2|das|bath, pool|গোসলখানা, পুল
Liebe|die|love|ভালোবাসা
Vorspeise|die|starter|প্রথম পদ
Platte|die|platter, plate|বড় থালা
Fontäne|die|fountain|ফোয়ারা
Wechsel|der|change|বদল
Statt|die|place (old word)|স্থান (পুরোনো শব্দ)
Wiederholung|die|repetition|পুনরাবৃত্তি
Fläche|die|area, surface|ক্ষেত্রফল
Gemeinschaft|die|community|সমাজ, দল
Innere|das|the inside|ভেতরের অংশ
Schatz|der|treasure|ধনভাণ্ডার
Schlange|die|snake|সাপ
Stellung|die|position|অবস্থান
Adverb|das|adverb|ক্রিয়া বিশেষণ
Öffnung|die|opening|খোলা
Reisende|der/die|traveller|ভ্রমণকারী
Wunder|das|wonder, miracle|বিস্ময়
Bericht|der|report|প্রতিবেদন`.trim().split('\n').map((l) => { const [k, art, en, bn] = l.split('|'); return [k, { art: art === '-' ? null : art, en, bn }]; }));

const short = (t, cut) => String(t || '').replace(/\s*\([^)]*\)/g, '').split(cut)[0].replace(/\s+/g, ' ').trim() || String(t || '');
const NUM = ['zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig', 'hundert', 'tausend', 'sieben', 'sechs', 'zwölf', 'drei', 'vier', 'fünf', 'acht', 'neun', 'zehn', 'zwei', 'eins', 'ein', 'elf', 'und', 'sech', 'sieb'];
const VALUE = { ein: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sech: 6, sieben: 7, sieb: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100, tausend: 1000 };
const bnDigits = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

/**
 * parts(card) -> null, or the pieces of a long word in reading order: { piece, word, art, en, bn, m, pos, link, sub }.
 * piece is what stands in the long word (Halte), word the dictionary form (halten) with its article in art, link the letters that join it to the next piece, sub the split of a piece that is long itself.
 */
export function createParts(L) {
  const same = (a, noun) => a && (noun ? a.pos === 'noun' : a.pos !== 'noun' && a.pos !== 'name');
  function one(base, link = '') {
    const word = base.replace(/#\d$/, ''), noun = /^[A-ZÄÖÜ]/.test(word), g = GLOSS[base];
    if (g) return { word, art: g.art, en: g.en, bn: g.bn, m: null, pos: g.art ? 'noun' : /n$/.test(word) && /^to /.test(g.en) ? 'verb' : 'adj', link };
    const a = L.byLemma.get(word); if (!same(a, noun)) return null;
    return { word, art: noun ? a.article : null, en: short(a.en, /\s*;\s*/), bn: short(a.bn, /\s*[;/।]\s*/), m: a.m || null, pos: a.pos, link };
  }
  /** "Schmerzen" at the end of "Kopfschmerzen" is shown as it stands there: die Schmerzen, plural. */
  const plural = (p, piece, a) => (p && p.art && a.number && /pl/i.test(a.number) && piece !== p.word ? { ...p, word: piece.charAt(0).toUpperCase() + piece.slice(1), art: 'die', plural: true } : p);
  const sub = (p) => { const s = p && p.art && WORDS.get(p.word); return s ? { ...p, sub: s.map((x) => (x.base.replace(/#\d$/, ''))) } : p; };
  const all = (list, pieces) => (list.length > 1 && list.every(Boolean) ? list.map((p, i) => ({ ...p, piece: pieces[i] })) : null);
  function number(w) {
    const out = []; let t = w;
    while (t) { const n = NUM.find((x) => t.startsWith(x)); if (!n) return null; out.push(n); t = t.slice(n.length); }
    if (out.length < 2) return null;
    return out.map((n) => (n === 'und' ? { piece: n, word: n, art: null, en: 'and', bn: 'এবং', m: null, pos: 'num', link: '' } : { piece: n, word: { sech: 'sechs', sieb: 'sieben' }[n] || n, art: null, en: String(VALUE[n]), bn: bnDigits(VALUE[n]), m: null, pos: 'num', link: '' }));
  }
  const memo = new Map();
  return function parts(a) {
    if (!a || a.label || !a.lemma || / /.test(a.lemma)) return null;
    const id = `${a.lemma}|${a.pos}`; if (memo.has(id)) return memo.get(id);
    const w = a.noun || a.lemma; let r = null;
    if (a.pos === 'num') r = number(w.toLowerCase());
    else if (a.pos === 'verb') {
      const i = w.indexOf('|'), pre = i > 0 && PREFIX[w.slice(0, i)], base = i > 0 && one(w.slice(i + 1));
      if (pre && base && base.pos === 'verb') r = all([{ word: w.slice(0, i), art: null, en: pre[0], bn: pre[1], m: null, pos: 'prefix', link: '' }, base], [w.slice(0, i), w.slice(i + 1)]);
    } else if (WORDS.has(w)) r = all(WORDS.get(w).map((p, i, l) => (i === l.length - 1 ? plural(one(p.base, p.link), p.piece, a) : one(p.base, p.link))).map(sub), WORDS.get(w).map((p) => p.piece));
    else if (/^[A-ZÄÖÜ]/.test(w) && /-/.test(w) && !/[/.]/.test(w)) r = all(w.split('-').map((x) => (/[a-zäöü]{2}/.test(x) ? sub(one(x)) : null)), w.split('-').map((x, i, l) => (i < l.length - 1 ? `${x}-` : x)));
    else if (a.source === 'worked out' && a.parts) r = all(a.parts.map((x) => sub(one(x))), a.parts);
    memo.set(id, r); return r;
  };
}
export const splitWords = WORDS; // for the tests
