import { MODULE_DUAL_KK } from './kazakhDict';
import type {
  AnalysisResult,
  CodeOverview,
  DefenseQuestion,
} from './types';

export function buildOverview(
  data: Omit<AnalysisResult, 'overview'>
): CodeOverview {
  const { language, lines, functions, classes, imports } = data;
  const rawText = lines.map((l) => l.raw).join('\n');

  const codeLines = lines.filter((l) => {
    const t = l.raw.trim();
    return t.length > 0 && !t.startsWith('#') && !t.startsWith('--') && !t.startsWith('//');
  }).length;

  const hasJson = imports.some((i) => i.module === 'json') || /\bjson\b/i.test(rawText);
  const hasSqlite = imports.some((i) => i.module === 'sqlite3') || /\bsqlite3\b/i.test(rawText);
  const hasFileIO = /\bopen\s*\(/.test(rawText) || /\bwith\s+open/.test(rawText);
  const hasTryExcept = /\b(try\s*:|try\s*\{)/.test(rawText);
  const hasInput = /\b(input|ReadLine|cin)\b/.test(rawText);
  const hasPrint = /\b(print|WriteLine|console\.log|println|cout)\b/.test(rawText);
  const hasMainGuard = /__name__\s*==\s*['"]__main__['"]/.test(rawText);
  const hasLoops = /\b(for|foreach|while)\b/.test(rawText);

  // 1. Title & Purpose
  let title = `${language} кодын талдау`;
  const purposeParts: string[] = [];

  if (language === 'SQL') {
    title = 'SQL дерекқор сұраныстары';
    purposeParts.push(
      'Бұл SQL коды реляциялық дерекқордағы кестелермен жұмыс істеуге арналған: деректерді таңдау (SELECT), сүзу (WHERE), топтау немесе кестеге жаңа жазба қосу амалдарын орындайды.'
    );
  } else if (language === 'C#') {
    title = 'C# бағдарламасы';
    purposeParts.push(
      'Бұл C# скрипті объектіге бағытталған құрылымда деректерді өңдеп, консольға немесе шақырушы кодқа нәтиже шығарады.'
    );
  } else if (language === 'JavaScript' || language === 'TypeScript') {
    title = `${language} скрипті`;
    purposeParts.push(
      `Бұл ${language} коды деректерді өңдеу, функцияларды орындау немесе асинхронды операцияларды басқару логикасын іске асырады.`
    );
  } else if (hasSqlite) {
    title = 'SQLite дерекқорымен жұмыс істейтін Python бағдарламасы';
    purposeParts.push(
      'Бұл скрипт SQLite дерекқорына қосылып, кестелер құру, жаңа жазба енгізу және сұраныс арқылы дерек оқу амалдарын орындайды.'
    );
  } else if (hasJson && hasFileIO) {
    title = 'JSON файлдарын оқу және өңдеу скрипті';
    purposeParts.push(
      'Бұл бағдарлама JSON форматындағы файлдан деректерді оқып, оларды есептеу/сүзу арқылы өңдейді және нәтижені жаңа файлға сақтайды.'
    );
  } else if (classes.length > 0) {
    title = `Объектіге бағытталған (ООП) бағдарлама — ${classes.map((c) => c.name).join(', ')}`;
    purposeParts.push(
      `Бұл скрипт «${classes.map((c) => c.name).join(', ')}» класы арқылы деректер мен оларға қолданылатын әдістерді бір объектіге біріктіреді.`
    );
  } else if (functions.length > 0) {
    title = `${language} бағдарламасы (${functions.length} функция)`;
    purposeParts.push(
      `Бағдарлама есепті жеке функцияларға (${functions.map((f) => f.name).join(', ')}) бөліп, құрылымдалған түрде орындайды.`
    );
  } else {
    purposeParts.push(
      `Бұл ${language} коды берілген деректерді ретімен өңдеп, есептеу немесе тексеру нәтижесін шығарады.`
    );
  }

  if (hasTryExcept) {
    purposeParts.push(
      'Қателер туындаған жағдайда бағдарлама тоқтап қалмауы үшін try/except (немесе try/catch) қорғанысы қарастырылған.'
    );
  }

  // 2. Inputs & Outputs
  const inputs: string[] = [];
  const outputs: string[] = [];

  if (hasInput) inputs.push('Пайдаланушы пернетақтадан енгізетін деректер');
  if (hasFileIO) inputs.push('Сыртқы файлдардан оқылатын деректер (open())');
  if (hasSqlite || language === 'SQL') inputs.push('Дерекқор кестелеріндегі сақталған жазбалар');
  for (const fn of functions) {
    const cleanParams = fn.params.filter((p) => p !== 'self' && p !== 'cls');
    if (cleanParams.length > 0) {
      inputs.push(`«${fn.name}()» функциясының параметрлері: ${cleanParams.join(', ')}`);
    }
  }
  if (inputs.length === 0) {
    inputs.push('Код ішінде тікелей берілген бастапқы мәндер мен айнымалылар');
  }

  if (hasPrint) outputs.push('Экранға (консольға) шығарылатын нәтижелер');
  if (hasJson && /dump/.test(rawText)) outputs.push('JSON файлына жазылатын өңделген деректер');
  if ((hasSqlite || language === 'SQL') && /(INSERT|UPDATE|CREATE)/i.test(rawText)) {
    outputs.push('Дерекқор кестесіне енгізілетін/жаңартылатын жазбалар');
  }
  if (functions.some((f) => f.hasReturn)) {
    outputs.push(
      `Функциялардан return арқылы қайтарылатын мәндер (${functions
        .filter((f) => f.hasReturn)
        .map((f) => f.name)
        .join(', ')})`
    );
  }
  if (outputs.length === 0) {
    outputs.push('Сұраныс немесе есептеу нәтижесінде алынатын деректер жиыны');
  }

  // 3. Step-by-step Logic
  const logicSteps: { title: string; detail: string; lines: number[] }[] = [];

  if (imports.length > 0) {
    logicSteps.push({
      title: '1. Қажетті кітапханаларды қосу',
      detail: `Бағдарлама басында ${imports.map((i) => i.module).join(', ')} модульдері қосылады.`,
      lines: imports.map((i) => i.line),
    });
  }

  if (classes.length > 0) {
    for (const cls of classes) {
      logicSteps.push({
        title: `Класс «${cls.name}» құрылымы`,
        detail: `${cls.line}–${cls.endLine}-жолдарда «${cls.name}» класы сипатталған. Ішінде ${cls.methods.length} әдіс (${cls.methods.join(', ') || 'жоқ'}) бар.`,
        lines: [cls.line],
      });
    }
  }

  const topFunctions = functions.filter((f) => !f.isMethod);
  if (topFunctions.length > 0) {
    logicSteps.push({
      title: 'Негізгі функцияларды сипаттау',
      detail: `Кодта ${topFunctions.length} негізгі функция анықталған: ${topFunctions
        .map((f) => `${f.name}() (${f.line}-жол)`)
        .join(', ')}.`,
      lines: topFunctions.map((f) => f.line),
    });
  }

  if (hasMainGuard) {
    const mainLine = lines.find((l) => /__name__\s*==/.test(l.raw))?.lineNumber;
    logicSteps.push({
      title: 'Бағдарламаны іске қосу нүктесі (__main__)',
      detail:
        'Файл тікелей іске қосылғанда осы блоктан бастап орындалады және жоғарыдағы функциялар ретімен шақырылады.',
      lines: mainLine ? [mainLine] : [],
    });
  } else if (logicSteps.length === 0) {
    logicSteps.push({
      title: 'Реттік орындалу логикасы',
      detail: `Код жоғарыдан төмен қарай ${codeLines} белсенді жолды ретімен орындайды.`,
      lines: [1],
    });
  }

  // 4. Key Components
  const components: CodeOverview['components'] = [];
  for (const imp of imports) {
    components.push({
      name: imp.module,
      category: 'Модуль',
      line: imp.line,
      description:
        MODULE_DUAL_KK[imp.module]?.tech ||
        `Сыртқы/стандартты «${imp.module}» модулі.`,
    });
  }
  for (const cls of classes) {
    components.push({
      name: cls.name,
      category: 'Класс',
      line: cls.line,
      description: cls.docstring || `${cls.methods.length} әдісі бар объектілер үлгісі.`,
    });
  }
  for (const fn of functions) {
    components.push({
      name: fn.className ? `${fn.className}.${fn.name}()` : `${fn.name}()`,
      category: fn.isMethod ? 'Әдіс' : 'Функция',
      line: fn.line,
      description:
        fn.docstring ||
        `Параметрлері: ${fn.params.join(', ') || 'жоқ'}. ${
          fn.hasReturn ? 'Нәтиже қайтарады.' : 'Әрекет орындайды.'
        }`,
    });
  }

  // 5. Ready-to-say Defense Tips
  const defensePoints: DefenseQuestion[] = [];

  if (language === 'SQL') {
    defensePoints.push({
      question: 'Бұл SQL сұранысы қандай міндет атқарады?',
      answer:
        '«Сұраныс кестеден қажетті бағандарды таңдап, WHERE шарты арқылы артық жолдарды сүзіп алады және нәтижені реттеп шығарады» деп сенімді түрде түсіндіріңіз.',
      relatedLines: [1],
    });
  }

  if (hasFileIO) {
    const withLine = lines.find((l) => /\bwith\s+open/.test(l.raw))?.lineNumber;
    defensePoints.push({
      question: 'Неліктен файлды «with open(...)» арқылы аштыңыз?',
      answer:
        '«with — контекст менеджері, ол файлмен жұмыс біткен соң (тіпті қате шықса да) файлды автоматты түрде жабады. Бұл жүйе жадын үнемдейді» деп жауап беріңіз.',
      relatedLines: withLine ? [withLine] : [],
    });
  }

  if (hasSqlite) {
    const commitLine = lines.find((l) => /\.commit\s*\(/.test(l.raw))?.lineNumber;
    const execLine = lines.find((l) => /\.execute\s*\(/.test(l.raw))?.lineNumber;
    defensePoints.push({
      question: 'SQLite-та «commit()» және «?» таңбасы не үшін қолданылады?',
      answer:
        '«commit() өзгерістерді дерекқор файлына нақты сақтайды, ал сұраныстағы "?" белгісі SQL-инъекция шабуылынан қорғау үшін параметрленген түрде қойылған» деп айтыңыз.',
      relatedLines: [execLine, commitLine].filter((n): n is number => !!n),
    });
  }

  if (classes.length > 0) {
    const initLine = functions.find((f) => f.name === '__init__')?.line;
    defensePoints.push({
      question: 'Кластағы «__init__» және «self» нені білдіреді?',
      answer:
        '«__init__ — жаңа объект жасалғанда бастапқы өрістерді толтыратын конструктор, ал self — сол нақты объектінің өзіне сілтеме» деп түсіндіріңіз.',
      relatedLines: initLine ? [initLine] : [classes[0].line],
    });
  }

  if (hasTryExcept) {
    const tryLine = lines.find((l) => /\btry\b/.test(l.raw))?.lineNumber;
    defensePoints.push({
      question: '«try / except» блогы не үшін қажет?',
      answer:
        '«Бағдарлама жұмысы кезінде файл табылмау немесе қате дерек енгізілу сияқты жағдайда код құлап қалмай, түсінікті хабарлама шығаруы үшін қойылған» деңіз.',
      relatedLines: tryLine ? [tryLine] : [],
    });
  }

  if (hasMainGuard) {
    const mainLine = lines.find((l) => /__name__\s*==/.test(l.raw))?.lineNumber;
    defensePoints.push({
      question: '«if __name__ == "__main__":» шартының маңызы қандай?',
      answer:
        '«Бұл файл тікелей іске қосылғанда ғана негізгі кодты орындайды, ал басқа файл оны модуль ретінде импорттаса, ішіндегі код автоматты іске қосылмайды».',
      relatedLines: mainLine ? [mainLine] : [],
    });
  }

  if (hasLoops) {
    const loopLine = lines.find((l) => /^\s*(for|foreach|while)\b/.test(l.raw))?.lineNumber;
    defensePoints.push({
      question: 'Цикл бұл кодта қандай рөл атқарады?',
      answer:
        '«Цикл жинақтағы немесе дерекқордағы әрбір элементті жеке-жеке қарап шығып, сүзу немесе жинақтау амалын орындайды (уақыт күрделілігі O(n))».',
      relatedLines: loopLine ? [loopLine] : [],
    });
  }

  if (defensePoints.length === 0) {
    defensePoints.push({
      question: 'Қорғауда негізгі нені атап өту керек?',
      answer:
        `Бұл ${language} кодының негізгі мақсатын, кіріс деректерін және нәтижені қалай өңдеп шығаратынын қысқаша 2-3 сөйлеммен түсіндіріңіз.`,
      relatedLines: [1],
    });
  }

  return {
    language,
    title,
    purpose: purposeParts.join(' '),
    inputs,
    outputs,
    logicSteps,
    components,
    defensePoints,
    metrics: {
      totalLines: lines.length,
      codeLines,
      functions: functions.length,
      classes: classes.length,
      imports: imports.length,
    },
  };
}
