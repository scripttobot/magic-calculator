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
  ZoomIn,
  ZoomOut,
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
import { CalcColors } from '@/constants/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BTN_GAP = 12;
const H_PAD = 16;
const BTN_SIZE = Math.floor((SCREEN_WIDTH - H_PAD * 2 - BTN_GAP * 3) / 4);
const SCI_GAP = 8;
const SCI_BTN_W = Math.floor((SCREEN_WIDTH - H_PAD * 2 - SCI_GAP * 4) / 5);
const SCI_BTN_H = 46;

const HISTORY_KEY = '@calc_history_v2';

type HistoryEntry = { id: string; expression: string; result: string; ts: number };
type BtnType = 'function' | 'operator' | 'number' | 'scientific';

function formatWithCommas(value: string): string {
  if (!value || value === 'Error') return value;
  const isNeg = value.startsWith('-');
  const str = isNeg ? value.slice(1) : value;
  const [intPart, decPart] = str.split('.');
  const formatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (isNeg ? '-' : '') + formatted + (decPart !== undefined ? '.' + decPart : '');
}

function getDisplayFontSize(value: string): number {
  const len = value.length;
  if (len <= 5) return 88;
  if (len <= 8) return 72;
  if (len <= 11) return 52;
  if (len <= 15) return 40;
  return 30;
}

function evaluate(a: string, op: string, b: string): string {
  const numA = parseFloat(a);
  const numB = parseFloat(b);
  if (isNaN(numA) || isNaN(numB)) return 'Error';
  let result: number;
  switch (op) {
    case '+': result = numA + numB; break;
    case '−': result = numA - numB; break;
    case '×': result = numA * numB; break;
    case '÷':
      if (numB === 0) return 'Error';
      result = numA / numB;
      break;
    case 'xʸ': result = Math.pow(numA, numB); break;
    default: return b;
  }
  if (!isFinite(result) || isNaN(result)) return 'Error';
  return String(parseFloat(result.toPrecision(10)));
}

function factorial(n: number): number {
  if (n < 0 || n > 170 || !Number.isInteger(n)) return NaN;
  if (n === 0 || n === 1) return 1;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function applyScientific(fn: string, value: string, isDeg: boolean): string {
  const num = parseFloat(value);
  if (isNaN(num)) return 'Error';
  const toRad = isDeg ? (Math.PI / 180) : 1;
  let result: number;
  switch (fn) {
    case 'sin': result = Math.sin(num * toRad); break;
    case 'cos': result = Math.cos(num * toRad); break;
    case 'tan': result = Math.tan(num * toRad); break;
    case 'sin⁻¹': result = Math.asin(num) / toRad; break;
    case 'cos⁻¹': result = Math.acos(num) / toRad; break;
    case 'tan⁻¹': result = Math.atan(num) / toRad; break;
    case 'log': if (num <= 0) return 'Error'; result = Math.log10(num); break;
    case 'ln': if (num <= 0) return 'Error'; result = Math.log(num); break;
    case '√': if (num < 0) return 'Error'; result = Math.sqrt(num); break;
    case 'x²': result = num * num; break;
    case 'n!': result = factorial(num); break;
    case '1/x': if (num === 0) return 'Error'; result = 1 / num; break;
    case 'π': return String(Math.PI);
    case 'e': return String(Math.E);
    default: return value;
  }
  if (!isFinite(result) || isNaN(result)) return 'Error';
  return String(parseFloat(result.toPrecision(10)));
}

function CalcButton({
  label,
  type,
  active = false,
  onPress,
  onLongPress,
}: {
  label: string | React.ReactNode;
  type: BtnType;
  active?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = useCallback(() => {
    scale.value = withSpring(0.88, { damping: 10, stiffness: 500 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);
  const handlePressOut = useCallback(() => {
    scale.value = withSpring(1.0, { damping: 12, stiffness: 400 });
  }, []);

  let bgColor = CalcColors.btnNumber;
  let textColor = CalcColors.btnNumberText;
  if (type === 'function') { bgColor = '#505050'; textColor = '#FFFFFF'; }
  else if (type === 'operator') {
    bgColor = active ? CalcColors.btnOperatorActive : CalcColors.btnOperator;
    textColor = active ? CalcColors.btnOperatorActiveText : CalcColors.btnOperatorText;
  }

  const labelStr = typeof label === 'string' ? label : '';
  const fontSize = labelStr.length > 3 ? 18 : labelStr === '+/-' ? 24 : 34;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
    >
      <Animated.View
        style={[
          {
            width: BTN_SIZE,
            height: BTN_SIZE,
            borderRadius: BTN_SIZE / 2,
            backgroundColor: bgColor,
            alignItems: 'center',
            justifyContent: 'center',
          },
          animStyle,
        ]}
      >
        {typeof label === 'string' ? (
          <Text style={{ color: textColor, fontSize, fontFamily: 'Inter_400Regular' }}>
            {label}
          </Text>
        ) : (
          label
        )}
      </Animated.View>
    </Pressable>
  );
}

function SciButton({
  label,
  onPress,
  highlighted = false,
}: {
  label: string;
  onPress: () => void;
  highlighted?: boolean;
}) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withSpring(0.88, { damping: 10, stiffness: 500 });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }}
      onPressOut={() => { scale.value = withSpring(1.0, { damping: 12, stiffness: 400 }); }}
    >
      <Animated.View
        style={[
          {
            width: SCI_BTN_W,
            height: SCI_BTN_H,
            borderRadius: 10,
            backgroundColor: highlighted ? '#4A4A4A' : '#2A2A2A',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: highlighted ? 1 : 0,
            borderColor: CalcColors.magicAccent,
          },
          animStyle,
        ]}
      >
        <Text style={{ color: '#E0E0E0', fontSize: 13, fontFamily: 'Inter_500Medium' }}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

function HistoryModal({
  visible,
  onClose,
  history,
  onClear,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  history: HistoryEntry[];
  onClear: () => void;
  onSelect: (result: string) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
        <Animated.View
          entering={SlideInDown.duration(300).springify()}
          exiting={SlideOutDown.duration(250)}
          style={styles.historySheet}
        >
          <TouchableOpacity activeOpacity={1}>
            <View style={styles.historyHandle} />
            <View style={styles.historyHeader}>
              <Text style={styles.historyTitle}>History</Text>
              {history.length > 0 && (
                <Pressable onPress={onClear} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                  <Text style={styles.clearText}>Clear</Text>
                </Pressable>
              )}
            </View>
            {history.length === 0 ? (
              <View style={styles.historyEmpty}>
                <Feather name="clock" size={32} color="#444" />
                <Text style={styles.historyEmptyText}>No calculations yet</Text>
              </View>
            ) : (
              <FlatList
                data={history}
                keyExtractor={item => item.id}
                style={{ maxHeight: 400 }}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => { onSelect(item.result); onClose(); }}
                    style={({ pressed }) => [styles.historyItem, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Text style={styles.historyExpr}>{item.expression}</Text>
                    <Text style={styles.historyResult}>= {item.result}</Text>
                  </Pressable>
                )}
              />
            )}
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
}

function MenuDropdown({
  visible,
  onClose,
  isDegrees,
  onToggleDegrees,
  onClearHistory,
}: {
  visible: boolean;
  onClose: () => void;
  isDegrees: boolean;
  onToggleDegrees: () => void;
  onClearHistory: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={styles.menuDropdown}>
          <Animated.View entering={FadeIn.duration(150)}>
            <Pressable
              style={styles.menuItem}
              onPress={() => { onToggleDegrees(); onClose(); }}
            >
              <Ionicons name="compass-outline" size={18} color="#fff" style={{ marginRight: 10 }} />
              <Text style={styles.menuItemText}>
                {isDegrees ? 'Switch to Radians' : 'Switch to Degrees'}
              </Text>
            </Pressable>
            <View style={styles.menuDivider} />
            <Pressable
              style={styles.menuItem}
              onPress={() => { onClearHistory(); onClose(); }}
            >
              <Feather name="trash-2" size={18} color="#FF453A" style={{ marginRight: 10 }} />
              <Text style={[styles.menuItemText, { color: '#FF453A' }]}>Clear History</Text>
            </Pressable>
            <View style={styles.menuDivider} />
            <Pressable
              style={styles.menuItem}
              onPress={() => { router.push('/settings'); onClose(); }}
            >
              <Ionicons name="lock-closed-outline" size={18} color="#888" style={{ marginRight: 10 }} />
              <Text style={[styles.menuItemText, { color: '#888' }]}>Vault</Text>
            </Pressable>
          </Animated.View>
        </TouchableOpacity>
      </Pressable>
    </Modal>
  );
}

const SCI_ROW1_NORMAL = ['sin', 'cos', 'tan', 'π', 'e'];
const SCI_ROW1_SECOND = ['sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'n!', '1/x'];
const SCI_ROW2 = ['√', 'x²', 'ln', 'log', 'xʸ'];

const STANDARD_ROWS = [
  ['AC', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['+/-', '0', '.', '='],
];

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { magicMode, toggleMagicMode, checkMapping } = useMagic();

  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState('');
  const [pendingOp, setPendingOp] = useState('');
  const [newInput, setNewInput] = useState(true);
  const [activeOp, setActiveOp] = useState('');
  const [resultKey, setResultKey] = useState(0);
  const [expressionDisplay, setExpressionDisplay] = useState('');

  const [isScientific, setIsScientific] = useState(false);
  const [isSecond, setIsSecond] = useState(false);
  const [isDegrees, setIsDegrees] = useState(true);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY).then(d => {
      if (d) setHistory(JSON.parse(d));
    }).catch(() => {});
  }, []);

  const saveHistory = useCallback(async (expr: string, result: string) => {
    if (result === 'Error') return;
    const entry: HistoryEntry = { id: Date.now().toString() + Math.random().toString(36).slice(2), expression: expr, result, ts: Date.now() };
    setHistory(prev => {
      const updated = [entry, ...prev].slice(0, 50);
      AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await AsyncStorage.removeItem(HISTORY_KEY);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const handleDigit = useCallback((digit: string) => {
    setActiveOp('');
    if (newInput) {
      setDisplay(digit === '.' ? '0.' : digit === '0' ? '0' : digit);
      setNewInput(false);
    } else {
      if (digit === '.' && display.includes('.')) return;
      if (display === '0' && digit !== '.') { setDisplay(digit); return; }
      const clean = display.replace('-', '').replace('.', '').replace(',', '');
      if (clean.length >= 9) return;
      setDisplay(prev => prev + digit);
    }
  }, [newInput, display]);

  const handleBackspace = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (newInput || display === 'Error') {
      setDisplay('0');
      setNewInput(true);
      return;
    }
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
      setNewInput(true);
    } else {
      setDisplay(prev => prev.slice(0, -1));
    }
  }, [newInput, display]);

  const handleOperator = useCallback((op: string) => {
    if (storedValue && pendingOp && !newInput) {
      const result = evaluate(storedValue, pendingOp, display);
      const next = result === 'Error' ? '' : result;
      setStoredValue(next || display);
      setDisplay(next || display);
      setResultKey(k => k + 1);
      setExpressionDisplay(formatWithCommas(next || display) + op);
    } else {
      setStoredValue(display);
      setExpressionDisplay(formatWithCommas(display) + op);
    }
    setPendingOp(op);
    setActiveOp(op);
    setNewInput(true);
  }, [storedValue, pendingOp, display, newInput]);

  const handleEquals = useCallback(() => {
    const current = display;
    const stored = storedValue;
    const op = pendingOp;

    let expr: string;
    if (!op || !stored) {
      expr = current.replace(/\s/g, '');
    } else {
      expr = `${stored}${op}${current}`.replace(/\s/g, '');
    }

    if (expr === '100+100') {
      const mathResult = evaluate(stored, op, current);
      setDisplay(mathResult === 'Error' ? '200' : mathResult);
      setExpressionDisplay(formatWithCommas(stored) + op + formatWithCommas(current));
      setResultKey(k => k + 1);
      setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
      setTimeout(() => router.push('/settings'), 60);
      return;
    }

    if (expr === '200+200' || expr === '300+300') {
      toggleMagicMode();
      const mathResult = evaluate(stored, op, current);
      setDisplay(mathResult);
      setExpressionDisplay(formatWithCommas(stored) + op + formatWithCommas(current));
      setResultKey(k => k + 1);
      setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }

    const magicResult = checkMapping(expr);
    if (magicResult !== null) {
      setDisplay(magicResult);
      setExpressionDisplay('');
      setResultKey(k => k + 1);
      setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      return;
    }

    if (!op || !stored) {
      setResultKey(k => k + 1);
      setNewInput(true);
      return;
    }

    const result = evaluate(stored, op, current);
    const fullExpr = `${formatWithCommas(stored)}${op}${formatWithCommas(current)}`;
    setDisplay(result);
    setExpressionDisplay(fullExpr);
    setResultKey(k => k + 1);
    setStoredValue(''); setPendingOp(''); setActiveOp(''); setNewInput(true);
    saveHistory(fullExpr, result);
  }, [pendingOp, storedValue, display, checkMapping, toggleMagicMode, saveHistory]);

  const handleFunction = useCallback((fn: string) => {
    if (fn === 'AC' || fn === 'C') {
      setDisplay('0'); setStoredValue(''); setPendingOp('');
      setActiveOp(''); setNewInput(true); setExpressionDisplay('');
    } else if (fn === '+/-') {
      if (display === '0' || display === 'Error') return;
      setDisplay(prev => prev.startsWith('-') ? prev.slice(1) : '-' + prev);
    } else if (fn === '%') {
      const val = parseFloat(display);
      if (isNaN(val)) return;
      setDisplay(String(val / 100));
    }
  }, [display]);

  const handleScientific = useCallback((fn: string) => {
    if (fn === 'xʸ') {
      handleOperator('xʸ');
      return;
    }
    const result = applyScientific(fn, display, isDegrees);
    setDisplay(result);
    setExpressionDisplay(`${fn}(${formatWithCommas(display)})`);
    setResultKey(k => k + 1);
    setNewInput(true);
    setIsSecond(false);
  }, [display, isDegrees, handleOperator]);

  const handleFromHistory = useCallback((result: string) => {
    setDisplay(result);
    setStoredValue('');
    setPendingOp('');
    setActiveOp('');
    setExpressionDisplay('');
    setNewInput(true);
    setResultKey(k => k + 1);
  }, []);

  const acLabel = !storedValue && (display === '0' || newInput) ? 'AC' : 'C';

  const getButtonType = (label: string): BtnType => {
    if (['÷', '×', '−', '+', '=', 'xʸ'].includes(label)) return 'operator';
    if (['AC', 'C', '+/-', '%'].includes(label)) return 'function';
    return 'number';
  };

  const sciRow1 = isSecond ? SCI_ROW1_SECOND : SCI_ROW1_NORMAL;
  const mainDisplayFontSize = getDisplayFontSize(display);

  const backspaceIcon = (
    <Ionicons name="backspace-outline" size={28} color="#FFFFFF" />
  );

  return (
    <View style={[styles.container, { paddingTop: topInset, paddingBottom: bottomInset + 6 }]}>
      <StatusBar style="light" />

      <MenuDropdown
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        isDegrees={isDegrees}
        onToggleDegrees={() => { setIsDegrees(d => !d); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
        onClearHistory={clearHistory}
      />

      <HistoryModal
        visible={showHistory}
        onClose={() => setShowHistory(false)}
        history={history}
        onClear={clearHistory}
        onSelect={handleFromHistory}
      />

      <View style={styles.topBar}>
        <Pressable
          onPress={() => setShowHistory(true)}
          style={({ pressed }) => [styles.topBarBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="list" size={24} color="rgba(255,255,255,0.55)" />
        </Pressable>
        <View style={styles.topBarRight}>
          {magicMode && (
            <Animated.View entering={ZoomIn.duration(400)} exiting={ZoomOut.duration(300)} style={styles.magicDot} />
          )}
          <Pressable
            onPress={() => setShowMenu(v => !v)}
            style={({ pressed }) => [styles.topBarBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="more-vertical" size={22} color="rgba(255,255,255,0.55)" />
          </Pressable>
          <Pressable
            onPress={() => { setIsScientific(s => !s); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            style={({ pressed }) => [styles.topBarBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons
              name={isScientific ? 'calculator' : 'calculator-outline'}
              size={22}
              color={isScientific ? CalcColors.magicAccent : 'rgba(255,255,255,0.55)'}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.displayArea}>
        {isScientific && (
          <Text style={styles.angleMode}>{isDegrees ? 'DEG' : 'RAD'}</Text>
        )}
        {expressionDisplay ? (
          <Text style={styles.expressionText} numberOfLines={1} adjustsFontSizeToFit>
            {expressionDisplay}
          </Text>
        ) : null}
        <Animated.Text
          key={resultKey}
          entering={FadeIn.duration(100)}
          style={[styles.displayText, { fontSize: mainDisplayFontSize }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.3}
        >
          {display}
        </Animated.Text>
      </View>

      <View style={[styles.buttonGrid, { gap: BTN_GAP }]}>
        {isScientific && (
          <>
            <View style={[styles.sciRow, { gap: SCI_GAP }]}>
              <Pressable
                onPress={() => { setIsSecond(s => !s); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
              >
                <Animated.View style={[styles.sciBtn2nd, isSecond && styles.sciBtn2ndActive]}>
                  <Text style={[styles.sciBtnText, isSecond && { color: CalcColors.magicAccent }]}>2ⁿᵈ</Text>
                </Animated.View>
              </Pressable>
              {sciRow1.map(fn => (
                <SciButton key={fn} label={fn} onPress={() => handleScientific(fn)} />
              ))}
            </View>
            <View style={[styles.sciRow, { gap: SCI_GAP }]}>
              {SCI_ROW2.map(fn => (
                <SciButton key={fn} label={fn} highlighted={fn === 'xʸ'} onPress={() => handleScientific(fn)} />
              ))}
            </View>
          </>
        )}

        <View style={[styles.row, { gap: BTN_GAP }]}>
          <CalcButton
            label={backspaceIcon}
            type="function"
            onPress={handleBackspace}
            onLongPress={() => { handleFunction('AC'); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); }}
          />
          <CalcButton label={acLabel} type="function" onPress={() => handleFunction(acLabel)} />
          <CalcButton label="%" type="function" onPress={() => handleFunction('%')} />
          <CalcButton label="÷" type="operator" active={activeOp === '÷'} onPress={() => handleOperator('÷')} />
        </View>

        {[['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+']].map((row, ri) => (
          <View key={ri} style={[styles.row, { gap: BTN_GAP }]}>
            {row.map(label => {
              const t = getButtonType(label);
              return (
                <CalcButton
                  key={label}
                  label={label}
                  type={t}
                  active={t === 'operator' && activeOp === label}
                  onPress={() => t === 'operator' ? handleOperator(label) : handleDigit(label)}
                />
              );
            })}
          </View>
        ))}

        <View style={[styles.row, { gap: BTN_GAP }]}>
          <CalcButton label="+/-" type="function" onPress={() => handleFunction('+/-')} />
          <CalcButton label="0" type="number" onPress={() => handleDigit('0')} />
          <CalcButton label="." type="number" onPress={() => handleDigit('.')} />
          <CalcButton label="=" type="operator" active={false} onPress={handleEquals} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'flex-end',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD + 4,
    paddingBottom: 4,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  topBarBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  magicDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: CalcColors.magicAccent,
    marginRight: 4,
  },
  displayArea: {
    paddingHorizontal: H_PAD + 8,
    paddingBottom: 12,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    minHeight: 140,
  },
  angleMode: {
    color: '#FF9500',
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  expressionText: {
    color: 'rgba(255,255,255,0.38)',
    fontSize: 22,
    fontFamily: 'Inter_400Regular',
    marginBottom: 4,
    textAlign: 'right',
    width: '100%',
  },
  displayText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_400Regular',
    textAlign: 'right',
    width: '100%',
    letterSpacing: -1,
  },
  buttonGrid: {
    paddingHorizontal: H_PAD,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sciRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sciBtn2nd: {
    width: SCI_BTN_W,
    height: SCI_BTN_H,
    borderRadius: 10,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sciBtn2ndActive: {
    backgroundColor: '#3A3A2A',
    borderWidth: 1,
    borderColor: CalcColors.magicAccent,
  },
  sciBtnText: {
    color: '#E0E0E0',
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  menuDropdown: {
    position: 'absolute',
    right: H_PAD,
    top: 80,
    backgroundColor: '#1C1C1E',
    borderRadius: 14,
    minWidth: 220,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuItemText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#2C2C2E',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  historySheet: {
    backgroundColor: '#111111',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 32,
    minHeight: 200,
    borderTopWidth: 1,
    borderColor: '#222',
  },
  historyHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#333',
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  historyTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  clearText: {
    color: '#FF9500',
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  historyItem: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  historyExpr: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'right',
  },
  historyResult: {
    color: '#FFFFFF',
    fontSize: 24,
    fontFamily: 'Inter_400Regular',
    textAlign: 'right',
    marginTop: 2,
  },
  historyEmpty: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  historyEmptyText: {
    color: '#555',
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
});
