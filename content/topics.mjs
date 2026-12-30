// Free pages about the A1 exam and about studying with the three books, in English and Bengali, and the Bengali grammar page.
// All texts and sentences are written for this site; nothing is taken from the books. {word} = German text, **bold**, [text](/link/).
// A section is [heading, ...parts]; a part is a paragraph, a table [[...], ...], { ol: [...] }, { ul: [...] } or { faq: [[question, answer], ...] }.
const RULES = 'https://www.goethe.de/pro/relaunch/prf/en/Durchfuehrungsbestimmungen_A1_Start_Deutsch_1.pdf', PRACTICE = 'https://www.goethe.de/en/spr/prf/ueb/pa1.html';
const g = (slug) => `/guide/${slug}/`;
const K = { 1: g('kapitel-1-greetings-verb-endings'), 2: g('kapitel-2-der-die-das-plural'), 3: g('kapitel-3-ein-kein-directions'), 4: g('kapitel-4-accusative'), 5: g('kapitel-5-time-modal-verbs'), 6: g('kapitel-6-separable-verbs-dates'), 7: g('kapitel-7-dative-prepositions'), 8: g('kapitel-8-imperative-sollen-duerfen'), 10: g('kapitel-10-perfekt') };
const link = (...n) => n.map((x) => `[Kapitel ${x}](${K[x]})`).join(', ');

export const TOPICS = [
  {
    key: 'exam', lang: 'en', url: '/guide/goethe-a1-exam/', updated: '2026-12-30', short: 'The Goethe A1 exam: parts, points, preparation',
    title: 'Goethe A1 exam (Start Deutsch 1): parts, points and preparation', head: 'The Goethe A1 exam, part by part',
    desc: 'What is in the Goethe-Zertifikat A1: Start Deutsch 1, how long each part takes, how the points work, when you pass, and which chapters to revise for it.',
    lead: '{Start Deutsch 1} is the A1 exam of the Goethe-Institut. It has four parts, takes about 80 minutes, and you pass with 60 of 100 points. This page shows what each part asks of you and how to practise it.',
    sections: [
      ['The four parts', [['Part', 'Time', 'What you do', 'Points'],
        ['{Hören} (listening)', '20 min.', 'Three tasks: short everyday conversations, public announcements and phone messages', '25'],
        ['{Lesen} (reading)', '25 min.', 'Three tasks: short notes and messages, small ads, signs and notices', '25'],
        ['{Schreiben} (writing)', '20 min.', 'Two tasks: fill in a form, then write a short message', '25'],
        ['{Sprechen} (speaking)', '15 min.', 'In a group of up to four people: introduce yourself, ask and answer questions, make requests', '25']],
        'The time for listening is approximate. The three written parts follow each other without a break. The speaking part is on the same day or at most 14 days later. There is no preparation time for it.'],
      ['How the points work', 'Every part has 15 points. They are multiplied by 1.66, so each part counts for 25 of the 100 points. You pass if you have **at least 60 points and took all four parts**.',
        [['Points', 'Result'], ['90 to 100', '{sehr gut} (very good)'], ['80 to 89', '{gut} (good)'], ['70 to 79', '{befriedigend} (satisfactory)'], ['60 to 69', '{ausreichend} (pass)'], ['0 to 59', '{nicht bestanden} (fail)']],
        'A weak part can be balanced by a strong one. There is one limit: with fewer than 35 points in the written exam, even a perfect speaking part cannot bring you to 60.'],
      ['Speaking: what to expect', 'You sit with up to three other people and two examiners. Short, correct sentences are enough.', { ol: [
        '**Introduce yourself.** You get keywords such as name, country and languages. Then you spell a word and say a number. {Ich heiße Nadia Rahman. Ich komme aus Bangladesch und wohne in Dhaka. Ich spreche Bengali und Englisch.}',
        '**Ask and answer.** You ask another person a question about an everyday topic, and answer one. {Was essen Sie zum Frühstück? – Ich esse Brot mit Käse und trinke Tee.}',
        '**Make a request and react.** {Können Sie bitte das Fenster öffnen? – Ja, gern.}'] }],
      ['Writing: the short message', 'The task names a few points, and you write one or two sentences for each of them. In the official model exam the whole text has about 30 words. Start with a greeting, end with your name, and check that no point is missing.',
        '{Liebe Anna, am Samstag habe ich Geburtstag. Ich mache um 18 Uhr eine Party. Kannst du kommen? Bring bitte einen Salat mit. Viele Grüße, Sami}',
        'Keep about five minutes to copy your answers to the answer sheet. Only what is on that sheet counts.'],
      ['Which chapters help with which task', 'The grammar of {Netzwerk neu A1} covers what the exam asks for. If time is short, revise in this order.',
        [['In the exam', 'Revise'], ['Introduce yourself, spell, say numbers', link(1, 2)], ['Fill in a form', link(1, 2)], ['Ask someone to do something', link(3, 8)], ['Talk about food, shopping and your day', link(4, 5)], ['Clock times, dates and appointments', link(5, 6)], ['Write an invitation or an excuse', link(6, 7, 10)]]],
      ['How long does it take to get ready?', 'The Goethe-Institut expects 80 to 200 lessons of 45 minutes for A1, depending on what you already know. With one hour a day that is roughly two to five months. The [study plan for the three books](/guide/how-to-study-netzwerk-a1/) shows how to divide the work.'],
      ['Common questions', { faq: [
        ['Can I repeat only the part I failed?', 'No. {Start Deutsch 1} can only be repeated as a whole.'],
        ['Does the certificate expire?', 'The Goethe-Institut sets no end date. An embassy, office or employer can still ask for a recent certificate, so check with them first.'],
        ['Is it accepted for a visa to join my spouse?', 'The Goethe-Institut names the exam as proof of German for this visa. The German embassy decides in your case, so read its current list before you book.'],
        ['Is there an exam for younger learners?', 'Yes, {Fit in Deutsch 1}. It has the same level but topics for young people.']] }],
      ['Sources', `Times, points and rules: [official exam rules of the Goethe-Institut, September 2025](${RULES}). Free practice material: [Goethe-Institut, exam training A1](${PRACTICE}). Checked on 30 December 2026. This page is not from the Goethe-Institut.`],
    ],
    cta: ['Practise for the exam', 'Listening sets, tests with all 1,976 A1 words and a log of your own mistakes. Free.'],
  },
  {
    key: 'study', lang: 'en', url: '/guide/how-to-study-netzwerk-a1/', updated: '2026-12-30', short: 'How to study with the three Netzwerk A1 books',
    title: 'How to study with Netzwerk neu A1: a plan for all three books', head: 'How to study with Netzwerk neu A1',
    desc: 'What Kursbuch, Übungsbuch and Glossar are for, how to work through one chapter in five steps, how many words to learn a day and how to get ready for the A1 exam.',
    lead: 'The course has twelve chapters and three books that belong together. Many learners read one book to the end and then open the next. It is easier to use all three for one chapter before you move on.',
    sections: [
      ['What each book is for', [['Book', 'What it gives you', 'When to use it'], ['{Kursbuch}', 'New topics, dialogues, pictures and the grammar of the chapter', 'First, to understand'], ['{Übungsbuch}', 'Exercises to the same chapter, in the same order', 'Right after each Kursbuch section'], ['{Glossar}', 'The new words of the chapter in the order in which they appear', 'A few every day']]],
      ['One chapter in five steps', { ol: [
        '**Look and listen.** Read the first two pages of the chapter, play the recordings and guess before you look anything up.',
        '**Clear the words.** Look up the words you need for the text, not every word on the page. Write nouns with article and plural: {die Wohnung, die Wohnungen}.',
        '**Do the matching exercises** in the Übungsbuch on the same day, while the topic is fresh. Write the answers, do not only think them.',
        '**Read aloud.** Read a dialogue out loud twice, then say it without the book. This trains the speaking part of the exam as well.',
        '**Go back to your mistakes** after two or three days. A mistake is finished when you can explain why the right answer is right.'] }],
      ['How many words a day?', 'The word list has 1,976 entries in twelve chapters, about 165 for each chapter. Choose a pace you can keep on a bad day too.',
        [['Pace', 'For one chapter', 'New words a day', 'All twelve chapters'], ['Fast', '1 week, 6 study days', 'about 28', '3 months'], ['Steady', '2 weeks, 12 study days', 'about 14', '5 to 6 months'], ['Relaxed', '3 weeks, 18 study days', 'about 9', '8 to 9 months']],
        'Repeat old words before you learn new ones. Five minutes in the morning and five in the evening work better than an hour on Sunday.'],
      ['Grammar: chapter by chapter', 'Each chapter adds one or two rules. If a rule does not stick, read the short guide with tables, common mistakes and a quick check: [all twelve grammar guides](/guide/). The rules that A1 learners need most often are [articles and plurals](' + K[2] + '), [the accusative](' + K[4] + ') and [the Perfekt](' + K[10] + ').'],
      ['Common questions', { faq: [
        ['Can I learn with the books without a teacher?', 'Yes, if you check your answers and speak out loud. Record yourself on your phone and compare it with the recording of the book.'],
        ['Is Netzwerk neu A1 enough for the A1 exam?', 'It covers the topics and the grammar of the level. In the last weeks, also practise the form of the exam: [how the Goethe A1 exam works](/guide/goethe-a1-exam/).'],
        ['What is the difference between Netzwerk and Netzwerk neu?', 'Netzwerk neu is the revised edition. Contents and page numbers are different, so use Kursbuch, Übungsbuch and Glossar of the same edition.'],
        ['Do I need the books to use this site?', 'Not for the word cards, tests, listening practice and grammar guides. The two book readers open the PDF of your own books.']] }],
    ],
    cta: ['Let the site make the plan', 'Choose your finish date and your minutes a day. Each day mixes the three books, listening and your own mistakes. Free.'],
  },
  {
    key: 'exam', lang: 'bn', url: '/bn/a1-exam/', updated: '2026-12-30', short: 'জার্মান A1 পরীক্ষা: অংশ, নম্বর ও প্রস্তুতি',
    title: 'জার্মান A1 পরীক্ষা (Goethe Start Deutsch 1): কী থাকে, কত নম্বরে পাস', head: 'জার্মান A1 পরীক্ষা, এক এক অংশ করে',
    desc: 'Goethe-Zertifikat A1: Start Deutsch 1 পরীক্ষার চারটি অংশ, সময়, নম্বর ও পাসের নিয়ম বাংলায়। সাথে বলা ও লেখার উদাহরণ, আর কোন অংশের জন্য কোন অধ্যায় পড়বেন।',
    lead: '{Start Deutsch 1} হলো Goethe-Institut-এর A1 পরীক্ষা। এতে চারটি অংশ, মোট সময় প্রায় ৮০ মিনিট, আর ১০০-তে ৬০ পেলে পাস। কোন অংশে কী করতে হয় এবং কীভাবে প্রস্তুতি নেবেন, তা এই পাতায় আছে।',
    sections: [
      ['চারটি অংশ', [['অংশ', 'সময়', 'কী করতে হয়', 'নম্বর'],
        ['{Hören} (শোনা)', 'প্রায় ২০ মিনিট', 'তিনটি কাজ: দৈনন্দিন ছোট কথোপকথন, ঘোষণা ও ফোনের বার্তা শুনে উত্তর', '২৫'],
        ['{Lesen} (পড়া)', '২৫ মিনিট', 'তিনটি কাজ: ছোট চিঠি বা বার্তা, বিজ্ঞাপন, সাইনবোর্ড ও নোটিশ', '২৫'],
        ['{Schreiben} (লেখা)', '২০ মিনিট', 'দুটি কাজ: একটি ফরম পূরণ, তারপর একটি ছোট বার্তা লেখা', '২৫'],
        ['{Sprechen} (বলা)', '১৫ মিনিট', 'সর্বোচ্চ চারজনের দলে: নিজের পরিচয়, প্রশ্ন ও উত্তর, অনুরোধ করা', '২৫']],
        'শোনা, পড়া ও লেখা একটানা হয়, মাঝে বিরতি নেই। বলার অংশ একই দিনে অথবা সর্বোচ্চ ১৪ দিনের মধ্যে হয়। বলার আগে প্রস্তুতির জন্য আলাদা সময় দেওয়া হয় না।'],
      ['নম্বর কীভাবে হিসাব হয়', 'প্রতিটি অংশে ১৫ পয়েন্ট। তা ১.৬৬ দিয়ে গুণ করা হয়, তাই ১০০-র মধ্যে প্রতিটি অংশের ভাগ ২৫। **কমপক্ষে ৬০ নম্বর এবং চারটি অংশেই অংশগ্রহণ**, এই দুটি হলে পাস।',
        [['নম্বর', 'ফল'], ['৯০ থেকে ১০০', '{sehr gut} (খুব ভালো)'], ['৮০ থেকে ৮৯', '{gut} (ভালো)'], ['৭০ থেকে ৭৯', '{befriedigend} (সন্তোষজনক)'], ['৬০ থেকে ৬৯', '{ausreichend} (পাস)'], ['০ থেকে ৫৯', '{nicht bestanden} (ফেল)']],
        'এক অংশে কম পেলে অন্য অংশ দিয়ে পুষিয়ে নেওয়া যায়। তবে একটি সীমা আছে: শোনা, পড়া ও লেখা মিলিয়ে ৩৫-এর কম পেলে বলার অংশে পুরো নম্বর পেলেও ৬০ হয় না।'],
      ['বলার অংশে যা হয়', 'আপনার সাথে সর্বোচ্চ তিনজন পরীক্ষার্থী ও দুজন পরীক্ষক থাকেন। ছোট ও শুদ্ধ বাক্যই যথেষ্ট।', { ol: [
        '**নিজের পরিচয়।** নাম, দেশ, ভাষা, এমন কিছু শব্দ দেওয়া থাকে। এরপর একটি শব্দ বানান করতে ও একটি সংখ্যা বলতে হয়। {Ich heiße Nadia Rahman. Ich komme aus Bangladesch und wohne in Dhaka. Ich spreche Bengali und Englisch.}',
        '**প্রশ্ন ও উত্তর।** দৈনন্দিন কোনো বিষয়ে অন্যজনকে প্রশ্ন করবেন এবং একটি প্রশ্নের উত্তর দেবেন। {Was essen Sie zum Frühstück? – Ich esse Brot mit Käse und trinke Tee.}',
        '**অনুরোধ ও তার জবাব।** {Können Sie bitte das Fenster öffnen? – Ja, gern.}'] }],
      ['লেখার অংশ: ছোট বার্তা', 'প্রশ্নে কয়েকটি বিষয় দেওয়া থাকে, প্রতিটির জন্য এক-দুটি বাক্য লিখতে হয়। অফিসিয়াল নমুনা প্রশ্নে পুরো লেখাটি প্রায় ৩০ শব্দের। শুরুতে সম্বোধন, শেষে নিজের নাম দিন, আর কোনো বিষয় বাদ গেল কি না দেখে নিন।',
        '{Liebe Anna, am Samstag habe ich Geburtstag. Ich mache um 18 Uhr eine Party. Kannst du kommen? Bring bitte einen Salat mit. Viele Grüße, Sami}',
        'অর্থ: প্রিয় আনা, শনিবার আমার জন্মদিন। সন্ধ্যা ৬টায় একটি পার্টি করছি। তুমি কি আসতে পারবে? একটা সালাদ নিয়ে এসো। শুভেচ্ছাসহ, সামি।',
        'উত্তরপত্রে লেখা তোলার জন্য পাঁচ মিনিট হাতে রাখুন। শুধু উত্তরপত্রের লেখাই গোনা হয়।'],
      ['কোন অংশের জন্য কোন অধ্যায়', 'পরীক্ষায় যে ব্যাকরণ লাগে, {Netzwerk neu A1}-এ তা আছে। সময় কম থাকলে এই ক্রমে আবার পড়ুন।',
        [['পরীক্ষায়', 'আবার পড়ুন'], ['নিজের পরিচয়, বানান, সংখ্যা', link(1, 2)], ['ফরম পূরণ', link(1, 2)], ['কাউকে অনুরোধ করা', link(3, 8)], ['খাবার, কেনাকাটা ও দৈনন্দিন জীবন', link(4, 5)], ['সময়, তারিখ ও সাক্ষাতের সময় ঠিক করা', link(5, 6)], ['দাওয়াত বা দুঃখ প্রকাশ করে লেখা', link(6, 7, 10)]],
        'সব অধ্যায়ের সারাংশ বাংলায়: [জার্মান A1 ব্যাকরণ](/bn/grammar/)।'],
      ['প্রস্তুতিতে কত দিন লাগে?', 'Goethe-Institut-এর হিসাবে A1-এর জন্য ৪৫ মিনিটের ৮০ থেকে ২০০টি ক্লাস লাগে, আগে কতটা জানেন তার উপর নির্ভর করে। দিনে এক ঘণ্টা পড়লে মোটামুটি দুই থেকে পাঁচ মাস।'],
      ['সাধারণ প্রশ্ন', { faq: [
        ['শুধু ফেল করা অংশটি আবার দেওয়া যায়?', 'না। {Start Deutsch 1} আবার দিতে হলে পুরো পরীক্ষাটিই দিতে হয়।'],
        ['সার্টিফিকেটের কি মেয়াদ আছে?', 'Goethe-Institut কোনো মেয়াদ দেয় না। তবে দূতাবাস, অফিস বা চাকরিদাতা সাম্প্রতিক সার্টিফিকেট চাইতে পারে, তাই আগে তাদের কাছে জেনে নিন।'],
        ['স্বামী বা স্ত্রীর কাছে যাওয়ার ভিসায় কি এটি চলে?', 'Goethe-Institut এই ভিসার জন্য ভাষার প্রমাণ হিসেবে পরীক্ষাটির নাম উল্লেখ করে। আপনার ক্ষেত্রে সিদ্ধান্ত নেয় জার্মান দূতাবাস, তাই পরীক্ষার তারিখ নেওয়ার আগে তাদের বর্তমান তালিকা দেখুন।'],
        ['কম বয়সীদের জন্য কি আলাদা পরীক্ষা আছে?', 'হ্যাঁ, {Fit in Deutsch 1}। মান একই, বিষয়গুলো কিশোরদের উপযোগী।']] }],
      ['তথ্যের উৎস', `সময়, নম্বর ও নিয়ম: [Goethe-Institut-এর পরীক্ষার নিয়মাবলি, সেপ্টেম্বর ২০২৫](${RULES})। বিনামূল্যে অনুশীলন: [Goethe-Institut, A1 প্রস্তুতি](${PRACTICE})। ৩০ ডিসেম্বর ২০২৬-এ মিলিয়ে দেখা হয়েছে। এই পাতাটি Goethe-Institut-এর নয়।`],
    ],
    cta: ['পরীক্ষার জন্য অনুশীলন করুন', 'শোনার অনুশীলন, ১,৯৭৬টি A1 শব্দের পরীক্ষা আর নিজের ভুলের খাতা। বিনামূল্যে।'],
  },
  {
    key: 'study', lang: 'bn', url: '/bn/study-plan/', updated: '2026-12-30', short: 'Netzwerk A1-এর তিন বই কীভাবে পড়বেন',
    title: 'Netzwerk neu A1 কীভাবে পড়বেন: তিন বইয়ের পরিকল্পনা বাংলায়', head: 'Netzwerk neu A1 কীভাবে পড়বেন',
    desc: 'Kursbuch, Übungsbuch আর Glossar কোনটি কী কাজে লাগে, পাঁচ ধাপে একটি অধ্যায় কীভাবে শেষ করবেন, দিনে কয়টি শব্দ শিখবেন, আর ঘরে বসে A1-এর প্রস্তুতি কীভাবে নেবেন।',
    lead: 'কোর্সে বারোটি অধ্যায়, আর তিনটি বই একসাথে ব্যবহারের জন্য তৈরি। অনেকে একটি বই শেষ করে পরেরটি ধরেন। তার চেয়ে সহজ হলো একটি অধ্যায় তিন বই মিলিয়ে শেষ করে তবেই সামনে যাওয়া।',
    sections: [
      ['কোন বই কী কাজে লাগে', [['বই', 'কী আছে', 'কখন পড়বেন'], ['{Kursbuch}', 'নতুন বিষয়, কথোপকথন, ছবি ও অধ্যায়ের ব্যাকরণ', 'প্রথমে, বোঝার জন্য'], ['{Übungsbuch}', 'একই অধ্যায়ের অনুশীলনী, একই ক্রমে', 'Kursbuch-এর প্রতিটি অংশের ঠিক পরে'], ['{Glossar}', 'অধ্যায়ের নতুন শব্দ, বইয়ে যে ক্রমে আসে', 'প্রতিদিন অল্প অল্প করে']]],
      ['পাঁচ ধাপে একটি অধ্যায়', { ol: [
        '**দেখুন ও শুনুন।** অধ্যায়ের প্রথম দুই পাতা পড়ুন, অডিও চালান, অর্থ খোঁজার আগে আন্দাজ করুন।',
        '**শব্দ পরিষ্কার করুন।** পাতার সব শব্দ নয়, লেখাটি বুঝতে যেগুলো লাগে সেগুলো দেখুন। বিশেষ্য লিখুন article ও বহুবচনসহ: {die Wohnung, die Wohnungen}।',
        '**একই দিনে Übungsbuch করুন।** বিষয়টি তখনও মাথায় থাকে। উত্তর শুধু ভাববেন না, লিখুন।',
        '**জোরে পড়ুন।** একটি কথোপকথন দুবার জোরে পড়ুন, তারপর বই না দেখে বলুন। পরীক্ষার বলার অংশেরও অনুশীলন হয়ে যায়।',
        '**দুই-তিন দিন পর ভুলগুলোতে ফিরে আসুন।** সঠিক উত্তরটি কেন সঠিক, তা বোঝাতে পারলে ভুলটি শেষ।'] }],
      ['দিনে কয়টি শব্দ?', 'শব্দতালিকায় বারো অধ্যায়ে ১,৯৭৬টি শব্দ, প্রতি অধ্যায়ে প্রায় ১৬৫টি। এমন গতি বেছে নিন, যা ব্যস্ত দিনেও ধরে রাখতে পারবেন।',
        [['গতি', 'এক অধ্যায়ে', 'দিনে নতুন শব্দ', 'বারো অধ্যায়'], ['দ্রুত', '১ সপ্তাহ, ৬ দিন পড়া', 'প্রায় ২৮', '৩ মাস'], ['নিয়মিত', '২ সপ্তাহ, ১২ দিন পড়া', 'প্রায় ১৪', '৫ থেকে ৬ মাস'], ['ধীরে', '৩ সপ্তাহ, ১৮ দিন পড়া', 'প্রায় ৯', '৮ থেকে ৯ মাস']],
        'নতুন শব্দের আগে পুরোনো শব্দ ঝালিয়ে নিন। সপ্তাহে একদিন এক ঘণ্টার চেয়ে রোজ সকালে পাঁচ মিনিট আর রাতে পাঁচ মিনিট বেশি কাজে দেয়।'],
      ['সাধারণ প্রশ্ন', { faq: [
        ['শিক্ষক ছাড়া কি শেখা যায়?', 'যায়, যদি উত্তর মিলিয়ে দেখেন এবং জোরে বলেন। ফোনে নিজের কথা রেকর্ড করে বইয়ের অডিওর সাথে মিলিয়ে শুনুন।'],
        ['A1 পরীক্ষার জন্য কি এই বই যথেষ্ট?', 'এই স্তরের বিষয় ও ব্যাকরণ এতে আছে। শেষের সপ্তাহগুলোতে পরীক্ষার ধরনও অনুশীলন করুন: [জার্মান A1 পরীক্ষা কেমন হয়](/bn/a1-exam/)।'],
        ['Netzwerk আর Netzwerk neu-এর পার্থক্য কী?', 'Netzwerk neu হলো সংশোধিত নতুন সংস্করণ। বিষয়বস্তু ও পৃষ্ঠা নম্বর আলাদা, তাই তিনটি বই একই সংস্করণের নিন।'],
        ['এই সাইট ব্যবহার করতে কি বই লাগবে?', 'শব্দের কার্ড, পরীক্ষা, শোনার অনুশীলন ও ব্যাকরণের জন্য লাগবে না। বই দুটি পড়ার অংশে নিজের বইয়ের PDF খুলতে হয়।']] }],
    ],
    cta: ['পরিকল্পনা সাইটই করে দেবে', 'কবে শেষ করতে চান আর দিনে কত মিনিট, তা লিখুন। প্রতিদিনের কাজে তিন বই, শোনা ও নিজের ভুল মিলিয়ে থাকে। বিনামূল্যে।'],
  },
];

/** The Bengali grammar page: title of each chapter and everyday sentences with their meaning. The summaries come from guides.mjs. */
export const BN_GRAMMAR = {
  1: ['সম্ভাষণ ও ক্রিয়ার শেষ অংশ', [['Wie heißen Sie?', 'আপনার নাম কী?'], ['Ich wohne in Dhaka.', 'আমি ঢাকায় থাকি।'], ['Woher kommst du?', 'তুমি কোথা থেকে এসেছ?'], ['Wir sprechen Bengali.', 'আমরা বাংলা বলি।']]],
  2: ['der, die, das ও বহুবচন', [['Das ist der Tisch.', 'এটা টেবিল।'], ['Die Kinder haben Hunger.', 'বাচ্চাদের ক্ষুধা পেয়েছে।'], ['Hast du ein Fahrrad?', 'তোমার কি সাইকেল আছে?'], ['Ich bin müde.', 'আমি ক্লান্ত।']]],
  3: ['ein, kein ও পথ জিজ্ঞাসা', [['Wo ist hier eine Bank?', 'এখানে ব্যাংক কোথায়?'], ['Das ist kein Museum.', 'এটা জাদুঘর নয়।'], ['Gehen Sie nach links!', 'বাঁ দিকে যান!'], ['Ich fahre mit dem Bus.', 'আমি বাসে যাই।']]],
  4: ['Akkusativ: কেনা, খাওয়া, চাওয়া', [['Ich möchte einen Kaffee.', 'আমি একটা কফি চাই।'], ['Wir brauchen keinen Zucker.', 'আমাদের চিনি লাগবে না।'], ['Isst du gern Fisch?', 'তুমি কি মাছ খেতে ভালোবাসো?'], ['Morgens trinke ich Tee.', 'সকালে আমি চা খাই।']]],
  5: ['সময় বলা ও Modalverben', [['Es ist halb neun.', 'সাড়ে আটটা বাজে।'], ['Ich muss heute lernen.', 'আজ আমাকে পড়তে হবে।'], ['Kannst du mir helfen?', 'তুমি কি আমাকে সাহায্য করতে পারো?'], ['Mein Bruder kommt um sechs.', 'আমার ভাই ছয়টায় আসবে।']]],
  6: ['ভাগ হওয়া ক্রিয়া, তারিখ, war ও hatte', [['Ich stehe um sieben auf.', 'আমি সাতটায় ঘুম থেকে উঠি।'], ['Rufst du mich an?', 'তুমি কি আমাকে ফোন করবে?'], ['Gestern war ich krank.', 'গতকাল আমি অসুস্থ ছিলাম।'], ['Wir hatten keine Zeit.', 'আমাদের সময় ছিল না।']]],
  7: ['Dativ: mit, zu, bei, von', [['Ich fahre mit dem Zug.', 'আমি ট্রেনে যাই।'], ['Sie arbeitet bei einer Bank.', 'তিনি একটি ব্যাংকে কাজ করেন।'], ['Er geht zum Arzt.', 'সে ডাক্তারের কাছে যাচ্ছে।'], ['Ich komme von der Arbeit.', 'আমি কাজ থেকে আসছি।']]],
  8: ['আদেশ, sollen ও dürfen', [['Trink viel Wasser!', 'বেশি করে পানি খাও!'], ['Nehmen Sie die Tabletten!', 'ট্যাবলেটগুলো খান!'], ['Ich soll im Bett bleiben.', 'আমাকে বিছানায় থাকতে বলা হয়েছে।'], ['Hier darf man nicht rauchen.', 'এখানে ধূমপান নিষেধ।']]],
  9: ['Wo? না Wohin?: দুই রকম রূপ', [['Das Buch liegt auf dem Tisch.', 'বইটা টেবিলের উপর আছে।'], ['Ich lege das Buch auf den Tisch.', 'আমি বইটা টেবিলের উপর রাখছি।'], ['Die Lampe hängt über dem Sofa.', 'বাতিটা সোফার উপরে ঝুলছে।'], ['Wir gehen in die Küche.', 'আমরা রান্নাঘরে যাচ্ছি।']]],
  10: ['Perfekt: অতীতের কথা', [['Ich habe gestern gekocht.', 'আমি গতকাল রান্না করেছি।'], ['Er ist nach Hause gegangen.', 'সে বাড়ি চলে গেছে।'], ['Was hast du gemacht?', 'তুমি কী করেছ?'], ['Wir haben einen Film gesehen.', 'আমরা একটা সিনেমা দেখেছি।']]],
  11: ['gefallen, welcher ও dieser', [['Das Hemd gefällt mir.', 'শার্টটা আমার ভালো লাগে।'], ['Welche Größe haben Sie?', 'আপনার মাপ কত?'], ['Diese Schuhe sind zu teuer.', 'এই জুতাগুলো বেশি দামি।'], ['Die Jacke steht dir gut.', 'জ্যাকেটটা তোমাকে মানায়।']]],
  12: ['man, denn ও সময়ের শব্দ', [['Hier kann man gut essen.', 'এখানে ভালো খাওয়া যায়।'], ['Ich lerne Deutsch, denn ich will in Köln arbeiten.', 'আমি জার্মান শিখছি, কারণ আমি কোলনে কাজ করতে চাই।'], ['Vor einem Jahr war ich in Berlin.', 'এক বছর আগে আমি বার্লিনে ছিলাম।'], ['Morgen regnet es.', 'আগামীকাল বৃষ্টি হবে।']]],
};
