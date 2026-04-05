// --------------------------------------------------------------
//  ФУНКЦИОНАЛЬНОЕ ЯДРО (TypeScript)
//  Принципы: иммутабельность, чистые функции, функции высшего порядка.
// --------------------------------------------------------------
// Начальное состояние
const initialState = {
    current: '0',
    previous: null,
    operation: null,
    waitingForOperand: false,
};
// Функция высшего порядка: создаёт бинарную операцию с фиксированной точностью
const makeBinaryOperation = (fn) => (a, b) => {
    const result = fn(a, b);
    return parseFloat(result.toFixed(10));
};
const add = makeBinaryOperation((a, b) => a + b);
const subtract = makeBinaryOperation((a, b) => a - b);
const multiply = makeBinaryOperation((a, b) => a * b);
const divide = makeBinaryOperation((a, b) => {
    if (b === 0)
        throw new Error('Деление на ноль');
    return a / b;
});
const power = makeBinaryOperation((a, b) => Math.pow(a, b));
const modulo = makeBinaryOperation((a, b) => {
    if (b === 0)
        throw new Error('Остаток от деления на ноль');
    return a % b;
});
const squareRoot = (x) => {
    if (x < 0)
        throw new Error('Корень из отрицательного числа');
    return parseFloat(Math.sqrt(x).toFixed(10));
};
// Словарь бинарных операций
const binaryOperations = {
    '+': add,
    '-': subtract,
    '*': multiply,
    '/': divide,
    '^': power,
    '%': modulo,
};
// Чистая функция вычисления
const evaluateBinary = (left, right, op) => {
    const operationFn = binaryOperations[op];
    if (!operationFn)
        throw new Error(`Неизвестная операция: ${op}`);
    return operationFn(left, right);
};
// Форматирование числа для вывода (чистая)
const formatResult = (value) => {
    if (isNaN(value) || !isFinite(value))
        return 'Ошибка';
    let str = value.toFixed(10).replace(/\.?0+$/, '');
    if (str === '')
        str = '0';
    return str;
};
// ---------- Чистые функции-редьюсеры ----------
const handleDigitInput = (state, digit) => {
    const { current, waitingForOperand } = state;
    let newCurrent = current;
    if (waitingForOperand) {
        newCurrent = digit === '.' ? '0.' : digit;
    }
    else {
        if (digit === '.') {
            if (current.includes('.'))
                return state;
            newCurrent = current + '.';
        }
        else {
            if (current === '0' && digit !== '.') {
                newCurrent = digit;
            }
            else {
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
const handleClear = () => initialState;
const handleSqrt = (state) => {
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
    }
    catch {
        return {
            ...state,
            current: 'Ошибка',
            previous: null,
            operation: null,
            waitingForOperand: true,
        };
    }
};
const handleOperation = (state, op) => {
    const { current, previous, operation, waitingForOperand } = state;
    const currentNum = parseFloat(current);
    if (isNaN(currentNum))
        return state;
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
        }
        catch {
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
const handleEquals = (state) => {
    const { current, previous, operation, waitingForOperand } = state;
    if (previous === null || operation === null || waitingForOperand) {
        return state;
    }
    const currentNum = parseFloat(current);
    if (isNaN(currentNum))
        return state;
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
    }
    catch {
        return { ...initialState, current: 'Ошибка', waitingForOperand: true };
    }
};
// Главный редьюсер (чистая функция)
const reducer = (state, action) => {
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
let appState = { ...initialState };
const updateUI = (state) => {
    const displayCurrent = document.getElementById('displayValue');
    const exprPreview = document.getElementById('exprPreview');
    if (displayCurrent)
        displayCurrent.innerText = state.current;
    if (exprPreview) {
        if (state.previous !== null && state.operation !== null && !state.waitingForOperand) {
            exprPreview.innerText = `${formatResult(state.previous)} ${state.operation} ${state.current}`;
        }
        else if (state.previous !== null && state.operation !== null && state.waitingForOperand) {
            exprPreview.innerText = `${formatResult(state.previous)} ${state.operation} `;
        }
        else {
            exprPreview.innerText = '';
        }
    }
};
const dispatch = (action) => {
    const newState = reducer(appState, action);
    if (newState !== appState) {
        appState = newState;
        updateUI(appState);
    }
};
// Настройка обработчиков событий
const setupEventListeners = () => {
    // Цифры и точка
    document.querySelectorAll('[data-digit]').forEach(btn => {
        btn.addEventListener('click', () => {
            const digit = btn.getAttribute('data-digit');
            if (digit)
                dispatch({ type: 'DIGIT', payload: digit });
        });
    });
    // Бинарные операции
    document.querySelectorAll('[data-action="op"]').forEach(btn => {
        btn.addEventListener('click', () => {
            const op = btn.getAttribute('data-op');
            if (op)
                dispatch({ type: 'OPERATION', payload: op });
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
const init = () => {
    setupEventListeners();
    updateUI(appState);
};
init();
export {};
