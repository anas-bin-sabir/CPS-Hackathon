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
  labels     = excluded.labels,
  value      = excluded.value,
  sort_order = excluded.sort_order,
  active     = excluded.active,
  updated_at = now();
