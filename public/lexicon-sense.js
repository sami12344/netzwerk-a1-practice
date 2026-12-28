// Which meaning fits here? "nach Berlin" is "to", "nach dem Essen" is "after", "zehn nach acht" is "past".
// MAIN: one clear overall meaning for words the course lists several times. HERE: the meaning in this very sentence.
// FORM_EN: what an irregular form means by itself ("war" = was). English and Bengali meanings are AI-written.

const table = (t) => t.trim().split('\n').map((l) => l.split('|').map((s) => s.trim()));

/** lemma | pos ("*" = any) | english | bengali */
export const MAIN = new Map(table(`
gut|*|good; well|ভালো; ভালোভাবে
auf|*|on, onto; at; (auf Deutsch) in|উপরে, -তে; (ভাষা) -এ
in|*|in, into|মধ্যে, ভিতরে, -এ
wie|*|how; like, as|কেমন, কীভাবে; মতো
machen|verb|to do, to make|করা, বানানো
ganz|*|quite; whole, all|বেশ; পুরো
gehen|verb|to go, to walk; (es geht) to be OK, to work|যাওয়া, হাঁটা; (es geht) চলে, সম্ভব হয়
sein|verb|to be|হওয়া, থাকা
haben|verb|to have|থাকা (কাছে), আছে
oder|*|or; (at the end of a sentence) right?|অথবা; (বাক্যের শেষে) তাই না?
Frau|*|woman; wife; (with a name) Ms, Mrs|মহিলা; স্ত্রী; (নামের আগে) মিসেস, মিজ
Herr|*|gentleman; (with a name) Mr|ভদ্রলোক; (নামের আগে) জনাব, মিস্টার
aus|*|from; out of, made of|থেকে; দিয়ে তৈরি
nach|*|after; to (a city or country); past (clock)|পরে; -এর দিকে (শহর/দেশ); (ঘড়িতে) বেজে … পেরিয়ে
Punkt|noun|point; dot, full stop|বিন্দু, পয়েন্ট; দাঁড়ি, ডট
zu|*|to; (zu + adjective) too|-এর কাছে, -তে; (বিশেষণের আগে) অতিরিক্ত, বেশি
kurz|*|short; briefly, just|ছোট; অল্পক্ষণ, সবে
über|*|over, above; about; more than|উপরে; সম্পর্কে; -এর বেশি
ja|*|yes; (inside a sentence) after all, you know|হ্যাঁ; (বাক্যের মাঝে) তো, আসলে
so|*|so; like this, this way|এত, তাই; এভাবে
von|*|from; of; by|থেকে; -এর; দ্বারা
durch|*|through|মধ্য দিয়ে, মাধ্যমে
bestimmt|*|definite; certain(ly)|নির্দিষ্ট; নিশ্চয়ই
geben|verb|to give|দেওয়া
passen|verb|to fit, to suit, to match|মানানো, খাপ খাওয়া, মিলে যাওয়া
aber|*|but; (surprised) really|কিন্তু; (অবাক হয়ে) সত্যিই
Platz|noun|space, room; seat; square (in a town)|জায়গা; আসন; চত্বর
ab|*|from … on; off, away|থেকে (শুরু); দূরে
alle|*|all, everyone; (alle 10 Minuten) every|সব, সবাই; (alle 10 Minuten) প্রতি
stehen|verb|to stand; (clothes) to suit; (in a text) to be written|দাঁড়ানো; (পোশাক) মানানো; (লেখায়) লেখা থাকা
richtig|*|right, correct; really|সঠিক; সত্যিই
vor|*|before; in front of; ago; (clock) to|আগে; সামনে; (সময়) … আগে; (ঘড়িতে) বাজতে বাকি
zeigen|verb|to show; to point at|দেখানো; নির্দেশ করা
also|*|so, therefore; well …|তাই, সুতরাং; আচ্ছা …
einfach|*|easy, simple; simply, just|সহজ; শুধু, সোজা কথায়
an|*|at, on, by; to|-এ, পাশে; -এর কাছে
finden|verb|to find; to think (have an opinion)|খুঁজে পাওয়া; মনে করা
stellen|verb|to put (upright); (eine Frage stellen) to ask|রাখা (দাঁড় করিয়ে); (প্রশ্ন) করা
verbinden|verb|to connect; to put through (on the phone)|যুক্ত করা, মেলানো; (ফোনে) সংযোগ দেওয়া
gleich|*|same; soon, in a moment|একই; এখনই, একটু পরেই
stimmen|verb|to be right, to be true|ঠিক হওয়া, সত্য হওয়া
süß|*|sweet; cute|মিষ্টি; কিউট, আদুরে
Saft|noun|juice; (medicine) syrup|রস, জুস; (ওষুধ) সিরাপ
etwas|*|something; a little|কিছু; একটু
nehmen|verb|to take|নেওয়া
Mann|noun|man; husband|পুরুষ; স্বামী
um|*|at (clock time); around; for (bitten um)|(সময়) -টায়; চারপাশে; জন্য
frei|*|free; available; off (work)|মুক্ত, খালি; ছুটি
als|*|as; than; when (in the past)|হিসেবে; চেয়ে; যখন (অতীতে)
echt|*|real; really|আসল; সত্যিই
natürlich|*|of course, naturally|অবশ্যই, স্বাভাবিকভাবে
Karte|noun|card; ticket; map; menu|কার্ড; টিকিট; মানচিত্র; মেনু
ziehen|verb|to pull, to draw; to move (house)|টানা; বাসা বদলানো
denn|*|because; (in questions) then|কারণ; (প্রশ্নে) তাহলে, তো
klar|*|clear; of course, sure|পরিষ্কার; অবশ্যই
besonders|*|especially; special|বিশেষ করে; বিশেষ
laufen|verb|to run; to walk; (things) to go|দৌড়ানো; হাঁটা; (কাজ) চলা
doch|*|yes (after a negative question); after all, but|হ্যাঁ (নেতিবাচক প্রশ্নের উত্তরে); তো, কিন্তু
freundlich|*|friendly, kind|বন্ধুসুলভ, সদয়
schwer|*|heavy; difficult|ভারী; কঠিন
Tafel|noun|board, blackboard|বোর্ড, ব্ল্যাকবোর্ড
weit|*|far; wide, loose|দূরে; চওড়া, ঢিলা
Angebot|noun|offer; range of goods|অফার, প্রস্তাব; পণ্যের সম্ভার
noch|*|still; else, more, another|এখনও; আরও
schon|*|already|ইতিমধ্যে
mal|*|just (makes a sentence friendlier); some time|একটু, একবার (কথা নরম করে); কোনো এক সময়
kommen|verb|to come|আসা
heißen|verb|to be called (ich heiße = my name is)|নাম হওয়া (ich heiße = আমার নাম)
hören|verb|to hear, to listen|শোনা
sehen|verb|to see, to watch|দেখা
sprechen|verb|to speak, to talk|কথা বলা
wohnen|verb|to live (have a home somewhere)|বাস করা, থাকা
bei|*|at, with, near|কাছে, সাথে, -এ
bitte|*|please; here you are; you're welcome|দয়া করে; এই নিন; স্বাগতম
bis|*|until; (up) to|পর্যন্ত
Stunde|noun|hour; lesson|ঘণ্টা; ক্লাস
freuen|verb|to be happy, to be pleased; (sich freuen auf) to look forward to|খুশি হওয়া; (sich freuen auf) সাগ্রহে অপেক্ষা করা
gefallen|verb|to please (es gefällt mir = I like it)|ভালো লাগা (es gefällt mir = আমার ভালো লাগে)
schön|*|beautiful, nice|সুন্দর, চমৎকার
regelmäßig|*|regular, regularly|নিয়মিত
erst|*|only, not until; first|মাত্র, সবে; প্রথমে
Glas|noun|glass; jar|গ্লাস; কাচ; কাচের বয়াম
Weg|noun|way, path|পথ, রাস্তা
tun|verb|to do|করা
Liebe|noun|love|ভালোবাসা
wo|*|where|কোথায়
`).map(([lemma, pos, en, bn]) => [lemma, { pos, en, bn }]));

/** What an irregular form means by itself. */
export const FORM_EN = new Map(table(`
bin|am|হই, আছি
bist|are|হও, আছ
ist|is|হয়, আছে
sind|are|হয়, আছে (বহুবচন)
seid|are|হও, আছ (তোমরা)
sei|be|হও
seien|be|হোন
war|was|ছিল, ছিলাম
warst|were|ছিলে
waren|were|ছিল, ছিলেন
wart|were|ছিলে (তোমরা)
gewesen|been|ছিল
wäre|would be|হতো
wären|would be|হতো
habe|have|আছে (আমার)
hab|have|আছে (আমার)
hast|have|আছে (তোমার)
hat|has|আছে (তার)
habt|have|আছে (তোমাদের)
hatte|had|ছিল (কাছে)
hattest|had|ছিল (তোমার)
hatten|had|ছিল (আমাদের, তাদের)
hattet|had|ছিল (তোমাদের)
gehabt|had|ছিল (কাছে)
hätte|would have; (ich hätte gern) would like|থাকত; (ich hätte gern) চাই
hätten|would have; (wir hätten gern) would like|থাকত; (wir hätten gern) চাই
hättest|would have|থাকত
wird|becomes; (with a verb) will|হয়; (ক্রিয়ার সাথে) হবে
wirst|become; (with a verb) will|হও; (ক্রিয়ার সাথে) হবে
werde|become; (with a verb) will|হই; (ক্রিয়ার সাথে) হব
wurde|became|হয়েছিল
wurden|became|হয়েছিল
geworden|become|হয়েছে
würde|would|করত, হতো
würden|would|করত, হতো
würdest|would|করতে
kann|can|পারি, পারে
kannst|can|পারো
könnt|can|পারো (তোমরা)
konnte|could|পারতাম, পারত
konnten|could|পারতাম, পারত
könnte|could|পারতাম, পারত (ভদ্র)
könnten|could|পারতেন (ভদ্র)
könntest|could|পারতে (ভদ্র)
könntet|could|পারতে (তোমরা, ভদ্র)
muss|must, has to|করতেই হয়, হবে
musst|must, have to|তোমাকে করতেই হবে
müsst|must, have to|তোমাদের করতেই হবে
musste|had to|করতে হয়েছিল
mussten|had to|করতে হয়েছিল
darf|may, is allowed to|অনুমতি আছে, পারি
darfst|may, are allowed to|তোমার অনুমতি আছে, পারো
dürft|may, are allowed to|তোমাদের অনুমতি আছে, পারো
durfte|was allowed to|অনুমতি ছিল
soll|should, is supposed to|উচিত, করতে বলা হয়েছে
sollst|should, are supposed to|তোমার উচিত
sollt|should, are supposed to|তোমাদের উচিত
sollte|should|উচিত ছিল
will|want(s) to|চাই, চায়
willst|want to|চাও
wollt|want to|চাও (তোমরা)
wollte|wanted to|চেয়েছিলাম, চেয়েছিল
wollten|wanted to|চেয়েছিলাম, চেয়েছিল
mag|like(s)|পছন্দ করি, করে
magst|like|পছন্দ করো
mögt|like|পছন্দ করো (তোমরা)
möchte|would like (to)|চাই, চায় (ভদ্র)
möchtest|would like (to)|চাও (ভদ্র)
möchtet|would like (to)|চাও (তোমরা, ভদ্র)
weiß|know(s)|জানি, জানে
weißt|know|জানো
wisst|know|জানো (তোমরা)
wusste|knew|জানতাম, জানত
gewusst|known|জানা ছিল
gab|gave; (es gab) there was, there were|দিয়েছিল; (es gab) ছিল
ging|went|গিয়েছিল
gingen|went|গিয়েছিল
kam|came|এসেছিল
kamen|came|এসেছিল
fand|found; thought|পেয়েছিল; মনে হয়েছিল
tue|do|করি
tust|do|করো
tut|does|করে
`).map(([form, en, bn]) => [form, { en, bn }]));

/** Ordinal numbers: stem | english */
export const ORDINAL = new Map(table(`
erst|first|প্রথম
zweit|second|দ্বিতীয়
dritt|third|তৃতীয়
viert|fourth|চতুর্থ
fünft|fifth|পঞ্চম
sechst|sixth|ষষ্ঠ
siebt|seventh|সপ্তম
siebent|seventh|সপ্তম
acht|eighth|অষ্টম
neunt|ninth|নবম
zehnt|tenth|দশম
elft|eleventh|একাদশ
zwölft|twelfth|দ্বাদশ
dreizehnt|thirteenth|ত্রয়োদশ
vierzehnt|fourteenth|চতুর্দশ
fünfzehnt|fifteenth|পঞ্চদশ
sechzehnt|sixteenth|ষোড়শ
siebzehnt|seventeenth|সপ্তদশ
achtzehnt|eighteenth|অষ্টাদশ
neunzehnt|nineteenth|ঊনবিংশ
zwanzigst|twentieth|বিংশ
dreißigst|thirtieth|ত্রিংশ
hundertst|hundredth|শততম
`).map(([s, en, bn]) => [s, { en, bn }]));

const DAY = /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|feiertag|geburtstag|tag|(mo|di|mi|do|fr|sa|so)\.?)|(tag|abend|morgen|mittag)$/i;
const DAYTIME = /^(morgen|vormittag|mittag|nachmittag|abend)$/i;
const LANG = /(isch|Deutsch|Suaheli|Hindi)$/;
const NUM = /^(\d[\d.:\u2013-]*|ein(s|em|er|en|e)?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwanzig|halb|viertel|wie)$/i;
const CLOCK = /^(viertel|fünf|zehn|zwanzig|kurz|\d+|minuten?)$/i;
const ADJ = /^(spät|früh|teuer|billig|klein|groß|eng|weit|kurz|lang|lange|laut|leise|viel|viele|wenig|wenige|schnell|langsam|heiß|kalt|warm|schwer|leicht|dunkel|hell|voll|müde|faul|alt|jung|neu|dick|dünn|süß|scharf|bunt|weich|hart|schwierig|langweilig|anstrengend|kompliziert|krank|gefährlich|hoch|stressig|salzig|fett)$/i;
const TIME = /^(tagen?|wochen?|monat(en?)?|jahr(en?)?|stunden?|minuten?|sekunden?)$/i;
const isCap = (x) => /^[A-ZÄÖÜ]/.test(x || '');
const inRange = (c, re, back, ahead) => { for (let k = Math.max(0, c.i - back); k <= Math.min(c.core.length - 1, c.i + ahead); k++) if (k !== c.i && re.test(c.core[k])) return true; return false; };

/**
 * [word, test, english, bengali] - first match wins. c = { w, i, core, tokens, prev, next, next2, last }
 * place(x) tells whether a word is a town or country.
 */
export const HERE = [
  [/^(gibt|gab)$/, (c) => inRange(c, /^es$/i, 4, 2) && !inRange(c, /^(mir|dir|ihm|uns|euch|ihnen)$/, 3, 3), 'there is, there are (es gibt)', 'আছে (es gibt)'],
  [/^gib$/i, () => true, 'give (command)', 'দাও'],
  [/^auf$/i, (c) => LANG.test(c.next) && isCap(c.next), 'in (a language)', '-এ, -য় (কোন ভাষায়)'],
  [/^auf$/i, (c) => inRange(c, /^(warte|wartest|wartet|warten|freue|freust|freut|freuen|achten|achte|achtet)$/i, 5, 3), 'for, to (goes with the verb)', 'জন্য, প্রতি (ক্রিয়ার সাথে বসে)'],
  [/^am$/i, (c) => DAYTIME.test(c.next), 'in the (time of day)', '-এ, -বেলা (দিনের কোনো সময়)'],
  [/^am$/i, (c) => DAY.test(c.next) || /^\d+\.?$/.test(c.next) || /(ten|sten)$/.test(c.next), 'on (a day or date)', '-এ (দিন বা তারিখ)'],
  [/^im$/i, (c) => /^(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember|frühling|sommer|herbst|winter|jahr|monat)$/i.test(c.next), 'in (a month, season or year)', '-এ (মাস, ঋতু বা বছর)'],
  [/^um$/i, (c) => NUM.test(c.next), 'at (clock time)', '-টায় (ঘড়ির সময়)'],
  [/^um$/i, (c) => inRange(c, /^(bitte|bittet|bitten|geht)$/i, 6, 1), 'for; about (goes with the verb)', 'জন্য; নিয়ে (ক্রিয়ার সাথে বসে)'],
  [/^vor$/i, (c) => CLOCK.test(c.prev) && NUM.test(c.next), 'to (clock: zehn vor acht = ten to eight)', 'বাজতে … বাকি (ঘড়ির সময়)'],
  [/^vor$/i, (c) => (NUM.test(c.next) || /^(ein(em|er)|vielen|ein)$/.test(c.next)) && (TIME.test(c.next2) || TIME.test(c.core[c.i + 3] || '')), 'ago', 'আগে (কত সময় আগে)'],
  [/^nach$/i, (c) => CLOCK.test(c.prev) && NUM.test(c.next), 'past (clock: zehn nach acht = ten past eight)', 'বেজে … (ঘড়ির সময়)'],
  [/^nach$/i, (c) => c.place(c.next) || /^(rechts|links|oben|unten|vorne|hinten|draußen)$/.test(c.next), 'to (a town, country or direction)', '-এ, -এর দিকে (শহর, দেশ বা দিক)'],
  [/^nach$/i, (c) => inRange(c, /^(frage|fragst|fragt|fragen|gefragt|suchen)$/i, 5, 3), 'about, for (fragen nach = to ask about)', 'সম্পর্কে (fragen nach = জিজ্ঞেস করা)'],
  [/^zu$/i, (c) => ADJ.test(c.next) && !/^(hause|fuß)$/i.test(c.next), 'too (more than is good)', 'অতিরিক্ত, বেশি'],
  [/^zu$/i, (c) => inRange(c, /^(passt|passen|passende?|passenden)$/i, 6, 4), 'with, to (passen zu = to go with)', '-এর সাথে (passen zu = মিলে যাওয়া)'],
  [/^wie$/i, (c) => /^(heißt|heißen|heiße|ist|war|lautet)$/.test(c.next) && inRange(c, /^(name|nummer|telefonnummer|handynummer|adresse|vorname|nachname|e-mail-adresse|titel|heißt|heißen|heiße)$/i, 0, 5), 'what', 'কী'],
  [/^wie$/, (c) => /^(so|genauso|genau|aus|gleich)$/.test(c.prev) || isCap(c.next) || /^(im|in|ein|eine|einen|der|die|das|bei)$/.test(c.next), 'like, as', 'মতো, যেমন'],
  [/^wie$/i, () => true, 'how', 'কেমন, কীভাবে, কত'],
  [/^als$/i, (c) => /^(mehr|weniger|anders|besser|lieber|älter|größer|kleiner|jünger|länger|billiger|teurer|schöner|schneller|früher|später|höher|kürzer)$/.test(c.prev), 'than', 'চেয়ে, থেকে'],
  [/^als$/i, (c) => isCap(c.next), 'as (a job or role)', 'হিসেবে'],
  [/^denn$/, (c) => !/,$/.test(c.tokens[c.i - 1] || '') && /\?/.test(c.tokens[c.end] || ''), 'then (makes a question friendlier)', 'তো, তাহলে (প্রশ্নকে নরম করে)'],
  [/^denn$/i, () => true, 'because', 'কারণ'],
  [/^Frau$/, (c) => c.person(c.next), 'Ms, Mrs (title)', 'মিসেস, মিজ (নামের আগে)'],
  [/^Frau$/, (c) => /^(meine|deine|seine|ihre|unsere|meiner|seiner)$/i.test(c.prev), 'wife', 'স্ত্রী'],
  [/^Frau$/, (c) => !c.next && /^(ist|bin|hallo|tag|morgen|abend|geehrte|liebe)$/i.test(c.prev), 'Ms, Mrs (title)', 'মিসেস, মিজ (নামের আগে)'],
  [/^Frau$/, () => true, 'woman', 'মহিলা, নারী'],
  [/^Herrn?$/, (c) => c.person(c.next), 'Mr (title)', 'জনাব, মিস্টার (নামের আগে)'],
  [/^Mann$/, (c) => /^(mein|dein|sein|ihr|meinem|ihrem|meinen|ihren)$/i.test(c.prev), 'husband', 'স্বামী'],
  [/^Uhr$/, (c) => (NUM.test(c.prev) && !/^eine/.test(c.prev)) || /\d$/.test(c.prev) || (/^viel$/.test(c.prev) && /^wie$/i.test(c.core[c.i - 2] || '')), "o'clock", 'টা (ঘড়ির সময়)'],
  [/^Uhr$/, () => true, 'clock, watch', 'ঘড়ি'],
  [/^(Liebe|Lieber|liebe|lieber)$/, (c) => (/^L/.test(c.w) && isCap(c.next) && !/^Grü/.test(c.next)) || c.named(c.next) || /^(Herr|Frau|Onkel|Tante|Papa|Mama|Opa|Oma|Kolleg|Freund|Gäste)/.test(c.next), 'dear (at the start of a letter)', 'প্রিয় (চিঠির শুরুতে)'],
  [/^(Liebe|liebe)$/, (c) => /^Grü/.test(c.next), 'loving, warm', 'আন্তরিক'],
  [/^lieber$/i, () => true, 'rather, prefer to', 'বরং, বেশি পছন্দ'],
  [/^alle$/i, (c) => NUM.test(c.next) && (TIME.test(c.next2) || /^Minuten/.test(c.next2)), 'every (so many minutes, days …)', 'প্রতি (এত মিনিট, দিন … পরপর)'],
  [/^etwas$/i, (c) => /^[a-zäöü]/.test(c.next) && /^(mehr|weniger|kleiner|größer|später|früher|müde|teuer|langsamer|lauter)$/.test(c.next), 'a little', 'একটু'],
  [/^etwas$/i, () => true, 'something, anything', 'কিছু'],
  [/^über$/i, (c) => /^\d/.test(c.next) || /^(hundert|tausend)/.test(c.next), 'over, more than', '-এর বেশি'],
  [/^über$/i, (c) => inRange(c, /^(sprich|sprechen|sprecht|spreche|spricht|berichten|berichte|erzählen|erzähle|reden|diskutieren|schreiben|informationen|text|mail|information|gespräch)$/i, 6, 5), 'about', 'সম্পর্কে, নিয়ে'],
  [/^so$/i, (c) => /^(viel|viele|schön|gut|lange|groß|klein|teuer|nett|toll|spät|früh|müde|gern|gerne|oft|weit|schnell|süß|interessant)$/.test(c.next), 'so, that (much)', 'এত'],
  [/^so$/i, (c) => /^(ein|eine|einen)$/.test(c.next), 'such', 'এমন, এই রকম'],
  [/^gleich$/i, (c) => /^(ist|sind)$/.test(c.prev) && /[.!?]$/.test(c.tokens[c.i] || ''), 'the same', 'একই'],
  [/^ja$/, (c) => c.i > 0 && !/^(ah|oh|ach|na|und|oder|aber|sagt|sagen|heißt)$/i.test(c.prev) && !/[.!?,:]$/.test(c.tokens[c.i - 1] || ''), 'after all, you know (adds feeling)', 'তো, আসলে (আবেগ যোগ করে)'],
  [/^doch$/, (c) => c.i > 0 && !/[.!?:]$/.test(c.tokens[c.i - 1] || ''), 'after all, do … (makes it friendlier)', 'তো, না হয় (কথা নরম করে)'],
  [/^Doch$/, (c) => c.last || /[,.!]$/.test(c.tokens[c.i]), 'yes, it is! (after a negative question)', 'হ্যাঁ! (নেতিবাচক প্রশ্নের উত্তরে)'],
  [/^aber$/, (c) => /^(das|der|die|du|er|sie|es|ihr)$/i.test(c.core[c.i - 2] || '') && /^(ist|sind|bist|war)$/.test(c.prev), 'really (surprise)', 'সত্যিই (অবাক হয়ে)'],
  [/^Karte$/, (c) => /^(per|mit)$/i.test(c.prev) && inRange(c, /^(bar|zahlen|bezahlen|zahle|oder)$/i, 4, 4), 'card (bank card)', 'কার্ড (ব্যাংক কার্ড)'],
  [/^Karten?$/, (c) => inRange(c, /^(Konzert|Kino|Theater|Festival|Oper|Musical|kosten|kostet|Kasse|reservieren|Eintritt)$/, 7, 7), 'ticket', 'টিকিট'],
  [/^Karten?$/, (c) => inRange(c, /^(Norden|Süden|Westen|Osten|Städte|Stadt|Karte|Länder|Seite)$/, 5, 6), 'map', 'মানচিত্র'],
  [/^Karten?$/, (c) => inRange(c, /^(schreiben|ziehen|Rückseite|Stapel|Kartensets?|mischen|zieht|tauschen|Schreiben|Ziehen|Mischen)$/, 8, 8), 'card', 'কার্ড'],
  [/^steht$|^stehen$/, (c) => inRange(c, /^(dir|mir|ihm|Ihnen|ihr)$/, 3, 2) && !inRange(c, /^(vor|neben|hinter)$/, 0, 3), 'suits (clothes)', 'মানায় (পোশাক)'],
  [/^(geht|gehts)$/, (c) => /^(das|es)$/i.test(c.prev + c.next) || (/^(das|es)$/i.test(c.prev) && /^(nicht|leider|gut|auch|so)$/.test(c.next)), 'works, is possible, is OK', 'চলে, সম্ভব হয়'],
  [/^weiter$/i, () => true, 'on, further; (keep) going', 'আরও, চালিয়ে যাওয়া'],
  [/^aus$/i, (c) => /^(Holz|Papier|Plastik|Glas|Leder|Wolle|Stoff|Metall|Baumwolle)$/.test(c.next), 'made of', 'দিয়ে তৈরি'],
  [/^von$/i, (c) => c.next === 'Beruf', '(von Beruf) by profession', '(von Beruf) পেশায়'],
];
