import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  Platform,
  Modal,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
  SlideInDown,
  SlideOutDown,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons, Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMagic } from '@/context/MagicContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const H_PAD = 16;
const BTN_GAP = 10;
const BTN_SIZE = Math.floor((SCREEN_WIDTH - H_PAD * 2 - BTN_GAP * 3) / 4);

const SCI_GAP = 5;
const SCI_W = Math.floor((SCREEN_WIDTH - H_PAD * 2 - SCI_GAP * 5) / 6);
const SCI_H = 42;
const SCI_RADIUS = 10;

const STD_SCI_H = 48;
const STD_SCI_RADIUS = 12;
const STD_SCI_GAP = 8;

const HISTORY_KEY = '@calc_history_v3';

type HistoryEntry = { id: string; expression: string; result: string };

type CalcFrame = { storedValue: string; pendingOp: string };

const ORANGE = '#FF9500';
const BTN_NUM = '#333333';
const BTN_FN = '#505050';
const BTN_OP = ORANGE;
const BTN_SCI = '#2A2A2A';
const BTN_SCI_2ND = '#4A3A00';
const TEXT_WHITE = '#FFFFFF';
const TEXT_BLACK = '#1C1C1E';

function fmt(v: string): string {
  if (!v || v === 'Error') return v;
  const neg = v.startsWith('-');
  const s = neg ? v.slice(1) : v;
  const [i, d] = s.split('.');
  const fi = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + fi + (d !== undefined ? '.' + d : '');
}

function getFontSize(v: string): number {
  const n = v.length;
  if (n <= 5) return 86;
  if (n <= 8) return 70;
  if (n <= 11) return 52;
  if (n <= 15) return 38;
  return 28;
}

function calc(a: string, op: string, b: string): string {
  const na = parseFloat(a), nb = parseFloat(b);
  if (isNaN(na) || isNaN(nb)) return 'Error';
  let r: number;
  switch (op) {
    case '+': r = na + nb; break;
    case '−': r = na - nb; break;
    case '×': r = na * nb; break;
    case '÷': if (nb === 0) return 'Error'; r = na / nb; break;
    case 'xʸ': r = Math.pow(na, nb); break;
    case 'ʸ√x': if (nb === 0) return 'Error'; r = Math.pow(na, 1 / nb); break;
    case 'ˣ√y': if (na === 0) return 'Error'; r = Math.pow(nb, 1 / na); break;
    default: return b;
  }
  if (!isFinite(r) || isNaN(r)) return 'Error';
  return String(parseFloat(r.toPrecision(10)));
}

function factorial(n: number): number {
  if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
  if (n <= 1) return 1;
  let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
}

const SCI_NORMAL = [
  ['(', ')', 'mc', 'm+', 'm−', 'mr'],
  ['2ⁿᵈ', 'x²', 'x³', 'xʸ', 'eˣ', '10ˣ'],
  ['1/x', '²√x', '³√x', 'ʸ√x', 'ln', 'log₁₀'],
  ['x!', 'sin', 'cos', 'tan', 'e', 'EE'],
  ['Rand', 'sinh', 'cosh', 'tanh', 'π', 'Rad'],
];

const SCI_SECOND = [
  ['(', ')', 'mc', 'm+', 'm−', 'mr'],
  ['2ⁿᵈ', 'x²', 'x³', 'ˣ√y', 'ln', 'log₂x'],
  ['1/x', '²√x', '³√x', 'xʸ', 'eˣ', '10ˣ'],
  ['x!', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'e', 'EE'],
  ['Rand', 'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹', 'π', 'Rad'],
];

const BINARY_OPS = new Set(['xʸ', 'ʸ√x', 'ˣ√y']);

function CalcButton({
  label, bgColor, textColor, width, height, radius, fontSize: fs, onPress, active,
}: {
  label: string | React.ReactNode;
  bgColor: string; textColor: string;
  width: number; height: number; radius: number;
  fontSize?: number; onPress: () => void; active?: boolean;
}) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const hi = () => {
    scale.value = withSpring(0.88, { damping: 10, stiffness: 500 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const ho = () => { scale.value = withSpring(1, { damping: 12, stiffness: 400 }); };
  const lbl = typeof label === 'string' ? label : '';
  const size = fs ?? (lbl.length > 4 ? 13 : lbl.length > 2 ? 18 : lbl === '+/-' ? 22 : 34);
  return (
    <Pressable onPress={onPress} onPressIn={hi} onPressOut={ho}>
      <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: active ? TEXT_WHITE : bgColor, alignItems: 'center', justifyContent: 'center' }, anim]}>
        {typeof label === 'string'
          ? <Text style={{ color: active ? bgColor : textColor, fontSize: size, fontFamily: 'Inter_400Regular' }}>{label}</Text>
          : label}
      </Animated.View>
    </Pressable>
  );
}

function HistoryModal({ visible, onClose, history, onClear, onSelect }: {
  visible: boolean; onClose: () => void;
  history: HistoryEntry[]; onClear: () => void; onSelect: (r: string) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableOpacity style={S.overlay} activeOpacity={1} onPress={onClose}>
        <Animated.View entering={SlideInDown.duration(280).springify()} exiting={SlideOutDown.duration(220)} style={S.sheet}>
          <TouchableOpacity activeOpacity={1}>
            <View style={S.handle} />
            <View style={S.sheetHeader}>
              <Text style={S.sheetTitle}>History</Text>
              {history.length > 0 && <Pressable onPress={onClear}><Text style={S.clearBtn}>Clear</Text></Pressable>}
            </View>
            {history.length === 0
              ? <View style={S.empty}><Feather name="clock" size={28} color="#444" /><Text style={S.emptyTxt}>No history yet</Text></View>
              : <FlatList data={history} keyExtractor={i => i.id} style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <Pressable onPress={() => { onSelect(item.result); onClose(); }} style={({ pressed }) => [S.histItem, { opacity: pressed ? 0.6 : 1 }]}>
                      <Text style={S.histExpr}>{item.expression}</Text>
                      <Text style={S.histResult}>= {item.result}</Text>
                    </Pressable>
                  )} />}
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
}

function MenuModal({ visible, onClose, isDegrees, onToggleDeg, onClearHistory }: {
  visible: boolean; onClose: () => void;
  isDegrees: boolean; onToggleDeg: () => void; onClearHistory: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={S.menuOvl} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={S.menuBox}>
          <Animated.View entering={FadeIn.duration(140)}>
            <Pressable style={S.menuRow} onPress={() => { onToggleDeg(); onClose(); }}>
              <Ionicons name="compass-outline" size={18} color="#fff" style={{ marginRight: 10 }} />
              <Text style={S.menuTxt}>{isDegrees ? 'Switch to Radians' : 'Switch to Degrees'}</Text>
            </Pressable>
            <View style={S.menuLine} />
            <Pressable style={S.menuRow} onPress={() => { onClearHistory(); onClose(); }}>
              <Feather name="trash-2" size={18} color="#FF453A" style={{ marginRight: 10 }} />
              <Text style={[S.menuTxt, { color: '#FF453A' }]}>Clear History</Text>
            </Pressable>
            <View style={S.menuLine} />
            <Pressable style={S.menuRow} onPress={() => { router.push('/settings'); onClose(); }}>
              <Ionicons name="lock-closed-outline" size={18} color="#666" style={{ marginRight: 10 }} />
              <Text style={[S.menuTxt, { color: '#666' }]}>Vault</Text>
            </Pressable>
          </Animated.View>
        </TouchableOpacity>
      </Pressable>
    </Modal>
  );
}

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { toggleMagicMode, checkMapping } = useMagic();

  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState('');
  const [pendingOp, setPendingOp] = useState('');
  const [newInput, setNewInput] = useState(true);
  const [activeOp, setActiveOp] = useState('');
  const [exprDisplay, setExprDisplay] = useState('');
  const [resultKey, setResultKey] = useState(0);
  const [parenStack, setParenStack] = useState<CalcFrame[]>([]);

  const [memory, setMemory] = useState(0);
  const [isScientific, setIsScientific] = useState(false);
  const [isSecond, setIsSecond] = useState(false);
  const [isDegrees, setIsDegrees] = useState(true);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const botInset = Platform.OS === 'web' ? 34 : insets.bottom;

  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then(d => { if (d) setHistory(JSON.parse(d)); }).catch(() => {});
  }, []);

  const addHistory = useCallback((expr: string, result: string) => {
    if (result === 'Error') return;
    setHistory(prev => {
      const next = [{ id: Date.now().toString() + Math.random().toString(36).slice(2), expression: expr, result }, ...prev].slice(0, 50);
      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]); AsyncStorage.removeItem(HISTORY_KEY).catch(() => {});
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const toRad = isDegrees ? (Math.PI / 180) : 1;

  const applyUnary = useCallback((fn: (x: number) => number) => {
    const n = parseFloat(display);
    if (isNaN(n)) { setDisplay('Error'); return; }
    const r = fn(n);
    if (!isFinite(r) || isNaN(r)) { setDisplay('Error'); setResultKey(k => k + 1); return; }
    const res = String(parseFloat(r.toPrecision(10)));
    setDisplay(res); setNewInput(true); setResultKey(k => k + 1);
  }, [display]);

  const handleDigit = useCallback((d: string) => {
    setActiveOp('');
    if (newInput) {
      setDisplay(d === '.' ? '0.' : d === '0' ? '0' : d);
      setNewInput(false);
    } else {
      if (d === '.' && display.includes('.')) return;
      if (d === '.' && display.includes('e')) return;
      if (display === '0' && d !== '.') { setDisplay(d); return; }
      const clean = display.replace('-', '').replace('.', '').replace(/e.*/, '').replace(',', '');
      if (clean.length >= 10) return;
      setDisplay(p => p + d);
    }
  }, [newInput, display]);

  const handleBackspace = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (newInput || display === 'Error') { setDisplay('0'); setNewInput(true); return; }
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0'); setNewInput(true);
    } else { setDisplay(p => p.slice(0, -1)); }
  }, [newInput, display]);

  const handleOperator = useCallback((op: string) => {
    if (storedValue && pendingOp && !newInput) {
      const r = calc(storedValue, pendingOp, display);
      const next = r === 'Error' ? display : r;
      setStoredValue(next); setDisplay(next); setResultKey(k => k + 1);
      setExprDisplay(fmt(next) + op);
    } else {
      setStoredValue(display);
      setExprDisplay(fmt(display) + op);
    }
    setPendingOp(op); setActiveOp(op); setNewInput(true);
  }, [storedValue, pendingOp, display, newInput]);

  const handleEquals = useCallback(() => {
    const cur = display, stored = storedValue, op = pendingOp;
    const expr = op && stored ? `${stored}${op}${cur}` : cur;
    const normalized = expr.replace(/\s/g, '');

    if (normalized === '100+100') {
      const mr = calc(stored, op, cur);
      setDisplay(mr === 'Error' ? '200' : mr);
      setExprDisplay(fmt(stored) + op + fmt(cur));
      setResultKey(k => k + 1);
      setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
      setTimeout(() => router.push('/settings'), 60);
      return;
    }
    if (normalized === '200+200' || normalized === '300+300') {
      toggleMagicMode();
      const mr = calc(stored, op, cur);
      setDisplay(mr); setExprDisplay(fmt(stored) + op + fmt(cur));
      setResultKey(k => k + 1);
      setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    const magic = checkMapping(normalized);
    if (magic !== null) {
      setDisplay(magic); setExprDisplay('');
      setResultKey(k => k + 1);
      setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      return;
    }
    if (!op || !stored) { setResultKey(k => k + 1); setNewInput(true); return; }
    const result = calc(stored, op, cur);
    const fullExpr = `${fmt(stored)}${op}${fmt(cur)}`;
    setDisplay(result); setExprDisplay(fullExpr);
    setResultKey(k => k + 1);
    setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
    addHistory(fullExpr, result);
  }, [pendingOp, storedValue, display, checkMapping, toggleMagicMode, addHistory]);

  const handleFunction = useCallback((fn: string) => {
    if (fn === 'AC' || fn === 'C') {
      setDisplay('0'); setStoredValue(''); setPendingOp('');
      setActiveOp(''); setNewInput(true); setExprDisplay('');
      setParenStack([]);
    } else if (fn === '+/-') {
      if (display === '0' || display === 'Error') return;
      setDisplay(p => p.startsWith('-') ? p.slice(1) : '-' + p);
    } else if (fn === '%') {
      const v = parseFloat(display); if (isNaN(v)) return;
      setDisplay(String(v / 100)); setNewInput(true);
    }
  }, [display]);

  const handleOpenParen = useCallback(() => {
    setParenStack(p => [...p, { storedValue, pendingOp }]);
    setStoredValue(''); setPendingOp(''); setActiveOp('');
    setDisplay('0'); setNewInput(true);
    setExprDisplay(p => p + '(');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [storedValue, pendingOp]);

  const handleCloseParen = useCallback(() => {
    if (parenStack.length === 0) return;
    let inner = display;
    if (storedValue && pendingOp) inner = calc(storedValue, pendingOp, display);
    const frame = parenStack[parenStack.length - 1];
    setParenStack(p => p.slice(0, -1));
    if (frame.pendingOp && frame.storedValue) {
      const outer = calc(frame.storedValue, frame.pendingOp, inner);
      setDisplay(outer); setStoredValue(''); setPendingOp(''); setActiveOp('');
    } else {
      setDisplay(inner); setStoredValue(inner); setPendingOp(frame.pendingOp || ''); setActiveOp('');
    }
    setNewInput(true); setResultKey(k => k + 1);
    setExprDisplay(p => p + ')');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [parenStack, storedValue, pendingOp, display]);

  const handleSci = useCallback((fn: string) => {
    if (fn === '2ⁿᵈ') { setIsSecond(s => !s); return; }
    if (fn === '(' ) { handleOpenParen(); return; }
    if (fn === ')' ) { handleCloseParen(); return; }
    if (fn === 'Rad' || fn === 'Deg') { setIsDegrees(d => !d); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); return; }
    if (fn === 'mc') { setMemory(0); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); return; }
    if (fn === 'm+') { setMemory(m => m + parseFloat(display) || m); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); return; }
    if (fn === 'm−') { setMemory(m => m - parseFloat(display) || m); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); return; }
    if (fn === 'mr') { setDisplay(String(memory)); setNewInput(true); setResultKey(k => k + 1); return; }
    if (fn === 'Rand') { setDisplay(String(parseFloat(Math.random().toPrecision(6)))); setNewInput(true); setResultKey(k => k + 1); setIsSecond(false); return; }
    if (fn === 'e') { setDisplay(String(Math.E)); setNewInput(true); setResultKey(k => k + 1); setIsSecond(false); return; }
    if (fn === 'π') { setDisplay(String(Math.PI)); setNewInput(true); setResultKey(k => k + 1); setIsSecond(false); return; }
    if (fn === 'EE') {
      if (!display.includes('e') && display !== 'Error') {
        setDisplay(p => p + 'e'); setNewInput(false);
      }
      return;
    }
    if (BINARY_OPS.has(fn)) { handleOperator(fn); setIsSecond(false); return; }

    const fns: Record<string, (x: number) => number> = {
      'x²': x => x * x,
      'x³': x => x * x * x,
      'eˣ': x => Math.exp(x),
      '10ˣ': x => Math.pow(10, x),
      '1/x': x => x === 0 ? NaN : 1 / x,
      '²√x': x => x < 0 ? NaN : Math.sqrt(x),
      '³√x': x => Math.cbrt(x),
      'ln': x => x <= 0 ? NaN : Math.log(x),
      'log₁₀': x => x <= 0 ? NaN : Math.log10(x),
      'log₂x': x => x <= 0 ? NaN : Math.log2(x),
      'x!': x => factorial(x),
      'sin': x => Math.sin(x * toRad),
      'cos': x => Math.cos(x * toRad),
      'tan': x => Math.tan(x * toRad),
      'sin⁻¹': x => Math.asin(x) / toRad,
      'cos⁻¹': x => Math.acos(x) / toRad,
      'tan⁻¹': x => Math.atan(x) / toRad,
      'sinh': x => Math.sinh(x),
      'cosh': x => Math.cosh(x),
      'tanh': x => Math.tanh(x),
      'sinh⁻¹': x => Math.asinh(x),
      'cosh⁻¹': x => x < 1 ? NaN : Math.acosh(x),
      'tanh⁻¹': x => Math.abs(x) >= 1 ? NaN : Math.atanh(x),
    };
    if (fns[fn]) { applyUnary(fns[fn]); }
    setIsSecond(false);
  }, [display, memory, toRad, applyUnary, handleOperator, handleOpenParen, handleCloseParen]);

  const acLabel = !storedValue && (display === '0' || newInput) ? 'AC' : 'C';
  const sciRows = isSecond ? SCI_SECOND : SCI_NORMAL;
  const radLabel = isDegrees ? 'Rad' : 'Deg';
  const fontSize = getFontSize(display);

  const stdH = isScientific ? STD_SCI_H : BTN_SIZE;
  const stdR = isScientific ? STD_SCI_RADIUS : BTN_SIZE / 2;
  const stdGap = isScientific ? STD_SCI_GAP : BTN_GAP;

  const getBtnColors = (label: string, type: 'std' | 'op' | 'fn') => {
    if (type === 'op') return { bg: BTN_OP, fg: TEXT_WHITE };
    if (type === 'fn') return { bg: BTN_FN, fg: TEXT_WHITE };
    return { bg: BTN_NUM, fg: TEXT_WHITE };
  };

  const STANDARD_ROWS: { label: string; type: 'fn' | 'op' | 'num' }[][] = [
    [
      { label: '⌫', type: 'fn' },
      { label: acLabel, type: 'fn' },
      { label: '%', type: 'fn' },
      { label: '÷', type: 'op' },
    ],
    [
      { label: '7', type: 'num' },
      { label: '8', type: 'num' },
      { label: '9', type: 'num' },
      { label: '×', type: 'op' },
    ],
    [
      { label: '4', type: 'num' },
      { label: '5', type: 'num' },
      { label: '6', type: 'num' },
      { label: '−', type: 'op' },
    ],
    [
      { label: '1', type: 'num' },
      { label: '2', type: 'num' },
      { label: '3', type: 'num' },
      { label: '+', type: 'op' },
    ],
    [
      { label: '+/-', type: 'fn' },
      { label: '0', type: 'num' },
      { label: '.', type: 'num' },
      { label: '=', type: 'op' },
    ],
  ];

  return (
    <View style={[S.container, { paddingTop: topInset }]}>
      <StatusBar style="light" />

      <HistoryModal visible={showHistory} onClose={() => setShowHistory(false)} history={history} onClear={clearHistory} onSelect={v => { setDisplay(v); setStoredValue(''); setPendingOp(''); setActiveOp(''); setExprDisplay(''); setNewInput(true); setResultKey(k => k + 1); }} />
      <MenuModal visible={showMenu} onClose={() => setShowMenu(false)} isDegrees={isDegrees} onToggleDeg={() => { setIsDegrees(d => !d); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} onClearHistory={clearHistory} />

      {/* Top bar — always fixed at top */}
      <View style={S.topBar}>
        <Pressable onPress={() => setShowHistory(true)} style={({ pressed }) => [S.topBtn, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons name="list" size={24} color="rgba(255,255,255,0.5)" />
        </Pressable>
        <View style={S.topRight}>
          <Pressable onPress={() => setShowMenu(v => !v)} style={({ pressed }) => [S.topBtn, { opacity: pressed ? 0.6 : 1 }]}>
            <Feather name="more-vertical" size={22} color="rgba(255,255,255,0.5)" />
          </Pressable>
          <Pressable
            onPress={() => { setIsScientific(s => !s); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            style={({ pressed }) => [S.topBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name={isScientific ? 'calculator' : 'calculator-outline'} size={22} color={isScientific ? ORANGE : 'rgba(255,255,255,0.5)'} />
          </Pressable>
        </View>
      </View>

      {/* Display — fills remaining space */}
      <View style={S.displayWrap}>
        {isScientific && (
          <Text style={S.angleIndicator}>{isDegrees ? 'DEG' : 'RAD'}</Text>
        )}
        {exprDisplay ? (
          <Text style={S.exprText} numberOfLines={1} adjustsFontSizeToFit>{exprDisplay}</Text>
        ) : null}
        <Animated.Text
          key={resultKey}
          entering={FadeIn.duration(100)}
          style={[S.displayText, { fontSize }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.3}
        >
          {display}
        </Animated.Text>
      </View>

      {/* Button grid */}
      <View style={[S.grid, { paddingBottom: botInset + 6 }]}>
        {isScientific && (
          <View>
            {sciRows.map((row, ri) => (
              <View key={ri} style={[S.row, { gap: SCI_GAP, marginBottom: SCI_GAP }]}>
                {row.map(fn => {
                  const label = fn === 'Rad' ? radLabel : fn;
                  const is2nd = fn === '2ⁿᵈ' && isSecond;
                  const isMem = fn === 'mr' && memory !== 0;
                  return (
                    <CalcButton
                      key={fn}
                      label={label}
                      bgColor={is2nd ? BTN_SCI_2ND : isMem ? '#2A3A2A' : BTN_SCI}
                      textColor={is2nd ? ORANGE : isMem ? '#30D158' : 'rgba(255,255,255,0.85)'}
                      width={SCI_W} height={SCI_H} radius={SCI_RADIUS}
                      active={false}
                      onPress={() => handleSci(fn)}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        )}

        {STANDARD_ROWS.map((row, ri) => (
          <View key={ri} style={[S.row, { gap: stdGap, marginBottom: ri < STANDARD_ROWS.length - 1 ? stdGap : 0 }]}>
            {row.map(btn => {
              const isOp = btn.type === 'op';
              const isFn = btn.type === 'fn';
              const isActive = isOp && activeOp === btn.label;
              const bg = isOp ? BTN_OP : isFn ? BTN_FN : BTN_NUM;
              return (
                <CalcButton
                  key={btn.label}
                  label={btn.label === '⌫'
                    ? <Ionicons name="backspace-outline" size={isScientific ? 22 : 28} color={TEXT_WHITE} />
                    : btn.label}
                  bgColor={bg}
                  textColor={isOp ? TEXT_WHITE : isFn ? TEXT_WHITE : TEXT_WHITE}
                  width={BTN_SIZE}
                  height={stdH}
                  radius={stdR}
                  active={isActive}
                  onPress={() => {
                    if (btn.label === '⌫') { handleBackspace(); return; }
                    if (btn.type === 'op' && btn.label !== '=') { handleOperator(btn.label); return; }
                    if (btn.label === '=') { handleEquals(); return; }
                    if (btn.type === 'fn') { handleFunction(btn.label === 'AC' ? acLabel : btn.label); return; }
                    handleDigit(btn.label);
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD + 4, paddingVertical: 8,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  topBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  displayWrap: {
    flex: 1, paddingHorizontal: H_PAD + 8,
    paddingBottom: 10, alignItems: 'flex-end', justifyContent: 'flex-end',
    minHeight: 80,
  },
  angleIndicator: { color: ORANGE, fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 1.5, marginBottom: 2 },
  exprText: { color: 'rgba(255,255,255,0.35)', fontSize: 22, fontFamily: 'Inter_400Regular', textAlign: 'right', width: '100%', marginBottom: 2 },
  displayText: { color: '#fff', fontFamily: 'Inter_400Regular', textAlign: 'right', width: '100%', letterSpacing: -1 },
  grid: { paddingHorizontal: H_PAD },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 28, borderTopWidth: 1, borderColor: '#222' },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#333', alignSelf: 'center', marginTop: 10, marginBottom: 2 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1E1E1E' },
  sheetTitle: { color: '#fff', fontSize: 17, fontFamily: 'Inter_600SemiBold' },
  clearBtn: { color: ORANGE, fontSize: 15 },
  empty: { alignItems: 'center', paddingVertical: 44, gap: 10 },
  emptyTxt: { color: '#555', fontSize: 15, fontFamily: 'Inter_400Regular' },
  histItem: { paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1A1A1A' },
  histExpr: { color: 'rgba(255,255,255,0.38)', fontSize: 14, textAlign: 'right' },
  histResult: { color: '#fff', fontSize: 24, fontFamily: 'Inter_400Regular', textAlign: 'right' },
  menuOvl: { flex: 1, backgroundColor: 'transparent' },
  menuBox: { position: 'absolute', right: H_PAD, top: 76, backgroundColor: '#1C1C1E', borderRadius: 14, minWidth: 220, overflow: 'hidden', borderWidth: 1, borderColor: '#2C2C2E' },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  menuTxt: { color: '#fff', fontSize: 15, fontFamily: 'Inter_400Regular' },
  menuLine: { height: 1, backgroundColor: '#2C2C2E' },
});
