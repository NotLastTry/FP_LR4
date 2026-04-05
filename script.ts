// --- Типы состояния ---
interface State {
  current: string;          // отображаемая строка (текущий операнд)
  previous: number | null;  // сохранённое значение перед операцией
  operation: string | null; // +, -, *, /, ^, %
  waitingForOperand: boolean; // ожидание ввода нового операнда
}

// Начальное состояние
const initialState: State = {
  current: '0',
  previous: null,
  operation: null,
  waitingForOperand: false,
};

// --- Типы действий ---
type Action =
  | { type: 'DIGIT'; payload: string }
  | { type: 'CLEAR' }
  | { type: 'SQRT' }
  | { type: 'OPERATION'; payload: string }
  | { type: 'EQUALS' };

// ---------- Математические функции (чистые) ----------
type BinaryOp = (a: number, b: number) => number;

// Функция высшего порядка: создаёт бинарную операцию с фиксированной точностью
const makeBinaryOperation = (fn: (a: number, b: number) => number): BinaryOp => (a: number, b: number) => {
  const result = fn(a, b);
  return parseFloat(result.toFixed(10));
};

const add = makeBinaryOperation((a, b) => a + b);
const subtract = makeBinaryOperation((a, b) => a - b);
const multiply = makeBinaryOperation((a, b) => a * b);
const divide = makeBinaryOperation((a, b) => {
  if (b === 0) throw new Error('Деление на ноль');
  return a / b;
});
const power = makeBinaryOperation((a, b) => Math.pow(a, b));
const modulo = makeBinaryOperation((a, b) => {
  if (b === 0) throw new Error('Остаток от деления на ноль');
  return a % b;
});

const squareRoot = (x: number): number => {
  if (x < 0) throw new Error('Корень из отрицательного числа');
  return parseFloat(Math.sqrt(x).toFixed(10));
};

// Словарь бинарных операций
const binaryOperations: Record<string, BinaryOp> = {
  '+': add,
  '-': subtract,
  '*': multiply,
  '/': divide,
  '^': power,
  '%': modulo,
};

// Чистая функция вычисления
const evaluateBinary = (left: number, right: number, op: string): number => {
  const operationFn = binaryOperations[op];
  if (!operationFn) throw new Error(`Неизвестная операция: ${op}`);
  return operationFn(left, right);
};

// Форматирование числа для вывода (чистая)
const formatResult = (value: number): string => {
  if (isNaN(value) || !isFinite(value)) return 'Ошибка';
  let str = value.toFixed(10).replace(/\.?0+$/, '');
  if (str === '') str = '0';
  return str;
};

// ---------- Чистые функции-редьюсеры ----------
const handleDigitInput = (state: State, digit: string): State => {
  const { current, waitingForOperand } = state;
  let newCurrent = current;

  if (waitingForOperand) {
    newCurrent = digit === '.' ? '0.' : digit;
  } else {
    if (digit === '.') {
      if (current.includes('.')) return state;
      newCurrent = current + '.';
    } else {
      if (current === '0' && digit !== '.') {
        newCurrent = digit;
      } else {
        newCurrent = current + digit;
      }
    }
  }

  return {
    ...state,
    current: newCurrent,
    waitingForOperand: false,
  };
};

const handleClear = (): State => initialState;

const handleSqrt = (state: State): State => {
  const currentNum = parseFloat(state.current);
  if (isNaN(currentNum)) {
    return { ...state, current: '0', previous: null, operation: null, waitingForOperand: true };
  }
  try {
    const result = squareRoot(currentNum);
    const formatted = formatResult(result);
    return {
      ...initialState,
      current: formatted,
      waitingForOperand: true,
    };
  } catch {
    return {
      ...state,
      current: 'Ошибка',
      previous: null,
      operation: null,
      waitingForOperand: true,
    };
  }
};

const handleOperation = (state: State, op: string): State => {
  const { current, previous, operation, waitingForOperand } = state;
  const currentNum = parseFloat(current);
  if (isNaN(currentNum)) return state;

  // Нет предыдущего значения – сохраняем текущий операнд
  if (previous === null && !waitingForOperand) {
    return {
      ...state,
      previous: currentNum,
      operation: op,
      waitingForOperand: true,
    };
  }

  // Есть предыдущее значение и операция, и мы не ждём новый операнд → вычисляем
  if (previous !== null && operation !== null && !waitingForOperand) {
    try {
      const result = evaluateBinary(previous, currentNum, operation);
      const formatted = formatResult(result);
      if (formatted === 'Ошибка') {
        return { ...initialState, current: 'Ошибка', waitingForOperand: true };
      }
      const numericResult = parseFloat(formatted);
      return {
        current: formatted,
        previous: numericResult,
        operation: op,
        waitingForOperand: true,
      };
    } catch {
      return { ...initialState, current: 'Ошибка', waitingForOperand: true };
    }
  }

  // Если waitingForOperand и есть previous – просто меняем операцию
  if (waitingForOperand && previous !== null) {
    return {
      ...state,
      operation: op,
    };
  }

  return state;
};

const handleEquals = (state: State): State => {
  const { current, previous, operation, waitingForOperand } = state;
  if (previous === null || operation === null || waitingForOperand) {
    return state;
  }
  const currentNum = parseFloat(current);
  if (isNaN(currentNum)) return state;

  try {
    const result = evaluateBinary(previous, currentNum, operation);
    const formatted = formatResult(result);
    if (formatted === 'Ошибка') {
      return { ...initialState, current: 'Ошибка', waitingForOperand: true };
    }
    return {
      current: formatted,
      previous: null,
      operation: null,
      waitingForOperand: true,
    };
  } catch {
    return { ...initialState, current: 'Ошибка', waitingForOperand: true };
  }
};

// Главный редьюсер (чистая функция)
const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'DIGIT':
      return handleDigitInput(state, action.payload);
    case 'CLEAR':
      return handleClear();
    case 'SQRT':
      return handleSqrt(state);
    case 'OPERATION':
      return handleOperation(state, action.payload);
    case 'EQUALS':
      return handleEquals(state);
    default:
      return state;
  }
};

// ---------- DOM-связка (императивная, но состояние меняется только через редьюсер) ----------
let appState: State = { ...initialState };

const updateUI = (state: State): void => {
  const displayCurrent = document.getElementById('displayValue');
  const exprPreview = document.getElementById('exprPreview');
  if (displayCurrent) displayCurrent.innerText = state.current;
  if (exprPreview) {
    if (state.previous !== null && state.operation !== null && !state.waitingForOperand) {
      exprPreview.innerText = `${formatResult(state.previous)} ${state.operation} ${state.current}`;
    } else if (state.previous !== null && state.operation !== null && state.waitingForOperand) {
      exprPreview.innerText = `${formatResult(state.previous)} ${state.operation} `;
    } else {
      exprPreview.innerText = '';
    }
  }
};

const dispatch = (action: Action): void => {
  const newState = reducer(appState, action);
  if (newState !== appState) {
    appState = newState;
    updateUI(appState);
  }
};

// Настройка обработчиков событий
const setupEventListeners = (): void => {
  // Цифры и точка
  document.querySelectorAll('[data-digit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const digit = btn.getAttribute('data-digit');
      if (digit) dispatch({ type: 'DIGIT', payload: digit });
    });
  });

  // Бинарные операции
  document.querySelectorAll('[data-action="op"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const op = btn.getAttribute('data-op');
      if (op) dispatch({ type: 'OPERATION', payload: op });
    });
  });

  // Равно
  const equalsBtn = document.querySelector('[data-action="equals"]');
  equalsBtn?.addEventListener('click', () => dispatch({ type: 'EQUALS' }));

  // Очистка
  const clearBtn = document.querySelector('[data-action="clear"]');
  clearBtn?.addEventListener('click', () => dispatch({ type: 'CLEAR' }));

  // Квадратный корень
  const sqrtBtn = document.querySelector('[data-action="sqrt"]');
  sqrtBtn?.addEventListener('click', () => dispatch({ type: 'SQRT' }));
};

// Инициализация
const init = (): void => {
  setupEventListeners();
  updateUI(appState);
};

init();

// Экспорт пустого объекта, чтобы файл считался модулем (избегаем конфликтов с глобальными объявлениями)
export {};