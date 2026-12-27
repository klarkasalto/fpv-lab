/* Interactive, local-only FPV electronics sandbox. Simulated parameters are illustrative. */
window.FPVLabSandbox = (() => {
  'use strict';
  let componentSequence = 0;
  let flightTimer = null;
  let movePointer = null;

  const PARTS = [
    { type: 'battery', name: 'Аккумулятор', icon: '▰', group: 'Питание', desc: 'Источник питания виртуальной схемы.', pins: [['plus', '+V', 'power', 'out'], ['gnd', 'GND', 'ground', 'common']] },
    { type: 'regulator', name: 'Стабилизатор', icon: 'ϟ', group: 'Питание', desc: 'Учебный блок преобразования питания.', pins: [['in', 'IN', 'power', 'in', 7, 24], ['gnd', 'GND', 'ground', 'common'], ['out', 'OUT', 'power', 'out']] },
    { type: 'resistor', name: 'Резистор', icon: '▱', group: 'Электроника', desc: 'Пассивный элемент с двумя выводами.', pins: [['a', 'A', 'passive', 'passive'], ['b', 'B', 'passive', 'passive']] },
    { type: 'capacitor', name: 'Конденсатор', icon: 'Ⅱ', group: 'Электроника', desc: 'Учебный элемент для изучения ёмкости и фильтрации.', pins: [['plus', '+', 'passive', 'passive'], ['minus', '−', 'passive', 'passive']] },
    { type: 'inductor', name: 'Катушка', icon: '∿', group: 'Электроника', desc: 'Пассивный элемент, накапливающий энергию в магнитном поле.', pins: [['a', 'A', 'passive', 'passive'], ['b', 'B', 'passive', 'passive']] },
    { type: 'led', name: 'Светодиод', icon: '●', group: 'Электроника', desc: 'Полярный полупроводниковый компонент.', pins: [['anode', 'A', 'passive', 'passive'], ['cathode', 'K', 'passive', 'passive']] },
    { type: 'diode', name: 'Диод', icon: '▷', group: 'Электроника', desc: 'Полярный полупроводниковый компонент.', pins: [['anode', 'A', 'passive', 'passive'], ['cathode', 'K', 'passive', 'passive']] },
    { type: 'switch', name: 'Выключатель', icon: '⊙', group: 'Электроника', desc: 'Условный размыкаемый контакт.', pins: [['a', 'A', 'passive', 'passive'], ['b', 'B', 'passive', 'passive']] },
    { type: 'bjt', name: 'Биполярный транзистор', icon: '⊳', group: 'Электроника', desc: 'Учебная модель BJT; усиление тока не симулируется.', pins: [['base', 'B', 'control', 'in', 0, 5], ['collector', 'C', 'passive', 'passive'], ['emitter', 'E', 'passive', 'passive']] },
    { type: 'mosfet', name: 'MOSFET', icon: '⊢', group: 'Электроника', desc: 'Учебная модель полевого транзистора; переключение канала не симулируется.', pins: [['gate', 'G', 'control', 'in', 0, 5], ['drain', 'D', 'passive', 'passive'], ['source', 'S', 'passive', 'passive']] },
    { type: 'mcu', name: 'Микроконтроллер', icon: '▦', group: 'Контроллеры', desc: 'Виртуальная плата для цифровых сигналов и учебного кода.', pins: [['vcc', 'VCC', 'power', 'in', 3.3, 5.5], ['gnd', 'GND', 'ground', 'common'], ['gpio', 'GPIO', 'control', 'bi'], ['bus', 'BUS', 'control', 'bi']] },
    { type: 'fc', name: 'Полётный контроллер', icon: '⌖', group: 'FPV-система', desc: 'Учебный FC с отдельными входами питания, приёмника и выходом ESC.', pins: [['pwr', 'PWR', 'power', 'in', 5, 24], ['gnd', 'GND', 'ground', 'common'], ['ctrl', 'CTRL', 'control', 'out'], ['rc', 'RC IN', 'control', 'in', 2, 5], ['bus', 'BUS', 'control', 'bi'], ['5v', '5V OUT', 'power', 'out']] },
    { type: 'esc', name: 'Регулятор ESC 4-в-1', icon: '⌁', group: 'FPV-система', desc: 'Условный четырёхканальный ESC с отдельными фазами для четырёх моторов.', pins: [['pwr', 'PWR', 'power', 'in', 5, 24], ['gnd', 'GND', 'ground', 'common'], ['ctrl', 'CTRL', 'control', 'in', 2, 5], ...[1, 2, 3, 4].flatMap(n => [['u', `M${n}U`, 'phase', 'out'], ['v', `M${n}V`, 'phase', 'out'], ['w', `M${n}W`, 'phase', 'out']].map(([pin, label, kind, dir]) => [`m${n}${pin}`, label, kind, dir]))] },
    { type: 'motor', name: 'Бесколлекторный мотор', icon: '◉', group: 'FPV-система', desc: 'Виртуальная нагрузка для изучения связки ESC—мотор.', pins: [['u', 'U', 'phase', 'in'], ['v', 'V', 'phase', 'in'], ['w', 'W', 'phase', 'in'], ['shaft', 'ВАЛ', 'mount', 'out']] },
    { type: 'propeller', name: 'Пропеллер', icon: '✣', group: 'FPV-система', desc: 'Механическая часть; вращение в этой песочнице не моделируется.', pins: [['hub', 'СТУПИЦА', 'mount', 'in']] },
    { type: 'receiver', name: 'Приёмник', icon: '⌁', group: 'FPV-система', desc: 'Учебный блок приёма команд, без передачи в реальное радиооборудование.', pins: [['pwr', 'PWR', 'power', 'in', 3.3, 5.5], ['gnd', 'GND', 'ground', 'common'], ['data', 'DATA OUT', 'control', 'out']] },
    { type: 'camera', name: 'Камера', icon: '◉', group: 'FPV-система', desc: 'Виртуальный источник изображения.', pins: [['pwr', 'PWR', 'power', 'in', 3.3, 12], ['gnd', 'GND', 'ground', 'common'], ['video', 'VIDEO OUT', 'video', 'out']] },
    { type: 'vtx', name: 'Видеопередатчик', icon: '▤', group: 'FPV-система', desc: 'Условный блок видеотракта; радиоэфир не моделируется.', pins: [['pwr', 'PWR', 'power', 'in', 5, 24], ['gnd', 'GND', 'ground', 'common'], ['video', 'VIDEO IN', 'video', 'in']] },
    { type: 'imu', name: 'IMU', icon: '⌗', group: 'Датчики', desc: 'Виртуальный блок датчиков; реальные показания не считываются.', pins: [['pwr', 'PWR', 'power', 'in', 3.3, 5], ['gnd', 'GND', 'ground', 'common'], ['bus', 'BUS', 'control', 'bi']] }
  ];

  const FC_DEFAULTS = { p: 48, i: 36, d: 28, rates: 45, filter: 52, mixer: 'quad-x', escMode: 'generic', failsafe: 'stop' };
  const componentDef = type => PARTS.find(part => part.type === type);
  const componentDefaults = type => ({
    battery: { voltage: 12, currentLimitA: 20 },
    regulator: { outputVoltage: 5 },
    resistor: { resistance: 220 },
    capacitor: { capacitance: 100 },
    inductor: { inductance: 10 },
    led: { forwardVoltage: 2 },
    diode: { forwardVoltage: 0.7 },
    bjt: { beta: 100 },
    mosfet: { onResistance: 0.05 },
    fc: { currentDrawA: 0.2 },
    esc: { currentLimitA: 25 },
    motor: { currentDrawA: 3 },
    receiver: { currentDrawA: 0.1 },
    switch: { closed: true }
  }[type] || {});

  function makeProject(name = 'Новый проект') {
    return {
      id: `project-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name, components: [], wires: [], pendingPin: null,
      fc: { ...FC_DEFAULTS },
      boardVersion: 2,
      flight: { active: false, startedAt: 0, elapsed: 0 }
    };
  }

  function ensureProject(state, save) {
    if (!Array.isArray(state.sandboxProjects)) state.sandboxProjects = [];
    if (!state.sandboxProjects.length) state.sandboxProjects.push(makeProject('Моя первая сборка'));
    let active = state.sandboxProjects.find(project => project.id === state.activeSandboxId);
    if (!active) {
      active = state.sandboxProjects[0];
      state.activeSandboxId = active.id;
    }
    if (!Array.isArray(active.components)) active.components = [];
    if (!Array.isArray(active.wires)) active.wires = [];
    if (active.boardVersion !== 2) {
      active.components.forEach(component => { component.y = Number(component.y || 0) * 4.85; });
      for (const wire of active.wires) {
        for (const endpoint of [wire.a, wire.b]) {
          const component = active.components.find(item => item.id === endpoint.componentId);
          if (component?.type === 'esc' && ['u', 'v', 'w'].includes(endpoint.pinId)) endpoint.pinId = `m1${endpoint.pinId}`;
        }
      }
      active.boardVersion = 2;
    }
    active.components.forEach(component => { component.params = { ...componentDefaults(component.type), ...(component.params || {}) }; });
    active.fc = { ...FC_DEFAULTS, ...(active.fc || {}) };
    if (!active.flight) active.flight = { active: false, startedAt: 0, elapsed: 0 };
    save();
    return active;
  }

  function addComponent(project, type, x, y) {
    const part = componentDef(type);
    if (!part) return false;
    const n = project.components.length;
    project.components.push({
      id: `part-${Date.now()}-${++componentSequence}`,
      type,
      x: Number.isFinite(x) ? Math.max(1, Math.min(68, x)) : [2, 35, 68][n % 3],
      y: Number.isFinite(y) ? Math.max(2, y) : 14 + Math.floor(n / 3) * 260,
      params: componentDefaults(type)
    });
    return true;
  }

  function pinFor(project, ref) {
    const component = project.components.find(item => item.id === ref.componentId);
    const part = component && componentDef(component.type);
    const pin = part?.pins.find(item => item[0] === ref.pinId);
    return pin ? { component, part, pin } : null;
  }

  function connectionValid(project, wire) {
    const a = pinFor(project, wire.a);
    const b = pinFor(project, wire.b);
    if (!a || !b || a.component.id === b.component.id) return false;
    const [kindA, dirA] = [a.pin[2], a.pin[3] || 'bi'];
    const [kindB, dirB] = [b.pin[2], b.pin[3] || 'bi'];
    const passivePair = kindA === 'passive' || kindB === 'passive';
    const passiveCompatible = passivePair && ['passive', 'power', 'ground'].includes(kindA) && ['passive', 'power', 'ground'].includes(kindB);
    if (kindA !== kindB && !passiveCompatible) return false;
    if (!passivePair) {
      const directionCompatible = (dirA === 'common' && dirB === 'common') ||
        (dirA === 'bi' && dirB !== 'common') ||
        (dirB === 'bi' && dirA !== 'common') ||
        (dirA === 'out' && dirB === 'in') ||
        (dirA === 'in' && dirB === 'out');
      if (!directionCompatible) return false;
    }
    const output = dirA === 'out' ? a : dirB === 'out' ? b : null;
    const input = dirA === 'in' ? a : dirB === 'in' ? b : null;
    if (output && input) {
      const voltage = output.component.type === 'battery' && output.pin[0] === 'plus'
        ? Number(output.component.params?.voltage)
        : output.component.type === 'fc' && output.pin[0] === '5v'
          ? 5
          : output.component.type === 'fc' && output.pin[0] === 'ctrl'
            ? 3.3
            : output.component.type === 'receiver' && output.pin[0] === 'data'
              ? 3.3
          : output.component.type === 'regulator' && output.pin[0] === 'out'
            ? Number(output.component.params?.outputVoltage)
            : null;
      if (Number.isFinite(voltage)) {
        const min = input.pin[4], max = input.pin[5];
        if ((Number.isFinite(min) && voltage < min) || (Number.isFinite(max) && voltage > max)) return false;
      }
    }
    return true;
  }

  function hasPinLink(project, componentIdA, pinA, componentIdB, pinB) {
    return project.wires.some(wire => {
      const a = pinFor(project, wire.a), b = pinFor(project, wire.b);
      if (!a || !b || !connectionValid(project, wire)) return false;
      return (a.component.id === componentIdA && a.pin[0] === pinA && b.component.id === componentIdB && b.pin[0] === pinB) ||
        (b.component.id === componentIdA && b.pin[0] === pinA && a.component.id === componentIdB && a.pin[0] === pinB);
    });
  }

  function readiness(project) {
    const components = type => project.components.filter(item => item.type === type);
    const battery = components('battery')[0], fc = components('fc')[0], receiver = components('receiver')[0], esc = components('esc')[0];
    const motors = components('motor').slice(0, 4);
    const props = components('propeller');
    const motorCurrentA = motors.reduce((sum, motor) => sum + Math.max(0, Number(motor.params?.currentDrawA) || 0), 0);
    const auxiliaryCurrentA = [fc, receiver].reduce((sum, item) => sum + Math.max(0, Number(item?.params?.currentDrawA) || 0), 0);
    const totalCurrentA = motorCurrentA + auxiliaryCurrentA;
    const phaseConnectionsComplete = Boolean(esc && motors.length === 4 && motors.every((motor, index) =>
      ['u', 'v', 'w'].every(pin => hasPinLink(project, esc.id, `m${index + 1}${pin}`, motor.id, pin))));
    const mountedProps = new Set();
    let everyMotorMountedOnce = motors.length === 4;
    for (const motor of motors) {
      const matchingWires = project.wires.filter(item => {
        const a = pinFor(project, item.a), b = pinFor(project, item.b);
        return a && b && connectionValid(project, item) &&
          ((a.component.id === motor.id && a.pin[0] === 'shaft' && b.component.type === 'propeller' && b.pin[0] === 'hub') ||
          (b.component.id === motor.id && b.pin[0] === 'shaft' && a.component.type === 'propeller' && a.pin[0] === 'hub'));
      });
      if (matchingWires.length !== 1) {
        everyMotorMountedOnce = false;
      } else {
        const a = pinFor(project, matchingWires[0].a), b = pinFor(project, matchingWires[0].b);
        const propellerId = a.component.type === 'propeller' ? a.component.id : b.component.id;
        if (mountedProps.has(propellerId)) everyMotorMountedOnce = false;
        mountedProps.add(propellerId);
      }
    }
    return [
      { label: 'Есть аккумулятор, FC, приёмник и 4-в-1 ESC', ok: Boolean(battery && fc && receiver && esc) },
      { label: 'Есть четыре мотора и четыре пропеллера', ok: motors.length === 4 && props.length >= 4 },
      { label: 'Аккумулятор подключён к PWR/GND FC и ESC с допустимым напряжением', ok: Boolean(battery && fc && esc) &&
        hasPinLink(project, battery.id, 'plus', fc.id, 'pwr') &&
        hasPinLink(project, battery.id, 'gnd', fc.id, 'gnd') &&
        hasPinLink(project, battery.id, 'plus', esc.id, 'pwr') &&
        hasPinLink(project, battery.id, 'gnd', esc.id, 'gnd') },
      { label: 'FC питает приёмник совместимым уровнем 5 В', ok:
        Boolean(fc && receiver) && hasPinLink(project, fc.id, '5v', receiver.id, 'pwr') &&
        hasPinLink(project, fc.id, 'gnd', receiver.id, 'gnd') },
      { label: 'Приёмник DATA подключён к входу RC контроллера', ok:
        Boolean(fc && receiver) && hasPinLink(project, receiver.id, 'data', fc.id, 'rc') },
      { label: 'Выход CTRL FC подключён ко входу CTRL ESC', ok:
        Boolean(fc && esc) && hasPinLink(project, fc.id, 'ctrl', esc.id, 'ctrl') },
      { label: 'Все три фазы четырёх моторов подключены к ESC', ok: phaseConnectionsComplete },
      { label: 'На каждый мотор установлен отдельный пропеллер', ok: everyMotorMountedOnce && mountedProps.size === 4 },
      { label: `Ток нагрузки ${totalCurrentA.toFixed(1)} А не превышает лимит аккумулятора ${Number(battery?.params?.currentLimitA || 0).toFixed(1)} А`, ok: Boolean(battery && totalCurrentA <= Number(battery.params.currentLimitA)) },
      { label: `Ток моторной группы ${motorCurrentA.toFixed(1)} А не превышает лимит ESC ${Number(esc?.params?.currentLimitA || 0).toFixed(1)} А`, ok: Boolean(esc && motorCurrentA <= Number(esc.params.currentLimitA)) },
      { label: 'Нет проводов с несовместимыми контактами', ok: project.wires.every(wire => connectionValid(project, wire)) }
    ];
  }

  function componentHeight(component) {
    const part = componentDef(component.type);
    const pinRows = part ? Math.ceil(part.pins.length / 3) : 0;
    const parameterCount = Object.keys(componentDefaults(component.type)).length;
    const parameterHeight = parameterCount > 1 ? 48 : parameterCount === 1 ? 30 : 0;
    return 92 + pinRows * 23 + parameterHeight;
  }

  function componentParameters(component) {
    const settings = {
      battery: [['voltage', 'U', 1, 24, 0.1, 'В'], ['currentLimitA', 'I max', 0.1, 100, 0.1, 'А']],
      regulator: [['outputVoltage', 'U out', 3.3, 12, 0.1, 'В']],
      resistor: [['resistance', 'R', 1, 100000, 1, 'Ω']],
      capacitor: [['capacitance', 'C', 0.1, 100000, 0.1, 'мкФ']],
      inductor: [['inductance', 'L', 0.1, 10000, 0.1, 'мГн']],
      led: [['forwardVoltage', 'Vf', 1.2, 3.5, 0.1, 'В']],
      diode: [['forwardVoltage', 'Vf', 0.2, 2, 0.05, 'В']],
      bjt: [['beta', 'β', 1, 1000, 1, '']],
      mosfet: [['onResistance', 'Rds', 0.001, 10, 0.001, 'Ω']],
      fc: [['currentDrawA', 'I', 0.01, 5, 0.01, 'А']],
      esc: [['currentLimitA', 'I max', 1, 200, 1, 'А']],
      motor: [['currentDrawA', 'I', 0.1, 50, 0.1, 'А']],
      receiver: [['currentDrawA', 'I', 0.01, 2, 0.01, 'А']]
    }[component.type];
    if (component.type === 'switch') {
      return `<label class="sb-component-params sb-switch-param"><input type="checkbox" data-sb-param="${component.id}|closed" ${component.params.closed ? 'checked' : ''}><span>${component.params.closed ? 'Замкнут' : 'Разомкнут'}</span></label>`;
    }
    if (!settings) return '';
    return `<div class="sb-component-params">${settings.map(([key, label, min, max, step, unit]) =>
      `<label>${label}<input type="number" min="${min}" max="${max}" step="${step}" value="${component.params[key]}" data-sb-param="${component.id}|${key}" aria-label="${label} ${unit}"></label>`
    ).join('')}</div>`;
  }

  function simpleCircuitAnalysis(project) {
    const battery = project.components.find(item => item.type === 'battery');
    const resistors = project.components.filter(item => item.type === 'resistor');
    const diodes = project.components.filter(item => item.type === 'led' || item.type === 'diode');
    if (!battery || !diodes.length) {
      return { message: 'Добавьте батарею, резистор и диод или светодиод, чтобы проверить простую последовательную цепь.' };
    }
    if (!resistors.length) return { message: 'В цепи нет последовательного резистора-ограничителя тока.' };

    const graph = new Map();
    const addEdge = (from, to, values, bidirectional = true) => {
      if (!graph.has(from)) graph.set(from, []);
      graph.get(from).push({ to, ...values });
      if (bidirectional) {
        if (!graph.has(to)) graph.set(to, []);
        graph.get(to).push({ to: from, ...values });
      }
    };
    const nodeId = (componentId, pinId) => `${componentId}|${pinId}`;
    for (const wire of project.wires) {
      const a = pinFor(project, wire.a), b = pinFor(project, wire.b);
      if (!a || !b || !connectionValid(project, wire)) continue;
      if (![a.pin[2], b.pin[2]].every(kind => ['power', 'ground', 'passive'].includes(kind))) continue;
      addEdge(nodeId(a.component.id, a.pin[0]), nodeId(b.component.id, b.pin[0]), { resistance: 0, forwardVoltage: 0, type: 'wire' });
    }
    for (const component of project.components) {
      if (component.type === 'resistor') {
        addEdge(nodeId(component.id, 'a'), nodeId(component.id, 'b'), { resistance: Math.max(0, Number(component.params.resistance) || 0), forwardVoltage: 0, type: 'resistor' });
      } else if (component.type === 'led' || component.type === 'diode') {
        addEdge(nodeId(component.id, 'anode'), nodeId(component.id, 'cathode'), { resistance: 0, forwardVoltage: Math.max(0, Number(component.params.forwardVoltage) || 0), type: 'diode' }, false);
      } else if (component.type === 'switch' && component.params.closed) {
        addEdge(nodeId(component.id, 'a'), nodeId(component.id, 'b'), { resistance: 0, forwardVoltage: 0, type: 'switch' });
      }
    }

    const start = nodeId(battery.id, 'plus');
    const finish = nodeId(battery.id, 'gnd');
    let searchBudget = 5000;
    const search = (node, visited, resistance, forwardVoltage, hasResistor, hasDiode) => {
      if (--searchBudget < 0) return null;
      if (node === finish) return { resistance, forwardVoltage, hasResistor, hasDiode };
      if (visited.size > 100) return null;
      if (visited.has(node)) return null;
      const nextVisited = new Set(visited);
      nextVisited.add(node);
      for (const edge of graph.get(node) || []) {
        if (nextVisited.has(edge.to)) continue;
        const found = search(
          edge.to, nextVisited,
          resistance + edge.resistance,
          forwardVoltage + edge.forwardVoltage,
          hasResistor || edge.type === 'resistor',
          hasDiode || edge.type === 'diode'
        );
        if (found) return found;
      }
      return null;
    };
    const path = search(start, new Set(), 0, 0, false, false);
    if (!path) {
      return { message: 'Простой путь от +V к GND не найден. Проверьте соединения, полярность LED или слишком сложную схему.' };
    }
    if (!path.hasResistor) {
      return { message: 'Обнаружен замкнутый путь без ограничивающего резистора — условная модель показывает риск короткого замыкания.' };
    }
    if (!path.hasDiode) {
      return { message: 'Путь замкнут, но диод не входит в эту последовательную ветвь.' };
    }
    if (path.resistance <= 0) {
      return { message: 'В цепи найден LED, но нет последовательного резистора-ограничителя. Расчёт тока не выполняется.' };
    }
    const voltage = Number(battery.params.voltage) || 0;
    const currentA = Math.max(0, (voltage - path.forwardVoltage) / path.resistance);
    const powerW = currentA * currentA * path.resistance;
    return {
      current: currentA * 1000,
      power: powerW * 1000,
      message: voltage <= path.forwardVoltage
        ? 'Напряжение модели не превышает суммарное прямое напряжение LED.'
        : 'Найден один последовательный путь. Параллельные ветви и потери не учитываются.'
    };
  }

  function simpleCircuitMarkup(project) {
    const result = simpleCircuitAnalysis(project);
    return `<span class="eyebrow">УПРОЩЁННАЯ DC-МОДЕЛЬ</span><p>${result.message}</p>${Number.isFinite(result.current) ? `<b>Ток: ${result.current.toFixed(2)} мА · мощность резисторов: ${result.power.toFixed(2)} мВт</b>` : ''}<small>Расчёт рассматривает один последовательный путь. Ёмкость и индуктивность не влияют на установившийся DC-расчёт; переходные процессы и работа транзисторов не моделируются.</small>`;
  }

  function updateIndicators(project, app) {
    const checks = readiness(project);
    app.querySelectorAll('[data-readiness]').forEach((element, index) => {
      const check = checks[index];
      if (!check) return;
      element.classList.toggle('ok', check.ok);
      element.querySelector('span').textContent = check.ok ? '✓' : '○';
      const label = [...element.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
      if (label) label.textContent = check.label;
      else element.append(document.createTextNode(check.label));
    });
    app.querySelectorAll('[data-wire-index]').forEach(element => {
      const valid = connectionValid(project, project.wires[Number(element.dataset.wireIndex)]);
      element.classList.toggle('invalid', !valid);
    });
    app.querySelectorAll('.sb-wire').forEach(element => {
      const valid = connectionValid(project, project.wires[Number(element.dataset.wireIndex)]);
      element.classList.toggle('invalid', !valid);
    });
    const analysis = app.querySelector('#sbElectricalSummary');
    if (analysis) analysis.innerHTML = simpleCircuitMarkup(project);
  }

  function drawWires(project, app) {
    const board = app.querySelector('#sbBoard');
    const svg = app.querySelector('.sb-wires');
    if (!board || !svg) return;
    svg.replaceChildren();
    const bounds = board.getBoundingClientRect();
    const ns = 'http://www.w3.org/2000/svg';
    project.wires.forEach((wire, wireIndex) => {
      const aSelector = `[data-sb-pin="${wire.a.componentId}|${wire.a.pinId}"]`;
      const bSelector = `[data-sb-pin="${wire.b.componentId}|${wire.b.pinId}"]`;
      const aElement = board.querySelector(aSelector), bElement = board.querySelector(bSelector);
      if (!aElement || !bElement) return;
      const a = aElement.getBoundingClientRect(), b = bElement.getBoundingClientRect();
      const x1 = ((a.left + a.width / 2 - bounds.left) / bounds.width) * 1000;
      const y1 = ((a.top + a.height / 2 - bounds.top) / bounds.height) * 600;
      const x2 = ((b.left + b.width / 2 - bounds.left) / bounds.width) * 1000;
      const y2 = ((b.top + b.height / 2 - bounds.top) / bounds.height) * 600;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', String(x1)); line.setAttribute('y1', String(y1));
      line.setAttribute('x2', String(x2)); line.setAttribute('y2', String(y2));
      line.setAttribute('class', `sb-wire ${connectionValid(project, wire) ? '' : 'invalid'}`);
      line.dataset.wireIndex = String(wireIndex);
      svg.appendChild(line);
    });
  }

  function redrawWires(state, app) {
    const project = state.sandboxProjects?.find(item => item.id === state.activeSandboxId);
    if (project) drawWires(project, app);
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function elapsed(project) {
    return (project.flight.elapsed || 0) + (project.flight.active ? (Date.now() - project.flight.startedAt) / 1000 : 0);
  }

  function pauseProject(project, message) {
    if (!project?.flight?.active) return false;
    project.flight.elapsed = elapsed(project);
    project.flight.active = false;
    project.flight.startedAt = 0;
    project.flight.message = message;
    return true;
  }

  function recoverInterruptedFlights(state, save) {
    let recovered = false;
    for (const project of state.sandboxProjects || []) {
      if (!project.flight?.active) continue;
      project.flight.active = false;
      project.flight.startedAt = 0;
      project.flight.message = 'Виртуальный таймер остановлен после перезапуска приложения.';
      recovered = true;
    }
    if (recovered) save();
  }

  function pauseActiveFlights(state, save) {
    let paused = false;
    for (const project of state.sandboxProjects || []) {
      paused = pauseProject(project, 'Виртуальный таймер остановлен, когда приложение было скрыто.') || paused;
    }
    if (paused) {
      if (flightTimer) clearInterval(flightTimer);
      flightTimer = null;
      save();
    }
    return paused;
  }

  function responsePath(fc) {
    const rate = 1.1 + Number(fc.rates) / 65 + Number(fc.p) / 90;
    const damping = 0.65 + Number(fc.d) / 110 + Number(fc.filter) / 180 + Number(fc.i) / 260;
    const points = [];
    for (let i = 0; i <= 45; i++) {
      const t = i / 45 * 3;
      const response = i === 0 ? 0 : Math.max(-0.08, Math.min(1.12, 1 - Math.exp(-damping * t) * Math.cos(rate * t)));
      const x = i / 45 * 300;
      const y = 100 - response * 68;
      points.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return points.join(' ');
  }

  function render(context) {
    const { app, state, save, esc, header, showToast } = context;
    const project = ensureProject(state, save);
    if (flightTimer) clearInterval(flightTimer);
    const boardHeight = Math.max(485, ...project.components.map(component => component.y + componentHeight(component) + 22));
    const components = project.components.map(component => {
      const part = componentDef(component.type);
      if (!part) return '';
      const pins = part.pins.map(pin => {
        const pending = project.pendingPin && project.pendingPin.componentId === component.id && project.pendingPin.pinId === pin[0];
        const range = Number.isFinite(pin[4]) && Number.isFinite(pin[5]) ? ` · ${pin[4]}–${pin[5]} В` : '';
        return `<button class="sb-pin ${pending ? 'pending' : ''}" data-sb-pin="${component.id}|${pin[0]}" title="${esc(`${pin[2]} · ${pin[3] || 'bi'}${range}`)}">${esc(pin[1])}</button>`;
      }).join('');
      return `<article class="sb-component" data-sb-component="${component.id}" style="left:${component.x}%;top:${component.y}px">
        <div class="sb-component-head"><span>${part.icon}</span><b>${esc(part.name)}</b><button class="sb-move-handle" data-sb-move="${component.id}" title="Переместить элемент" aria-label="Переместить ${esc(part.name)}">⠿</button><button data-sb-remove="${component.id}" aria-label="Удалить ${esc(part.name)}">×</button></div>
        <small>${esc(part.desc)}</small>${componentParameters(component)}${pins ? `<div class="sb-pins">${pins}</div>` : '<div class="sb-mechanical">Механический узел</div>'}
      </article>`;
    }).join('');
    const groups = [...new Set(PARTS.map(part => part.group))];
    const palette = groups.map(group => `<details class="sb-palette-group" ${group === 'FPV-система' ? 'open' : ''}><summary>${esc(group)}</summary><div>${PARTS.filter(part => part.group === group).map(part => `<button draggable="true" class="sb-part-button" data-sb-add="${part.type}"><span>${part.icon}</span><b>${esc(part.name)}</b><small>＋ добавить · перетащить</small></button>`).join('')}</div></details>`).join('');
    const connectionList = project.wires.length
      ? project.wires.map((wire, i) => {
        const a = pinFor(project, wire.a), b = pinFor(project, wire.b);
        const label = a && b ? `${a.part.name} · ${a.pin[1]} (${a.pin[2]}/${a.pin[3]}) ↔ ${b.part.name} · ${b.pin[1]} (${b.pin[2]}/${b.pin[3]})` : 'Соединение';
        return `<li class="${connectionValid(project, wire) ? '' : 'invalid'}" data-wire-index="${i}"><span>${esc(label)}</span><button data-sb-remove-wire="${i}" aria-label="Удалить соединение">×</button></li>`;
      }).join('')
      : '<li class="sb-empty">Пока нет соединений. Нажмите на контакт одного элемента, затем на контакт другого.</li>';
    const checks = readiness(project);
    const fc = project.fc;
    app.innerHTML = `${header('ВИРТУАЛЬНАЯ МАСТЕРСКАЯ', 'Песочница', 'Соберите учебную модель из блоков, соедините контакты и наблюдайте проверки. Всё остаётся внутри приложения и сохраняется локально.')}
      <section class="sb-projectbar"><label>Проект<select id="sbProjectSelect">${state.sandboxProjects.map(item => `<option value="${item.id}" ${item.id === project.id ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label><div><button class="sb-small-button" id="sbNewProject">＋</button><button class="sb-small-button" id="sbRenameProject">Переименовать</button><button class="sb-small-button danger" id="sbDeleteProject">Удалить</button></div></section>
      <div class="sb-board-title"><div><span class="eyebrow">ПЛАТА · ${project.components.length} ЭЛЕМ.</span><b>${esc(project.name)}</b></div><button class="button button-quiet" id="sbClearBoard">Очистить плату</button></div>
      <p class="sb-instructions">Добавляйте элементы кнопкой или перетаскивайте мышью; на телефоне двигайте блок за значок ⠿. Для провода нажмите два контакта. Направление и условный диапазон напряжения проверяются. Для виртуальной квадрокоптерной сборки нужны 4 мотора, 4 пропеллера, приёмник и корректные связи FC—ESC.</p>
      <div class="sb-board" id="sbBoard" style="height:${boardHeight}px"><svg class="sb-wires" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true"></svg>${components}${project.components.length ? '' : '<div class="sb-board-empty">Перетащите элемент сюда<br>или добавьте его из списка ниже</div>'}</div>
      <section class="sb-connection-box"><div class="sb-subhead"><b>Соединения</b><span>${project.wires.length}</span></div><ul>${connectionList}</ul></section>
      <section class="sb-electrical-box" id="sbElectricalSummary">${simpleCircuitMarkup(project)}</section>
      <details class="sb-palette" open><summary>Каталог компонентов <span>${PARTS.length} элементов</span></summary>${palette}</details>
      <section class="sb-flight-card"><div class="sb-subhead"><div><span class="eyebrow">ВИРТУАЛЬНЫЙ ЗАПУСК</span><h2 id="sbFlightStatus">${project.flight.active ? 'Дрон взлетел' : 'Проверка сборки'}</h2></div><output id="sbFlightTime">${formatTime(elapsed(project))}</output></div>
        ${project.flight.message ? `<p class="sb-failsafe-message">${esc(project.flight.message)}</p>` : ''}
        <div class="sb-readiness">${checks.map((check, i) => `<div class="${check.ok ? 'ok' : ''}" data-readiness="${i}"><span>${check.ok ? '✓' : '○'}</span>${esc(check.label)}</div>`).join('')}</div>
        <div class="sb-flight-actions">${project.flight.active ? '<button class="button button-quiet full" id="sbLand">Завершить полёт</button>' : '<button class="button button-lime full" id="sbTakeoff">Проверить и взлететь</button>'}</div>
        <small>Это только условный статус и таймер. Моторы и полётная динамика не запускаются.</small>
      </section>
      <details class="sb-config"><summary>Продвинутая настройка FC <span>только виртуальные значения</span></summary>
        <p class="muted-copy">Ползунки условные и не соответствуют значениям прошивок или реального контроллера. График — иллюстрация реакции, не рекомендация по настройке.</p>
        <div class="sb-tuning">${[['p', 'P — пропорциональная часть'], ['i', 'I — интегральная часть'], ['d', 'D — дифференциальная часть'], ['rates', 'Чувствительность управления'], ['filter', 'Сглаживание модели']].map(([key, label]) => `<label>${label}<output id="sbValue-${key}">${fc[key]}</output><input type="range" min="0" max="100" value="${fc[key]}" data-sb-setting="${key}"></label>`).join('')}</div>
        <div class="sb-config-grid">
          <label>Условная схема моторов<select data-sb-config="mixer"><option value="quad-x" ${fc.mixer === 'quad-x' ? 'selected' : ''}>Quad X</option><option value="quad-plus" ${fc.mixer === 'quad-plus' ? 'selected' : ''}>Quad +</option></select></label>
          <label>Режим ESC в модели<select data-sb-config="escMode"><option value="generic" ${fc.escMode === 'generic' ? 'selected' : ''}>Универсальный</option><option value="digital" ${fc.escMode === 'digital' ? 'selected' : ''}>Цифровой (условно)</option></select></label>
          <label>Учебная реакция failsafe<select data-sb-config="failsafe"><option value="stop" ${fc.failsafe === 'stop' ? 'selected' : ''}>Остановить таймер</option><option value="warn" ${fc.failsafe === 'warn' ? 'selected' : ''}>Показать предупреждение</option></select></label>
        </div>
        <button class="button button-quiet full sb-failsafe-test" id="sbFailsafeTest" ${project.flight.active ? '' : 'disabled'}>Проверить виртуальный failsafe</button>
        <div class="sb-chart"><div class="sb-chart-legend"><span>Заданное изменение</span><span>Виртуальный отклик</span></div><svg viewBox="0 0 300 120" role="img" aria-label="Иллюстративный график реакции виртуальной модели"><path class="sb-chart-grid" d="M0 30H300M0 65H300M0 100H300M60 0V120M120 0V120M180 0V120M240 0V120"/><path class="sb-chart-target" d="M0 100H40V32H300"/><path class="sb-chart-response" id="sbResponsePath" d="${responsePath(fc)}"/></svg><div class="sb-chart-axis"><span>время →</span><span>отклик ↑</span></div></div>
      </details>
      <section class="notice"><span class="notice-icon">!</span><p>Песочница не подключается к реальному FC и не экспортирует конфигурации. Перед реальной сборкой сверяйте каждый компонент с документацией, работайте без пропеллеров при настройке и соблюдайте местные правила полётов.</p></section>`;
    drawWires(project, app);
    if (project.flight.active) {
      flightTimer = setInterval(() => {
        project.flight.elapsed = elapsed(project);
        project.flight.startedAt = Date.now();
        save();
        const output = document.getElementById('sbFlightTime');
        if (output) output.textContent = formatTime(project.flight.elapsed);
      }, 1000);
    }
  }

  function currentContext(state, save) {
    return ensureProject(state, save);
  }

  function handleClick(event, context) {
    const { state, save, showToast, esc, header } = context;
    const project = currentContext(state, save);
    const add = event.target.closest('[data-sb-add]');
    if (add) {
      addComponent(project, add.dataset.sbAdd);
      save();
      render(context);
      return true;
    }
    const pinButton = event.target.closest('[data-sb-pin]');
    if (pinButton) {
      const [componentId, pinId] = pinButton.dataset.sbPin.split('|');
      if (!project.pendingPin) {
        project.pendingPin = { componentId, pinId };
        showToast('Теперь выберите второй контакт');
      } else {
        const start = project.pendingPin;
        if (start.componentId === componentId && start.pinId === pinId) {
          project.pendingPin = null;
        } else {
          const exists = project.wires.some(wire =>
            (wire.a.componentId === start.componentId && wire.a.pinId === start.pinId && wire.b.componentId === componentId && wire.b.pinId === pinId) ||
            (wire.b.componentId === start.componentId && wire.b.pinId === start.pinId && wire.a.componentId === componentId && wire.a.pinId === pinId));
          if (!exists) project.wires.push({ a: start, b: { componentId, pinId } });
          project.pendingPin = null;
          const wire = project.wires[project.wires.length - 1];
          if (wire && !connectionValid(project, wire)) showToast('Тип, направление или диапазон напряжения не совпадает.');
        }
      }
      save();
      render(context);
      return true;
    }
    const removeComponent = event.target.closest('[data-sb-remove]');
    if (removeComponent) {
      const id = removeComponent.dataset.sbRemove;
      project.components = project.components.filter(item => item.id !== id);
      project.wires = project.wires.filter(wire => wire.a.componentId !== id && wire.b.componentId !== id);
      project.pendingPin = null;
      save();
      render(context);
      return true;
    }
    const removeWire = event.target.closest('[data-sb-remove-wire]');
    if (removeWire) {
      project.wires.splice(Number(removeWire.dataset.sbRemoveWire), 1);
      save();
      render(context);
      return true;
    }
    if (event.target.closest('#sbClearBoard')) {
      if (confirm('Удалить все элементы и соединения с этой платы?')) {
        project.components = [];
        project.wires = [];
        project.pendingPin = null;
        project.flight = { active: false, startedAt: 0, elapsed: 0 };
        save();
        render(context);
      }
      return true;
    }
    if (event.target.closest('#sbNewProject')) {
      const name = prompt('Название нового проекта:', `Проект ${state.sandboxProjects.length + 1}`);
      if (name?.trim()) {
        pauseProject(project, 'Таймер остановлен при переключении проекта.');
        const next = makeProject(name.trim());
        state.sandboxProjects.push(next);
        state.activeSandboxId = next.id;
        save();
        render(context);
      }
      return true;
    }
    if (event.target.closest('#sbRenameProject')) {
      const name = prompt('Новое название проекта:', project.name);
      if (name?.trim()) { project.name = name.trim(); save(); render(context); }
      return true;
    }
    if (event.target.closest('#sbDeleteProject')) {
      if (state.sandboxProjects.length < 2) {
        showToast('Нельзя удалить последний проект');
      } else if (confirm(`Удалить проект «${project.name}»?`)) {
        state.sandboxProjects = state.sandboxProjects.filter(item => item.id !== project.id);
        state.activeSandboxId = state.sandboxProjects[0].id;
        save();
        render(context);
      }
      return true;
    }
    if (event.target.closest('#sbTakeoff')) {
      const failed = readiness(project).filter(check => !check.ok);
      if (failed.length) {
        showToast(`Не готово: ${failed.length} проверок не пройдено`);
      } else {
        project.flight = { active: true, startedAt: Date.now(), elapsed: 0 };
        save();
        render(context);
      }
      return true;
    }
    if (event.target.closest('#sbLand')) {
      project.flight.elapsed = elapsed(project);
      project.flight.active = false;
      project.flight.startedAt = 0;
      save();
      render(context);
      return true;
    }
    if (event.target.closest('#sbFailsafeTest')) {
      if (project.flight.active) {
        const action = project.fc.failsafe === 'stop' ? 'таймер остановлен' : 'показано предупреждение, таймер продолжает работу';
        project.flight.message = `Виртуальный failsafe: ${action}. Это только демонстрация.`;
        if (project.fc.failsafe === 'stop') {
          project.flight.elapsed = elapsed(project);
          project.flight.active = false;
          project.flight.startedAt = 0;
        }
        save();
        render(context);
      }
      return true;
    }
    return false;
  }

  function handleChange(event, context) {
    const { state, save } = context;
    const parameter = event.target.closest('[data-sb-param]');
    if (parameter?.type === 'checkbox') {
      const [componentId, key] = parameter.dataset.sbParam.split('|');
      const project = currentContext(state, save);
      const component = project.components.find(item => item.id === componentId);
      if (component) {
        component.params[key] = parameter.checked;
        const label = parameter.closest('label')?.querySelector('span');
        if (label) label.textContent = parameter.checked ? 'Замкнут' : 'Разомкнут';
        save();
        updateIndicators(project, context.app);
      }
      return true;
    }
    const select = event.target.closest('#sbProjectSelect');
    if (select) {
      const current = state.sandboxProjects.find(project => project.id === state.activeSandboxId);
      if (current?.id !== select.value) pauseProject(current, 'Таймер остановлен при переключении проекта.');
      state.activeSandboxId = select.value;
      save();
      render(context);
      return true;
    }
    const config = event.target.closest('[data-sb-config]');
    if (config) {
      const project = currentContext(state, save);
      project.fc[config.dataset.sbConfig] = config.value;
      project.flight.message = '';
      save();
      return true;
    }
    return false;
  }

  function handleInput(event, context) {
    const parameter = event.target.closest('[data-sb-param]');
    if (parameter) {
      if (parameter.type === 'checkbox') return false;
      const [componentId, key] = parameter.dataset.sbParam.split('|');
      const raw = parameter.value.trim();
      const value = Number(raw);
      if (!raw || !Number.isFinite(value)) return true;
      const min = Number(parameter.min), max = Number(parameter.max);
      if (value < min || value > max) {
        context.showToast(`Введите значение от ${min} до ${max}`);
        return true;
      }
      const project = currentContext(context.state, context.save);
      const component = project.components.find(item => item.id === componentId);
      if (!component) return true;
      component.params[key] = value;
      context.save();
      updateIndicators(project, context.app);
      return true;
    }
    const setting = event.target.closest('[data-sb-setting]');
    if (!setting) return false;
    const project = currentContext(context.state, context.save);
    const key = setting.dataset.sbSetting;
    project.fc[key] = Number(setting.value);
    const output = document.getElementById(`sbValue-${key}`);
    if (output) output.textContent = setting.value;
    const graph = document.getElementById('sbResponsePath');
    if (graph) graph.setAttribute('d', responsePath(project.fc));
    context.save();
    return true;
  }

  function handlePointerDown(event, context) {
    const handle = event.target.closest('[data-sb-move]');
    if (!handle || event.button > 0) return false;
    const board = context.app.querySelector('#sbBoard');
    const project = currentContext(context.state, context.save);
    if (!board || !project.components.some(item => item.id === handle.dataset.sbMove)) return false;
    event.preventDefault();
    try { handle.setPointerCapture?.(event.pointerId); } catch { /* Synthetic events do not have an active pointer. */ }
    movePointer = { componentId: handle.dataset.sbMove, pointerId: event.pointerId, board, moved: false };
    return true;
  }

  function handlePointerMove(event, context) {
    if (!movePointer || event.pointerId !== movePointer.pointerId) return false;
    const project = context.state.sandboxProjects?.find(item => item.id === context.state.activeSandboxId);
    if (!project) return true;
    const component = project.components.find(item => item.id === movePointer.componentId);
    if (!component) return true;
    const rect = movePointer.board.getBoundingClientRect();
    component.x = Math.max(1, Math.min(68, (event.clientX - rect.left) / rect.width * 100 - 14));
    component.y = Math.max(2, event.clientY - rect.top - 45);
    const element = context.app.querySelector(`[data-sb-component="${component.id}"]`);
    if (element) {
      element.style.left = `${component.x}%`;
      element.style.top = `${component.y}px`;
    }
    drawWires(project, context.app);
    movePointer.moved = true;
    return true;
  }

  function handlePointerEnd(event, context) {
    if (!movePointer || (event.pointerId !== undefined && event.pointerId !== movePointer.pointerId)) return false;
    const moved = movePointer.moved;
    movePointer = null;
    if (moved) {
      context.save();
      render(context);
    }
    return true;
  }

  function handleDragStart(event) {
    const component = event.target.closest('[data-sb-move]');
    if (component && event.dataTransfer) {
      event.dataTransfer.setData('text/plain', `move:${component.dataset.sbMove}`);
      event.dataTransfer.effectAllowed = 'move';
      return;
    }
    const part = event.target.closest('[data-sb-add]');
    if (!part || !event.dataTransfer) return;
    event.dataTransfer.setData('text/plain', `part:${part.dataset.sbAdd}`);
    event.dataTransfer.effectAllowed = 'copy';
  }

  function handleDragOver(event) {
    if (event.target.closest('#sbBoard')) event.preventDefault();
  }

  function handleDrop(event, context) {
    const board = event.target.closest('#sbBoard');
    if (!board || !event.dataTransfer) return false;
    event.preventDefault();
    const dragged = event.dataTransfer.getData('text/plain');
    const rect = board.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 100 - 12;
    const y = event.clientY - rect.top - 45;
    const project = currentContext(context.state, context.save);
    if (dragged.startsWith('move:')) {
      const component = project.components.find(item => item.id === dragged.slice(5));
      if (!component) return false;
      component.x = Math.max(1, Math.min(68, x));
      component.y = Math.max(2, Math.min(75, y));
    } else if (dragged.startsWith('part:')) {
      if (!componentDef(dragged.slice(5))) return false;
      addComponent(project, dragged.slice(5), x, y);
    } else {
      return false;
    }
    context.save();
    render(context);
    return true;
  }

  function onRoute(page, state) {
    if (page !== 'sandbox' && flightTimer) {
      const active = state?.sandboxProjects?.find(project => project.id === state.activeSandboxId);
      if (!active?.flight?.active) {
        clearInterval(flightTimer);
        flightTimer = null;
      }
    }
  }

  return { render, handleClick, handleChange, handleInput, handlePointerDown, handlePointerMove, handlePointerEnd, handleDragStart, handleDragOver, handleDrop, onRoute, redrawWires, recoverInterruptedFlights, pauseActiveFlights };
})();
