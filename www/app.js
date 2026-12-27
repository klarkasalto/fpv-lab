/* FPV Lab — offline learning app. Progress stays on this device. */
(() => {
  'use strict';
  const KEY = 'fpv_lab_state_v1';
  const defaults = { courseVersion: 3, xp: 0, completed: [], checks: {}, answers: 0, mistakes: [], knownTerms: [], reviewIndex: 0, compat: {}, challengeSolved: [], challengeBest: {}, topicTestBest: {}, moduleCoverage: {}, sandboxProjects: [], activeSandboxId: '' };
  let state;
  let storedCourseVersion = 1;
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '{}');
    storedCourseVersion = Number(stored.courseVersion) || 1;
    state = { ...defaults, ...stored };
  } catch { state = { ...defaults }; }
  const app = document.getElementById('app');
  const toast = document.getElementById('toast');
  const backButton = document.getElementById('backButton');
  const routeHistory = [location.hash || '#/home'];
  let ignoreNextRouteChange = false;
  let toastTimer;

  const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const save = () => {
    localStorage.setItem(KEY, JSON.stringify(state));
    document.getElementById('xpTop').textContent = `${state.xp} XP`;
  };
  function migrateCourseState() {
    let changed = false;
    const oldId = 'flight-principles', lessonId = 'what-is-fpv';
    if (Array.isArray(state.completed) && state.completed.includes(oldId)) {
      state.completed = [...new Set(state.completed.map(id => id === oldId ? lessonId : id))];
      changed = true;
    }
    if (Array.isArray(state.mistakes) && state.mistakes.includes(oldId)) {
      state.mistakes = [...new Set(state.mistakes.map(id => id === oldId ? lessonId : id))];
      changed = true;
    }
    if (state.topicTestBest && state.topicTestBest[oldId] !== undefined) {
      state.topicTestBest[lessonId] = Math.max(state.topicTestBest[lessonId] || 0, state.topicTestBest[oldId]);
      delete state.topicTestBest[oldId];
      changed = true;
    }
    if (storedCourseVersion < 3) {
      if (state.moduleCoverage) {
        state.moduleCoverage.basics = [];
        state.moduleCoverage.components = [];
        state.moduleCoverage['signals-control'] = [];
      }
      changed = true;
    }
    if (state.courseVersion !== 3) {
      state.courseVersion = 3;
      changed = true;
    }
    if (changed) {
      save();
    }
  }
  migrateCourseState();
  window.FPVLabSandbox.recoverInterruptedFlights(state, save);
  const allLessons = COURSE.flatMap(group => group.lessons.map(lesson => ({ ...lesson, group })));
  let reviewRevealed = false;
  let activeReviewTerm = null;
  let testSession = null;
  let topicTestSession = null;
  let challengeSession = null;
  const mix = list => {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const CHALLENGE_TYPES = {
    calculation: {
      title: 'Расчёты и единицы',
      description: 'Примените закон Ома, мощность и делитель напряжения.',
      tasks: [
        { id: 'calc-led-current', prompt: 'Источник 9 В, падение напряжения на LED — 3 В, сопротивление — 300 Ом. Какой ток получится? Введите ответ в миллиамперах.', kind: 'number', expected: 20, tolerance: 0.2, unit: 'мА', explanation: 'На резисторе остаётся 9 − 3 = 6 В. Ток: 6 / 300 = 0,02 А, то есть 20 мА.' },
        { id: 'calc-resistor-power', prompt: 'На резисторе 1 кОм измерено 6 В. Какова рассеиваемая мощность? Введите ответ в милливаттах.', kind: 'number', expected: 36, tolerance: 0.5, unit: 'мВт', explanation: 'P = U² / R = 6² / 1000 = 0,036 Вт = 36 мВт.' },
        { id: 'calc-divider', prompt: 'Делитель подключён к 12 В: R₁ = 20 кОм, R₂ = 10 кОм. Какое идеальное напряжение будет на R₂? Введите вольты.', kind: 'number', expected: 4, tolerance: 0.05, unit: 'В', explanation: 'Uout = 12 × 10 / (20 + 10) = 4 В.' }
      ]
    },
    schematic: {
      title: 'Анализ схем',
      description: 'Рассуждайте о соединениях, измерениях и возможных ошибках.',
      tasks: [
        { id: 'schematic-series', prompt: 'Два одинаковых резистора по 1 кОм соединены последовательно с источником 10 В. Какое напряжение будет на каждом резисторе в идеальной модели?', kind: 'choice', visual: '10 В ──[ 1 кОм ]──[ 1 кОм ]── 0 В', options: ['2,5 В', '5 В', '10 В'], answer: 1, explanation: 'Одинаковые последовательные сопротивления делят общее напряжение поровну: по 5 В.' },
        { id: 'schematic-voltmeter', prompt: 'Нужно измерить напряжение на резисторе. Куда подключить вольтметр?', kind: 'choice', visual: 'Измеряемый элемент: [ R ]', options: ['Параллельно элементу', 'Последовательно вместо элемента', 'К любым двум точкам без проверки диапазона'], answer: 0, explanation: 'Вольтметр подключают параллельно измеряемому участку, соблюдая диапазон и правила прибора.' },
        { id: 'schematic-resistance', prompt: 'Перед измерением сопротивления компонента мультиметр показывает нестабильные значения. Какой первый безопасный шаг?', kind: 'choice', visual: 'Плата ── [компонент под измерением]', options: ['Отключить питание и проверить компонент вне влияния параллельной цепи', 'Поднять напряжение питания', 'Переключить мультиметр в режим измерения тока и оставить щупы на месте'], answer: 0, explanation: 'Сопротивление измеряют на обесточенной цепи; параллельные элементы могут искажать результат.' }
      ]
    },
    code: {
      title: 'Чтение и отладка кода',
      description: 'Предскажите результат выполнения и найдите логическую ошибку.',
      tasks: [
        { id: 'code-loop', prompt: 'Чему будет равен count после выполнения кода?', kind: 'choice', code: 'int count = 0;\\nfor (int i = 0; i < 4; i++) {\\n  count++;\\n}', options: ['3', '4', '5'], answer: 1, explanation: 'Цикл выполняется при i = 0, 1, 2, 3 — всего четыре раза.' },
        { id: 'code-semicolon', prompt: 'Почему ledState меняется при каждом проходе, а не только при нажатии?', kind: 'choice', code: 'if (buttonState == HIGH); {\\n  ledState = !ledState;\\n}', options: ['Лишняя точка с запятой сразу после условия if', 'Переменная ledState имеет неверное имя', 'Сравнение == нельзя использовать в условии'], answer: 0, explanation: 'Точка с запятой завершает if, поэтому следующий блок выполняется независимо от условия.' },
        { id: 'code-sum', prompt: 'Какое значение получит level после выполнения цикла?', kind: 'choice', code: 'int level = 0;\\nfor (int i = 0; i < 3; i++) {\\n  level += 2;\\n}', options: ['5', '6', '8'], answer: 1, explanation: 'Три итерации добавляют по 2: 0 + 2 + 2 + 2 = 6.' }
      ]
    },
    compatibility: {
      title: 'Проверка совместимости',
      description: 'Сопоставьте условные спецификации питания и логических уровней.',
      tasks: [
        { id: 'compat-levels', prompt: 'Условные спецификации: GPIO платы — 3,3 В, входы не допускают 5 В; выход модуля — 5 В. Как соединить их безопасно?', kind: 'choice', visual: 'Плата: логический вход 3,3 В\\nМодуль: логический выход 5 В', options: ['Напрямую: уровни автоматически совместимы', 'Использовать подходящий преобразователь уровней, выбранный по документации', 'Подать 5 В на питание GPIO'], answer: 1, explanation: 'Выход 5 В выше допустимого для входа. Нужен совместимый преобразователь уровней или другая документированная схема.' },
        { id: 'compat-regulator', prompt: 'Источник — 9 В. Регулятор допускает вход 7–12 В и выдаёт 5 В. Устройство принимает 4,5–5,5 В. Совместима ли эта комбинация по указанным параметрам?', kind: 'choice', visual: 'Источник: 9 В\\nРегулятор: вход 7–12 В → выход 5 В\\nУстройство: вход 4,5–5,5 В', options: ['Да, по указанным диапазонам', 'Нет, источник выше 5,5 В', 'Нет, потому что регулятор всегда понижает напряжение до 0 В'], answer: 0, explanation: '9 В входит в диапазон входа регулятора, а его 5 В входят в допустимые 4,5–5,5 В устройства. Нужно дополнительно проверить ток и прочие параметры.' },
        { id: 'compat-source', prompt: 'Регулятор рассчитан на вход 7–12 В. Источник выдаёт 6 В. Какой вывод следует сделать?', kind: 'choice', visual: 'Источник: 6 В\\nДопустимый вход регулятора: 7–12 В', options: ['Источник не соответствует указанному диапазону', 'Совместимо, потому что 6 меньше 12', 'Можно проверить, подключив напрямую к выходу'], answer: 0, explanation: '6 В ниже минимального входа 7 В. Подключать «на пробу» нельзя; следует подобрать спецификации, подходящие друг к другу.' }
      ]
    }
  };
  const completedCount = () => state.completed.length;
  const progressPercent = () => Math.round(completedCount() / allLessons.length * 100);
  const groupProgress = group => {
    const done = group.lessons.filter(lesson => state.completed.includes(lesson.id)).length;
    return `${done}/${group.lessons.length}`;
  };
  const showToast = message => {
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible'), 2300);
  };

  function header(eyebrow, title, copy = '') {
    return `<section class="page-head"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1>${copy ? `<p>${copy}</p>` : ''}</section>`;
  }

  function moduleOptions() {
    return COURSE.map(group => {
      const saved = state.moduleCoverage?.[group.id];
      const covered = Math.min(Array.isArray(saved) ? saved.length : 0, group.lessons.length);
      return `<option value="${group.id}">${esc(group.name)} · ${covered}/${group.lessons.length}</option>`;
    }).join('') + `<option value="mistakes">Мои ошибки (${state.mistakes.length})</option>`;
  }

  function lessonCard(lesson, index) {
    const done = state.completed.includes(lesson.id);
    return `<a class="lesson-card" href="#/lesson/${lesson.id}">
      <span class="lesson-number">${String(index + 1).padStart(2, '0')}</span>
      <span class="lesson-info"><b>${esc(lesson.title)}</b><small>${lesson.time} мин · ${esc(lesson.group.name)}</small></span>
      <span class="lesson-state ${done ? 'done' : ''}">${done ? '✓' : '↗'}</span>
    </a>`;
  }

  function nextLessonAction(lesson) {
    const index = allLessons.findIndex(item => item.id === lesson.id);
    const next = allLessons[index + 1];
    return next
      ? `<a class="button button-lime next-lesson" href="#/lesson/${next.id}">Следующий урок <span>→</span></a>`
      : `<a class="button button-lime next-lesson" href="#/course">К списку курса <span>→</span></a>`;
  }

  function renderHome() {
    const next = allLessons.find(item => !state.completed.includes(item.id)) || allLessons[0];
    app.innerHTML = `
      <section class="hero">
        <div class="hero-grid" aria-hidden="true"><span>FPV</span><i>⌁</i><b>↗</b></div>
        <span class="eyebrow">ХОББИ · ТЕХНОЛОГИИ · БЕЗОПАСНОСТЬ</span>
        <h1>Понимай,<br>собирай,<br><em>летай ответственно.</em></h1>
        <p>Понятный курс о том, как устроены FPV-модели, из чего они состоят и как подходить к сборке без опасных догадок.</p>
        <a class="button button-lime" href="#/lesson/${next.id}">${completedCount() ? 'Продолжить курс' : 'Начать обучение'} <span>→</span></a>
        <div class="hero-foot"><span>▤ ${allLessons.length} коротких уроков</span><span>◷ офлайн</span></div>
      </section>
      <section class="notice"><span class="notice-icon">!</span><p><b>Сначала безопасность.</b> Материалы предназначены для гражданского хобби. Соблюдайте местные правила, летайте в разрешённых местах и держите модель в поле зрения.</p></section>
      <div class="section-title"><div><span class="eyebrow">ВАШ ПУТЬ</span><h2>Продолжить обучение</h2></div><a href="#/course">Все уроки →</a></div>
      ${lessonCard(next, Math.max(0, allLessons.indexOf(next)))}
      <div class="section-title"><div><span class="eyebrow">ПРОГРАММА</span><h2>Что изучим</h2></div></div>
      <div class="module-grid">${COURSE.map(group => `<a class="module-card" href="#/course"><span class="module-icon" style="--module:${group.color}">${group.icon}</span><b>${esc(group.name)}</b><small>${esc(group.description)}</small><span class="module-count">${groupProgress(group)} уроков</span></a>`).join('')}</div>`;
  }

  function renderCourse() {
    app.innerHTML = `${header('КУРС', 'От основ к сборке', 'Идите по порядку или откройте нужную тему. Каждый урок заканчивается короткой проверкой.')}
      <div class="progress-card"><div class="progress-label"><b>Общий прогресс</b><span>${completedCount()} / ${allLessons.length}</span></div><div class="progress-track"><i style="width:${progressPercent()}%"></i></div><small>${progressPercent()}% курса завершено</small></div>
      ${COURSE.map(group => `<section class="course-group"><div class="group-heading"><span class="module-icon" style="--module:${group.color}">${group.icon}</span><div><h2>${esc(group.name)}</h2><p>${esc(group.description)}</p></div><b>${groupProgress(group)}</b></div>${group.lessons.map(lesson => lessonCard({ ...lesson, group }, allLessons.findIndex(item => item.id === lesson.id))).join('')}</section>`).join('')}
      <section class="notice"><span class="notice-icon">i</span><p>Курс не заменяет руководство к конкретному оборудованию, обучение с наставником и проверку действующих правил в вашем регионе.</p></section>`;
  }

  function renderLesson(id) {
    if (id === 'flight-principles') id = 'what-is-fpv';
    const lesson = allLessons.find(item => item.id === id);
    if (!lesson) { location.hash = '#/course'; return; }
    const done = state.completed.includes(lesson.id);
    app.innerHTML = `<a class="back-link" href="#/course">← Все уроки</a>
      <div class="lesson-cover"><span class="eyebrow">${esc(lesson.group.name.toUpperCase())} · ${lesson.time} МИН</span><span class="cover-symbol">${lesson.group.icon}</span><h1>${esc(lesson.title)}</h1></div>
      <article class="lesson-body"><p class="lead">${esc(lesson.intro)}</p>${lesson.sections.map(([title, text], i) => `<section class="theory-block"><span class="theory-index">0${i + 1}</span><div><h2>${esc(title)}</h2><p>${esc(text)}</p></div></section>`).join('')}
      ${done ? '<div class="complete-banner">✓ Тема пройдена — отлично!</div>' : '<p class="lesson-hint">Прочитайте тему, затем пройдите проверку из пяти вопросов. Для зачёта нужно ответить правильно минимум на три.</p>'}
      <a class="button button-lime full" href="#/topic-test/${lesson.id}">${done ? 'Повторить проверку знаний' : 'Перейти к проверке знаний'} <span>→</span></a>
      ${done ? nextLessonAction(lesson) : ''}
      </article>`;
  }

  function renderTopicTest(id) {
    if (id === 'flight-principles') id = 'what-is-fpv';
    const lesson = allLessons.find(item => item.id === id);
    if (!lesson) { location.hash = '#/course'; return; }
    if (!topicTestSession || topicTestSession.lessonId !== id) {
      topicTestSession = { lessonId: id, questions: fiveQuestions([lesson]), index: 0, correct: 0, locked: false };
    }
    const session = topicTestSession;
    if (session.index >= session.questions.length) {
      const passed = session.correct >= 3;
      const isFirstPass = passed && !state.completed.includes(id);
      state.topicTestBest[id] = Math.max(state.topicTestBest[id] || 0, session.correct);
      if (passed) {
        if (isFirstPass) {
          state.completed.push(id);
          state.xp += 10;
        }
        state.mistakes = state.mistakes.filter(item => item !== id);
      } else if (!state.mistakes.includes(id)) {
        state.mistakes.push(id);
      }
      save();
      app.innerHTML = `${header('ПРОВЕРКА ЗАВЕРШЕНА', passed ? 'Тема зачтена' : 'Нужно повторить тему', lesson.title)}
        <section class="stats-hero"><span class="eyebrow">РЕЗУЛЬТАТ</span><div class="stat-number">${session.correct}<small> / 5</small></div><div class="progress-track"><i style="width:${session.correct * 20}%"></i></div><p>${passed ? 'Для зачёта достаточно 3 правильных ответов из 5.' : 'Нужно минимум 3 правильных ответа из 5. Вернитесь к теории и попробуйте ещё раз.'}</p></section>
        ${passed ? `<div class="complete-banner">✓ ${isFirstPass ? '+10 XP за первое прохождение темы' : 'Тема уже есть в прогрессе'}</div>${nextLessonAction(lesson)}<a class="button button-quiet full block-button" href="#/course">К списку тем</a>` : `<button class="button button-lime full" id="retryTopicTest">Пройти проверку ещё раз</button><a class="button button-quiet full block-button" href="#/lesson/${id}">Вернуться к теории</a>`}`;
      return;
    }
    const question = session.questions[session.index];
    app.innerHTML = `${header(`ВОПРОС ${session.index + 1} ИЗ 5`, lesson.title, 'Проверка по прочитанной теме · зачёт от 3 правильных ответов из 5')}
      <div class="progress-track test-progress"><i style="width:${Math.round(session.index / 5 * 100)}%"></i></div>
      <section class="quiz-card"><span class="eyebrow">${esc(lesson.group.name.toUpperCase())}</span><h2>${question.quiz.q}</h2><div class="quiz-options">${question.quiz.options.map((option, i) => `<button class="quiz-option" data-topic-answer="${i}">${esc(option)}</button>`).join('')}</div><p class="quiz-feedback" id="topicTestFeedback"></p><button class="button button-lime full hidden" id="nextTopicQuestion">${session.index === 4 ? 'Показать результат' : 'Следующий вопрос'} <span>→</span></button></section>`;
  }

  function renderBuild() {
    const items = [
      ['goal', 'Определил учебную цель и выбрал модель для гражданского хобби'],
      ['manuals', 'Нашёл руководства и схемы именно для своих компонентов'],
      ['compatibility', 'Сверил механическую и электрическую совместимость по документации'],
      ['workspace', 'Подготовил освещённое место, инструменты и защиту глаз'],
      ['props-off', 'Снял пропеллеры перед настройкой, подключением или проверкой моторов'],
      ['power', 'Проверил полярность и соединения до подачи питания'],
      ['failsafe', 'Проверил управление и failsafe без пропеллеров'],
      ['rules', 'Проверил местные правила, погоду и разрешённость площадки'],
      ['observer', 'Подготовил безопасное место и договорился с наблюдателем']
    ];
    const checked = items.filter(([id]) => state.checks[id]).length;
    app.innerHTML = `${header('МАСТЕРСКАЯ', 'Чек-лист сборки', 'Не универсальная инструкция по распиновке, а безопасный порядок подготовки. Для соединений всегда используйте документацию своего оборудования.')}
      <div class="build-alert"><span>⚠</span><div><b>Перед любыми работами</b><p>Отключите аккумулятор. Снимите пропеллеры. Не включайте неизвестную схему «на пробу».</p></div></div>
      <div class="progress-card"><div class="progress-label"><b>Готовность по чек-листу</b><span>${checked} / ${items.length}</span></div><div class="progress-track"><i style="width:${Math.round(checked / items.length * 100)}%"></i></div></div>
      <div class="checklist">${items.map(([id, label], i) => `<label class="check-item ${state.checks[id] ? 'checked' : ''}"><input type="checkbox" data-check="${id}" ${state.checks[id] ? 'checked' : ''}><span class="checkmark"></span><span><small>ШАГ ${String(i + 1).padStart(2, '0')}</small>${esc(label)}</span></label>`).join('')}</div>
      <section class="notice"><span class="notice-icon">!</span><p>Чек-лист не является разрешением на полёт. Соблюдайте ограничения, не летайте над людьми и прекращайте использование при неисправности.</p></section>`;
  }

  function renderPractice() {
    app.innerHTML = `${header('ЛАБОРАТОРИЯ', 'Практика', 'Повторяйте термины, проверяйте понимание и изучайте принципы работы цепей и контроллеров.')}
      <div class="practice-grid">
        <a class="practice-tile" href="#/review"><span>↻</span><b>Повторение и тесты</b><small>Карточки словаря, тесты по модулям и повторение ошибок.</small><i>${state.mistakes.length} тем требуют повторения</i></a>
        <a class="practice-tile" href="#/challenge-setup"><span>◆</span><b>Сложные задачи</b><small>Расчёты, анализ схем, код микроконтроллера и совместимость.</small><i>4 формата · без датчиков</i></a>
        <a class="practice-tile" href="#/calculator"><span>∑</span><b>Калькуляторы</b><small>Закон Ома, мощность и делитель напряжения.</small><i>3 инструмента</i></a>
        <a class="practice-tile" href="#/circuit"><span>●</span><b>Виртуальная цепь</b><small>Модель низковольтной цепи: источник, резистор, светодиод.</small><i>Только симуляция</i></a>
        <a class="practice-tile" href="#/micro"><span>▦</span><b>Микроконтроллеры</b><small>Интерактивные мини-лабораторные по GPIO, АЦП и ШИМ.</small><i>3 задания</i></a>
        <a class="practice-tile" href="#/diagram"><span>⌘</span><b>Схема FPV-системы</b><small>Роли компонентов и общий чек-лист совместимости.</small><i>Без распиновки</i></a>
        <a class="practice-tile" href="#/build"><span>⚙</span><b>Чек-лист сборки</b><small>Порядок безопасной подготовки и проверок.</small><i>${Object.values(state.checks).filter(Boolean).length} пунктов отмечено</i></a>
      </div>
      <section class="notice"><span class="notice-icon">!</span><p>Калькуляторы и лабораторные — учебные модели. Они не подбирают компоненты для конкретного аппарата и не заменяют документацию производителей.</p></section>`;
  }

  function renderChallengeSetup() {
    app.innerHTML = `${header('ПРОДВИНУТЫЙ УРОВЕНЬ', 'Сложные задачи', 'Решайте прикладные задачи. В каждом формате три вопроса; за новый правильный ответ начисляется 5 XP.')}
      <div class="practice-grid">${Object.entries(CHALLENGE_TYPES).map(([id, type]) => {
        const solved = type.tasks.filter(task => state.challengeSolved.includes(task.id)).length;
        const best = state.challengeBest[id] || 0;
        return `<button class="practice-tile challenge-tile" data-start-challenge="${id}"><span>◇</span><b>${esc(type.title)}</b><small>${esc(type.description)}</small><i>${solved}/${type.tasks.length} решено · лучший результат ${best}%</i></button>`;
      }).join('')}</div>
      <section class="notice"><span class="notice-icon">i</span><p>В разделе нет задач по датчикам или обработке сигналов. Численные задачи используют идеализированные низковольтные примеры; спецификации в задачах условные.</p></section>`;
  }

  function beginChallenge(typeId) {
    const type = CHALLENGE_TYPES[typeId];
    if (!type) { location.hash = '#/challenge-setup'; return; }
    challengeSession = { typeId, tasks: mix(type.tasks), index: 0, correct: 0, locked: false };
    const destination = `#/challenge/${typeId}`;
    if (location.hash === destination) renderChallenge(typeId);
    else location.hash = destination;
  }

  function renderChallenge(typeId) {
    const type = CHALLENGE_TYPES[typeId];
    if (!type) { location.hash = '#/challenge-setup'; return; }
    if (!challengeSession || challengeSession.typeId !== typeId) {
      challengeSession = { typeId, tasks: mix(type.tasks), index: 0, correct: 0, locked: false };
    }
    const session = challengeSession;
    if (session.index >= session.tasks.length) {
      const score = Math.round(session.correct / session.tasks.length * 100);
      state.challengeBest[typeId] = Math.max(state.challengeBest[typeId] || 0, score);
      save();
      app.innerHTML = `${header('ЗАДАЧИ ЗАВЕРШЕНЫ', 'Раунд пройден', type.title)}
        <section class="stats-hero"><span class="eyebrow">ВАШ РЕЗУЛЬТАТ</span><div class="stat-number">${session.correct}<small> / ${session.tasks.length}</small></div><div class="progress-track"><i style="width:${score}%"></i></div><p>Лучший результат в этом формате: ${state.challengeBest[typeId]}%</p></section>
        <button class="button button-lime full" id="retryChallenge">Решить ещё раз</button><a class="button button-quiet full block-button" href="#/challenge-setup">К форматам задач</a>`;
      return;
    }
    const task = session.tasks[session.index];
    const visual = task.code || task.visual;
    const prompt = task.kind === 'number'
      ? `<label class="challenge-input">Ваш ответ (${esc(task.unit)})<input type="text" id="challengeNumber" inputmode="decimal" autocomplete="off" placeholder="Введите число"></label>`
      : `<div class="quiz-options">${task.options.map((option, i) => `<button class="quiz-option" data-challenge-answer="${i}">${esc(option)}</button>`).join('')}</div>`;
    app.innerHTML = `${header(`ЗАДАЧА ${session.index + 1} ИЗ ${session.tasks.length}`, type.title, type.description)}
      <section class="challenge-card">${visual ? `<pre class="challenge-visual">${esc(visual.replaceAll('\\n', '\n'))}</pre>` : ''}<h2>${esc(task.prompt)}</h2>${prompt}
        ${task.kind === 'number' ? '<button class="button button-lime full" id="checkChallenge">Проверить ответ</button>' : ''}
        <p class="quiz-feedback" id="challengeFeedback"></p><button class="button button-lime full hidden" id="nextChallenge">${session.index + 1 === session.tasks.length ? 'Показать результат' : 'Следующая задача'} <span>→</span></button>
      </section><p class="muted-copy">Решайте по шагам и указывайте единицы измерения. Варианты спецификаций учебные и не относятся к конкретному оборудованию.</p>`;
  }

  function gradeChallenge(correct) {
    if (!challengeSession || challengeSession.locked) return;
    const task = challengeSession.tasks[challengeSession.index];
    challengeSession.locked = true;
    const feedback = document.getElementById('challengeFeedback');
    const next = document.getElementById('nextChallenge');
    const options = [...app.querySelectorAll('[data-challenge-answer]')];
    options.forEach(option => { option.disabled = true; });
    const input = document.getElementById('challengeNumber');
    const check = document.getElementById('checkChallenge');
    if (input) input.disabled = true;
    if (check) check.disabled = true;
    if (correct) {
      challengeSession.correct += 1;
      if (!state.challengeSolved.includes(task.id)) {
        state.challengeSolved.push(task.id);
        state.xp += 5;
      }
      feedback.textContent = `Верно. ${task.explanation}`;
      feedback.className = 'quiz-feedback success';
    } else {
      feedback.textContent = `Проверьте решение. ${task.explanation}`;
      feedback.className = 'quiz-feedback error';
    }
    if (options.length) {
      options[task.answer].classList.add('correct');
      if (!correct) {
        const selected = options.find(option => Number(option.dataset.challengeAnswer) === challengeSession.selected);
        selected?.classList.add('incorrect');
      }
    }
    save();
    next.classList.remove('hidden');
  }

  function renderReview() {
    const terms = GLOSSARY;
    const remaining = terms.filter(([term]) => !state.knownTerms.includes(term));
    const index = Math.max(0, state.reviewIndex) % terms.length;
    const current = remaining.length ? (remaining.find(item => item[0] === terms[index]?.[0]) || remaining[0]) : null;
    const term = current || terms[index];
    activeReviewTerm = term[0];
    app.innerHTML = `${header('ПОВТОРЕНИЕ', 'Карточки и тесты', 'Сначала вспомните термин самостоятельно, затем откройте объяснение. Выученные карточки можно вернуть в очередь.')}
      <div class="review-tabs"><a class="review-tab active" href="#/review">Карточки</a><a class="review-tab" href="#/test-setup">Тесты</a></div>
      <div class="progress-card"><div class="progress-label"><b>Карточки освоены</b><span>${terms.length - remaining.length} / ${terms.length}</span></div><div class="progress-track"><i style="width:${Math.round((terms.length - remaining.length) / terms.length * 100)}%"></i></div></div>
      ${remaining.length ? `<section class="flashcard"><span class="eyebrow">ТЕРМИН ${terms.indexOf(term) + 1} ИЗ ${terms.length}</span><h2>${esc(term[0])}</h2>${reviewRevealed ? `<p>${esc(term[1])}</p><div class="flash-actions"><button class="button button-lime" data-review="known">Помню</button><button class="button button-quiet" data-review="again">Повторить</button></div>` : `<button class="button button-lime" data-review="reveal">Показать объяснение <span>↓</span></button>`}</section>` : `<section class="flashcard"><span class="eyebrow">ОТЛИЧНАЯ РАБОТА</span><h2>Все карточки освоены</h2><p>Можно повторить их ещё раз или перейти к тестам.</p><button class="button button-lime" data-review="reset">Повторить всё</button></section>`}
      <div class="section-title"><div><span class="eyebrow">ПРОВЕРКА ЗНАНИЙ</span><h2>Тест по модулю</h2></div></div>
      <p class="muted-copy">Выберите модуль и ответьте ровно на пять вопросов.</p>
      <label class="select-label">Модуль<select id="moduleTestSelect">${moduleOptions()}</select></label>
      <button class="button button-lime full" id="startModuleTest">Начать тест <span>→</span></button>`;
  }

  function renderTestSetup() {
    app.innerHTML = `${header('ПРОВЕРКА ЗНАНИЙ', 'Тест по модулю', 'В каждом тесте ровно пять вопросов из выбранного раздела. Ошибочные ответы попадут в повторение.')}
      <div class="review-tabs"><a class="review-tab" href="#/review">Карточки</a><a class="review-tab active" href="#/test-setup">Тесты</a></div>
      <label class="select-label">Выберите модуль<select id="moduleTestSelect">${moduleOptions()}</select></label>
      <button class="button button-lime full" id="startModuleTest">Начать тест <span>→</span></button>
      <div class="notice"><span class="notice-icon">i</span><p>В модулях с более чем пятью темами тесты последовательно охватывают новые темы, прежде чем начать цикл заново. Для зачёта урока проходите отдельную проверку после теории.</p></div>`;
  }

  function variantQuestions(lesson) {
    const brief = text => {
      const clean = String(text).replace(/\s+/g, ' ').trim();
      const end = clean.search(/[.!?]\s/);
      const sentence = end > 0 ? clean.slice(0, end + 1) : clean;
      return sentence.length <= 150 ? sentence : `${sentence.slice(0, 147).trimEnd()}…`;
    };
    const peers = lesson.group.lessons.filter(item => item.id !== lesson.id);
    const localSectionSummaries = lesson.sections.map(section => brief(section[1]));
    const localSectionTitles = lesson.group.lessons.flatMap(item => item.sections.map(section => section[0]));
    const otherQuizAnswers = lesson.quiz.options.filter((_, index) => index !== lesson.quiz.answer);
    const explanationDistractors = [...peers.map(item => item.quiz.why), ...localSectionSummaries, ...otherQuizAnswers];
    const titleDistractors = [...peers.map(item => item.title), ...localSectionTitles, lesson.group.name];
    const introDistractors = [...peers.map(item => brief(item.intro)), ...localSectionSummaries, lesson.quiz.why];
    const sectionTitles = [...localSectionTitles, ...peers.map(item => item.title), ...otherQuizAnswers];
    const choice = (prompt, correct, distractors, why) => {
      const options = [correct, ...mix([...new Set(distractors.filter(item => item && item !== correct))]).slice(0, 2)];
      const shuffled = mix(options);
      return { ...lesson, quiz: { q: prompt, options: shuffled, answer: shuffled.indexOf(correct), why } };
    };
    const [sectionTitle, sectionText] = lesson.sections[Math.floor(Math.random() * lesson.sections.length)];
    const sectionSummary = brief(sectionText);
    return [
      choice(`Какое объяснение лучше всего раскрывает тему «${lesson.title}»?`, lesson.quiz.why, explanationDistractors, lesson.quiz.why),
      choice(`К какому уроку относится объяснение: «${lesson.quiz.why}»?`, lesson.title, titleDistractors, `Это тема «${lesson.title}».`),
      choice(`Какое утверждение соответствует введению к теме «${lesson.title}»?`, brief(lesson.intro), introDistractors, lesson.intro),
      choice(`Как называется раздел, в котором говорится: «${sectionSummary}»?`, sectionTitle, sectionTitles, `Этот тезис раскрывается в разделе «${sectionTitle}».`)
    ];
  }

  function fiveQuestions(lessons) {
    if (!lessons.length) return [];
    const questions = mix(lessons).map(lesson => ({ ...lesson, quiz: lesson.quiz }));
    if (questions.length >= 5) return questions.slice(0, 5);
    const authored = mix(lessons.flatMap(lesson =>
      (lesson.extraQuestions || []).map(question => ({ ...lesson, quiz: question }))));
    for (const question of authored) {
      if (questions.length >= 5) break;
      questions.push(question);
    }
    if (questions.length >= 5) return mix(questions);
    const sources = mix(lessons);
    let variantIndex = 0;
    while (questions.length < 5) {
      const lesson = sources[variantIndex % sources.length];
      const variants = variantQuestions(lesson);
      questions.push(variants[Math.floor(variantIndex / sources.length) % variants.length]);
      variantIndex += 1;
    }
    return mix(questions);
  }

  function moduleTestQuestions(moduleId, lessons) {
    if (moduleId === 'mistakes') return { questions: fiveQuestions(lessons), coverageModuleId: null };
    if (!state.moduleCoverage || typeof state.moduleCoverage !== 'object') state.moduleCoverage = {};
    let covered = Array.isArray(state.moduleCoverage[moduleId]) ? state.moduleCoverage[moduleId] : [];
    let unseen = lessons.filter(lesson => !covered.includes(lesson.id));
    if (!unseen.length) {
      state.moduleCoverage[moduleId] = [];
      covered = [];
      unseen = lessons;
      save();
    }
    return { questions: fiveQuestions(mix(unseen).slice(0, 5)), coverageModuleId: moduleId };
  }

  function recordModuleCoverage(session, lessonId) {
    if (!session?.coverageModuleId) return;
    if (!state.moduleCoverage || typeof state.moduleCoverage !== 'object') state.moduleCoverage = {};
    const coverage = Array.isArray(state.moduleCoverage[session.coverageModuleId])
      ? state.moduleCoverage[session.coverageModuleId]
      : [];
    if (!coverage.includes(lessonId)) coverage.push(lessonId);
    state.moduleCoverage[session.coverageModuleId] = coverage;
  }

  function beginModuleTest(moduleId) {
    const group = COURSE.find(item => item.id === moduleId);
    const lessons = moduleId === 'mistakes'
      ? allLessons.filter(lesson => state.mistakes.includes(lesson.id))
      : (group ? group.lessons.map(lesson => allLessons.find(item => item.id === lesson.id)) : []);
    if (!lessons.length) {
      showToast(moduleId === 'mistakes' ? 'Ошибок для повтора пока нет' : 'В этом модуле нет вопросов');
      return;
    }
    const selection = moduleTestQuestions(moduleId, lessons);
    testSession = { moduleId, ...selection, index: 0, correct: 0, locked: false };
    const destination = `#/test/${moduleId}`;
    if (location.hash === destination) renderTest(moduleId);
    else location.hash = destination;
  }

  function renderTest(moduleId) {
    if (!testSession || testSession.moduleId !== moduleId) {
      const group = COURSE.find(item => item.id === moduleId);
      const lessons = moduleId === 'mistakes'
        ? allLessons.filter(lesson => state.mistakes.includes(lesson.id))
        : group ? group.lessons.map(lesson => allLessons.find(item => item.id === lesson.id)) : [];
      if (!lessons.length) { location.hash = '#/test-setup'; return; }
      const selection = moduleTestQuestions(moduleId, lessons);
      testSession = { moduleId, ...selection, index: 0, correct: 0, locked: false };
    }
    const session = testSession;
    const title = moduleId === 'mistakes' ? 'Повторение ошибок' : COURSE.find(group => group.id === moduleId)?.name || 'Тест';
    if (session.index >= session.questions.length) {
      app.innerHTML = `${header('РЕЗУЛЬТАТ ТЕСТА', 'Готово!', title)}
        <section class="stats-hero"><span class="eyebrow">ВАШ РЕЗУЛЬТАТ</span><div class="stat-number">${session.correct}<small> / ${session.questions.length}</small></div><p>Ошибки сохранены в очереди повторения.</p></section>
        <button class="button button-lime full" id="retryTest">Пройти ещё раз</button><a class="button button-quiet full block-button" href="#/review">К карточкам</a>`;
      return;
    }
    const lesson = session.questions[session.index];
    app.innerHTML = `${header('ТЕСТ · ' + (session.index + 1) + ' ИЗ ' + session.questions.length, title, 'Выберите один вариант ответа.')}
      <div class="progress-track test-progress"><i style="width:${Math.round(session.index / session.questions.length * 100)}%"></i></div>
      <section class="quiz-card"><span class="eyebrow">${esc(lesson.group.name.toUpperCase())}</span><h2>${lesson.quiz.q}</h2><div class="quiz-options">${lesson.quiz.options.map((option, i) => `<button class="quiz-option" data-test-answer="${i}" data-test-lesson="${lesson.id}">${esc(option)}</button>`).join('')}</div><p class="quiz-feedback" id="testFeedback"></p><button class="button button-lime full hidden" id="nextTestQuestion">Дальше <span>→</span></button></section>`;
  }

  function renderCalculator(mode = 'ohm') {
    const configs = {
      ohm: { title: 'Закон Ома', eyebrow: 'U = I × R', fields: [['calcA', 'Напряжение, В', 5], ['calcB', 'Сопротивление, Ом', 220]] },
      power: { title: 'Мощность и энергия', eyebrow: 'P = U × I', fields: [['calcA', 'Напряжение, В', 5], ['calcB', 'Ток, А', 0.4], ['calcC', 'Время, ч', 0.5]] },
      divider: { title: 'Делитель напряжения', eyebrow: 'Vout = Vin × R₂ / (R₁ + R₂)', fields: [['calcA', 'Входное напряжение, В', 5], ['calcB', 'R₁, Ом', 10000], ['calcC', 'R₂, Ом', 10000]] }
    };
    const config = configs[mode] || configs.ohm;
    app.innerHTML = `${header('ИНСТРУМЕНТЫ', 'Калькуляторы электроники', 'Учебные оценки для идеализированных схем. Проверяйте реальные параметры по документации компонентов.')}
      <div class="calc-tabs">${Object.entries(configs).map(([id, item]) => `<a class="calc-tab ${id === mode ? 'active' : ''}" href="#/calculator/${id}">${item.title}</a>`).join('')}</div>
      <section class="calc-card"><span class="eyebrow">${config.eyebrow}</span><h2>${config.title}</h2>
        <div class="calc-fields">${config.fields.map(([id, label, value]) => `<label>${label}<input type="number" step="any" min="0" data-calc-input="${id}" id="${id}" value="${value}"></label>`).join('')}</div>
        <div class="calc-result" id="calcResult"></div>
      </section>
      <p class="muted-copy">Модель не учитывает допуски, нагрев, потери и нелинейность реальных компонентов. Результат не является схемой подключения.</p>`;
    updateCalculator(mode);
  }

  function updateCalculator(mode) {
    const output = document.getElementById('calcResult');
    if (!output) return;
    const val = id => Number(document.getElementById(id)?.value);
    const a = val('calcA'), b = val('calcB'), c = val('calcC');
    if (mode === 'power') {
      const watts = a * b;
      output.innerHTML = `<span>Расчётная мощность</span><b>${Number.isFinite(watts) ? watts.toFixed(3) : '—'} Вт</b><small>Энергия за указанное время: ${Number.isFinite(watts * c) ? (watts * c).toFixed(3) : '—'} Вт·ч</small>`;
    } else if (mode === 'divider') {
      const volts = a * c / (b + c);
      output.innerHTML = `<span>Идеальное выходное напряжение</span><b>${Number.isFinite(volts) ? volts.toFixed(3) : '—'} В</b><small>Подключённая нагрузка изменит результат.</small>`;
    } else {
      const current = b > 0 ? a / b : NaN;
      const power = b > 0 ? a * a / b : NaN;
      output.innerHTML = `<span>Расчётный ток</span><b>${Number.isFinite(current) ? (current * 1000).toFixed(2) : '—'} мА</b><small>Мощность на сопротивлении: ${Number.isFinite(power) ? power.toFixed(3) : '—'} Вт</small>`;
    }
  }

  function renderCircuit() {
    app.innerHTML = `${header('ВИРТУАЛЬНАЯ ЛАБОРАТОРИЯ', 'Источник · резистор · LED', 'Изменяйте параметры идеализированной низковольтной цепи и наблюдайте расчёт. Симуляция не управляет реальным оборудованием.')}
      <div class="circuit-board"><div class="circuit-part"><span>＋</span><b>Источник</b><small><output id="sourceRead">5.0 В</output></small></div><i class="circuit-wire">→</i><div class="circuit-part resistor-part"><span>▱</span><b>Резистор</b><small><output id="resistorRead">220 Ом</output></small></div><i class="circuit-wire">→</i><div class="circuit-part led-part" id="simLed"><span>●</span><b>Светодиод</b><small><output id="currentRead">13.6 мА</output></small></div></div>
      <section class="calc-card"><span class="eyebrow">ПАРАМЕТРЫ МОДЕЛИ</span><div class="calc-fields">
        <label>Источник, В<input type="range" min="0" max="12" step=".1" value="5" data-circuit="voltage"><output id="voltageValue">5.0 В</output></label>
        <label>Резистор, Ом<input type="range" min="100" max="2200" step="10" value="220" data-circuit="resistance"><output id="resistanceValue">220 Ом</output></label>
        <label>Порог LED, В<input type="range" min="1.8" max="3.3" step=".1" value="2" data-circuit="forward"><output id="forwardValue">2.0 В</output></label>
      </div><div class="calc-result" id="circuitResult"></div></section>
      <section class="notice"><span class="notice-icon">i</span><p>Это упрощённая модель закона Ома, без реальной схемы, допусков и ограничений компонентов. Не используйте её как руководство по подключению аппаратуры.</p></section>`;
    updateCircuit();
  }

  function updateCircuit() {
    const read = key => Number(document.querySelector(`[data-circuit="${key}"]`)?.value || 0);
    const voltage = read('voltage'), resistance = read('resistance'), forward = read('forward');
    const current = voltage > forward ? (voltage - forward) / resistance * 1000 : 0;
    document.getElementById('voltageValue').textContent = `${voltage.toFixed(1)} В`;
    document.getElementById('resistanceValue').textContent = `${resistance} Ом`;
    document.getElementById('forwardValue').textContent = `${forward.toFixed(1)} В`;
    document.getElementById('sourceRead').textContent = `${voltage.toFixed(1)} В`;
    document.getElementById('resistorRead').textContent = `${resistance} Ом`;
    document.getElementById('currentRead').textContent = `${current.toFixed(1)} мА`;
    document.getElementById('simLed').classList.toggle('lit', current > 0);
    document.getElementById('circuitResult').innerHTML = `<span>Расчётный ток модели</span><b>${current.toFixed(2)} мА</b><small>${current > 0 ? 'В этой идеализированной модели напряжение выше порога LED.' : 'В этой модели LED не включается: источник не превышает заданный порог.'}</small>`;
  }

  function renderMicro(lab = 'blink') {
    const labs = {
      blink: { title: 'GPIO: цифровой выход', task: 'Нажмите кнопку и посмотрите, как меняется состояние цифрового выхода.', code: 'pinMode(LED_PIN, OUTPUT);\\ndigitalWrite(LED_PIN, HIGH);' },
      adc: { title: 'АЦП: чтение датчика', task: 'Переместите ползунок аналогового датчика и наблюдайте цифровой отсчёт.', code: 'int value = analogRead(INPUT_PIN);\\n// значение зависит от АЦП платы' },
      pwm: { title: 'ШИМ: управление яркостью', task: 'Измените коэффициент заполнения и сравните условную яркость LED.', code: 'analogWrite(LED_PIN, level);\\n// учебная модель сигнала ШИМ' }
    };
    const item = labs[lab] || labs.blink;
    const control = lab === 'blink'
      ? `<button class="button button-lime" id="toggleVirtualLed">Переключить выход</button><div class="virtual-led" id="virtualLed"></div><p id="gpioStatus" class="muted-copy">GPIO: LOW</p>`
      : lab === 'adc'
        ? `<label class="range-lab">Условный аналоговый вход<input type="range" min="0" max="100" value="35" data-mcu-range="adc"><output id="adcOutput">Отсчёт: 358 / 1023</output></label><div class="meter"><i id="adcMeter" style="width:35%"></i></div>`
        : `<label class="range-lab">Коэффициент заполнения<input type="range" min="0" max="100" value="50" data-mcu-range="pwm"><output id="pwmOutput">50%</output></label><div class="virtual-led pwm-led" id="pwmLed" style="opacity:.5"></div>`;
    app.innerHTML = `${header('МИКРОКОНТРОЛЛЕРЫ', 'Мини-лабораторная', 'Интерактивная концептуальная модель. Код ниже — учебный пример, он не прошивается на устройство.')}
      <div class="lab-tabs">${Object.entries(labs).map(([id, data]) => `<a class="lab-tab ${id === lab ? 'active' : ''}" href="#/micro/${id}">${data.title.split(':')[0]}</a>`).join('')}</div>
      <section class="calc-card micro-lab"><span class="eyebrow">ЗАДАНИЕ</span><h2>${item.title}</h2><p class="muted-copy">${item.task}</p><div class="micro-stage">${control}</div><pre class="code-sample"><code>${esc(item.code.replaceAll('\\n', '\n'))}</code></pre></section>
      <div class="notice"><span class="notice-icon">i</span><p>На реальной плате уровни напряжения и допустимый ток GPIO различаются. Сверяйтесь с документацией и не подключайте нагрузку напрямую без проверки ограничений.</p></div>`;
  }

  const BLOCKS = {
    camera: ['Камера', 'Формирует видеосигнал для системы отображения.'],
    video: ['Видеоканал', 'Передаёт изображение на приёмную систему в рамках разрешённых правил.'],
    goggles: ['Экран / очки', 'Показывают пилоту изображение с бортовой камеры.'],
    receiver: ['Приёмник управления', 'Принимает команды от аппаратуры; важны совместимость, привязка и проверка failsafe.'],
    controller: ['Контроллер полёта (FC)', 'Обрабатывает данные датчиков и управляющие команды.'],
    esc: ['Регулятор скорости (ESC)', 'Управляет моторами по сигналам контроллера; интерфейсы зависят от конкретных устройств.'],
    motors: ['Моторы и пропеллеры', 'Создают тягу. Пропеллеры снимают перед настройкой и проверкой на столе.'],
    battery: ['Питание', 'Источник энергии должен соответствовать требованиям оборудования; LiPo требует безопасного обращения.']
  };

  function renderDiagram(selected = 'controller') {
    const compat = [
      ['supply', 'Сверил допустимый диапазон питания каждого компонента по документации'],
      ['signals', 'Проверил типы сигналов, протоколы и логические уровни'],
      ['mechanical', 'Проверил размеры, крепления и охлаждение'],
      ['manuals', 'Нашёл документацию производителей и точные схемы компонентов']
    ];
    const done = compat.filter(([id]) => state.compat[id]).length;
    const info = BLOCKS[selected] || BLOCKS.controller;
    app.innerHTML = `${header('НАГЛЯДНАЯ СХЕМА', 'Из чего состоит FPV-система', 'Нажмите на блок, чтобы узнать его роль. Это функциональная схема, а не схема проводки или распиновки.')}
      <div class="system-map">
        <div class="map-row"><button class="map-block ${selected === 'camera' ? 'selected' : ''}" data-block="camera">Камера</button><span class="map-arrow">видео →</span><button class="map-block ${selected === 'video' ? 'selected' : ''}" data-block="video">Видеоканал</button><span class="map-arrow">→</span><button class="map-block ${selected === 'goggles' ? 'selected' : ''}" data-block="goggles">Экран / очки</button></div>
        <div class="map-row"><button class="map-block ${selected === 'receiver' ? 'selected' : ''}" data-block="receiver">Аппаратура → приёмник</button><span class="map-arrow">команды →</span><button class="map-block ${selected === 'controller' ? 'selected' : ''}" data-block="controller">Контроллер FC</button></div>
        <div class="map-row"><button class="map-block ${selected === 'battery' ? 'selected' : ''}" data-block="battery">Питание</button><span class="map-arrow">энергия →</span><button class="map-block ${selected === 'esc' ? 'selected' : ''}" data-block="esc">ESC</button><span class="map-arrow">→</span><button class="map-block ${selected === 'motors' ? 'selected' : ''}" data-block="motors">Моторы</button></div>
      </div>
      <section class="calc-card map-detail"><span class="eyebrow">РОЛЬ КОМПОНЕНТА</span><h2>${esc(info[0])}</h2><p class="muted-copy">${esc(info[1])}</p><small>Совместимость зависит от конкретных моделей и проверяется по их документации.</small></section>
      <div class="section-title"><div><span class="eyebrow">ПЕРЕД ПОКУПКОЙ И СБОРКОЙ</span><h2>Проверка совместимости</h2></div></div>
      <div class="progress-card"><div class="progress-label"><b>Пункты проверены</b><span>${done} / ${compat.length}</span></div><div class="progress-track"><i style="width:${done / compat.length * 100}%"></i></div></div>
      <div class="checklist">${compat.map(([id, label], i) => `<label class="check-item ${state.compat[id] ? 'checked' : ''}"><input type="checkbox" data-compat="${id}" ${state.compat[id] ? 'checked' : ''}><span class="checkmark"></span><span><small>ПРОВЕРКА 0${i + 1}</small>${esc(label)}</span></label>`).join('')}</div>
      <p class="muted-copy">Отмеченные пункты — напоминание, а не автоматическое подтверждение совместимости. Никогда не угадывайте распиновку.</p>`;
  }

  function renderGlossary(query = '') {
    const filtered = GLOSSARY.filter(([term, desc]) => `${term} ${desc}`.toLowerCase().includes(query.toLowerCase()));
    app.innerHTML = `${header('СПРАВОЧНИК', 'Словарь FPV', 'Коротко о терминах, которые встречаются в курсе.')}
      <label class="search-box"><span>⌕</span><input id="glossarySearch" type="search" placeholder="Найти термин…" value="${esc(query)}"></label>
      <div class="glossary-list">${filtered.length ? filtered.map(([term, desc]) => `<article class="glossary-item"><h3>${esc(term)}</h3><p>${esc(desc)}</p></article>`).join('') : '<p class="empty-state">Ничего не найдено. Попробуйте другое слово.</p>'}</div>`;
    const input = document.getElementById('glossarySearch');
    input.addEventListener('input', () => {
      const position = input.selectionStart;
      renderGlossary(input.value);
      const next = document.getElementById('glossarySearch');
      next.focus();
      next.setSelectionRange(position, position);
    });
  }

  function renderProgress() {
    const pct = progressPercent();
    const recent = allLessons.filter(lesson => state.completed.includes(lesson.id));
    app.innerHTML = `${header('ВАШИ РЕЗУЛЬТАТЫ', 'Прогресс обучения', 'Данные сохраняются только в этом браузере на вашем устройстве.')}
      <section class="stats-hero"><span class="eyebrow">ОБЩИЙ РЕЗУЛЬТАТ</span><div class="stat-number">${pct}<small>%</small></div><div class="progress-track"><i style="width:${pct}%"></i></div><p>${completedCount()} из ${allLessons.length} уроков завершено</p></section>
      <div class="stat-grid"><article><span>✦</span><b>${state.xp}</b><small>опыта</small></article><article><span>✓</span><b>${completedCount()}</b><small>уроков</small></article><article><span>⚙</span><b>${Object.values(state.checks).filter(Boolean).length}</b><small>пунктов чек-листа</small></article></div>
      <div class="section-title"><div><span class="eyebrow">ИЗУЧЕНО</span><h2>Пройденные уроки</h2></div></div>
      ${recent.length ? recent.map((lesson, i) => lessonCard(lesson, i)).join('') : '<p class="empty-state">Пока нет завершённых уроков. Начните с основ FPV.</p>'}
      <button class="text-button" id="resetProgress">Сбросить прогресс на этом устройстве</button>`;
    document.getElementById('resetProgress').addEventListener('click', () => {
      if (confirm('Сбросить весь прогресс и чек-лист?')) {
        state = { ...defaults, courseVersion: 3, completed: [], checks: {}, mistakes: [], knownTerms: [], compat: {}, challengeSolved: [], challengeBest: {}, topicTestBest: {}, moduleCoverage: {}, sandboxProjects: state.sandboxProjects || [], activeSandboxId: state.activeSandboxId || '' };
        save();
        renderProgress();
        showToast('Прогресс сброшен');
      }
    });
  }

  function render() {
    const [page, id] = location.hash.replace(/^#\/?/, '').split('/');
    const practicePages = ['practice', 'build', 'review', 'test-setup', 'test', 'challenge-setup', 'challenge', 'calculator', 'circuit', 'micro', 'diagram'];
    const activePage = page === 'lesson' || page === 'topic-test' ? 'course' : practicePages.includes(page) ? 'practice' : (page || 'home');
    backButton.hidden = !page || page === 'home';
    document.querySelectorAll('[data-nav]').forEach(link => link.classList.toggle('active', link.dataset.nav === activePage));
    window.FPVLabSandbox.onRoute(page, state);
    if (page === 'course') renderCourse();
    else if (page === 'lesson') renderLesson(id);
    else if (page === 'topic-test') renderTopicTest(id);
    else if (page === 'sandbox') window.FPVLabSandbox.render({ app, state, save, esc, header, showToast });
    else if (page === 'practice') renderPractice();
    else if (page === 'build') renderBuild();
    else if (page === 'review') renderReview();
    else if (page === 'test-setup') renderTestSetup();
    else if (page === 'test') renderTest(id);
    else if (page === 'challenge-setup') renderChallengeSetup();
    else if (page === 'challenge') renderChallenge(id);
    else if (page === 'calculator') renderCalculator(id);
    else if (page === 'circuit') renderCircuit();
    else if (page === 'micro') renderMicro(id);
    else if (page === 'diagram') renderDiagram(id);
    else if (page === 'glossary') renderGlossary();
    else if (page === 'progress') renderProgress();
    else renderHome();
    window.scrollTo(0, 0);
  }

  app.addEventListener('click', event => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox' &&
        window.FPVLabSandbox.handleClick(event, { app, state, save, esc, header, showToast })) return;
    const button = event.target.closest('[data-answer]');
    if (button) {
      const lesson = allLessons.find(item => item.id === button.dataset.lesson);
      if (!lesson) return;
      const options = [...app.querySelectorAll('.quiz-option')];
      const feedback = document.getElementById('quizFeedback');
      const correct = Number(button.dataset.answer) === lesson.quiz.answer;
      if (correct) {
        options.forEach(option => { option.disabled = true; });
        button.classList.add('correct');
        feedback.textContent = lesson.quiz.why;
        feedback.className = 'quiz-feedback success';
        const isNew = !state.completed.includes(lesson.id);
        if (isNew) {
          state.completed.push(lesson.id);
          state.xp += 10;
        }
        state.mistakes = state.mistakes.filter(id => id !== lesson.id);
        state.answers += 1;
        save();
        const banner = document.createElement('div');
        banner.className = 'complete-banner';
        banner.textContent = isNew ? '✓ Урок завершён — +10 XP' : '✓ Урок уже отмечен как пройденный';
        const oldBanner = app.querySelector('.complete-banner');
        if (oldBanner) oldBanner.remove();
        feedback.after(banner);
        const oldAction = app.querySelector('.next-lesson');
        if (oldAction) oldAction.remove();
        banner.insertAdjacentHTML('afterend', nextLessonAction(lesson));
      } else {
        button.classList.add('incorrect');
        button.disabled = true;
        feedback.textContent = 'Не совсем. Попробуйте выбрать другой вариант.';
        feedback.className = 'quiz-feedback error';
        if (!state.mistakes.includes(lesson.id)) state.mistakes.push(lesson.id);
        save();
      }
      return;
    }

    const reviewAction = event.target.closest('[data-review]');
    if (reviewAction) {
      const action = reviewAction.dataset.review;
      const terms = GLOSSARY;
      const term = activeReviewTerm || terms[Math.max(0, state.reviewIndex) % terms.length][0];
      if (action === 'reveal') reviewRevealed = true;
      if (action === 'known') {
        if (!state.knownTerms.includes(term)) state.knownTerms.push(term);
        state.reviewIndex += 1;
        reviewRevealed = false;
        save();
      }
      if (action === 'again') {
        state.knownTerms = state.knownTerms.filter(item => item !== term);
        state.reviewIndex += 1;
        reviewRevealed = false;
        save();
      }
      if (action === 'reset') {
        state.knownTerms = [];
        state.reviewIndex = 0;
        reviewRevealed = false;
        save();
      }
      renderReview();
      return;
    }

    if (event.target.closest('#startModuleTest')) {
      beginModuleTest(document.getElementById('moduleTestSelect').value);
      return;
    }
    if (event.target.closest('#retryTopicTest')) {
      const lessonId = location.hash.split('/')[2];
      topicTestSession = null;
      renderTopicTest(lessonId);
      return;
    }
    if (event.target.closest('#nextTopicQuestion')) {
      if (topicTestSession) {
        topicTestSession.index += 1;
        topicTestSession.locked = false;
        renderTopicTest(topicTestSession.lessonId);
      }
      return;
    }
    const topicAnswer = event.target.closest('[data-topic-answer]');
    if (topicAnswer && topicTestSession && !topicTestSession.locked) {
      const question = topicTestSession.questions[topicTestSession.index];
      const correct = Number(topicAnswer.dataset.topicAnswer) === question.quiz.answer;
      topicTestSession.locked = true;
      const options = [...app.querySelectorAll('[data-topic-answer]')];
      options.forEach(option => { option.disabled = true; });
      topicAnswer.classList.add(correct ? 'correct' : 'incorrect');
      const feedback = document.getElementById('topicTestFeedback');
      feedback.textContent = `${correct ? 'Верно. ' : 'Не совсем. '}${question.quiz.why}`;
      feedback.className = `quiz-feedback ${correct ? 'success' : 'error'}`;
      if (correct) {
        topicTestSession.correct += 1;
        state.answers += 1;
      } else {
        options[question.quiz.answer].classList.add('correct');
        if (!state.mistakes.includes(topicTestSession.lessonId)) state.mistakes.push(topicTestSession.lessonId);
      }
      save();
      document.getElementById('nextTopicQuestion').classList.remove('hidden');
      return;
    }
    if (event.target.closest('#nextTestQuestion')) {
      if (testSession) {
        testSession.index += 1;
        testSession.locked = false;
        renderTest(testSession.moduleId);
      }
      return;
    }
    if (event.target.closest('#retryTest')) {
      if (testSession) beginModuleTest(testSession.moduleId);
      return;
    }
    const challengeStart = event.target.closest('[data-start-challenge]');
    if (challengeStart) { beginChallenge(challengeStart.dataset.startChallenge); return; }
    if (event.target.closest('#retryChallenge')) {
      if (challengeSession) beginChallenge(challengeSession.typeId);
      return;
    }
    if (event.target.closest('#checkChallenge')) {
      const task = challengeSession?.tasks[challengeSession.index];
      const rawValue = document.getElementById('challengeNumber')?.value.trim() || '';
      const value = Number(rawValue.replace(',', '.'));
      if (!task || !rawValue || !Number.isFinite(value)) {
        showToast('Введите числовой ответ');
        return;
      }
      gradeChallenge(Math.abs(value - task.expected) <= task.tolerance);
      return;
    }
    const challengeAnswer = event.target.closest('[data-challenge-answer]');
    if (challengeAnswer && challengeSession) {
      challengeSession.selected = Number(challengeAnswer.dataset.challengeAnswer);
      const task = challengeSession.tasks[challengeSession.index];
      gradeChallenge(challengeSession.selected === task.answer);
      return;
    }
    if (event.target.closest('#nextChallenge')) {
      if (challengeSession) {
        challengeSession.index += 1;
        challengeSession.locked = false;
        renderChallenge(challengeSession.typeId);
      }
      return;
    }
    const testAnswer = event.target.closest('[data-test-answer]');
    if (testAnswer && testSession && !testSession.locked) {
      const lesson = allLessons.find(item => item.id === testAnswer.dataset.testLesson);
      if (!lesson) return;
      const selected = Number(testAnswer.dataset.testAnswer);
      const correct = selected === lesson.quiz.answer;
      testSession.locked = true;
      recordModuleCoverage(testSession, lesson.id);
      app.querySelectorAll('[data-test-answer]').forEach(option => { option.disabled = true; });
      testAnswer.classList.add(correct ? 'correct' : 'incorrect');
      const feedback = document.getElementById('testFeedback');
      feedback.textContent = `${correct ? 'Верно. ' : 'Пока неверно. '}${lesson.quiz.why}`;
      feedback.className = `quiz-feedback ${correct ? 'success' : 'error'}`;
      if (correct) {
        testSession.correct += 1;
        state.mistakes = state.mistakes.filter(id => id !== lesson.id);
      } else if (!state.mistakes.includes(lesson.id)) {
        state.mistakes.push(lesson.id);
      }
      save();
      document.getElementById('nextTestQuestion').classList.remove('hidden');
      return;
    }
    const block = event.target.closest('[data-block]');
    if (block) { renderDiagram(block.dataset.block); return; }
    if (event.target.closest('#toggleVirtualLed')) {
      const led = document.getElementById('virtualLed');
      const on = !led.classList.contains('on');
      led.classList.toggle('on', on);
      document.getElementById('gpioStatus').textContent = `GPIO: ${on ? 'HIGH' : 'LOW'}`;
    }
  });

  app.addEventListener('change', event => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox' &&
        window.FPVLabSandbox.handleChange(event, { app, state, save, esc, header, showToast })) return;
    const checkbox = event.target.closest('[data-check]');
    if (checkbox) {
      state.checks[checkbox.dataset.check] = checkbox.checked;
      save();
      renderBuild();
      return;
    }
    const compat = event.target.closest('[data-compat]');
    if (compat) {
      state.compat[compat.dataset.compat] = compat.checked;
      save();
      renderDiagram();
    }
  });

  app.addEventListener('input', event => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox' &&
        window.FPVLabSandbox.handleInput(event, { app, state, save, esc, header, showToast })) return;
    const calculatorInput = event.target.closest('[data-calc-input]');
    if (calculatorInput) {
      const mode = location.hash.split('/')[2] || 'ohm';
      updateCalculator(mode);
    }
    if (event.target.closest('[data-circuit]')) updateCircuit();
    const labInput = event.target.closest('[data-mcu-range]');
    if (labInput?.dataset.mcuRange === 'adc') {
      const value = Number(labInput.value);
      document.getElementById('adcOutput').textContent = `Отсчёт: ${Math.round(value * 1023 / 100)} / 1023`;
      document.getElementById('adcMeter').style.width = `${value}%`;
    }
    if (labInput?.dataset.mcuRange === 'pwm') {
      const value = Number(labInput.value);
      document.getElementById('pwmOutput').textContent = `${value}%`;
      document.getElementById('pwmLed').style.opacity = String(value / 100);
    }
  });

  app.addEventListener('dragstart', event => window.FPVLabSandbox.handleDragStart(event));
  app.addEventListener('dragover', event => window.FPVLabSandbox.handleDragOver(event));
  app.addEventListener('pointerdown', event => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox') {
      window.FPVLabSandbox.handlePointerDown(event, { app, state, save, esc, header, showToast });
    }
  });
  app.addEventListener('pointermove', event => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox') {
      window.FPVLabSandbox.handlePointerMove(event, { app, state, save, esc, header, showToast });
    }
  });
  app.addEventListener('pointerup', event => {
    window.FPVLabSandbox.handlePointerEnd(event, { app, state, save, esc, header, showToast });
  });
  app.addEventListener('pointercancel', event => {
    window.FPVLabSandbox.handlePointerEnd(event, { app, state, save, esc, header, showToast });
  });
  app.addEventListener('drop', event => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox') {
      window.FPVLabSandbox.handleDrop(event, { app, state, save, esc, header, showToast });
    }
  });

  function fallbackRoute(hash) {
    const page = hash.replace(/^#\/?/, '').split('/')[0];
    if (page === 'topic-test') return `#/lesson/${hash.replace(/^#\/?/, '').split('/')[1]}`;
    if (page === 'lesson' || page === 'course') return page === 'lesson' ? '#/course' : '#/home';
    if (page === 'test') return '#/test-setup';
    if (page === 'test-setup' || page === 'review' || page === 'build' || page === 'calculator' || page === 'circuit' || page === 'micro' || page === 'diagram') return '#/practice';
    if (page === 'challenge') return '#/challenge-setup';
    if (page === 'challenge-setup' || page === 'sandbox') return '#/practice';
    return '#/home';
  }

  backButton.addEventListener('click', () => {
    let destination;
    if (routeHistory.length > 1) {
      routeHistory.pop();
      destination = routeHistory[routeHistory.length - 1];
    } else {
      destination = fallbackRoute(location.hash);
      routeHistory.push(destination);
    }
    if (destination === location.hash) return;
    ignoreNextRouteChange = true;
    location.hash = destination;
  });

  window.addEventListener('hashchange', () => {
    const next = location.hash || '#/home';
    if (ignoreNextRouteChange) {
      ignoreNextRouteChange = false;
    } else if (routeHistory.length > 1 && routeHistory[routeHistory.length - 2] === next) {
      routeHistory.pop();
    } else if (routeHistory[routeHistory.length - 1] !== next) {
      routeHistory.push(next);
    }
    render();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      window.FPVLabSandbox.pauseActiveFlights(state, save);
    } else if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox') {
      window.FPVLabSandbox.render({ app, state, save, esc, header, showToast });
    }
  });
  window.addEventListener('pagehide', () => {
    window.FPVLabSandbox.pauseActiveFlights(state, save);
  });
  window.addEventListener('resize', () => {
    if (location.hash.replace(/^#\/?/, '').split('/')[0] === 'sandbox') {
      window.FPVLabSandbox.redrawWires(state, app);
    }
  });
  save();
  if (!location.hash) history.replaceState(null, '', '#/home');
  render();
})();
