import {readFile, readdir} from 'node:fs/promises';

const root = new URL('../i18n/locales/', import.meta.url);
const languages = ['en', 'zh'];
const dictionaries = new Map();

// 比较文件、嵌套键和数组项的类型。数组用于按索引匹配选项，因此也检查项数。
function describe(value, path, entries) {
  if (Array.isArray(value)) {
    entries.set(path, 'array');
    value.forEach((item, index) => describe(item, path + '[' + index + ']', entries));
  } else if (value !== null && typeof value === 'object') {
    entries.set(path, 'object');
    for (const [key, item] of Object.entries(value)) describe(item, path + '.' + key, entries);
  } else {
    entries.set(path, value === null ? 'null' : typeof value);
  }
}

for (const language of languages) {
  const dir = new URL(language + '/', root);
  const files = await readdir(dir, {recursive: true});
  const entries = new Map();
  for (const file of files.filter(name => name.endsWith('.json'))) {
    describe(JSON.parse(await readFile(new URL(file, dir), 'utf8')), file, entries);
  }
  dictionaries.set(language, entries);
}

const [english, chinese] = languages.map(language => dictionaries.get(language));
if (!english.size || !chinese.size) throw new Error('中英文目录都必须包含文案文件');
for (const key of new Set([...english.keys(), ...chinese.keys()])) {
  if (english.get(key) !== chinese.get(key)) {
    console.error(key, 'en:', english.get(key) ?? '缺失', 'zh:', chinese.get(key) ?? '缺失');
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log('中英文文案文件与键名一致。');
