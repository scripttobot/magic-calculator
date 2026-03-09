import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useMagic, type Mapping } from '@/context/MagicContext';
import { VaultColors } from '@/constants/colors';

function MappingRow({ mapping, index }: { mapping: Mapping; index: number }) {
  const { removeMapping, updateMapping } = useMagic();
  const [editingInput, setEditingInput] = useState(mapping.input);
  const [editingOutput, setEditingOutput] = useState(mapping.output);

  const handleRemove = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Remove Mapping', 'Delete this entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => removeMapping(mapping.id),
      },
    ]);
  };

  const handleInputBlur = () => {
    if (editingInput.trim() !== mapping.input) {
      updateMapping(mapping.id, 'input', editingInput.trim());
    }
  };

  const handleOutputBlur = () => {
    if (editingOutput.trim() !== mapping.output) {
      updateMapping(mapping.id, 'output', editingOutput.trim());
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(300).springify()}
      style={styles.mappingRow}
    >
      <View style={styles.mappingRowHeader}>
        <Text style={styles.mappingLabel}>TRIGGER → RESPONSE</Text>
        <Pressable
          onPress={handleRemove}
          style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Feather name="trash-2" size={15} color={VaultColors.danger} />
        </Pressable>
      </View>

      <View style={styles.mappingFields}>
        <TextInput
          style={[styles.mappingInput, { flex: 1 }]}
          value={editingInput}
          onChangeText={setEditingInput}
          onBlur={handleInputBlur}
          placeholderTextColor={VaultColors.textSecondary}
          placeholder="Trigger (e.g. 1+1)"
          keyboardType="default"
          keyboardAppearance="dark"
          selectionColor={VaultColors.accent}
          returnKeyType="next"
        />
        <Ionicons name="arrow-forward" size={14} color={VaultColors.accent} style={styles.mappingArrow} />
        <TextInput
          style={[styles.mappingInput, { flex: 2 }]}
          value={editingOutput}
          onChangeText={setEditingOutput}
          onBlur={handleOutputBlur}
          placeholderTextColor={VaultColors.textSecondary}
          placeholder="Response text"
          keyboardAppearance="dark"
          selectionColor={VaultColors.accent}
          returnKeyType="done"
        />
      </View>
    </Animated.View>
  );
}

function AddMappingForm({ onAdded }: { onAdded: () => void }) {
  const { addMapping } = useMagic();
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const outputRef = useRef<TextInput>(null);

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handleAdd = () => {
    if (!input.trim() || !output.trim()) return;
    addMapping(input.trim(), output.trim());
    setInput('');
    setOutput('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onAdded();
  };

  const handlePressIn = () => { scale.value = withSpring(0.95, { damping: 10 }); };
  const handlePressOut = () => { scale.value = withSpring(1, { damping: 10 }); };

  const isValid = input.trim().length > 0 && output.trim().length > 0;

  return (
    <Animated.View entering={FadeInUp.duration(400).springify()} style={styles.addForm}>
      <Text style={styles.sectionTitle}>ADD MAPPING</Text>

      <TextInput
        style={styles.addInputFull}
        value={input}
        onChangeText={setInput}
        placeholder="Trigger  (e.g. 888, 1+1, 22+33)"
        placeholderTextColor={VaultColors.textSecondary}
        keyboardAppearance="dark"
        selectionColor={VaultColors.accent}
        returnKeyType="next"
        onSubmitEditing={() => outputRef.current?.focus()}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <View style={styles.addResponseRow}>
        <TextInput
          ref={outputRef}
          style={[styles.addInputFull, { flex: 1 }]}
          value={output}
          onChangeText={setOutput}
          placeholder="Response text to show"
          placeholderTextColor={VaultColors.textSecondary}
          keyboardAppearance="dark"
          selectionColor={VaultColors.accent}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <Pressable
          onPress={handleAdd}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={!isValid}
        >
          <Animated.View
            style={[
              styles.addBtn,
              { backgroundColor: isValid ? VaultColors.accent : VaultColors.toggleInactive },
              animStyle,
            ]}
          >
            <Ionicons name="add" size={22} color="#fff" />
          </Animated.View>
        </Pressable>
      </View>
    </Animated.View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { mappings, magicMode, toggleMagicMode } = useMagic();
  const scrollRef = useRef<ScrollView>(null);

  const topInset = Platform.OS === 'web' ? 67 : Math.max(insets.top, 24);
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 16);

  const handleClose = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const handleToggleMagic = () => {
    toggleMagicMode();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={topInset}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.vaultDot} />
            <Text style={styles.headerTitle}>Vault</Text>
          </View>
          <Pressable
            onPress={handleClose}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="close" size={22} color={VaultColors.text} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 100 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View entering={FadeInDown.duration(350).springify()} style={styles.section}>
            <Text style={styles.sectionTitle}>MAGIC MODE</Text>
            <View style={styles.magicToggleRow}>
              <View style={styles.magicToggleInfo}>
                <Text style={styles.magicToggleLabel}>
                  {magicMode ? 'Active' : 'Inactive'}
                </Text>
                <Text style={styles.magicToggleHint}>
                  Toggle via 200+200= or 300+300= on calculator
                </Text>
              </View>
              <Pressable
                onPress={handleToggleMagic}
                style={[
                  styles.toggleSwitch,
                  { backgroundColor: magicMode ? VaultColors.toggleActive : VaultColors.toggleInactive },
                ]}
              >
                <View style={[styles.toggleThumb, { alignSelf: magicMode ? 'flex-end' : 'flex-start' }]} />
              </Pressable>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(350).springify()} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>MAPPINGS</Text>
              <Text style={styles.sectionCount}>{mappings.length}</Text>
            </View>

            {mappings.length === 0 ? (
              <View style={styles.emptyState}>
                <Feather name="layers" size={28} color={VaultColors.textSecondary} />
                <Text style={styles.emptyText}>No mappings yet</Text>
                <Text style={styles.emptySubtext}>Add triggers below to get started</Text>
              </View>
            ) : (
              <View style={styles.mappingsList}>
                {mappings.map((m, i) => (
                  <MappingRow key={m.id} mapping={m} index={i} />
                ))}
              </View>
            )}
          </Animated.View>

          <AddMappingForm onAdded={scrollToBottom} />
        </ScrollView>

        <Animated.View
          entering={FadeInUp.delay(200).duration(350).springify()}
          style={[styles.footer, { paddingBottom: bottomInset + 16 }]}
        >
          <Pressable
            onPress={handleClose}
            style={({ pressed }) => [styles.hideBtn, { opacity: pressed ? 0.8 : 1 }]}
          >
            <Ionicons name="lock-closed" size={16} color={VaultColors.text} style={{ marginRight: 8 }} />
            <Text style={styles.hideBtnText}>Lock & Hide Settings</Text>
          </Pressable>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: VaultColors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: VaultColors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  vaultDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: VaultColors.accent,
  },
  headerTitle: {
    color: VaultColors.text,
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.5,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: VaultColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 24,
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: VaultColors.textSecondary,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.5,
  },
  sectionCount: {
    color: VaultColors.accent,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1,
  },
  magicToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VaultColors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 16,
  },
  magicToggleInfo: {
    flex: 1,
    gap: 4,
  },
  magicToggleLabel: {
    color: VaultColors.text,
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  magicToggleHint: {
    color: VaultColors.textSecondary,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    lineHeight: 16,
  },
  toggleSwitch: {
    width: 52,
    height: 30,
    borderRadius: 15,
    padding: 3,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  mappingsList: {
    gap: 10,
  },
  mappingRow: {
    backgroundColor: VaultColors.surface,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  mappingRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mappingFields: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mappingArrow: {
    flexShrink: 0,
  },
  mappingInput: {
    color: VaultColors.text,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    backgroundColor: VaultColors.inputBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 0,
  },
  mappingLabel: {
    color: VaultColors.textSecondary,
    fontSize: 9,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.2,
  },
  deleteBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
    backgroundColor: VaultColors.surface,
    borderRadius: 14,
  },
  emptyText: {
    color: VaultColors.text,
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  emptySubtext: {
    color: VaultColors.textSecondary,
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  addForm: {
    gap: 10,
    backgroundColor: VaultColors.surface,
    borderRadius: 14,
    padding: 16,
  },
  addInputFull: {
    color: VaultColors.text,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    backgroundColor: VaultColors.inputBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  addResponseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: VaultColors.border,
    backgroundColor: VaultColors.bg,
  },
  hideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: VaultColors.surface,
    borderRadius: 12,
    paddingVertical: 14,
  },
  hideBtnText: {
    color: VaultColors.text,
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
