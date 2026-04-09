import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, Pressable, StatusBar, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInRight, FadeOutLeft, FadeInDown } from 'react-native-reanimated';
import { createThemedStyles, useAppTheme } from '../theme';
import { tr } from '../translations';
import { createUser } from '../../services/appApi';
import { getUserData } from '../../hooks/useUserData';
import { StepIndicator } from '../../components/Shared/StepIndicator';
import { getIoniconForContactIdentifier } from '../../utils/contactIdentifier';
import KeyboardAwareScrollView, {
  focusAndScrollToInput,
  scrollToInput,
} from '../../components/Shared/KeyboardAwareScrollView';
import LocationPicker from '../../components/Shared/LocationPicker';
import { canManageOfficeRecords, getOfficeOwnerId } from '../../utils/employeeAccess';

export default function CreateUserScreen() {
  const theme = useAppTheme();
  const styles = useStyles();
  const params = useLocalSearchParams();
  const typeParam = Array.isArray(params.type) ? params.type[0] : params.type;
  const userType = typeParam || 'landlord';

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [focused, setFocused] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const fullNameInputRef = useRef<TextInput>(null);
  const phoneInputRef = useRef<TextInput>(null);
  const emailInputRef = useRef<TextInput>(null);

  useEffect(() => {
    const checkAccess = async () => {
      const currentUser = await getUserData();
      if (!currentUser) {
        router.replace('/' as any);
        return;
      }
      if (!canManageOfficeRecords(currentUser)) {
        Alert.alert(tr.common.warning, 'Bu işlem için tam yetkili çalışan veya emlakçı hesabı gerekir.');
        router.replace('/agent/dashboard' as any);
      }
    };

    checkAccess();
  }, []);

  const getTitle = () => userType === 'landlord' ? tr.users.addLandlord : tr.users.addTenant;
  const getUserTypeLabel = () => userType === 'landlord' ? tr.users.landlord : tr.users.tenant;

  const handleNext = () => {
    if (step === 1) {
      if (!fullName.trim()) {
        Alert.alert(tr.common.error, tr.users.fullNamePlaceholder);
        return;
      }
      if (!city.trim()) {
        Alert.alert(tr.common.error, tr.location.provinceRequired);
        return;
      }
      if (!district.trim()) {
        Alert.alert(tr.common.error, tr.location.districtRequired);
        return;
      }
      setStep(2);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    }
  };

  const handleCreate = async () => {
    if (!fullName.trim() || !email.trim()) {
      Alert.alert(tr.common.error, tr.users.fillAllFields);
      return;
    }

    setLoading(true);
    try {
      const currentUser = await getUserData();
      if (!currentUser) {
        Alert.alert(tr.common.error, tr.errors.sessionNotFound);
        return;
      }

      const officeOwnerId = getOfficeOwnerId(currentUser);
      if (!officeOwnerId) {
        Alert.alert(tr.common.error, tr.errors.sessionNotFound);
        return;
      }

      // Email veya telefon çözümleme
      const resolvedEmail = email.trim().includes('@')
        ? email.trim().toLowerCase()
        : `${email.trim().replace(/\D/g, '')}@emlak-user.local`;

      const resolvedPhone = email.trim().includes('@')
        ? (phone.trim() || null)
        : email.trim();

      await createUser({
        email: resolvedEmail,
        password: '1234',
        role: userType,
        full_name: fullName.trim(),
        phone: resolvedPhone,
        city: city.trim(),
        district: district.trim(),
        created_by: officeOwnerId,
      });

      setShowSuccess(true);
    } catch {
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

            <View style={styles.inviteNotice}>
              <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} />
              <Text style={styles.inviteNoticeText}>
                {tr.users.userCreated}{'\n'}
                <Text style={{ fontWeight: '700' }}>{email}</Text> / {tr.users.password}: <Text style={{ fontWeight: '700' }}>1234</Text>
              </Text>
            </View>
            <View style={styles.successDetails}>
              <View style={styles.successRow}>
                <Text style={styles.successRowLabel}>{tr.users.fullName}</Text>
                <Text style={styles.successRowValue}>{fullName}</Text>
              </View>
              <View style={styles.successRow}>
                <Text style={styles.successRowLabel}>{tr.auth.email}</Text>
                <Text style={[styles.successRowValue, styles.monoText]}>{email}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.successBtn}
              onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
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
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{tr.tenantWizard.step1Title}</Text>
        <Text style={styles.stepSubtitle}>{tr.tenantWizard.step1Subtitle}</Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{tr.users.fullName} *</Text>
          <TextInput
            ref={fullNameInputRef}
            style={[styles.fieldInput, focused === 'fullName' && styles.inputFocused]}
            placeholder={tr.users.fullNamePlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            value={fullName}
            onChangeText={setFullName}
            onFocus={() => {
              setFocused('fullName');
              scrollToInput(scrollRef, fullNameInputRef, 120);
            }}
            onBlur={() => setFocused(null)}
            autoFocus
            returnKeyType="next"
            onSubmitEditing={() => phoneInputRef.current?.focus()}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{tr.users.phone}</Text>
          <TextInput
            ref={phoneInputRef}
            style={[styles.fieldInput, focused === 'phone' && styles.inputFocused]}
            placeholder="+90 5XX XXX XX XX"
            placeholderTextColor={theme.colors.textMuted}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            onFocus={() => {
              setFocused('phone');
              scrollToInput(scrollRef, phoneInputRef, 120);
            }}
            onBlur={() => setFocused(null)}
            returnKeyType="done"
          />
        </View>

        <View style={styles.fieldGroup}>
          <LocationPicker
            province={city}
            district={district}
            onProvinceChange={setCity}
            onDistrictChange={setDistrict}
            required
          />
        </View>
      </View>
    </Animated.View>
  );

  const renderStep2 = () => (
    <Animated.View 
      entering={FadeInRight.duration(300)} 
      exiting={FadeOutLeft.duration(200)}
      style={styles.form}
    >
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{tr.tenantWizard.step4Title}</Text>
        <Text style={styles.stepSubtitle}>{tr.auth.secureAccess}</Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{tr.auth.emailOrPhone} *</Text>
          <Pressable
            accessible={false}
            style={[styles.inputContainer, focused === 'email' && styles.inputFocused]}
            onPress={() => focusAndScrollToInput(scrollRef, emailInputRef)}
          >
            <View style={styles.inputWithIcon}>
              <Ionicons
                name={getIoniconForContactIdentifier(email)}
                size={18}
                color={theme.colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                ref={emailInputRef}
                style={styles.fieldInputNoBorder}
                placeholder={tr.auth.emailOrPhonePlaceholder}
                placeholderTextColor={theme.colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="default"
                autoCapitalize="none"
                returnKeyType="done"
                onFocus={() => {
                  setFocused('email');
                  scrollToInput(scrollRef, emailInputRef, 120);
                }}
                onBlur={() => setFocused(null)}
                onSubmitEditing={handleCreate}
              />
            </View>
          </Pressable>
          <Text style={styles.fieldHint}>{tr.users.passwordHint || 'Varsayılan şifre: 1234'}</Text>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{getTitle()}</Text>
        <View style={{ width: 40 }} />
      </View>

      <StepIndicator 
        currentStep={step} 
        totalSteps={2} 
        labels={[tr.tenantWizard.step1Title, tr.tenantWizard.step4Title]} 
      />

      <KeyboardAwareScrollView
        scrollRef={scrollRef}
        containerStyle={styles.keyboardView}
        contentContainerStyle={styles.scrollContent}
      >
          {step === 1 ? renderStep1() : renderStep2()}
      </KeyboardAwareScrollView>

      <View style={styles.bottomBar}>
        {step === 1 ? (
          <TouchableOpacity style={styles.actionButton} onPress={handleNext} activeOpacity={0.8}>
            <Text style={styles.actionButtonText}>{tr.common.next}</Text>
            <Ionicons name="arrow-forward" size={20} color={theme.colors.textInverse} />
          </TouchableOpacity>
        ) : (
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
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = createThemedStyles((theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border
  },
  headerBtn: { padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 120 },
  
  form: { flex: 1 },
  stepContent: { flex: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  stepTitle: { fontSize: 24, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 6 },
  stepSubtitle: { fontSize: 14, color: theme.colors.textSecondary, marginBottom: 28 },

  fieldGroup: { marginBottom: 22 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 8 },
  fieldInput: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md, paddingHorizontal: 16, paddingVertical: 18,
    fontSize: 16, color: theme.colors.textPrimary,
  },
  fieldInputNoBorder: {
    flex: 1, paddingVertical: 18, fontSize: 16, color: theme.colors.textPrimary,
  },
  inputContainer: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md, paddingHorizontal: 16,
  },
  inputFocused: { borderColor: theme.colors.primary, borderWidth: 1.5 },
  inputWithIcon: { flexDirection: 'row', alignItems: 'center' },
  inputIcon: { marginRight: 8 },
  fieldHint: { fontSize: 12, color: theme.colors.textMuted, marginTop: 6 },

  bottomBar: {
    padding: 20,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    ...theme.shadows.md,
  },
  actionButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg,
    paddingVertical: 16, ...theme.shadows.md,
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
  inviteNotice: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.colors.primaryLight, borderRadius: theme.borderRadius.md,
    padding: 14, width: '100%', marginBottom: 16,
  },
  inviteNoticeText: { flex: 1, fontSize: 14, color: theme.colors.textSecondary, lineHeight: 20 },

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
}));
