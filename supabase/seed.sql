-- Starter pictogram library.
--
-- Pictograms: ARASAAC (https://arasaac.org), author Sergio Palao, Government of Aragón,
-- licence CC BY-NC-SA 4.0. Credit is required wherever they are shown.
-- arasaac_id values were looked up through https://api.arasaac.org/v1/pictograms/en/search/<term>.
-- NULL means no clear match was found; the app shows the label without an image.
-- Left/right body parts reuse the same ARASAAC image; the label carries the side.

insert into public.pictograms (id, category, arasaac_id, labels, value, sort_order, active) values
  -- body
  ('pictogram:head',       'body', 2673, '{"en": "Head", "ur": "سر"}',               null, 10,  true),
  ('pictogram:forehead',   'body', 3326, '{"en": "Forehead", "ur": "ماتھا"}',        null, 20,  true),
  ('pictogram:eyes',       'body', 6573, '{"en": "Eyes", "ur": "آنکھیں"}',           null, 30,  true),
  ('pictogram:ears',       'body', 2871, '{"en": "Ears", "ur": "کان"}',              null, 40,  true),
  ('pictogram:throat',     'body', 3332, '{"en": "Throat", "ur": "گلا"}',            null, 50,  true),
  ('pictogram:chest',      'body', 2853, '{"en": "Chest", "ur": "سینہ"}',            null, 60,  true),
  ('pictogram:stomach',    'body', 2786, '{"en": "Stomach", "ur": "پیٹ"}',           null, 70,  true),
  ('pictogram:back',       'body', 2748, '{"en": "Back", "ur": "کمر"}',              null, 80,  true),
  ('pictogram:left-arm',   'body', 2669, '{"en": "Left arm", "ur": "بایاں بازو"}',   null, 90,  true),
  ('pictogram:right-arm',  'body', 2669, '{"en": "Right arm", "ur": "دایاں بازو"}',  null, 100, true),
  ('pictogram:left-leg',   'body', 8666, '{"en": "Left leg", "ur": "بائیں ٹانگ"}',   null, 110, true),
  ('pictogram:right-leg',  'body', 8666, '{"en": "Right leg", "ur": "دائیں ٹانگ"}',  null, 120, true),
  ('pictogram:left-knee',  'body', 2810, '{"en": "Left knee", "ur": "بایاں گھٹنا"}', null, 130, true),
  ('pictogram:right-knee', 'body', 2810, '{"en": "Right knee", "ur": "دایاں گھٹنا"}', null, 140, true),

  -- pain (0 to 10), shown with ARASAAC number pictograms
  ('pictogram:pain-0',  'pain', 2626, '{"en": "No pain (0/10)", "ur": "درد نہیں (0/10)"}',            '0',  0,  true),
  ('pictogram:pain-1',  'pain', 2627, '{"en": "Pain 1/10", "ur": "درد 1/10"}',                        '1',  1,  true),
  ('pictogram:pain-2',  'pain', 2628, '{"en": "Pain 2/10", "ur": "درد 2/10"}',                        '2',  2,  true),
  ('pictogram:pain-3',  'pain', 2629, '{"en": "Pain 3/10", "ur": "درد 3/10"}',                        '3',  3,  true),
  ('pictogram:pain-4',  'pain', 2630, '{"en": "Pain 4/10", "ur": "درد 4/10"}',                        '4',  4,  true),
  ('pictogram:pain-5',  'pain', 2631, '{"en": "Pain 5/10", "ur": "درد 5/10"}',                        '5',  5,  true),
  ('pictogram:pain-6',  'pain', 2632, '{"en": "Pain 6/10", "ur": "درد 6/10"}',                        '6',  6,  true),
  ('pictogram:pain-7',  'pain', 2633, '{"en": "Pain 7/10", "ur": "درد 7/10"}',                        '7',  7,  true),
  ('pictogram:pain-8',  'pain', 2634, '{"en": "Pain 8/10", "ur": "درد 8/10"}',                        '8',  8,  true),
  ('pictogram:pain-9',  'pain', 2635, '{"en": "Pain 9/10", "ur": "درد 9/10"}',                        '9',  9,  true),
  ('pictogram:pain-10', 'pain', 7025, '{"en": "Worst pain (10/10)", "ur": "شدید ترین درد (10/10)"}', '10', 10, true),

  -- symptom
  ('pictogram:fever',      'symptom', 32530, '{"en": "Fever", "ur": "بخار"}',                       null, 10,  true),
  ('pictogram:nausea',     'symptom', 38403, '{"en": "Nausea", "ur": "متلی"}',                      null, 20,  true),
  ('pictogram:vomiting',   'symptom', 2777,  '{"en": "Vomiting", "ur": "قے"}',                      null, 30,  true),
  ('pictogram:dizziness',  'symptom', 35569, '{"en": "Dizziness", "ur": "چکر آنا"}',                null, 40,  true),
  ('pictogram:cough',      'symptom', 3406,  '{"en": "Cough", "ur": "کھانسی"}',                     null, 50,  true),
  ('pictogram:headache',   'symptom', 28651, '{"en": "Headache", "ur": "سر درد"}',                  null, 60,  true),
  ('pictogram:breathless', 'symptom', null,  '{"en": "Short of breath", "ur": "سانس پھولنا"}',      null, 70,  true),
  ('pictogram:tired',      'symptom', 35537, '{"en": "Tired", "ur": "تھکاوٹ"}',                     null, 80,  true),
  ('pictogram:rash',       'symptom', 5578,  '{"en": "Rash", "ur": "جلد پر دانے"}',                 null, 90,  true),
  ('pictogram:diarrhea',   'symptom', 7023,  '{"en": "Diarrhea", "ur": "دست"}',                     null, 100, true),

  -- duration
  ('pictogram:today',          'duration', 7131,  '{"en": "Today", "ur": "آج"}',                          'today',     10, true),
  ('pictogram:1-day',          'duration', 37731, '{"en": "1 day", "ur": "ایک دن"}',                      '1 day',     20, true),
  ('pictogram:2-3-days',       'duration', null,  '{"en": "2 to 3 days", "ur": "2 سے 3 دن"}',             '2-3 days',  30, true),
  ('pictogram:1-week',         'duration', 37732, '{"en": "1 week", "ur": "ایک ہفتہ"}',                   '1 week',    40, true),
  ('pictogram:more-than-week', 'duration', null,  '{"en": "More than a week", "ur": "ایک ہفتے سے زیادہ"}', '> 1 week',  50, true)
on conflict (id) do update set
  category   = excluded.category,
  arasaac_id = excluded.arasaac_id,
  -- Merge, so re-seeding keeps translations added later (other languages, admin edits).
  labels     = public.pictograms.labels || excluded.labels,
  value      = excluded.value,
  sort_order = excluded.sort_order,
  active     = excluded.active,
  updated_at = now();

-- Labels in the other patient languages. Same statements as migration
-- 20261222125719_pictogram_labels_all_languages.sql: on a fresh database the migrations run before
-- this seed, so the labels are applied here too. Existing keys (en, ur, admin edits) win.
update public.pictograms set labels = '{"ar": "رأس", "es": "Cabeza", "fr": "Tête", "hi": "सिर", "bn": "মাথা", "zh": "头", "pa": "ਸਿਰ", "pt": "Cabeça", "pl": "Głowa", "so": "Madax"}'::jsonb || labels where id = 'pictogram:head';
update public.pictograms set labels = '{"ar": "جبهة", "es": "Frente", "fr": "Front", "hi": "माथा", "bn": "কপাল", "zh": "额头", "pa": "ਮੱਥਾ", "pt": "Testa", "pl": "Czoło", "so": "Foodda"}'::jsonb || labels where id = 'pictogram:forehead';
update public.pictograms set labels = '{"ar": "عينان", "es": "Ojos", "fr": "Yeux", "hi": "आँखें", "bn": "চোখ", "zh": "眼睛", "pa": "ਅੱਖਾਂ", "pt": "Olhos", "pl": "Oczy", "so": "Indhaha"}'::jsonb || labels where id = 'pictogram:eyes';
update public.pictograms set labels = '{"ar": "أذنان", "es": "Oídos", "fr": "Oreilles", "hi": "कान", "bn": "কান", "zh": "耳朵", "pa": "ਕੰਨ", "pt": "Ouvidos", "pl": "Uszy", "so": "Dhegaha"}'::jsonb || labels where id = 'pictogram:ears';
update public.pictograms set labels = '{"ar": "حلق", "es": "Garganta", "fr": "Gorge", "hi": "गला", "bn": "গলা", "zh": "喉咙", "pa": "ਗਲਾ", "pt": "Garganta", "pl": "Gardło", "so": "Dhuunta"}'::jsonb || labels where id = 'pictogram:throat';
update public.pictograms set labels = '{"ar": "صدر", "es": "Pecho", "fr": "Poitrine", "hi": "छाती", "bn": "বুক", "zh": "胸口", "pa": "ਛਾਤੀ", "pt": "Peito", "pl": "Klatka piersiowa", "so": "Laabta"}'::jsonb || labels where id = 'pictogram:chest';
update public.pictograms set labels = '{"ar": "بطن", "es": "Barriga", "fr": "Ventre", "hi": "पेट", "bn": "পেট", "zh": "肚子", "pa": "ਢਿੱਡ", "pt": "Barriga", "pl": "Brzuch", "so": "Calool"}'::jsonb || labels where id = 'pictogram:stomach';
update public.pictograms set labels = '{"ar": "ظهر", "es": "Espalda", "fr": "Dos", "hi": "पीठ", "bn": "পিঠ", "zh": "后背", "pa": "ਪਿੱਠ", "pt": "Costas", "pl": "Plecy", "so": "Dhabarka"}'::jsonb || labels where id = 'pictogram:back';
update public.pictograms set labels = '{"ar": "الذراع اليسرى", "es": "Brazo izquierdo", "fr": "Bras gauche", "hi": "बाईं बाँह", "bn": "বাঁ হাত", "zh": "左胳膊", "pa": "ਖੱਬੀ ਬਾਂਹ", "pt": "Braço esquerdo", "pl": "Lewa ręka", "so": "Gacanta bidix"}'::jsonb || labels where id = 'pictogram:left-arm';
update public.pictograms set labels = '{"ar": "الذراع اليمنى", "es": "Brazo derecho", "fr": "Bras droit", "hi": "दाईं बाँह", "bn": "ডান হাত", "zh": "右胳膊", "pa": "ਸੱਜੀ ਬਾਂਹ", "pt": "Braço direito", "pl": "Prawa ręka", "so": "Gacanta midig"}'::jsonb || labels where id = 'pictogram:right-arm';
update public.pictograms set labels = '{"ar": "الرجل اليسرى", "es": "Pierna izquierda", "fr": "Jambe gauche", "hi": "बाईं टाँग", "bn": "বাঁ পা", "zh": "左腿", "pa": "ਖੱਬੀ ਲੱਤ", "pt": "Perna esquerda", "pl": "Lewa noga", "so": "Lugta bidix"}'::jsonb || labels where id = 'pictogram:left-leg';
update public.pictograms set labels = '{"ar": "الرجل اليمنى", "es": "Pierna derecha", "fr": "Jambe droite", "hi": "दाईं टाँग", "bn": "ডান পা", "zh": "右腿", "pa": "ਸੱਜੀ ਲੱਤ", "pt": "Perna direita", "pl": "Prawa noga", "so": "Lugta midig"}'::jsonb || labels where id = 'pictogram:right-leg';
update public.pictograms set labels = '{"ar": "الركبة اليسرى", "es": "Rodilla izquierda", "fr": "Genou gauche", "hi": "बायाँ घुटना", "bn": "বাঁ হাঁটু", "zh": "左膝盖", "pa": "ਖੱਬਾ ਗੋਡਾ", "pt": "Joelho esquerdo", "pl": "Lewe kolano", "so": "Jilibka bidix"}'::jsonb || labels where id = 'pictogram:left-knee';
update public.pictograms set labels = '{"ar": "الركبة اليمنى", "es": "Rodilla derecha", "fr": "Genou droit", "hi": "दायाँ घुटना", "bn": "ডান হাঁটু", "zh": "右膝盖", "pa": "ਸੱਜਾ ਗੋਡਾ", "pt": "Joelho direito", "pl": "Prawe kolano", "so": "Jilibka midig"}'::jsonb || labels where id = 'pictogram:right-knee';
update public.pictograms set labels = '{"ar": "لا ألم (0/10)", "es": "Sin dolor (0/10)", "fr": "Pas de douleur (0/10)", "hi": "दर्द नहीं (0/10)", "bn": "ব্যথা নেই (0/10)", "zh": "不疼 (0/10)", "pa": "ਦਰਦ ਨਹੀਂ (0/10)", "pt": "Sem dor (0/10)", "pl": "Brak bólu (0/10)", "so": "Xanuun la''aan (0/10)"}'::jsonb || labels where id = 'pictogram:pain-0';
update public.pictograms set labels = '{"ar": "ألم 1/10", "es": "Dolor 1/10", "fr": "Douleur 1/10", "hi": "दर्द 1/10", "bn": "ব্যথা 1/10", "zh": "疼痛 1/10", "pa": "ਦਰਦ 1/10", "pt": "Dor 1/10", "pl": "Ból 1/10", "so": "Xanuun 1/10"}'::jsonb || labels where id = 'pictogram:pain-1';
update public.pictograms set labels = '{"ar": "ألم 2/10", "es": "Dolor 2/10", "fr": "Douleur 2/10", "hi": "दर्द 2/10", "bn": "ব্যথা 2/10", "zh": "疼痛 2/10", "pa": "ਦਰਦ 2/10", "pt": "Dor 2/10", "pl": "Ból 2/10", "so": "Xanuun 2/10"}'::jsonb || labels where id = 'pictogram:pain-2';
update public.pictograms set labels = '{"ar": "ألم 3/10", "es": "Dolor 3/10", "fr": "Douleur 3/10", "hi": "दर्द 3/10", "bn": "ব্যথা 3/10", "zh": "疼痛 3/10", "pa": "ਦਰਦ 3/10", "pt": "Dor 3/10", "pl": "Ból 3/10", "so": "Xanuun 3/10"}'::jsonb || labels where id = 'pictogram:pain-3';
update public.pictograms set labels = '{"ar": "ألم 4/10", "es": "Dolor 4/10", "fr": "Douleur 4/10", "hi": "दर्द 4/10", "bn": "ব্যথা 4/10", "zh": "疼痛 4/10", "pa": "ਦਰਦ 4/10", "pt": "Dor 4/10", "pl": "Ból 4/10", "so": "Xanuun 4/10"}'::jsonb || labels where id = 'pictogram:pain-4';
update public.pictograms set labels = '{"ar": "ألم 5/10", "es": "Dolor 5/10", "fr": "Douleur 5/10", "hi": "दर्द 5/10", "bn": "ব্যথা 5/10", "zh": "疼痛 5/10", "pa": "ਦਰਦ 5/10", "pt": "Dor 5/10", "pl": "Ból 5/10", "so": "Xanuun 5/10"}'::jsonb || labels where id = 'pictogram:pain-5';
update public.pictograms set labels = '{"ar": "ألم 6/10", "es": "Dolor 6/10", "fr": "Douleur 6/10", "hi": "दर्द 6/10", "bn": "ব্যথা 6/10", "zh": "疼痛 6/10", "pa": "ਦਰਦ 6/10", "pt": "Dor 6/10", "pl": "Ból 6/10", "so": "Xanuun 6/10"}'::jsonb || labels where id = 'pictogram:pain-6';
update public.pictograms set labels = '{"ar": "ألم 7/10", "es": "Dolor 7/10", "fr": "Douleur 7/10", "hi": "दर्द 7/10", "bn": "ব্যথা 7/10", "zh": "疼痛 7/10", "pa": "ਦਰਦ 7/10", "pt": "Dor 7/10", "pl": "Ból 7/10", "so": "Xanuun 7/10"}'::jsonb || labels where id = 'pictogram:pain-7';
update public.pictograms set labels = '{"ar": "ألم 8/10", "es": "Dolor 8/10", "fr": "Douleur 8/10", "hi": "दर्द 8/10", "bn": "ব্যথা 8/10", "zh": "疼痛 8/10", "pa": "ਦਰਦ 8/10", "pt": "Dor 8/10", "pl": "Ból 8/10", "so": "Xanuun 8/10"}'::jsonb || labels where id = 'pictogram:pain-8';
update public.pictograms set labels = '{"ar": "ألم 9/10", "es": "Dolor 9/10", "fr": "Douleur 9/10", "hi": "दर्द 9/10", "bn": "ব্যথা 9/10", "zh": "疼痛 9/10", "pa": "ਦਰਦ 9/10", "pt": "Dor 9/10", "pl": "Ból 9/10", "so": "Xanuun 9/10"}'::jsonb || labels where id = 'pictogram:pain-9';
update public.pictograms set labels = '{"ar": "أشد ألم (10/10)", "es": "El peor dolor (10/10)", "fr": "Pire douleur (10/10)", "hi": "सबसे ज़्यादा दर्द (10/10)", "bn": "সবচেয়ে বেশি ব্যথা (10/10)", "zh": "最疼 (10/10)", "pa": "ਸਭ ਤੋਂ ਵੱਧ ਦਰਦ (10/10)", "pt": "Pior dor (10/10)", "pl": "Najgorszy ból (10/10)", "so": "Xanuunka ugu daran (10/10)"}'::jsonb || labels where id = 'pictogram:pain-10';
update public.pictograms set labels = '{"ar": "حمّى", "es": "Fiebre", "fr": "Fièvre", "hi": "बुखार", "bn": "জ্বর", "zh": "发烧", "pa": "ਬੁਖ਼ਾਰ", "pt": "Febre", "pl": "Gorączka", "so": "Qandho"}'::jsonb || labels where id = 'pictogram:fever';
update public.pictograms set labels = '{"ar": "غثيان", "es": "Náuseas", "fr": "Nausée", "hi": "जी मिचलाना", "bn": "বমি বমি ভাব", "zh": "恶心", "pa": "ਜੀਅ ਕੱਚਾ ਹੋਣਾ", "pt": "Enjoo", "pl": "Mdłości", "so": "Lallabbo"}'::jsonb || labels where id = 'pictogram:nausea';
update public.pictograms set labels = '{"ar": "استفراغ", "es": "Vómitos", "fr": "Vomissements", "hi": "उल्टी", "bn": "বমি", "zh": "呕吐", "pa": "ਉਲਟੀ", "pt": "Vômito", "pl": "Wymioty", "so": "Matag"}'::jsonb || labels where id = 'pictogram:vomiting';
update public.pictograms set labels = '{"ar": "دوخة", "es": "Mareo", "fr": "Vertiges", "hi": "चक्कर आना", "bn": "মাথা ঘোরা", "zh": "头晕", "pa": "ਚੱਕਰ ਆਉਣਾ", "pt": "Tontura", "pl": "Zawroty głowy", "so": "Dawakh"}'::jsonb || labels where id = 'pictogram:dizziness';
update public.pictograms set labels = '{"ar": "سعال", "es": "Tos", "fr": "Toux", "hi": "खाँसी", "bn": "কাশি", "zh": "咳嗽", "pa": "ਖੰਘ", "pt": "Tosse", "pl": "Kaszel", "so": "Qufac"}'::jsonb || labels where id = 'pictogram:cough';
update public.pictograms set labels = '{"ar": "صداع", "es": "Dolor de cabeza", "fr": "Mal de tête", "hi": "सिरदर्द", "bn": "মাথাব্যথা", "zh": "头疼", "pa": "ਸਿਰ ਦਰਦ", "pt": "Dor de cabeça", "pl": "Ból głowy", "so": "Madax xanuun"}'::jsonb || labels where id = 'pictogram:headache';
update public.pictograms set labels = '{"ar": "ضيق التنفس", "es": "Falta de aire", "fr": "Souffle court", "hi": "साँस फूलना", "bn": "শ্বাসকষ্ট", "zh": "喘不上气", "pa": "ਸਾਹ ਚੜ੍ਹਨਾ", "pt": "Falta de ar", "pl": "Brak tchu", "so": "Neef qabatin"}'::jsonb || labels where id = 'pictogram:breathless';
update public.pictograms set labels = '{"ar": "تعب", "es": "Cansancio", "fr": "Fatigue", "hi": "थकान", "bn": "ক্লান্তি", "zh": "疲劳", "pa": "ਥਕਾਵਟ", "pt": "Cansaço", "pl": "Zmęczenie", "so": "Daal"}'::jsonb || labels where id = 'pictogram:tired';
update public.pictograms set labels = '{"ar": "طفح جلدي", "es": "Sarpullido", "fr": "Boutons sur la peau", "hi": "त्वचा पर दाने", "bn": "চামড়ায় ফুসকুড়ি", "zh": "皮疹", "pa": "ਚਮੜੀ ''ਤੇ ਦਾਣੇ", "pt": "Manchas na pele", "pl": "Wysypka", "so": "Finan"}'::jsonb || labels where id = 'pictogram:rash';
update public.pictograms set labels = '{"ar": "إسهال", "es": "Diarrea", "fr": "Diarrhée", "hi": "दस्त", "bn": "পাতলা পায়খানা", "zh": "拉肚子", "pa": "ਦਸਤ", "pt": "Diarreia", "pl": "Biegunka", "so": "Shuban"}'::jsonb || labels where id = 'pictogram:diarrhea';
update public.pictograms set labels = '{"ar": "اليوم", "es": "Hoy", "fr": "Aujourd''hui", "hi": "आज", "bn": "আজ", "zh": "今天", "pa": "ਅੱਜ", "pt": "Hoje", "pl": "Dzisiaj", "so": "Maanta"}'::jsonb || labels where id = 'pictogram:today';
update public.pictograms set labels = '{"ar": "يوم واحد", "es": "1 día", "fr": "1 jour", "hi": "1 दिन", "bn": "1 দিন", "zh": "1天", "pa": "1 ਦਿਨ", "pt": "1 dia", "pl": "1 dzień", "so": "1 maalin"}'::jsonb || labels where id = 'pictogram:1-day';
update public.pictograms set labels = '{"ar": "2–3 أيام", "es": "2–3 días", "fr": "2–3 jours", "hi": "2–3 दिन", "bn": "2–3 দিন", "zh": "2–3天", "pa": "2–3 ਦਿਨ", "pt": "2–3 dias", "pl": "2–3 dni", "so": "2–3 maalmood"}'::jsonb || labels where id = 'pictogram:2-3-days';
update public.pictograms set labels = '{"ar": "أسبوع واحد", "es": "1 semana", "fr": "1 semaine", "hi": "1 हफ़्ता", "bn": "1 সপ্তাহ", "zh": "1周", "pa": "1 ਹਫ਼ਤਾ", "pt": "1 semana", "pl": "1 tydzień", "so": "1 toddobaad"}'::jsonb || labels where id = 'pictogram:1-week';
update public.pictograms set labels = '{"ar": "أكثر من أسبوع", "es": "Más de una semana", "fr": "Plus d''une semaine", "hi": "एक हफ़्ते से ज़्यादा", "bn": "এক সপ্তাহের বেশি", "zh": "一周以上", "pa": "ਇੱਕ ਹਫ਼ਤੇ ਤੋਂ ਵੱਧ", "pt": "Mais de uma semana", "pl": "Ponad tydzień", "so": "In ka badan toddobaad"}'::jsonb || labels where id = 'pictogram:more-than-week';
