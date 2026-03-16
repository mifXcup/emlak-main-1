import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { theme } from './theme';
import { tr } from './translations';
import { supabase } from '../services/supabase';

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [focused, setFocused] = useState<'username' | 'password' | null>(null);

  // ANIMATION VALUES
  const shakeOffset = useSharedValue(0);
  const buttonScale = useSharedValue(1);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeOffset.value }],
  }));

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const triggerShake = () => {
    shakeOffset.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10,  { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(10,  { duration: 50 }),
      withTiming(0,   { duration: 50 })
    );
  };

  const navigateBasedOnRole = (role: string) => {
    switch (role) {
      case 'admin':
      case 'manager':
      case 'staff':
      case 'agent':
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
    if (!username.trim() || !password.trim()) {
      triggerShake();
      return;
    }

    buttonScale.value = withSequence(
      withSpring(0.95),
      withSpring(1)
    );

    setLoginLoading(true);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', username.trim())
        .single();

      if (error || !data || data.password !== password.trim()) {
        triggerShake();
        Alert.alert(tr.auth.loginFailed, tr.auth.invalidCredentials);
      } else {
        const userData = {
          id: data.id,
          username: data.username,
          role: data.role,
          full_name: data.full_name,
        };
        await AsyncStorage.setItem('user_data', JSON.stringify(userData));
        await AsyncStorage.setItem('auth_token', 'sb_' + data.id);
        navigateBasedOnRole(data.role);
      }
    } catch (err) {
      console.error('Login error:', err);
      triggerShake();
      Alert.alert(tr.common.error, 'Bağlantı hatası oluştu.');
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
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

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.formContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View style={styles.logoArea}>
            <Ionicons name="home" size={48} color={theme.colors.primary} />
            <Text style={styles.appName}>Estatesy</Text>
          </View>

          {/* Form */}
          <Animated.View style={shakeStyle}>
            <View style={[styles.inputContainer, focused === 'username' && styles.inputFocused]}>
              <Ionicons
                name="person-outline"
                size={20}
                color={focused === 'username' ? theme.colors.primary : theme.colors.textMuted}
              />
              <TextInput
                style={styles.input}
                placeholder="Kullanıcı Adı"
                placeholderTextColor={theme.colors.textMuted}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                onFocus={() => setFocused('username')}
                onBlur={() => setFocused(null)}
                accessibilityLabel="Kullanıcı adı giriş alanı"
              />
            </View>

            <View style={[styles.inputContainer, focused === 'password' && styles.inputFocused]}>
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={focused === 'password' ? theme.colors.primary : theme.colors.textMuted}
              />
              <TextInput
                style={styles.input}
                placeholder="Şifre"
                placeholderTextColor={theme.colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                onFocus={() => setFocused('password')}
                onBlur={() => setFocused(null)}
                accessibilityLabel="Şifre giriş alanı"
              />
            </View>
          </Animated.View>

          {/* Submit */}
          <Animated.View style={buttonAnimatedStyle}>
            <AnimatedTouchableOpacity
              style={[styles.submitButton, loginLoading && styles.submitButtonDisabled]}
              onPress={handleLogin}
              disabled={loginLoading}
              activeOpacity={0.85}
              accessibilityLabel="Giriş yap"
              accessibilityRole="button"
            >
              {loginLoading ? (
                <ActivityIndicator color={theme.colors.textInverse} />
              ) : (
                <Text style={styles.submitText}>Giriş Yap</Text>
              )}
            </AnimatedTouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  // HEADER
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

  // KEYBOARD
  keyboardView: {
    flex: 1,
  },

  // FORM
  formContainer: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.xxl,
    paddingTop: theme.spacing.xxxl,
    paddingBottom: theme.spacing.xxxl,
    gap: theme.spacing.lg,
  },

  // LOGO AREA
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

  // INPUTS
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
    minHeight: 52,
  },
  inputFocused: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surface,
  },
  input: {
    flex: 1,
    paddingVertical: theme.spacing.lg,
    fontSize: theme.fontSize.base,
    color: theme.colors.textPrimary,
    fontWeight: theme.fontWeight.medium,
  },

  // SUBMIT BUTTON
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
});
