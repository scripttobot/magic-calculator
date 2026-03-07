import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
  ZoomIn,
  ZoomOut,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMagic } from '@/context/MagicContext';
import { CalcColors } from '@/constants/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BUTTON_GAP = 12;
const H_PADDING = 16;
const BUTTON_SIZE = Math.floor((SCREEN_WIDTH - H_PADDING * 2 - BUTTON_GAP * 3) / 4);

type BtnType = 'function' | 'operator' | 'number';

type ButtonDef = {
  label: string;
  type: BtnType;
  wide?: boolean;
};

const BUTTONS: ButtonDef[][] = [
  [
    { label: 'AC', type: 'function' },
    { label: '+/-', type: 'function' },
    { label: '%', type: 'function' },
    { label: '÷', type: 'operator' },
  ],
  [
    { label: '7', type: 'number' },
    { label: '8', type: 'number' },
    { label: '9', type: 'number' },
    { label: '×', type: 'operator' },
  ],
  [
    { label: '4', type: 'number' },
    { label: '5', type: 'number' },
    { label: '6', type: 'number' },
    { label: '−', type: 'operator' },
  ],
  [
    { label: '1', type: 'number' },
    { label: '2', type: 'number' },
    { label: '3', type: 'number' },
    { label: '+', type: 'operator' },
  ],
  [
    { label: '0', type: 'number', wide: true },
    { label: '.', type: 'number' },
    { label: '=', type: 'operator' },
  ],
];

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
    default: return b;
  }
  if (!isFinite(result)) return 'Error';
  const formatted = parseFloat(result.toPrecision(10));
  return String(formatted);
}

function getDisplayFontSize(value: string): number {
  const len = value.replace('-', '').length;
  if (len <= 6) return 88;
  if (len <= 9) return 64;
  if (len <= 12) return 44;
  return 32;
}

function CalcButton({
  label,
  type,
  wide = false,
  active = false,
  onPress,
}: {
  label: string;
  type: BtnType;
  wide?: boolean;
  active?: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.value = withSpring(0.88, { damping: 10, stiffness: 500 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const handlePressOut = useCallback(() => {
    scale.value = withSpring(1.0, { damping: 12, stiffness: 400 });
  }, []);

  let bgColor = CalcColors.btnNumber;
  let textColor = CalcColors.btnNumberText;

  if (type === 'function') {
    bgColor = CalcColors.btnFunction;
    textColor = CalcColors.btnFunctionText;
  } else if (type === 'operator') {
    bgColor = active ? CalcColors.btnOperatorActive : CalcColors.btnOperator;
    textColor = active ? CalcColors.btnOperatorActiveText : CalcColors.btnOperatorText;
  }

  const btnWidth = wide ? BUTTON_SIZE * 2 + BUTTON_GAP : BUTTON_SIZE;
  const fontSize = label === '+/-' ? 26 : type === 'operator' ? 34 : 36;

  return (
    <Pressable onPress={onPress} onPressIn={handlePressIn} onPressOut={handlePressOut}>
      <Animated.View
        style={[
          {
            width: btnWidth,
            height: BUTTON_SIZE,
            borderRadius: BUTTON_SIZE / 2,
            backgroundColor: bgColor,
            alignItems: wide ? 'flex-start' : 'center',
            justifyContent: 'center',
            paddingLeft: wide ? BUTTON_SIZE / 2 - (fontSize / 2 - 4) : 0,
          },
          animStyle,
        ]}
      >
        <Text
          style={{
            color: textColor,
            fontSize,
            fontFamily: 'Inter_400Regular',
            lineHeight: fontSize + 4,
          }}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export default function CalculatorScreen() {
  const insets = useSafeAreaInsets();
  const { magicMode, toggleMagicMode, checkMapping } = useMagic();

  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState('');
  const [pendingOp, setPendingOp] = useState('');
  const [newInput, setNewInput] = useState(true);
  const [activeOp, setActiveOp] = useState('');
  const [resultKey, setResultKey] = useState(0);
  const [isSpecialResult, setIsSpecialResult] = useState(false);

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  const handleDigit = useCallback(
    (digit: string) => {
      setIsSpecialResult(false);
      setActiveOp('');
      if (newInput) {
        setDisplay(digit === '.' ? '0.' : digit === '0' ? '0' : digit);
        setNewInput(false);
      } else {
        if (digit === '.' && display.includes('.')) return;
        if (display === '0' && digit !== '.') {
          setDisplay(digit);
        } else {
          const digitCount = display.replace('-', '').replace('.', '').length;
          if (digitCount >= 9) return;
          setDisplay(prev => prev + digit);
        }
      }
    },
    [newInput, display]
  );

  const handleOperator = useCallback(
    (op: string) => {
      setIsSpecialResult(false);
      if (storedValue && pendingOp && !newInput) {
        const result = evaluate(storedValue, pendingOp, display);
        const next = result === 'Error' ? '' : result;
        setStoredValue(next);
        setDisplay(next || display);
        setResultKey(k => k + 1);
      } else {
        setStoredValue(display);
      }
      setPendingOp(op);
      setActiveOp(op);
      setNewInput(true);
    },
    [storedValue, pendingOp, display, newInput]
  );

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
      setResultKey(k => k + 1);
      setStoredValue('');
      setPendingOp('');
      setActiveOp('');
      setNewInput(true);
      setTimeout(() => router.push('/settings'), 50);
      return;
    }

    if (expr === '200+200' || expr === '300+300') {
      toggleMagicMode();
      const mathResult = evaluate(stored, op, current);
      setDisplay(mathResult);
      setResultKey(k => k + 1);
      setStoredValue('');
      setPendingOp('');
      setActiveOp('');
      setNewInput(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }

    const magicResult = checkMapping(expr);
    if (magicResult !== null) {
      setDisplay(magicResult);
      setIsSpecialResult(true);
      setResultKey(k => k + 1);
      setStoredValue('');
      setPendingOp('');
      setActiveOp('');
      setNewInput(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      return;
    }

    if (!op || !stored) {
      setResultKey(k => k + 1);
      setNewInput(true);
      return;
    }

    const result = evaluate(stored, op, current);
    setDisplay(result);
    setResultKey(k => k + 1);
    setStoredValue('');
    setPendingOp('');
    setActiveOp('');
    setNewInput(true);
  }, [pendingOp, storedValue, display, checkMapping, toggleMagicMode]);

  const handleFunction = useCallback(
    (fn: string) => {
      setIsSpecialResult(false);
      if (fn === 'AC' || fn === 'C') {
        setDisplay('0');
        setStoredValue('');
        setPendingOp('');
        setActiveOp('');
        setNewInput(true);
      } else if (fn === '+/-') {
        if (display === '0' || display === 'Error') return;
        setDisplay(prev => (prev.startsWith('-') ? prev.slice(1) : '-' + prev));
      } else if (fn === '%') {
        const val = parseFloat(display);
        if (isNaN(val)) return;
        setDisplay(String(val / 100));
      }
    },
    [display]
  );

  const handleButton = useCallback(
    (label: string, type: BtnType) => {
      if (type === 'number') {
        handleDigit(label);
      } else if (type === 'operator') {
        if (label === '=') {
          handleEquals();
        } else {
          handleOperator(label);
        }
      } else {
        handleFunction(label);
      }
    },
    [handleDigit, handleEquals, handleOperator, handleFunction]
  );

  const acLabel = !storedValue && (display === '0' || newInput) ? 'AC' : 'C';

  const fontSize = isSpecialResult ? 44 : getDisplayFontSize(display);

  return (
    <View
      style={[
        styles.container,
        { paddingTop: topInset, paddingBottom: bottomInset + 8 },
      ]}
    >
      <StatusBar style="light" />

      {magicMode && (
        <Animated.View
          entering={ZoomIn.duration(400).springify()}
          exiting={ZoomOut.duration(300)}
          style={[styles.magicDot, { top: topInset + 10 }]}
        />
      )}

      <View style={styles.displayArea}>
        {storedValue && pendingOp && newInput ? (
          <Text style={styles.expressionText}>
            {storedValue} {pendingOp}
          </Text>
        ) : null}
        <Animated.Text
          key={resultKey}
          entering={FadeIn.duration(120)}
          style={[
            styles.displayText,
            {
              fontSize,
              color: isSpecialResult ? CalcColors.magicAccent : CalcColors.displayText,
              letterSpacing: isSpecialResult ? 0 : -2,
            },
          ]}
          adjustsFontSizeToFit
          numberOfLines={1}
          minimumFontScale={0.3}
        >
          {display}
        </Animated.Text>
      </View>

      <View style={[styles.buttonGrid, { paddingBottom: 0 }]}>
        {BUTTONS.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.row}>
            {row.map(btn => {
              const label = btn.label === 'AC' ? acLabel : btn.label;
              const isActive = btn.type === 'operator' && activeOp === btn.label;
              return (
                <CalcButton
                  key={btn.label}
                  label={label}
                  type={btn.type}
                  wide={!!btn.wide}
                  active={isActive}
                  onPress={() =>
                    handleButton(
                      btn.label === 'AC' ? label : btn.label,
                      btn.type
                    )
                  }
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: CalcColors.bg,
    justifyContent: 'flex-end',
  },
  displayArea: {
    paddingHorizontal: H_PADDING + 8,
    paddingBottom: 12,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    minHeight: 150,
  },
  expressionText: {
    color: '#666666',
    fontSize: 22,
    fontFamily: 'Inter_400Regular',
    marginBottom: 4,
  },
  displayText: {
    color: CalcColors.displayText,
    fontFamily: 'Inter_400Regular',
    textAlign: 'right',
    width: '100%',
  },
  buttonGrid: {
    paddingHorizontal: H_PADDING,
    gap: BUTTON_GAP,
  },
  row: {
    flexDirection: 'row',
    gap: BUTTON_GAP,
    alignItems: 'center',
  },
  magicDot: {
    position: 'absolute',
    right: 18,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: CalcColors.magicAccent,
    zIndex: 10,
  },
});
