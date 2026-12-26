// 💱 Valyuta Boti — Telegraf + Frankfurter API v2 + MongoDB
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import axios from 'axios';
import mongoose from 'mongoose';
import { Telegraf, Markup } from 'telegraf';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- ⚙️ Настройки ----------
const TOKEN = process.env.TOKEN;
const MONGODB_URI = process.env.MONGODB_URI;
const API_URL = 'https://api.frankfurter.dev/v2/rates';
const CHECK_INTERVAL = 5 * 60 * 1000;
const USERS_FILE = path.join(__dirname, 'users.json');
const RATES_FILE = path.join(__dirname, 'rates.json');

const FLAGS = {
  USD: '🇺🇸', EUR: '🇪🇺', RUB: '🇷🇺', UZS: '🇺🇿',
  GBP: '🇬🇧', CNY: '🇨🇳', KZT: '🇰🇿', TRY: '🇹🇷',
};
const CODES = Object.keys(FLAGS);
const MAIN = ['USD', 'EUR', 'RUB'];

// ---------- 🌐 Тиллар ----------
const TEXTS = {
  uz: {
    locale: 'ru-RU',
    names: { USD: 'dollar', EUR: 'yevro', RUB: 'rubl', UZS: "so'm", GBP: 'funt', CNY: 'yuan', KZT: 'tenge', TRY: 'lira' },
    chooseLang: "🌐 <b>Iltimos, tilni tanlang:</b>",
    welcome: "✨ <b>Valyuta Botiga Xush Kelibsiz!</b>\n\n💱 Kurslarni kuzatish\n🚨 Signal o'rnatish\n❤️ Kurslarni saqlash\n🧮 Valyuta hisoblash\n\n<i>Kerakli bo'limni tanlang:</i>",
    btnRates: "💱 Kurslar",
    btnSignals: "🚨 Signallar",
    btnFavs: "❤️ Saqlanganlar",
    btnCalc: "🧮 Kalkulyator",
    btnLang: "🌐 Til",
    btnHelp: "❓ Yordam",
    ratesTitle: "💱 <b>Asosiy kurslar (so'mga nisbatan)</b>",
    ratesDate: "📅 Kurs sanasi",
    chooseBase: "💱 <b>Qaysi valyutani ko'rmoqchisiz?</b>",
    back: "⬅️ Orqaga",
    mainMenu: "🏠 Asosiy menyu",
    addFav: "❤️ Saqlash",
    removeFav: "🤍 O'chirish",
    noFavs: "💔 <b>Sizda saqlangan kurslar yo'q.</b>\n\n<i>«Kurslar» bo'limidan ❤️ ni bosing.</i>",
    favsTitle: "❤️ <b>Saqlangan kurslaringiz</b>",
    chooseCalc: "🧮 <b>Qaysi valyutadan o'giramiz?</b>",
    typeAmount: (name) => `💵 <b>Summani kiriting</b> (${name})\n\n<i>Masalan: 100</i>`,
    invalidNumber: "❌ <b>Iltimos, to'g'ri son kiriting.</b>",
    helpText: "❓ <b>Yordam</b>\n\n💱 <b>Kurslar</b> — asosiy valyutalar kursi.\n🚨 <b>Signallar</b> — narx belgilang, kurs yetganda xabar beraman.\n❤️ <b>Saqlanganlar</b> — siz saqlagan kurslar.\n🧮 <b>Kalkulyator</b> — summani boshqa valyutalarga o'tkazish.\n🌐 <b>Til</b> — tilni almashtirish.\n\n<i>Oddiy son yozsangiz ham (masalan: 100), bot qaysi valyuta ekanini so'rab, o'tkazadi.</i>",
    chooseSignalFrom: "🚨 <b>Qaysi valyuta uchun signal?</b>",
    chooseSignalTo: "🚨 <b>Qaysi valyutaga nisbatan?</b>",
    signalPrice: (name, current) => `🎯 <b>Narxni kiriting (${name})</b>\n\n<i>Hozirgi kurs: ${current}</i>\n<i>Masalan: 12000</i>`,
    signalCreated: (from, target, name) => `✅ <b>Signal yaratildi!</b>\n\n🔔 1 ${from} = <b>${target}</b> ${name} bo'lganda xabar beraman.`,
    signalFired: (from, target, name) => `🚨 <b>Signal ishladi!</b>\n\n🔔 1 ${from} = <b>${target}</b> ${name} ga yetdi!`,
    signalList: "🚨 <b>Sizning signallaringiz</b>",
    noSignals: "📭 <b>Signallar yo'q.</b>\n\n<i>«Signallar» bo'limidan yangi signal qo'shing.</i>",
    delSignal: "🗑 O'chirish",
    signalInfo: (s, current) => `${FLAGS[s.code]} <b>1 ${s.code}</b> ${s.direction === 'up' ? '🔺' : '🔻'} <b>${s.target}</b> ${s.quote}\n<i>Hozir: ${current}</i>`,
    error: "⚠️ <b>Xatolik yuz berdi.</b>\n<i>Kechroq urinib ko'ring.</i>",
    menu: "🏠 Menyu",
  },
  en: {
    locale: 'en-US',
    names: { USD: 'USD', EUR: 'EUR', RUB: 'RUB', UZS: 'UZS', GBP: 'GBP', CNY: 'CNY', KZT: 'KZT', TRY: 'TRY' },
    chooseLang: "🌐 <b>Please choose a language:</b>",
    welcome: "✨ <b>Welcome to Currency Bot!</b>\n\n💱 Track rates\n🚨 Set signals\n❤️ Save rates\n🧮 Convert currencies\n\n<i>Choose a section:</i>",
    btnRates: "💱 Rates",
    btnSignals: "🚨 Signals",
    btnFavs: "❤️ Saved",
    btnCalc: "🧮 Calculator",
    btnLang: "🌐 Language",
    btnHelp: "❓ Help",
    ratesTitle: "💱 <b>Main rates (to UZS)</b>",
    ratesDate: "📅 Rate date",
    chooseBase: "💱 <b>Which currency do you want to see?</b>",
    back: "⬅️ Back",
    mainMenu: "🏠 Main menu",
    addFav: "❤️ Save",
    removeFav: "🤍 Remove",
    noFavs: "💔 <b>No saved rates.</b>\n\n<i>Press ❤️ in «Rates».</i>",
    favsTitle: "❤️ <b>Your saved rates</b>",
    chooseCalc: "🧮 <b>Which currency to convert from?</b>",
    typeAmount: (name) => `💵 <b>Enter amount</b> (${name})\n\n<i>For example: 100</i>`,
    invalidNumber: "❌ <b>Please enter a valid number.</b>",
    helpText: "❓ <b>Help</b>\n\n💱 <b>Rates</b> — main currency rates.\n🚨 <b>Signals</b> — set a price, get notified when reached.\n❤️ <b>Saved</b> — your saved rates.\n🧮 <b>Calculator</b> — convert amounts.\n🌐 <b>Language</b> — change language.\n\n<i>Type a number (e.g. 100) — bot asks the currency and converts.</i>",
    chooseSignalFrom: "🚨 <b>Signal for which currency?</b>",
    chooseSignalTo: "🚨 <b>Against which currency?</b>",
    signalPrice: (name, current) => `🎯 <b>Enter price (${name})</b>\n\n<i>Current rate: ${current}</i>\n<i>For example: 12000</i>`,
    signalCreated: (from, target, name) => `✅ <b>Signal created!</b>\n\n🔔 I will notify when 1 ${from} = <b>${target}</b> ${name}.`,
    signalFired: (from, target, name) => `🚨 <b>Signal fired!</b>\n\n🔔 1 ${from} = <b>${target}</b> ${name} reached!`,
    signalList: "🚨 <b>Your signals</b>",
    noSignals: "📭 <b>No signals.</b>\n\n<i>Add one from «Signals».</i>",
    delSignal: "🗑 Delete",
    signalInfo: (s, current) => `${FLAGS[s.code]} <b>1 ${s.code}</b> ${s.direction === 'up' ? '🔺' : '🔻'} <b>${s.target}</b> ${s.quote}\n<i>Now: ${current}</i>`,
    error: "⚠️ <b>Something went wrong.</b>\n<i>Please try again later.</i>",
    menu: "🏠 Menu",
  },
  ru: {
    locale: 'ru-RU',
    names: { USD: 'USD', EUR: 'EUR', RUB: 'RUB', UZS: 'сум', GBP: 'GBP', CNY: 'CNY', KZT: 'KZT', TRY: 'TRY' },
    chooseLang: "🌐 <b>Пожалуйста, выберите язык:</b>",
    welcome: "✨ <b>Добро пожаловать в Бот Валют!</b>\n\n💱 Следить за курсами\n🚨 Ставить сигналы\n❤️ Сохранять курсы\n🧮 Конвертировать валюты\n\n<i>Выберите раздел:</i>",
    btnRates: "💱 Курсы",
    btnSignals: "🚨 Сигналы",
    btnFavs: "❤️ Сохранённые",
    btnCalc: "🧮 Калькулятор",
    btnLang: "🌐 Язык",
    btnHelp: "❓ Помощь",
    ratesTitle: "💱 <b>Основные курсы (к суму)</b>",
    ratesDate: "📅 Дата курса",
    chooseBase: "💱 <b>Курс какой валюты вы хотите посмотреть?</b>",
    back: "⬅️ Назад",
    mainMenu: "🏠 Главное меню",
    addFav: "❤️ Сохранить",
    removeFav: "🤍 Убрать",
    noFavs: "💔 <b>Нет сохранённых курсов.</b>\n\n<i>Нажмите ❤️ в «Курсы».</i>",
    favsTitle: "❤️ <b>Ваши сохранённые курсы</b>",
    chooseCalc: "🧮 <b>Из какой валюты перевести?</b>",
    typeAmount: (name) => `💵 <b>Введите сумму</b> (${name})\n\n<i>Например: 100</i>`,
    invalidNumber: "❌ <b>Введите корректное число.</b>",
    helpText: "❓ <b>Помощь</b>\n\n💱 <b>Курсы</b> — основные курсы валют.\n🚨 <b>Сигналы</b> — задайте цену, сообщу при достижении.\n❤️ <b>Сохранённые</b> — ваши сохранённые курсы.\n🧮 <b>Калькулятор</b> — конвертация сумм.\n🌐 <b>Язык</b> — смена языка.\n\n<i>Напишите число (например: 100) — бот спросит валюту и переведёт.</i>",
    chooseSignalFrom: "🚨 <b>Сигнал для какой валюты?</b>",
    chooseSignalTo: "🚨 <b>По отношению к какой валюте?</b>",
    signalPrice: (name, current) => `🎯 <b>Введите цену (${name})</b>\n\n<i>Текущий курс: ${current}</i>\n<i>Например: 12000</i>`,
    signalCreated: (from, target, name) => `✅ <b>Сигнал создан!</b>\n\n🔔 Сообщу, когда 1 ${from} = <b>${target}</b> ${name}.`,
    signalFired: (from, target, name) => `🚨 <b>Сигнал сработал!</b>\n\n🔔 1 ${from} = <b>${target}</b> ${name} достигнут!`,
    signalList: "🚨 <b>Ваши сигналы</b>",
    noSignals: "📭 <b>Сигналов нет.</b>\n\n<i>Добавьте из раздела «Сигналы».</i>",
    delSignal: "🗑 Удалить",
    signalInfo: (s, current) => `${FLAGS[s.code]} <b>1 ${s.code}</b> ${s.direction === 'up' ? '🔺' : '🔻'} <b>${s.target}</b> ${s.quote}\n<i>Сейчас: ${current}</i>`,
    error: "⚠️ <b>Что-то пошло не так.</b>\n<i>Попробуйте позже.</i>",
    menu: "🏠 Меню",
  },
};

const textsOf = (lang) => TEXTS[lang] || TEXTS.uz;

const languageButtons = Markup.inlineKeyboard([
  Markup.button.callback("🇺🇿 O'zbekcha", 'lang:uz'),
  Markup.button.callback('🇬🇧 English', 'lang:en'),
  Markup.button.callback('🇷🇺 Русский', 'lang:ru'),
]);

if (!TOKEN) {
  console.error('❌ TOKEN topilmadi (.env)');
  process.exit(1);
}

const bot = new Telegraf(TOKEN);

// ---------- 📁 JSON ----------
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') console.error(`Read ${file}:`, error.message);
    return fallback;
  }
}
function writeJson(file, data) {
  try {
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
    fs.renameSync(`${file}.tmp`, file);
  } catch (error) {
    console.error(`Write ${file}:`, error.message);
  }
}

// ---------- 👤 Пользователи ----------
const User = mongoose.model(
  'User',
  new mongoose.Schema(
    {
      chatId: { type: Number, required: true, unique: true },
      phone: String,
      firstName: String,
      username: String,
      lang: { type: String, enum: ['uz', 'en', 'ru'], default: 'uz' },
      active: { type: Boolean, default: true },
      favs: [{ _id: false, code: String, quote: String }],
      signals: [{ _id: false, code: String, quote: String, target: Number, direction: String }],
    },
    { timestamps: true }
  )
);

let useMongo = false;
const fileUsers = new Map(
  readJson(USERS_FILE, [])
    .filter((u) => u?.chatId)
    .map((u) => [u.chatId, u])
);
const saveFile = () => writeJson(USERS_FILE, [...fileUsers.values()]);

async function connectDatabase() {
  if (!MONGODB_URI) {
    console.warn('⚠️ MONGODB_URI yo\'q, users.json ishlatiladi');
    return;
  }
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    useMongo = true;
    console.log('✅ MongoDB подключена');
  } catch (error) {
    console.warn('⚠️ MongoDB недоступна:', error.message);
  }
}

async function getUser(chatId) {
  if (useMongo) return User.findOne({ chatId });
  return fileUsers.get(chatId);
}
async function saveUser(data) {
  if (useMongo) {
    await User.findOneAndUpdate({ chatId: data.chatId }, data, { upsert: true });
    return;
  }
  fileUsers.set(data.chatId, { ...fileUsers.get(data.chatId), ...data });
  saveFile();
}
async function updateUser(chatId, changes) {
  if (useMongo) return User.findOneAndUpdate({ chatId }, changes, { new: true });
  const user = fileUsers.get(chatId);
  if (!user) return null;
  Object.assign(user, changes);
  saveFile();
  return user;
}

// ---------- 💱 Курсы ----------
let state = readJson(RATES_FILE, null);

async function fetchRates() {
  const quotes = CODES.filter((c) => c !== 'EUR').join(',');
  const { data } = await axios.get(API_URL, {
    params: { base: 'EUR', quotes },
    timeout: 10000,
  });
  if (!Array.isArray(data)) throw new Error('API xatolik');

  const rows = quotes.split(',').map((code) => {
    const row = data.find((item) => item.quote === code);
    if (!row || !(row.rate > 0)) throw new Error(`No rate for ${code}`);
    return row;
  });

  const perEur = { EUR: 1 };
  for (const row of rows) perEur[row.quote] = row.rate;

  const values = {};
  for (const from of CODES) {
    for (const to of CODES) {
      if (from !== to) {
        values[`${from}_${to}`] = Number((perEur[to] / perEur[from]).toPrecision(6));
      }
    }
  }

  return {
    values,
    date: rows.map((r) => r.date).sort().at(-1),
  };
}

async function updateRates() {
  try {
    const fresh = await fetchRates();
    const old = state?.values || {};
    const previous = { ...(state?.previous || {}) };
    for (const key of Object.keys(fresh.values)) {
      if (old[key] !== undefined && old[key] !== fresh.values[key]) {
        previous[key] = old[key];
      }
    }
    state = { ...fresh, previous };
    writeJson(RATES_FILE, state);
    return true;
  } catch (e) {
    console.error('updateRates:', e.message);
    return false;
  }
}

// ---------- 🎨 Форматирование ----------
const fmt = (number, t) =>
  number.toLocaleString(t.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: number >= 100 ? 2 : number >= 1 ? 4 : 6,
  });
const fmtDate = (iso) => iso.split('-').reverse().join('.');
const arrow = (key) => {
  const before = state?.previous?.[key];
  if (before === undefined || before === state.values[key]) return '';
  return state.values[key] > before ? ' 🔺' : ' 🔻';
};

// ---------- ⌨️ Клавиатуры ----------
function mainReply(lang) {
  const t = textsOf(lang);
  return Markup.keyboard([
    [t.btnRates, t.btnSignals],
    [t.btnFavs, t.btnCalc],
    [t.btnLang, t.btnHelp],
  ]).resize();
}

function currencyButtons(prefix, exclude = null) {
  const list = CODES.filter((c) => c !== exclude);
  const buttons = list.map((code) =>
    Markup.button.callback(`${FLAGS[code]} ${code}`, `${prefix}:${code}`)
  );
  const rows = [];
  for (let i = 0; i < buttons.length; i += 4) rows.push(buttons.slice(i, i + 4));
  rows.push([Markup.button.callback('🏠', 'main')]);
  return Markup.inlineKeyboard(rows);
}

// ---------- 📊 Контент ----------
function formatMainRates(t, favs = []) {
  const lines = [t.ratesTitle, ''];
  for (const from of MAIN) {
    const key = `${from}_UZS`;
    if (state.values[key] === undefined) continue;
    const value = fmt(state.values[key], t);
    const isFav = favs.some((f) => f.code === from && f.quote === 'UZS');
    const heart = isFav ? '❤️' : '🤍';
    lines.push(`${heart} ${FLAGS[from]} <b>1 ${from}</b> = <b>${value}</b> ${t.names.UZS}${arrow(key)}`);
  }
  lines.push('', `📅 ${t.ratesDate}: <b>${fmtDate(state.date)}</b>`);
  return lines.join('\n');
}

function formatMainRatesKeyboard(favs) {
  const buttons = MAIN.map((code) => {
    const isFav = favs.some((f) => f.code === code && f.quote === 'UZS');
    return Markup.button.callback(
      `${isFav ? '❤️' : '🤍'} ${FLAGS[code]} ${code}`,
      `fav:${code}:UZS`
    );
  });
  return Markup.inlineKeyboard([buttons, [Markup.button.callback('🏠', 'main')]]);
}

// ---------- 🚨 Сигналы ----------
function formatSignals(signals, t) {
  if (!signals.length) {
    return [t.noSignals, Markup.inlineKeyboard([[Markup.button.callback('🏠', 'main')]])];
  }
  const lines = [t.signalList, ''];
  signals.forEach((s, i) => {
    const key = `${s.code}_${s.quote}`;
    const current = state.values[key] !== undefined ? fmt(state.values[key], t) : '?';
    lines.push(`${i + 1}. ${t.signalInfo(s, current)}`);
  });
  const buttons = signals.map((s, i) =>
    Markup.button.callback(`🗑 ${i + 1}`, `sigdel:${s.code}:${s.quote}:${s.target}`)
  );
  buttons.push(Markup.button.callback('🏠', 'main'));
  return [lines.join('\n'), Markup.inlineKeyboard(buttons, { columns: 2 })];
}

// ---------- 🛠 Хендлеры ----------
bot.start(async (ctx) => {
  await saveUser({ chatId: ctx.chat.id, active: true });
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  await ctx.replyWithHTML(textsOf(lang).chooseLang, languageButtons);
});

bot.command('help', async (ctx) => {
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  await ctx.replyWithHTML(t.helpText, mainReply(lang));
});

bot.action(/^lang:(uz|en|ru)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const lang = ctx.match[1];
  const t = textsOf(lang);
  await updateUser(ctx.chat.id, { lang });
  await ctx.deleteMessage().catch(() => {});
  await ctx.replyWithHTML(t.welcome, mainReply(lang));
});

bot.action('main', async (ctx) => {
  await ctx.answerCbQuery();
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  await ctx.editMessageText(t.welcome, { parse_mode: 'HTML' });
});

// ---------- 💱 Курслар ----------
bot.action('menu:rates', async (ctx) => {
  await ctx.answerCbQuery();
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  if (!state) await updateRates();
  const favs = user?.favs || [];
  await ctx.editMessageText(formatMainRates(t, favs), {
    parse_mode: 'HTML',
    ...formatMainRatesKeyboard(favs),
  });
});

bot.action(/^fav:([A-Z]{3}):([A-Z]{3})$/, async (ctx) => {
  await ctx.answerCbQuery();
  const [, code, quote] = ctx.match;
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const favs = [...(user?.favs || [])];
  const idx = favs.findIndex((f) => f.code === code && f.quote === quote);
  if (idx >= 0) favs.splice(idx, 1);
  else favs.push({ code, quote });
  await updateUser(ctx.chat.id, { favs });
  await ctx.editMessageText(formatMainRates(t, favs), {
    parse_mode: 'HTML',
    ...formatMainRatesKeyboard(favs),
  });
});

// ---------- ❤️ Сақланганлар ----------
bot.action('menu:favs', async (ctx) => {
  await ctx.answerCbQuery();
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const favs = user?.favs || [];
  if (!favs.length) {
    await ctx.editMessageText(t.noFavs, { parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('🏠', 'main')]]) });
    return;
  }
  const lines = [t.favsTitle, ''];
  for (const f of favs) {
    const key = `${f.code}_${f.quote}`;
    if (state.values[key] === undefined) continue;
    const value = fmt(state.values[key], t);
    lines.push(`❤️ ${FLAGS[f.code]} <b>1 ${f.code}</b> = <b>${value}</b> ${t.names[f.quote]}${arrow(key)}`);
  }
  lines.push('', `📅 ${t.ratesDate}: <b>${fmtDate(state.date)}</b>`);
  const buttons = favs.map((f, i) =>
    Markup.button.callback(`❌ ${i + 1} ${f.code}/${f.quote}`, `unfav:${f.code}:${f.quote}`)
  );
  buttons.push(Markup.button.callback('🏠', 'main'));
  await ctx.editMessageText(lines.join('\n'), {
    parse_mode: 'HTML',
    ...Markup.inlineKeyboard(buttons, { columns: 2 }),
  });
});

bot.action(/^unfav:([A-Z]{3}):([A-Z]{3})$/, async (ctx) => {
  await ctx.answerCbQuery();
  const [, code, quote] = ctx.match;
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const favs = (user?.favs || []).filter((f) => !(f.code === code && f.quote === quote));
  await updateUser(ctx.chat.id, { favs });
  if (!favs.length) {
    await ctx.editMessageText(t.noFavs, { parse_mode: 'HTML' });
    return;
  }
  const lines = [t.favsTitle, ''];
  for (const f of favs) {
    const key = `${f.code}_${f.quote}`;
    if (state.values[key] === undefined) continue;
    const value = fmt(state.values[key], t);
    lines.push(`❤️ ${FLAGS[f.code]} <b>1 ${f.code}</b> = <b>${value}</b> ${t.names[f.quote]}${arrow(key)}`);
  }
  lines.push('', `📅 ${t.ratesDate}: <b>${fmtDate(state.date)}</b>`);
  const buttons = favs.map((f, i) =>
    Markup.button.callback(`❌ ${i + 1} ${f.code}/${f.quote}`, `unfav:${f.code}:${f.quote}`)
  );
  buttons.push(Markup.button.callback('🏠', 'main'));
  await ctx.editMessageText(lines.join('\n'), {
    parse_mode: 'HTML',
    ...Markup.inlineKeyboard(buttons, { columns: 2 }),
  });
});

// ---------- 🚨 Сигналлар ----------
const signalState = new Map();

bot.action('menu:signals', async (ctx) => {
  await ctx.answerCbQuery();
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const signals = user?.signals || [];
  if (signals.length) {
    const [text, kb] = formatSignals(signals, t);
    await ctx.editMessageText(text, { parse_mode: 'HTML', ...kb });
    return;
  }
  await ctx.editMessageText(t.chooseSignalFrom, {
    parse_mode: 'HTML',
    ...currencyButtons('sigfrom'),
  });
});

bot.action(/^sigfrom:([A-Z]{3})$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  signalState.set(ctx.chat.id, { code });
  await ctx.editMessageText(t.chooseSignalTo, {
    parse_mode: 'HTML',
    ...currencyButtons('sigto'),
  });
});

bot.action(/^sigto:([A-Z]{3})$/, async (ctx) => {
  await ctx.answerCbQuery();
  const quote = ctx.match[1];
  const st = signalState.get(ctx.chat.id);
  if (!st) return;
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  signalState.set(ctx.chat.id, { ...st, quote });
  const key = `${st.code}_${quote}`;
  const current = state.values[key] !== undefined ? fmt(state.values[key], t) : '?';
  await ctx.editMessageText(t.signalPrice(t.names[quote], current), { parse_mode: 'HTML' });
});

bot.action(/^sigdel:([A-Z]{3}):([A-Z]{3}):([\d.]+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const [, code, quote, targetStr] = ctx.match;
  const target = Number(targetStr);
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const signals = (user?.signals || []).filter(
    (s) => !(s.code === code && s.quote === quote && s.target === target)
  );
  await updateUser(ctx.chat.id, { signals });
  const [text, kb] = formatSignals(signals, t);
  await ctx.editMessageText(text, { parse_mode: 'HTML', ...kb });
});

// ---------- 🧮 Калькулятор ----------
const pendingCalc = new Map();

bot.action('menu:calc', async (ctx) => {
  await ctx.answerCbQuery();
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  await ctx.editMessageText(t.chooseCalc, {
    parse_mode: 'HTML',
    ...currencyButtons('calcf'),
  });
});

bot.action(/^calcf:([A-Z]{3})$/, async (ctx) => {
  await ctx.answerCbQuery();
  const code = ctx.match[1];
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  pendingCalc.set(ctx.chat.id, { from: code });
  await ctx.editMessageText(t.typeAmount(t.names[code]), { parse_mode: 'HTML' });
});

// ---------- 📩 Текстовые сообщения ----------
bot.on('text', async (ctx) => {
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const text = ctx.message.text.trim();

  // Нижняя клавиатура
  if (text === t.btnRates) {
    if (!state) await updateRates();
    const favs = user?.favs || [];
    await ctx.replyWithHTML(formatMainRates(t, favs), formatMainRatesKeyboard(favs));
    return;
  }
  if (text === t.btnSignals) {
    const signals = user?.signals || [];
    if (signals.length) {
      const [txt, kb] = formatSignals(signals, t);
      await ctx.replyWithHTML(txt, kb);
    } else {
      await ctx.replyWithHTML(t.chooseSignalFrom, currencyButtons('sigfrom'));
    }
    return;
  }
  if (text === t.btnFavs) {
    const favs = user?.favs || [];
    if (!favs.length) { await ctx.replyWithHTML(t.noFavs, mainReply(lang)); return; }
    const lines = [t.favsTitle, ''];
    for (const f of favs) {
      const key = `${f.code}_${f.quote}`;
      if (state.values[key] === undefined) continue;
      const value = fmt(state.values[key], t);
      lines.push(`❤️ ${FLAGS[f.code]} <b>1 ${f.code}</b> = <b>${value}</b> ${t.names[f.quote]}${arrow(key)}`);
    }
    lines.push('', `📅 ${t.ratesDate}: <b>${fmtDate(state.date)}</b>`);
    await ctx.replyWithHTML(lines.join('\n'), mainReply(lang));
    return;
  }
  if (text === t.btnCalc) {
    await ctx.replyWithHTML(t.chooseCalc, currencyButtons('calcf'));
    return;
  }
  if (text === t.btnLang) {
    await ctx.replyWithHTML(t.chooseLang, languageButtons);
    return;
  }
  if (text === t.btnHelp) {
    await ctx.replyWithHTML(t.helpText, mainReply(lang));
    return;
  }

  // Сигнал: ждём цену
  const st = signalState.get(ctx.chat.id);
  if (st && st.quote && !st.target) {
    const num = Number(text.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!num || num <= 0) { await ctx.replyWithHTML(t.invalidNumber); return; }
    const key = `${st.code}_${st.quote}`;
    const current = state.values[key];
    const direction = num < current ? 'down' : 'up';
    const signals = [...(user?.signals || []), { code: st.code, quote: st.quote, target: num, direction }];
    await updateUser(ctx.chat.id, { signals });
    signalState.delete(ctx.chat.id);
    await ctx.replyWithHTML(t.signalCreated(st.code, num, t.names[st.quote]), mainReply(lang));
    return;
  }

  // Калькулятор: ждём сумму
  const wait = pendingCalc.get(ctx.chat.id);
  if (wait) {
    const amount = Number(text.replace(/[^\d.,]/g, '').replace(',', '.'));
    if (!amount || amount <= 0) { await ctx.replyWithHTML(t.invalidNumber); return; }
    pendingCalc.delete(ctx.chat.id);
    const from = wait.from;
    const lines = [`${FLAGS[from]} <b>${amount.toLocaleString(t.locale)} ${t.names[from]} =</b>`, ''];
    for (const to of CODES) {
      if (to === from) continue;
      const key = `${from}_${to}`;
      if (state.values[key] === undefined) continue;
      lines.push(`${FLAGS[to]} <b>${fmt(amount * state.values[key], t)}</b> ${t.names[to]}`);
    }
    await ctx.replyWithHTML(lines.join('\n'), mainReply(lang));
    return;
  }

  // Оддий сон — қайси валюта эканини сўраймиз
  const numMatch = text.match(/^\s*(\d[\d\s.,]*)\s*$/);
  if (numMatch) {
    const amount = Number(numMatch[1].replace(/[^\d.,]/g, '').replace(',', '.'));
    if (amount > 0) {
      pendingCalc.set(ctx.chat.id, { from: null, amount });
      await ctx.replyWithHTML(
        `${t.chooseCalc}\n\n<b>${amount.toLocaleString(t.locale)}</b> — <i>bu qaysi valyuta?</i>`,
        currencyButtons('calcnum')
      );
      return;
    }
  }

  await ctx.replyWithHTML(t.welcome, mainReply(lang));
});

bot.action(/^calcnum:([A-Z]{3})$/, async (ctx) => {
  await ctx.answerCbQuery();
  const from = ctx.match[1];
  const user = await getUser(ctx.chat.id);
  const lang = user?.lang || 'uz';
  const t = textsOf(lang);
  const wait = pendingCalc.get(ctx.chat.id);
  if (!wait || !wait.amount) return;
  const amount = wait.amount;
  pendingCalc.delete(ctx.chat.id);
  const lines = [`${FLAGS[from]} <b>${amount.toLocaleString(t.locale)} ${t.names[from]} =</b>`, ''];
  for (const to of CODES) {
    if (to === from) continue;
    const key = `${from}_${to}`;
    if (state.values[key] === undefined) continue;
    lines.push(`${FLAGS[to]} <b>${fmt(amount * state.values[key], t)}</b> ${t.names[to]}`);
  }
  await ctx.editMessageText(lines.join('\n'), { parse_mode: 'HTML' });
});

// ---------- 🔔 Проверка сигналов ----------
async function checkSignals() {
  if (!state) return;
  const users = useMongo ? await User.find({ active: true }).lean() : [...fileUsers.values()].filter((u) => u.active);
  for (const u of users) {
    if (!u.signals?.length) continue;
    const t = textsOf(u.lang);
    const left = [];
    for (const s of u.signals) {
      const key = `${s.code}_${s.quote}`;
      const val = state.values[key];
      if (val === undefined) { left.push(s); continue; }
      const reached = s.direction === 'up' ? val >= s.target : val <= s.target;
      if (reached) {
        await bot.telegram
          .sendMessage(u.chatId, t.signalFired(s.code, fmt(s.target, t), t.names[s.quote]), { parse_mode: 'HTML' })
          .catch(() => {});
      } else {
        left.push(s);
      }
    }
    if (left.length !== u.signals.length) {
      if (useMongo) await User.updateOne({ chatId: u.chatId }, { signals: left });
      else { u.signals = left; saveFile(); }
    }
  }
}

bot.catch((err) => console.error('Bot error:', err.message));

// ---------- 🚀 Запуск ----------
async function main() {
  await connectDatabase();
  if (!state) await updateRates();

  await bot.launch(() => {
    console.log('🚀 Бот запущен ✅');
    bot.telegram
      .setMyCommands([
        { command: 'start', description: '🚀 Start / Boshlash' },
        { command: 'help', description: '❓ Yordam / Help' },
      ])
      .catch(() => {});
  });

  setInterval(async () => {
    await updateRates();
    await checkSignals();
  }, CHECK_INTERVAL);
}

process.once('SIGINT', () => { bot.stop('SIGINT'); process.exit(0); });
process.once('SIGTERM', () => { bot.stop('SIGTERM'); process.exit(0); });

main();