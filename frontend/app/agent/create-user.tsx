import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInRight, FadeOutLeft, FadeInDown } from 'react-native-reanimated';
import { theme } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import { StepIndicator } from '../../components/Shared/StepIndicator';

// Türkçe karakter sadeleştirme
const turkishToAscii = (str: string) =>
  str.replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o')
    .replace(/ş/g, 's').replace(/ü/g, 'u').replace(/Ç/g, 'C').replace(/Ğ/g, 'G')
    .replace(/İ/g, 'I').replace(/Ö/g, 'O').replace(/Ş/g, 'S').replace(/Ü/g, 'U');

const createUsername = (fullName: string) => {
  const parts = fullName.trim().toLowerCase().split(/\s+/);
  const base = parts.length >= 2
    ? turkishToAscii(parts[0].slice(0, 3) + parts[parts.length - 1].slice(0, 3))
    : turkishToAscii(parts[0].slice(0, 6));
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return base + suffix;
};

export default function CreateUserScreen() {
  const params = useLocalSearchParams();
  const typeParam = Array.isArray(params.type) ? params.type[0] : params.type;
  const userType = typeParam || 'landlord';

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [focused, setFocused] = useState<string | null>(null);

  const getTitle = () => userType === 'landlord' ? tr.users.addLandlord : tr.users.addTenant;
  const getUserTypeLabel = () => userType === 'landlord' ? tr.users.landlord : tr.users.tenant;

  // Ad soyad değiştikçe otomatik kullanıcı adı üret
  useEffect(() => {
    if (fullName.trim().length >= 3) {
      setUsername(createUsername(fullName));
    } else {
      setUsername('');
    }
  }, [fullName]);

  const regenerateUsername = () => {
    if (!fullName.trim()) {
      Alert.alert(tr.common.error, tr.users.fullNamePlaceholder);
      return;
    }
    const newUsername = createUsername(fullName);
    setUsername(newUsername);
  };

  const handleNext = () => {
    if (step === 1) {
      if (!fullName.trim()) {
        Alert.alert(tr.common.error, tr.users.fullNamePlaceholder);
        return;
      }
      setStep(2);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      router.back();
    }
  };

  const handleCreate = async () => {
    if (!fullName.trim() || !username.trim() || !password.trim()) {
      Alert.alert(tr.common.error, tr.users.fillAllFields);
      return;
    }

    setLoading(true);
    try {
      // Kullanıcı adı benzersizlik kontrolü
      const { data: existing } = await supabase.from('users').select('id').eq('username', username).single();

      if (existing) {
        Alert.alert(tr.common.error, tr.users.usernameExists);
        regenerateUsername();
        setLoading(false);
        return;
      }

      // Kullanıcı oluştur
      const { error } = await supabase.from('users').insert({
        username,
        password: password.trim(),
        role: userType,
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        active: true,
      }).select('id').single();

      if (error) {
        Alert.alert(tr.common.error, tr.errors.loadFailed + ': ' + error.message);
        return;
      }

      setShowSuccess(true);
    } catch (error: any) {
      console.error('Create user error:', error);
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  if (showSuccess) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
        <View style={styles.successContainer}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.successContent}>
            <View style={styles.successIconWrap}>
              <Ionicons name="checkmark-circle" size={80} color={theme.colors.success} />
            </View>
            <Text style={styles.successTitle}>{tr.common.success}</Text>
            <Text style={styles.successMessage}>
              {tr.users.userCreatedSuccess.replace('{type}', getUserTypeLabel())}
            </Text>

            <View style={styles.successDetails}>
              <View style={styles.successRow}>
                <Text style={styles.successRowLabel}>{tr.users.fullName}</Text>
                <Text style={styles.successRowValue}>{fullName}</Text>
              </View>
              <View style={styles.successRow}>
                <Text style={styles.successRowLabel}>{tr.auth.username}</Text>
                <Text style={[styles.successRowValue, styles.monoText]}>{username}</Text>
              </View>
              <View style={styles.successRow}>
                <Text style={styles.successRowLabel}>{tr.auth.password}</Text>
                <Text style={[styles.successRowValue, styles.monoText]}>{password}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.successBtn}
              onPress={() => router.back()}
              activeOpacity={0.8}
            >
              <Text style={styles.successBtnText}>{tr.common.ok}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </SafeAreaView>
    );
  }

  const renderStep1 = () => (
    <Animated.View 
      entering={FadeInRight.duration(300)} 
      exiting={FadeOutLeft.duration(200)}
      style={styles.form}
    >
      <View style={styles.inputGroup}>
        <Text style={styles.label}>{tr.users.fullName} *</Text>
        <View style={[styles.inputContainer, focused === 'fullName' && styles.inputFocused]}>
          <TextInput
            style={styles.input}
            placeholder={tr.users.fullNamePlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            value={fullName}
            onChangeText={setFullName}
            onFocus={() => setFocused('fullName')}
            onBlur={() => setFocused(null)}
            autoFocus
          />
        </View>
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>{tr.users.phone}</Text>
        <View style={[styles.inputContainer, focused === 'phone' && styles.inputFocused]}>
          <TextInput
            style={styles.input}
            placeholder="+90 5XX XXX XX XX"
            placeholderTextColor={theme.colors.textMuted}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            onFocus={() => setFocused('phone')}
            onBlur={() => setFocused(null)}
          />
        </View>
      </View>

      <TouchableOpacity
        style={styles.actionButton}
        onPress={handleNext}
        activeOpacity={0.8}
      >
        <Text style={styles.actionButtonText}>{tr.common.next}</Text>
        <Ionicons name="arrow-forward" size={20} color={theme.colors.textInverse} />
      </TouchableOpacity>
    </Animated.View>
  );

  const renderStep2 = () => (
    <Animated.View 
      entering={FadeInRight.duration(300)} 
      exiting={FadeOutLeft.duration(200)}
      style={styles.form}
    >
      <View style={styles.inputGroup}>
        <Text style={styles.label}>{tr.users.usernameAuto}</Text>
        <View style={styles.usernameRow}>
          <View style={styles.generatedField}>
            <Ionicons name="at-outline" size={18} color={theme.colors.textMuted} />
            <Text style={styles.generatedText}>
              {username || tr.users.usernameHint}
            </Text>
          </View>
          <TouchableOpacity style={styles.generateButton} onPress={regenerateUsername}>
            <Ionicons name="refresh" size={20} color={theme.colors.textInverse} />
          </TouchableOpacity>
        </View>
        <Text style={styles.fieldHint}>{tr.users.regenerateHint}</Text>
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>{tr.auth.password} *</Text>
        <View style={[styles.inputContainer, focused === 'password' && styles.inputFocused]}>
          <TextInput
            style={styles.input}
            placeholder={tr.users.passwordPlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            onFocus={() => setFocused('password')}
            onBlur={() => setFocused(null)}
          />
        </View>
      </View>

      <TouchableOpacity
        style={[styles.actionButton, styles.finishButton, loading && styles.buttonDisabled]}
        onPress={handleCreate}
        disabled={loading}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color={theme.colors.textInverse} />
        ) : (
          <>
            <Text style={styles.actionButtonText}>{tr.common.submit}</Text>
            <Ionicons name="checkmark-circle" size={20} color={theme.colors.textInverse} />
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={theme.colors.dark} />

      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textInverse} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>{getTitle()}</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <StepIndicator 
        currentStep={step} 
        totalSteps={2} 
        labels={[tr.tenantWizard.step1Title, tr.tenantWizard.step4Title]} 
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          {step === 1 ? renderStep1() : renderStep2()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: theme.colors.dark,
  },
  backButton: { padding: 6, zIndex: 10 },
  headerTitleWrap: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textInverse },
  
  form: { padding: 24 },
  inputGroup: { marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 8 },
  inputContainer: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md, paddingHorizontal: 16,
  },
  inputFocused: { borderColor: theme.colors.primary, borderWidth: 1.5 },
  input: { paddingVertical: 14, fontSize: 16, color: theme.colors.textPrimary },

  usernameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  generatedField: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.colors.surface2, borderRadius: theme.borderRadius.md,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  generatedText: {
    fontSize: 15, color: theme.colors.textSecondary,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  generateButton: {
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.md,
    width: 50, height: 50, justifyContent: 'center', alignItems: 'center',
  },
  fieldHint: { fontSize: 12, color: theme.colors.textMuted, marginTop: 6 },

  actionButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg,
    paddingVertical: 16, marginTop: 12, ...theme.shadows.md,
  },
  finishButton: { backgroundColor: theme.colors.success },
  buttonDisabled: { opacity: 0.6 },
  actionButtonText: { color: theme.colors.textInverse, fontSize: 17, fontWeight: '700' },

  // Success screen
  successContainer: { flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  successContent: { alignItems: 'center', width: '100%' },
  successIconWrap: { marginBottom: 20 },
  successTitle: { fontSize: 28, fontWeight: '800', color: theme.colors.textPrimary, textAlign: 'center', marginBottom: 8 },
  successMessage: { fontSize: 16, color: theme.colors.textSecondary, textAlign: 'center', marginBottom: 32 },
  successDetails: {
    width: '100%', backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl, padding: 20,
    borderWidth: 1, borderColor: theme.colors.border, marginBottom: 32,
    ...theme.shadows.sm,
  },
  successRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  successRowLabel: { fontSize: 14, color: theme.colors.textSecondary },
  successRowValue: { fontSize: 15, fontWeight: '600', color: theme.colors.textPrimary, textAlign: 'right', flex: 1, marginLeft: 16 },
  monoText: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', color: theme.colors.primary },
  successBtn: {
    width: '100%', backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg,
    paddingVertical: 18, alignItems: 'center', ...theme.shadows.md,
  },
  successBtnText: { color: theme.colors.textInverse, fontSize: 18, fontWeight: '700' },
});

