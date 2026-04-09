import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import { createThemedStyles, useAppTheme } from './theme';
import { tr } from './translations';
import { resolveLoginIdentifier } from '../services/appApi';
import { isSupabaseConfigured, supabase, supabaseConfigurationErrorMessage } from '../services/supabase';
import { buildUserDataForSession, persistUserData } from '../services/userSession';
import { getIoniconForContactIdentifier } from '../utils/contactIdentifier';
import KeyboardAwareScrollView, {
  focusAndScrollToInput,
  scrollToInput,
} from '../components/Shared/KeyboardAwareScrollView';

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const theme = useAppTheme();
  const styles = useStyles();
  const scrollRef = useRef<ScrollView>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  const shakeOffset = useSharedValue(0);
  const buttonScale = useSharedValue(1);
  const errorOpacity = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeOffset.value }],
  }));

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const errorStyle = useAnimatedStyle(() => ({
    opacity: errorOpacity.value,
    transform: [{ translateY: interpolate(errorOpacity.value, [0, 1], [-8, 0]) }],
  }));

  const triggerShake = () => {
    shakeOffset.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(0, { duration: 50 })
    );
  };

  const showError = (message: string) => {
    setErrorMessage(message);
    errorOpacity.value = withTiming(1, { duration: 300 });
    triggerShake();
  };

  const clearError = () => {
    setErrorMessage('');
    errorOpacity.value = withTiming(0, { duration: 200 });
  };

  const navigateBasedOnRole = (role: string) => {
    switch (role) {
      case 'admin':
        router.replace('/admin/dashboard');
        break;
      case 'agent':
      case 'employee':
        router.replace('/agent/dashboard');
        break;
      case 'landlord':
        router.replace('/landlord/dashboard');
        break;
      case 'tenant':
        router.replace('/tenant/dashboard');
        break;
      default:
        Alert.alert(tr.common.error, 'Geçersiz kullanıcı rolü');
    }
  };

  const handleLogin = async () => {
    if (!isSupabaseConfigured) {
      showError(supabaseConfigurationErrorMessage || 'Supabase ayarlari eksik.');
      return;
    }

    if (!email.trim() || !password.trim()) {
      showError(tr.auth.fillRequired);
      return;
    }

    clearError();
    buttonScale.value = withSequence(withSpring(0.95), withSpring(1));
    setLoading(true);

    try {
      let resolvedEmail = email.trim();

      if (!resolvedEmail.includes('@')) {
        try {
          const response = await resolveLoginIdentifier(resolvedEmail);
          resolvedEmail = response.email;
        } catch {
          showError(tr.auth.phoneNotFound);
          setLoading(false);
          return;
        }
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail.toLowerCase(),
        password: password.trim(),
      });

      if (error || !data.user) {
        showError(tr.auth.wrongCredentials);
        return;
      }

      const userData = await buildUserDataForSession(data.user.id).catch(() => null);

      if (!userData) {
        showError(tr.auth.wrongCredentials);
        return;
      }

      await persistUserData(userData);
      navigateBasedOnRole(userData.role);
    } catch {
      showError(tr.auth.wrongCredentials);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityLabel="Geri git"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Giriş Yap</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAwareScrollView
        scrollRef={scrollRef}
        containerStyle={styles.keyboardView}
        contentContainerStyle={styles.formContainer}
      >
        <View style={styles.logoArea}>
          <Ionicons name="home" size={48} color={theme.colors.primary} />
          <Text style={styles.appName}>Estatesy</Text>
        </View>

        <Animated.View style={shakeStyle}>
          <Pressable
            accessible={false}
            style={[styles.inputContainer, focused === 'email' && styles.inputFocused]}
            onPress={() => focusAndScrollToInput(scrollRef, emailInputRef, 120)}
          >
            <Ionicons
              name={getIoniconForContactIdentifier(email)}
              size={22}
              color={focused === 'email' ? theme.colors.primary : theme.colors.textMuted}
            />
            <TextInput
              ref={emailInputRef}
              style={styles.input}
              placeholder={tr.auth.emailOrPhonePlaceholder}
              placeholderTextColor={theme.colors.textMuted}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                clearError();
              }}
              keyboardType="default"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onFocus={() => {
                setFocused('email');
                scrollToInput(scrollRef, emailInputRef, 120);
              }}
              onBlur={() => setFocused(null)}
              onSubmitEditing={() => focusAndScrollToInput(scrollRef, passwordInputRef, 220)}
              accessibilityLabel="E-posta veya telefon giriş alanı"
            />
          </Pressable>

          <Pressable
            accessible={false}
            style={[styles.inputContainer, focused === 'password' && styles.inputFocused]}
            onPress={() => focusAndScrollToInput(scrollRef, passwordInputRef, 220)}
          >
            <Ionicons
              name="lock-closed-outline"
              size={22}
              color={focused === 'password' ? theme.colors.primary : theme.colors.textMuted}
            />
            <TextInput
              ref={passwordInputRef}
              style={styles.input}
              placeholder={tr.auth.password}
              placeholderTextColor={theme.colors.textMuted}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                clearError();
              }}
              secureTextEntry
              autoCapitalize="none"
              returnKeyType="done"
              onFocus={() => {
                setFocused('password');
                scrollToInput(scrollRef, passwordInputRef, 220);
              }}
              onBlur={() => setFocused(null)}
              onSubmitEditing={handleLogin}
              accessibilityLabel="Şifre giriş alanı"
            />
          </Pressable>

          {errorMessage ? (
            <Animated.View style={[styles.errorRow, errorStyle]}>
              <Ionicons name="alert-circle" size={16} color={theme.colors.error} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </Animated.View>
          ) : null}
        </Animated.View>

        <Animated.View style={buttonAnimatedStyle}>
          <AnimatedTouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
            accessibilityLabel="Giriş yap"
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.textInverse} />
            ) : (
              <Text style={styles.submitText}>Giriş Yap</Text>
            )}
          </AnimatedTouchableOpacity>
        </Animated.View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const useStyles = createThemedStyles((theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    backButton: {
      width: 40,
      height: 44,
      justifyContent: 'center',
      alignItems: 'flex-start',
    },
    headerTitle: {
      fontSize: theme.fontSize.lg,
      fontWeight: theme.fontWeight.bold,
      color: theme.colors.textPrimary,
    },
    headerSpacer: {
      width: 40,
    },
    keyboardView: {
      flex: 1,
    },
    formContainer: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing.xxl,
      paddingTop: theme.spacing.xxxl,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.lg,
    },
    logoArea: {
      alignItems: 'center',
      marginBottom: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    appName: {
      fontSize: theme.fontSize.xxl,
      fontWeight: theme.fontWeight.bold,
      color: theme.colors.textPrimary,
      letterSpacing: 1,
    },
    inputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.lg,
      paddingHorizontal: theme.spacing.lg,
      gap: theme.spacing.md,
      marginBottom: theme.spacing.md,
      minHeight: 60,
    },
    inputFocused: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.surface,
    },
    input: {
      flex: 1,
      minHeight: 60,
      paddingVertical: theme.spacing.lg,
      fontSize: theme.fontSize.base,
      color: theme.colors.textPrimary,
      fontWeight: theme.fontWeight.medium,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 4,
      marginTop: -4,
      marginBottom: 8,
    },
    errorText: {
      fontSize: theme.fontSize.sm,
      color: theme.colors.error,
      fontWeight: theme.fontWeight.medium,
      flex: 1,
    },
    submitButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.lg,
      paddingVertical: theme.spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: theme.spacing.sm,
      minHeight: 52,
      ...theme.shadows.md,
    },
    submitButtonDisabled: {
      opacity: 0.7,
    },
    submitText: {
      color: theme.colors.textInverse,
      fontSize: theme.fontSize.base,
      fontWeight: theme.fontWeight.bold,
      letterSpacing: 0.5,
    },
  })
);
