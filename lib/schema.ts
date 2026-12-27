import { z } from 'zod';
import { L } from './i18n';

export type FieldType = 'text' | 'long' | 'number' | 'date' | 'time' | 'select' | 'bool' | 'ref' | 'file';
export type Field = { key: string; label: L; type: FieldType; req?: boolean; options?: [string, L][]; ref?: string; min?: number; max?: number; def?: string; hint?: L };
export type Def = { label: L; add: L; fields: Field[]; title: string[]; sub?: string[]; sensitive?: boolean };

export const MAX_FILE_CHARS = 1_400_000; // about 1 MB of file once base64 encoded

type Extra = Omit<Field, 'key' | 'label' | 'type'>;
const f = (key: string, label: L, type: FieldType = 'text', x: Extra = {}): Field => ({ key, label, type, ...x });
const opt = (...o: [string, string, string, string][]): [string, L][] => o.map(([v, a, b, c]) => [v, L(a, b, c)]);

const date = (x: Extra = {}) => f('date', L('Дата', 'Date', 'Dato'), 'date', { req: true, def: 'today', ...x });
const time = (x: Extra = {}) => f('time', L('Час', 'Time', 'Tidspunkt'), 'time', x);
const notes = (label = L('Нотатки', 'Notes', 'Noter')) => f('notes', label, 'long');
const name = (label = L('Назва', 'Name', 'Navn')) => f('name', label, 'text', { req: true });
const num = (key: string, label: L, min = 0, max = 1e9) => f(key, label, 'number', { min, max });
const scale = (key: string, label: L, max = 5) => num(key, label, max === 10 ? 0 : 1, max);
const file = (label = L('Файл або фото (до 1 МБ)', 'File or photo (max 1 MB)', 'Fil eller foto (maks. 1 MB)')) => f('file', label, 'file');
const source = f('source', L('Джерело', 'Source', 'Kilde'), 'select', { req: true, def: 'self', options: opt(['self', 'Зі слів користувача', 'Self-reported', 'Selvrapporteret'], ['clinician', 'Підтверджено лікарем', 'Clinician-confirmed', 'Bekræftet af læge']) });

export const SCHEMA: Record<string, Def> = {
  events: { label: L('Події', 'Events', 'Begivenheder'), add: L('Подія', 'Event', 'Begivenhed'), title: ['title'], sub: ['date', 'time', 'category'], fields: [
    f('title', L('Що', 'Title', 'Titel'), 'text', { req: true }), date(), time(), f('end', L('До', 'Ends', 'Slutter'), 'time'),
    f('category', L('Категорія', 'Category', 'Kategori'), 'select', { def: 'personal', options: opt(['personal', 'Особисте', 'Personal', 'Privat'], ['study', 'Навчання', 'Study', 'Studie'], ['work', 'Робота', 'Work', 'Arbejde'], ['social', 'Люди', 'Social', 'Socialt'], ['rest', 'Відпочинок', 'Rest', 'Hvile']) }), notes()] },
  tasks: { label: L('Справи', 'Tasks', 'Opgaver'), add: L('Справа', 'Task', 'Opgave'), title: ['title'], sub: ['date', 'area'], fields: [
    f('title', L('Що зробити', 'Task', 'Opgave'), 'text', { req: true }), f('date', L('Коли (необовʼязково)', 'When (optional)', 'Hvornår (valgfrit)'), 'date'),
    f('area', L('Сфера', 'Area', 'Område'), 'select', { def: 'personal', options: opt(['personal', 'Особисте', 'Personal', 'Privat'], ['study', 'Навчання', 'Study', 'Studie'], ['business', 'Бізнес', 'Business', 'Forretning'], ['health', 'Здоровʼя', 'Health', 'Sundhed']) }),
    f('priority', L('Головна на день', 'Priority for the day', 'Dagens prioritet'), 'bool'), num('hours', L('Орієнтовно годин', 'Estimated hours', 'Anslåede timer'), 0, 200), f('done', L('Зроблено', 'Done', 'Færdig'), 'bool')] },
  goals: { label: L('Цілі', 'Goals', 'Mål'), add: L('Ціль', 'Goal', 'Mål'), title: ['title'], sub: ['area', 'next'], fields: [
    f('title', L('Ціль або мрія', 'Goal or dream', 'Mål eller drøm'), 'text', { req: true }), f('area', L('Сфера', 'Area', 'Område')), f('next', L('Наступний маленький крок', 'Next small step', 'Næste lille skridt')), notes()] },

  conditions: { sensitive: true, label: L('Медичний профіль', 'Medical profile', 'Sundhedsprofil'), add: L('Запис', 'Record', 'Post'), title: ['name'], sub: ['kind', 'source', 'date'], fields: [
    name(), f('kind', L('Тип', 'Type', 'Type'), 'select', { req: true, def: 'condition', options: opt(['condition', 'Стан / діагноз', 'Condition', 'Tilstand'], ['allergy', 'Алергія', 'Allergy', 'Allergi'], ['history', 'Історія', 'History', 'Historik'], ['recommendation', 'Рекомендація', 'Recommendation', 'Anbefaling'], ['event', 'Важлива подія', 'Health event', 'Hændelse']) }),
    source, date({ req: false, def: undefined }), f('current', L('Актуально зараз', 'Current', 'Aktuel'), 'bool'), notes()] },
  appointments: { sensitive: true, label: L('Візити до лікаря', 'Appointments', 'Lægeaftaler'), add: L('Візит', 'Appointment', 'Aftale'), title: ['title'], sub: ['date', 'time', 'doctor'], fields: [
    f('title', L('Тема візиту', 'Reason', 'Anledning'), 'text', { req: true }), date(), time(), f('doctor', L('Лікар', 'Doctor', 'Læge')), f('place', L('Місце', 'Place', 'Sted')),
    f('questions', L('Що запитати', 'Questions to ask', 'Spørgsmål'), 'long'), notes(L('Нотатки з візиту', 'Visit notes', 'Noter fra besøget')), f('advice', L('Отримані рекомендації', 'Recommendations', 'Anbefalinger'), 'long'), f('followUp', L('Нагадати про повторний', 'Follow-up date', 'Opfølgning'), 'date')] },
  labs: { sensitive: true, label: L('Аналізи', 'Lab results', 'Prøvesvar'), add: L('Результат', 'Result', 'Resultat'), title: ['name', 'value', 'unit'], sub: ['date', 'ref', 'lab'], fields: [
    name(L('Показник', 'Test', 'Prøve')), num('value', L('Результат', 'Result', 'Resultat'), -1e9), f('unit', L('Одиниця', 'Unit', 'Enhed')),
    f('ref', L('Референс (як у бланку)', 'Reference range (as printed)', 'Referenceinterval'), 'text'), date(), f('lab', L('Лабораторія', 'Laboratory', 'Laboratorium')), notes(), file()] },
  documents: { sensitive: true, label: L('Медичні документи', 'Medical documents', 'Dokumenter'), add: L('Документ', 'Document', 'Dokument'), title: ['name'], sub: ['date'], fields: [name(), date(), file(), notes()] },
  symptoms: { sensitive: true, label: L('Симптоми', 'Symptoms', 'Symptomer'), add: L('Симптом', 'Symptom', 'Symptom'), title: ['name'], sub: ['date', 'time', 'severity', 'location'], fields: [
    name(L('Симптом', 'Symptom', 'Symptom')), date(), time({ def: 'now' }), scale('severity', L('Сила 1–10', 'Severity 1–10', 'Styrke 1–10'), 10), f('location', L('Де в тілі', 'Body location', 'Placering')), f('duration', L('Тривалість', 'Duration', 'Varighed')),
    f('triggers', L('Можливі тригери', 'Possible triggers', 'Mulige udløsere')), f('associated', L('Супутні симптоми', 'Associated symptoms', 'Ledsagende')), f('medication', L('Прийняті ліки', 'Medication taken', 'Medicin taget')), f('food', L('Їжа перед цим', 'Food before', 'Mad før')), scale('sleepQuality', L('Якість сну 1–5', 'Sleep quality 1–5', 'Søvnkvalitet 1–5')), notes()] },

  meds: { sensitive: true, label: L('Ліки та добавки', 'Medication', 'Medicin'), add: L('Препарат', 'Medication', 'Præparat'), title: ['name'], sub: ['dose', 'times', 'kind'], fields: [
    name(), f('ingredient', L('Діюча речовина', 'Active ingredient', 'Aktivt stof')), f('kind', L('Тип', 'Type', 'Type'), 'select', { req: true, def: 'prescribed', options: opt(['prescribed', 'За рецептом', 'Prescribed', 'Receptpligtig'], ['otc', 'Без рецепта', 'Over the counter', 'Håndkøb'], ['supplement', 'Добавка', 'Supplement', 'Kosttilskud']) }),
    f('dose', L('Доза (як призначено)', 'Dose (as prescribed)', 'Dosis (som ordineret)')), f('frequency', L('Частота (як призначено)', 'Frequency (as prescribed)', 'Hyppighed')),
    f('times', L('Час нагадувань, напр. 08:00, 20:00', 'Reminder times, e.g. 08:00, 20:00', 'Påmindelser, fx 08:00, 20:00'), 'text', { hint: L('Порожньо: без розкладу', 'Empty: no schedule', 'Tom: ingen plan') }),
    f('repeat', L('Повтор', 'Repeat', 'Gentagelse'), 'select', { def: 'daily', options: opt(['daily', 'Щодня', 'Daily', 'Dagligt'], ['weekly', 'Щотижня (день початку)', 'Weekly (start weekday)', 'Ugentligt']) }),
    f('start', L('Початок', 'Start date', 'Startdato'), 'date'), f('end', L('Кінець', 'End date', 'Slutdato'), 'date'), f('doctor', L('Хто призначив', 'Prescribing doctor', 'Ordinerende læge')),
    f('instructions', L('Інструкція з рецепта (зокрема про пропущену дозу)', 'Prescription instructions (incl. missed dose)', 'Vejledning (også glemt dosis)'), 'long'), f('sideEffects', L('Відомі побічні дії', 'Known side effects', 'Kendte bivirkninger'), 'long'),
    num('remaining', L('Залишок, шт.', 'Remaining units', 'Restbeholdning')), num('perDose', L('Штук за прийом', 'Units per dose', 'Enheder pr. dosis'), 0, 100), num('refillAt', L('Нагадати поповнити, коли лишиться', 'Remind to refill at', 'Påmind ved')),
    f('critical', L('Критично важливий', 'Critical medication', 'Kritisk medicin'), 'bool')] },
  intakes: { sensitive: true, label: L('Історія прийому', 'Intake history', 'Indtagshistorik'), add: L('Прийом', 'Intake', 'Indtag'), title: ['medName'], sub: ['date', 'time', 'status'], fields: [
    f('medId', L('Препарат', 'Medication', 'Præparat'), 'ref', { req: true, ref: 'meds' }), f('medName', L('Назва', 'Name', 'Navn')), date(), time({ req: true }),
    f('status', L('Стан', 'Status', 'Status'), 'select', { req: true, def: 'taken', options: opt(['taken', 'Прийнято', 'Taken', 'Taget'], ['skipped', 'Пропущено', 'Skipped', 'Sprunget over'], ['delayed', 'Відкладено', 'Delayed', 'Udskudt']) }), f('at', L('Відмічено о', 'Logged at', 'Registreret kl.'), 'time')] },

  meals: { sensitive: true, label: L('Щоденник їжі', 'Food diary', 'Maddagbog'), add: L('Прийом їжі', 'Meal', 'Måltid'), title: ['what'], sub: ['date', 'time', 'meal', 'kcal'], fields: [
    f('what', L('Що їв / пив', 'What you ate or drank', 'Hvad du spiste'), 'text', { req: true }), date(), time({ def: 'now' }),
    f('meal', L('Прийом', 'Meal', 'Måltid'), 'select', { def: 'lunch', options: opt(['breakfast', 'Сніданок', 'Breakfast', 'Morgenmad'], ['lunch', 'Обід', 'Lunch', 'Frokost'], ['dinner', 'Вечеря', 'Dinner', 'Aftensmad'], ['snack', 'Перекус', 'Snack', 'Mellemmåltid'], ['drink', 'Напій', 'Drink', 'Drikke']) }),
    num('kcal', L('Калорії (необовʼязково)', 'Calories (optional)', 'Kalorier (valgfrit)')), num('protein', L('Білки, г', 'Protein, g', 'Protein, g')), num('carbs', L('Вуглеводи, г', 'Carbs, g', 'Kulhydrat, g')), num('fat', L('Жири, г', 'Fat, g', 'Fedt, g')), num('fibre', L('Клітковина, г', 'Fibre, g', 'Fibre, g')), f('micros', L('Вітаміни та мінерали', 'Vitamins and minerals', 'Vitaminer og mineraler')), file(L('Фото', 'Photo', 'Foto'))] },
  water: { label: L('Вода', 'Water', 'Vand'), add: L('Вода', 'Water', 'Vand'), title: ['ml'], sub: ['date'], fields: [date(), num('ml', L('Мілілітри', 'Millilitres', 'Milliliter'), 0, 10000)] },
  foods: { label: L('Улюблені страви й рецепти', 'Favourites and recipes', 'Favoritter og opskrifter'), add: L('Страва', 'Food', 'Ret'), title: ['name'], sub: ['kcal', 'protein'], fields: [name(), num('kcal', L('Калорії на порцію', 'Calories per serving', 'Kalorier pr. portion')), num('protein', L('Білки, г', 'Protein, g', 'Protein, g')), num('carbs', L('Вуглеводи, г', 'Carbs, g', 'Kulhydrat, g')), num('fat', L('Жири, г', 'Fat, g', 'Fedt, g')), num('fibre', L('Клітковина, г', 'Fibre, g', 'Fibre, g')), f('recipe', L('Рецепт', 'Recipe', 'Opskrift'), 'long')] },
  mealplan: { label: L('План харчування', 'Meal plan', 'Madplan'), add: L('Страва в план', 'Planned meal', 'Planlagt ret'), title: ['what'], sub: ['date'], fields: [f('what', L('Страва', 'Dish', 'Ret'), 'text', { req: true }), date()] },
  grocery: { label: L('Список покупок', 'Grocery list', 'Indkøbsliste'), add: L('Покупка', 'Item', 'Vare'), title: ['name'], fields: [name(L('Що купити', 'Item', 'Vare')), f('done', L('Куплено', 'Bought', 'Købt'), 'bool')] },

  sleep: { sensitive: true, label: L('Сон', 'Sleep', 'Søvn'), add: L('Ніч', 'Night', 'Nat'), title: ['bed', 'wake'], sub: ['date', 'quality'], fields: [
    date({ hint: L('Дата пробудження', 'Wake-up date', 'Opvågningsdato') }), f('bed', L('Ліг', 'Bedtime', 'Sengetid'), 'time', { req: true }), f('wake', L('Прокинувся', 'Woke up', 'Vågnede'), 'time', { req: true }), scale('quality', L('Якість 1–5', 'Quality 1–5', 'Kvalitet 1–5')), num('awakenings', L('Пробуджень вночі', 'Night awakenings', 'Opvågninger'), 0, 50), scale('energy', L('Енергія зранку 1–5', 'Morning energy 1–5', 'Morgenenergi 1–5')), notes()] },
  workouts: { label: L('Рух і тренування', 'Activity', 'Aktivitet'), add: L('Активність', 'Activity', 'Aktivitet'), title: ['type'], sub: ['date', 'minutes', 'steps'], fields: [f('type', L('Що (прогулянка, зал…)', 'Type (walk, gym…)', 'Type (gåtur…)'), 'text', { req: true }), date(), num('minutes', L('Хвилин', 'Minutes', 'Minutter'), 0, 1440), num('steps', L('Кроків', 'Steps', 'Skridt'), 0, 200000), notes()] },
  body: { sensitive: true, label: L('Тіло', 'Body', 'Krop'), add: L('Вимірювання', 'Measurement', 'Måling'), title: ['weight'], sub: ['date', 'waist'], fields: [date(), num('weight', L('Вага, кг', 'Weight, kg', 'Vægt, kg'), 0, 500), num('waist', L('Талія, см', 'Waist, cm', 'Talje, cm'), 0, 300), notes(L('Прогрес і цілі вигляду', 'Progress and appearance goals', 'Fremgang og mål')), file(L('Фото', 'Photo', 'Foto'))] },
  skincare: { sensitive: true, label: L('Догляд за шкірою й волоссям', 'Skin and hair care', 'Hud- og hårpleje'), add: L('Запис', 'Entry', 'Post'), title: ['name'], sub: ['kind', 'date'], fields: [name(L('Засіб або процедура', 'Product or treatment', 'Produkt eller behandling')), f('kind', L('Тип', 'Type', 'Type'), 'select', { def: 'routine', options: opt(['routine', 'Щоденний догляд', 'Routine', 'Rutine'], ['treatment', 'Процедура', 'Treatment', 'Behandling'], ['reaction', 'Реакція', 'Reaction', 'Reaktion']) }), date({ req: false }), notes(L('Коли застосовувати, реакції', 'When to use, reactions', 'Brug og reaktioner'))] },

  mood: { sensitive: true, label: L('Настрій', 'Mood', 'Humør'), add: L('Відмітка', 'Check-in', 'Check-in'), title: ['note'], sub: ['date', 'mood', 'stress', 'energy'], fields: [date(), scale('mood', L('Настрій 1–5', 'Mood 1–5', 'Humør 1–5')), scale('stress', L('Стрес 1–5', 'Stress 1–5', 'Stress 1–5')), scale('energy', L('Енергія 1–5', 'Energy 1–5', 'Energi 1–5')), scale('anxiety', L('Тривога 0–10', 'Anxiety 0–10', 'Angst 0–10'), 10), f('note', L('Коротко', 'Note', 'Note'))] },
  journal: { sensitive: true, label: L('Щоденник', 'Journal', 'Dagbog'), add: L('Запис', 'Entry', 'Indlæg'), title: ['text'], sub: ['date', 'kind'], fields: [date(),
    f('kind', L('Тип', 'Type', 'Type'), 'select', { req: true, def: 'emotion', options: opt(['emotion', 'Емоції', 'Emotions', 'Følelser'], ['thought', 'Нав\'язлива думка', 'Intrusive thought', 'Påtrængende tanke'], ['decision', 'Рішення', 'Decision', 'Beslutning'], ['gratitude', 'Вдячність', 'Gratitude', 'Taknemmelighed'], ['achievement', 'Досягнення', 'Achievement', 'Præstation'], ['review', 'Огляд періоду', 'Review', 'Status'], ['relax', 'Що мене розслабило', 'What relaxed me', 'Afslapning']) }),
    f('text', L('Своїми словами', 'In your words', 'Med dine ord'), 'long', { req: true }), f('facts', L('Факти', 'Facts', 'Fakta'), 'long'), f('assumptions', L('Припущення', 'Assumptions', 'Antagelser'), 'long'), f('feelings', L('Почуття', 'Feelings', 'Følelser'), 'long'), f('control', L('Що я можу контролювати', 'What I can control', 'Hvad jeg kan styre'), 'long')] },
  habit: { sensitive: true, label: L('Приватна звичка', 'Private habit', 'Privat vane'), add: L('Відмітка', 'Note', 'Notat'), title: ['kind'], sub: ['date', 'trigger'], fields: [date(), time({ def: 'now' }),
    f('kind', L('Що було', 'What happened', 'Hvad skete der'), 'select', { req: true, def: 'urge', options: opt(['urge', 'Було бажання', 'Had an urge', 'Trang'], ['slip', 'Зірвався', 'Slipped', 'Faldt i'], ['calm', 'Спокійний день', 'Calm day', 'Rolig dag']) }),
    f('trigger', L('Що передувало', 'What came before', 'Hvad gik forud')), f('helped', L('Що допомогло б / допомогло', 'What helped or could help', 'Hvad hjalp')), notes()] },

  faith: { sensitive: true, label: L('Віра', 'Faith', 'Tro'), add: L('Запис', 'Entry', 'Indlæg'), title: ['ref', 'text'], sub: ['date', 'kind'], fields: [date(),
    f('kind', L('Тип', 'Type', 'Type'), 'select', { req: true, def: 'prayer', options: opt(['prayer', 'Молитва', 'Prayer', 'Bøn'], ['reading', 'Читання Біблії', 'Bible reading', 'Bibellæsning'], ['passage', 'Улюблене місце', 'Favourite passage', 'Yndlingsvers'], ['reflection', 'Роздум', 'Reflection', 'Refleksion'], ['question', 'Питання про віру', 'Question', 'Spørgsmål'], ['weekly', 'Роздум за тиждень', 'Weekly reflection', 'Ugerefleksion'], ['gratitude', 'Подяка', 'Gratitude', 'Taknemmelighed']) }),
    f('ref', L('Місце (напр. Ів. 3:16)', 'Reference (e.g. John 3:16)', 'Skriftsted')), f('text', L('Текст', 'Text', 'Tekst'), 'long')] },

  clients: { sensitive: true, label: L('Клієнти', 'Clients', 'Kunder'), add: L('Клієнт', 'Client', 'Kunde'), title: ['name'], sub: ['status', 'contact'], fields: [name(), f('contact', L('Контактна особа', 'Contact person', 'Kontaktperson')), f('email', L('Email', 'Email', 'Email')), f('phone', L('Телефон', 'Phone', 'Telefon')),
    f('status', L('Стан', 'Status', 'Status'), 'select', { def: 'lead', options: opt(['lead', 'Лід', 'Lead', 'Lead'], ['active', 'Активний', 'Active', 'Aktiv'], ['past', 'Колишній', 'Past', 'Tidligere']) }), f('agreement', L('Домовленості', 'Agreements', 'Aftaler'), 'long'), f('history', L('Історія спілкування', 'Communication history', 'Kommunikation'), 'long')] },
  projects: { label: L('Проєкти', 'Projects', 'Projekter'), add: L('Проєкт', 'Project', 'Projekt'), title: ['name'], sub: ['status', 'deadline', 'price'], fields: [name(), f('clientId', L('Клієнт', 'Client', 'Kunde'), 'ref', { ref: 'clients' }),
    f('status', L('Стан', 'Status', 'Status'), 'select', { def: 'active', options: opt(['planned', 'Заплановано', 'Planned', 'Planlagt'], ['active', 'В роботі', 'Active', 'I gang'], ['done', 'Завершено', 'Done', 'Færdig']) }),
    f('deadline', L('Дедлайн', 'Deadline', 'Deadline'), 'date'), num('price', L('Ціна без moms, DKK', 'Price excl. VAT, DKK', 'Pris ekskl. moms')), num('costs', L('Витрати на проєкт, DKK', 'Project costs, DKK', 'Projektomkostninger')), num('hours', L('Годин витрачено', 'Hours spent', 'Brugte timer'), 0, 10000), f('milestones', L('Етапи', 'Milestones', 'Milepæle'), 'long')] },
  invoices: { sensitive: true, label: L('Рахунки', 'Invoices', 'Fakturaer'), add: L('Рахунок', 'Invoice', 'Faktura'), title: ['number', 'net'], sub: ['date', 'status', 'due'], fields: [f('number', L('Номер', 'Number', 'Nummer'), 'text', { req: true }), f('clientId', L('Клієнт', 'Client', 'Kunde'), 'ref', { ref: 'clients' }), date(), f('due', L('Оплатити до', 'Due date', 'Forfaldsdato'), 'date'),
    f('net', L('Сума без moms, DKK', 'Amount excl. VAT, DKK', 'Beløb ekskl. moms'), 'number', { req: true, min: -1e9, max: 1e9 }), f('vatRate', L('Moms, %', 'VAT, %', 'Moms, %'), 'number', { req: true, def: '25', min: 0, max: 100 }),
    f('status', L('Стан', 'Status', 'Status'), 'select', { req: true, def: 'sent', options: opt(['draft', 'Чернетка', 'Draft', 'Kladde'], ['sent', 'Надіслано', 'Sent', 'Sendt'], ['paid', 'Оплачено', 'Paid', 'Betalt']) })] },
  expenses: { sensitive: true, label: L('Витрати бізнесу', 'Business expenses', 'Driftsudgifter'), add: L('Витрата', 'Expense', 'Udgift'), title: ['what', 'net'], sub: ['date'], fields: [f('what', L('За що', 'What', 'Hvad'), 'text', { req: true }), date(), f('net', L('Сума без moms, DKK', 'Amount excl. VAT, DKK', 'Beløb ekskl. moms'), 'number', { req: true, min: -1e9, max: 1e9 }), num('vat', L('Moms до вирахування, DKK', 'Deductible VAT, DKK', 'Fradragsberettiget moms'), -1e9), file(L('Чек', 'Receipt', 'Bilag'))] },
  campaigns: { label: L('Реклама', 'Marketing', 'Markedsføring'), add: L('Місяць кампанії', 'Campaign month', 'Kampagnemåned'), title: ['platform', 'name'], sub: ['date', 'spend', 'leads'], fields: [f('platform', L('Платформа', 'Platform', 'Platform'), 'select', { req: true, def: 'google', options: opt(['google', 'Google Ads', 'Google Ads', 'Google Ads'], ['meta', 'Meta Ads', 'Meta Ads', 'Meta Ads'], ['other', 'Інше', 'Other', 'Andet']) }), f('name', L('Кампанія', 'Campaign', 'Kampagne')), date(), num('spend', L('Витрачено, DKK', 'Spend, DKK', 'Forbrug')), num('clicks', L('Кліки', 'Clicks', 'Klik')), num('leads', L('Ліди', 'Leads', 'Leads')), num('conversions', L('Клієнти з реклами', 'Conversions', 'Konverteringer'))] },

  transactions: { sensitive: true, label: L('Особисті операції', 'Transactions', 'Posteringer'), add: L('Операція', 'Transaction', 'Postering'), title: ['category', 'amount'], sub: ['date', 'type', 'note'], fields: [f('type', L('Тип', 'Type', 'Type'), 'select', { req: true, def: 'expense', options: opt(['expense', 'Витрата', 'Expense', 'Udgift'], ['income', 'Особистий дохід', 'Personal income', 'Indtægt']) }), f('amount', L('Сума, DKK', 'Amount, DKK', 'Beløb, DKK'), 'number', { req: true, min: 0, max: 1e9 }), f('category', L('Категорія', 'Category', 'Kategori'), 'text', { req: true }), date(), f('note', L('Примітка', 'Note', 'Note'))] },
  accounts: { sensitive: true, label: L('Баланси', 'Balances', 'Saldi'), add: L('Рахунок', 'Account', 'Konto'), title: ['name', 'balance'], sub: ['date'], fields: [name(), f('balance', L('Баланс, DKK', 'Balance, DKK', 'Saldo, DKK'), 'number', { req: true, min: -1e9, max: 1e9 }), date({ hint: L('Станом на', 'As of', 'Pr. dato') })] },
  budgets: { label: L('Бюджет на місяць', 'Monthly budget', 'Månedsbudget'), add: L('Ліміт', 'Limit', 'Grænse'), title: ['category', 'limit'], fields: [f('category', L('Категорія', 'Category', 'Kategori'), 'text', { req: true }), num('limit', L('Ліміт на місяць, DKK', 'Monthly limit, DKK', 'Månedlig grænse'))] },
  subscriptions: { sensitive: true, label: L('Підписки', 'Subscriptions', 'Abonnementer'), add: L('Підписка', 'Subscription', 'Abonnement'), title: ['name', 'amount'], sub: ['period', 'next'], fields: [name(), num('amount', L('Сума, DKK', 'Amount, DKK', 'Beløb')), f('period', L('Період', 'Period', 'Periode'), 'select', { def: 'month', options: opt(['month', 'Щомісяця', 'Monthly', 'Månedligt'], ['year', 'Щороку', 'Yearly', 'Årligt']) }), f('next', L('Наступний платіж', 'Next payment', 'Næste betaling'), 'date')] },
  savings: { sensitive: true, label: L('Цілі накопичень', 'Savings goals', 'Opsparingsmål'), add: L('Ціль', 'Goal', 'Mål'), title: ['name'], sub: ['saved', 'target'], fields: [name(), num('target', L('Ціль, DKK', 'Target, DKK', 'Mål, DKK')), num('saved', L('Вже відкладено, DKK', 'Saved, DKK', 'Opsparet')), num('monthly', L('Планую на місяць, DKK', 'Planned per month, DKK', 'Pr. måned')), notes()] },

  people: { sensitive: true, label: L('Важливі люди', 'People', 'Personer'), add: L('Людина', 'Person', 'Person'), title: ['name'], sub: ['relation', 'birthday'], fields: [name(L('Імʼя', 'Name', 'Navn')), f('relation', L('Хто це', 'Relation', 'Relation'), 'select', { def: 'friend', options: opt(['family', 'Сімʼя', 'Family', 'Familie'], ['friend', 'Друг', 'Friend', 'Ven'], ['new', 'Нове знайомство', 'New acquaintance', 'Nyt bekendtskab'], ['other', 'Інше', 'Other', 'Andet']) }), f('birthday', L('День народження', 'Birthday', 'Fødselsdag'), 'date'), notes()] },
  activities: { label: L('Зустрічі й спогади про людей', 'Social activities', 'Sociale aktiviteter'), add: L('Зустріч', 'Activity', 'Aktivitet'), title: ['title'], sub: ['date', 'who'], fields: [f('title', L('Що', 'What', 'Hvad'), 'text', { req: true }), date(), f('who', L('З ким', 'With whom', 'Med hvem')), notes(L('Як це було', 'How it went', 'Hvordan gik det'))] },
  private: { sensitive: true, label: L('Особистий простір', 'Private space', 'Privat rum'), add: L('Спогад', 'Memory', 'Minde'), title: ['title'], sub: ['date'], fields: [f('title', L('Заголовок', 'Title', 'Titel'), 'text', { req: true }), date(), f('text', L('Роздуми й спогади', 'Reflections and memories', 'Refleksioner og minder'), 'long')] },

  assignments: { label: L('Завдання та іспити', 'Assignments and exams', 'Opgaver og eksaminer'), add: L('Завдання', 'Assignment', 'Aflevering'), title: ['title'], sub: ['subject', 'date', 'kind'], fields: [f('title', L('Що', 'Title', 'Titel'), 'text', { req: true }), f('subject', L('Предмет', 'Subject', 'Fag')), f('kind', L('Тип', 'Type', 'Type'), 'select', { def: 'assignment', options: opt(['assignment', 'Завдання', 'Assignment', 'Aflevering'], ['exam', 'Іспит', 'Exam', 'Eksamen'], ['goal', 'Навчальна ціль', 'Learning goal', 'Læringsmål']) }), f('date', L('Дата', 'Due date', 'Frist'), 'date'), f('done', L('Зроблено', 'Done', 'Færdig'), 'bool'), notes()] },
  study: { label: L('Навчальні сесії та нотатки', 'Study sessions and notes', 'Studietimer og noter'), add: L('Сесія', 'Session', 'Session'), title: ['subject'], sub: ['date', 'minutes'], fields: [f('subject', L('Предмет / навичка', 'Subject or skill', 'Fag'), 'text', { req: true }), date(), num('minutes', L('Хвилин', 'Minutes', 'Minutter'), 0, 1440), notes()] },
  cards: { label: L('Картки й слова', 'Flashcards and vocabulary', 'Flashcards og ord'), add: L('Картка', 'Card', 'Kort'), title: ['front'], sub: ['back', 'deck'], fields: [f('front', L('Питання / слово', 'Front', 'Forside'), 'text', { req: true }), f('back', L('Відповідь / переклад', 'Back', 'Bagside'), 'text', { req: true }), f('deck', L('Колода (напр. боснійська)', 'Deck', 'Bunke')), num('box', L('Рівень', 'Box', 'Niveau'), 0, 5), f('due', L('Повторити', 'Review on', 'Gentag'), 'date')] },

  places: { label: L('Пригоди', 'Adventures', 'Oplevelser'), add: L('Місце чи ідея', 'Place or idea', 'Sted eller idé'), title: ['name'], sub: ['kind', 'date', 'budget'], fields: [name(L('Місце або ідея', 'Place or idea', 'Sted eller idé')), f('kind', L('Тип', 'Type', 'Type'), 'select', { def: 'wish', options: opt(['wish', 'Хочу побачити', 'Wishlist', 'Ønskeliste'], ['trip', 'Поїздка', 'Trip', 'Rejse'], ['weekend', 'Ідея на вихідні', 'Weekend idea', 'Weekendidé'], ['memory', 'Спогад', 'Memory', 'Minde']) }), f('date', L('Дата', 'Date', 'Dato'), 'date'), num('budget', L('Бюджет, DKK', 'Budget, DKK', 'Budget')), notes(), file(L('Фото', 'Photo', 'Foto'))] },
};

export type Data = Record<string, string | number | boolean>;
export type Rec = { id: string; c: string; d: Data; createdAt: string; updatedAt: string };

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const FILE = /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/;

function fieldZ(x: Field): z.ZodType {
  switch (x.type) {
    case 'number': return z.number().finite().min(x.min ?? -1e12).max(x.max ?? 1e12);
    case 'bool': return z.boolean();
    case 'date': return z.string().regex(DATE);
    case 'time': return z.string().regex(TIME);
    case 'select': return z.enum(x.options!.map(o => o[0]) as [string, ...string[]]);
    case 'file': return z.string().max(MAX_FILE_CHARS).regex(FILE);
    case 'long': return z.string().max(20000);
    default: return z.string().max(500);
  }
}

const VALIDATORS = Object.fromEntries(Object.entries(SCHEMA).map(([c, def]) => [c, z.strictObject(Object.fromEntries(def.fields.map(x => [x.key, x.req ? fieldZ(x) : fieldZ(x).optional()])))]));

/** App preferences: a single record. */
export const settingsZ = z.strictObject({
  name: z.string().max(80).optional(), lang: z.enum(['uk', 'en', 'da']).optional(), theme: z.enum(['system', 'light', 'dark']).optional(), mode: z.enum(['relax', 'normal', 'focus']).optional(),
  widgets: z.string().max(400).optional(), privateName: z.string().max(80).optional(), consentAt: z.string().max(40).optional(), restDay: z.number().int().min(0).max(7).optional(), blocked: z.string().max(2000).optional(), hidden: z.string().max(400).optional(), plan: z.string().max(40).optional(), planStart: z.string().max(10).optional(),
});

export const recZ = z.strictObject({ id: z.string().regex(/^[A-Za-z0-9_:-]{1,100}$/), c: z.string().max(40), d: z.record(z.string(), z.unknown()), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime() });

/** Returns an error message, or null when the record is valid. */
export function invalid(rec: unknown): string | null {
  const r = recZ.safeParse(rec);
  if (!r.success) return 'bad record';
  const v = r.data.c === 'settings' ? settingsZ : VALIDATORS[r.data.c];
  if (!v) return 'unknown collection';
  const d = v.safeParse(r.data.d);
  return d.success ? null : d.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
}
