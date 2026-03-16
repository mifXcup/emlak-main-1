import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInRight, FadeOutLeft, FadeInDown } from 'react-native-reanimated';
import { theme } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import { StepIndicator } from '../../components/Shared/StepIndicator';

const STEP_LABELS = [
  tr.tenantWizard.step1Title,
  tr.tenantWizard.step2Title,
  tr.tenantWizard.step3Title,
  tr.tenantWizard.step4Title,
];

const CONTRACT_DURATIONS = [
  { value: 6, label: '6 ay' },
  { value: 12, label: '1 yıl' },
  { value: 24, label: '2 yıl' },
  { value: 36, label: '3 yıl' },
];

// Türkçe karakter sadeleştirme
const turkishToAscii = (str: string) =>
  str.replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o')
     .replace(/ş/g, 's').replace(/ü/g, 'u').replace(/Ç/g, 'C').replace(/Ğ/g, 'G')
     .replace(/İ/g, 'I').replace(/Ö/g, 'O').replace(/Ş/g, 'S').replace(/Ü/g, 'U');

const generateUsername = (fullName: string) => {
  const parts = fullName.trim().toLowerCase().split(/\s+/);
  const base = parts.length >= 2
    ? turkishToAscii(parts[0].slice(0, 3) + parts[parts.length - 1].slice(0, 3))
    : turkishToAscii(parts[0].slice(0, 6));
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return base + suffix;
};

export default function AddTenantWizard() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [property, setProperty] = useState<any>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  // Step 1 — Identity
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [generatedUsername, setGeneratedUsername] = useState('');
  const [finalUsername, setFinalUsername] = useState('');
  const [password, setPassword] = useState('');

  // Step 2 — Contract
  const [contractDuration, setContractDuration] = useState(12);
  const [monthlyRent, setMonthlyRent] = useState('');
  const [rentDay, setRentDay] = useState('');
  const [duesAmount, setDuesAmount] = useState('');
  const [duesDay, setDuesDay] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [specialTerms, setSpecialTerms] = useState('');

  // Step 3 — Documents
  const [identityUploaded, setIdentityUploaded] = useState(false);
  const [incomeUploaded, setIncomeUploaded] = useState(false);
  const [contractUploaded, setContractUploaded] = useState(false);

  useEffect(() => {
    if (propertyId) loadProperty();
  }, [propertyId]);

  useEffect(() => {
    if (fullName.trim().length >= 3) {
      setGeneratedUsername(generateUsername(fullName));
    }
  }, [fullName]);

  const loadProperty = async () => {
    const { data } = await supabase.from('properties').select('*').eq('id', propertyId).single();
    if (data) {
      setProperty(data);
      if (data.monthly_rent) setMonthlyRent(data.monthly_rent.toString());
      if (data.dues_amount) setDuesAmount(data.dues_amount.toString());
      if (data.rent_day) setRentDay(data.rent_day.toString());
      if (data.dues_day) setDuesDay(data.dues_day.toString());
    }
  };

  // ─── Validation ────────────────────────────────────────────────
  const handleNext = () => {
    if (step === 1) {
      if (!fullName.trim()) { Alert.alert(tr.common.warning, tr.tenantWizard.nameRequired); return; }
      if (!password.trim() || password.trim().length < 4) { Alert.alert(tr.common.warning, tr.tenantWizard.passwordMinLength); return; }
      setStep(2);
    } else if (step === 2) {
      if (!monthlyRent.trim() || !rentDay.trim()) { Alert.alert(tr.common.warning, tr.tenantWizard.rentRequired); return; }
      const day = parseInt(rentDay);
      if (isNaN(day) || day < 1 || day > 28) { Alert.alert(tr.common.warning, tr.tenantWizard.invalidRentDay); return; }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
    else router.back();
  };

  // ─── Submit ────────────────────────────────────────────────────
  const handleComplete = async () => {
    setLoading(true);
    try {
      // 1. Username uniqueness check
      const { data: existing } = await supabase.from('users').select('id').eq('username', generatedUsername).single();
      let finalUsername = generatedUsername;
      if (existing) {
        finalUsername = generateUsername(fullName);
      }

      // 2. Create tenant
      const { data: newTenant, error: userErr } = await supabase.from('users').insert({
        username: finalUsername,
        password: password.trim(),
        role: 'tenant',
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        active: true,
      }).select('id, username').single();

      if (userErr || !newTenant) {
        Alert.alert(tr.common.error, tr.errors.saveFailed + ': ' + (userErr?.message || ''));
        return;
      }

      setFinalUsername(newTenant.username);

      // 3. Update property — link tenant, save payment info
      const rentDayNum = parseInt(rentDay);
      const duesDayNum = parseInt(duesDay) || null;
      const duesAmt = parseFloat(duesAmount) || null;
      const depositAmt = parseFloat(depositAmount) || null;

      const { error: propErr } = await supabase.from('properties').update({
        tenant_id: newTenant.id,
        status: 'occupied',
        monthly_rent: parseFloat(monthlyRent),
        rent_day: rentDayNum,
        dues_amount: duesAmt,
        dues_day: duesDayNum,
        deposit_amount: depositAmt,
        contract_duration: contractDuration,
        special_terms: specialTerms.trim() || null,
      }).eq('id', propertyId);

      if (propErr) {
        console.error('Property update error:', propErr);
      }

      // 4. Create calendar events for next 12 months
      const calendarEvents = [];
      const now = new Date();
      for (let i = 0; i < 12; i++) {
        const eventDate = new Date(now.getFullYear(), now.getMonth() + i, rentDayNum);
        calendarEvents.push({
          property_id: propertyId,
          tenant_id: newTenant.id,
          event_type: 'rent',
          event_date: eventDate.toISOString().split('T')[0],
          amount: parseFloat(monthlyRent),
          description: `Kira ödemesi — ${fullName.trim()}`,
          status: 'pending',
        });

        if (duesDayNum && duesAmt) {
          const duesDate = new Date(now.getFullYear(), now.getMonth() + i, duesDayNum);
          calendarEvents.push({
            property_id: propertyId,
            tenant_id: newTenant.id,
            event_type: 'dues',
            event_date: duesDate.toISOString().split('T')[0],
            amount: duesAmt,
            description: `Aidat ödemesi — ${fullName.trim()}`,
            status: 'pending',
          });
        }

        // 5 day reminder
        const reminderDate = new Date(now.getFullYear(), now.getMonth() + i, rentDayNum - 5);
        if (reminderDate > now) {
          calendarEvents.push({
            property_id: propertyId,
            tenant_id: newTenant.id,
            event_type: 'reminder',
            event_date: reminderDate.toISOString().split('T')[0],
            amount: 0,
            description: `Kira ödemenize 5 gün kaldı, bilginize.`,
            status: 'pending',
          });
        }
      }

      if (calendarEvents.length > 0) {
        await supabase.from('calendar_events').insert(calendarEvents);
      }

      setShowSuccess(true);
    } catch (error) {
      console.error('Error:', error);
      Alert.alert(tr.common.error, tr.errors.connectionFailed);
    } finally {
      setLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════
  // SUCCESS SCREEN
  // ═══════════════════════════════════════════════════════════════
  if (showSuccess) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
        <View style={styles.successContainer}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.successContent}>
            <View style={styles.successIconWrap}>
              <Ionicons name="checkmark-circle" size={72} color={theme.colors.success} />
            </View>
            <Text style={styles.successTitle}>{tr.tenantWizard.successTitle}</Text>
            <Text style={styles.successMessage}>{tr.tenantWizard.successMessage}</Text>

            <View style={styles.successDetails}>
              <SuccessRow label={tr.tenantWizard.fullName} value={fullName} />
              <SuccessRow label={tr.tenantWizard.username} value={`@${finalUsername}`} />
              <SuccessRow label={tr.auth.password} value={password} />
              <SuccessRow label={tr.propertyWizard.monthlyRent} value={`₺${monthlyRent}/ay`} />
            </View>

            <TouchableOpacity
              style={styles.successBtn}
              onPress={() => router.replace(`/agent/property-detail?id=${propertyId}` as any)}
              activeOpacity={0.8}
            >
              <Text style={styles.successBtnText}>{tr.tenantWizard.goToProperty}</Text>
              <Ionicons name="arrow-forward" size={20} color={theme.colors.textInverse} />
            </TouchableOpacity>
          </Animated.View>
        </View>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // STEP 1 — Identity
  // ═══════════════════════════════════════════════════════════════
  const renderStep1 = () => (
    <Animated.View entering={FadeInRight.duration(250)} exiting={FadeOutLeft.duration(200)}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>{tr.tenantWizard.step1Title}</Text>
          <Text style={styles.stepSubtitle}>
            {property?.description || property?.address || 'Mülk'} {tr.tenantWizard.step1Subtitle.toLowerCase()}
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.fullName} *</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="Örn: Mehmet Demir"
              placeholderTextColor={theme.colors.textMuted}
              value={fullName}
              onChangeText={setFullName}
              autoFocus
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.phone}</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="+90 555 123 4567"
              placeholderTextColor={theme.colors.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.email}</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="ornek@email.com"
              placeholderTextColor={theme.colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.username}</Text>
            <View style={styles.generatedField}>
              <Ionicons name="at-outline" size={18} color={theme.colors.textMuted} />
              <Text style={styles.generatedText}>{generatedUsername || tr.tenantWizard.usernameGenerationHint}</Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.password} *</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="En az 4 karakter"
              placeholderTextColor={theme.colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            <Text style={styles.fieldHint}>{tr.tenantWizard.passwordChangeHint}</Text>
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );

  // ═══════════════════════════════════════════════════════════════
  // STEP 2 — Contract
  // ═══════════════════════════════════════════════════════════════
  const renderStep2 = () => (
    <Animated.View entering={FadeInRight.duration(250)} exiting={FadeOutLeft.duration(200)}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>{tr.tenantWizard.step2Title}</Text>
          <Text style={styles.stepSubtitle}>{tr.tenantWizard.step2Subtitle}</Text>

          {/* Contract Duration */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.contractDuration}</Text>
            <View style={styles.durationGrid}>
              {CONTRACT_DURATIONS.map(d => (
                <TouchableOpacity
                  key={d.value}
                  style={[styles.durationChip, contractDuration === d.value && styles.durationChipSelected]}
                  onPress={() => setContractDuration(d.value)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.durationChipText, contractDuration === d.value && { color: theme.colors.primary }]}>
                    {d.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.propertyWizard.monthlyRent} *</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="Örn: 15000"
              placeholderTextColor={theme.colors.textMuted}
              value={monthlyRent}
              onChangeText={setMonthlyRent}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.twoCol}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>{tr.tenantWizard.rentDay} *</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="10"
                placeholderTextColor={theme.colors.textMuted}
                value={rentDay}
                onChangeText={setRentDay}
                keyboardType="numeric"
                maxLength={2}
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>{tr.tenantWizard.depositAmount}</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="Örn: 30000"
                placeholderTextColor={theme.colors.textMuted}
                value={depositAmount}
                onChangeText={setDepositAmount}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.twoCol}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>{tr.tenantWizard.duesAmount}</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder={tr.common.optional}
                placeholderTextColor={theme.colors.textMuted}
                value={duesAmount}
                onChangeText={setDuesAmount}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>{tr.tenantWizard.duesDay}</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder={tr.common.optional}
                placeholderTextColor={theme.colors.textMuted}
                value={duesDay}
                onChangeText={setDuesDay}
                keyboardType="numeric"
                maxLength={2}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.tenantWizard.specialTerms}</Text>
            <TextInput
              style={[styles.fieldInput, { minHeight: 80, textAlignVertical: 'top' }]}
              placeholder={tr.tenantWizard.specialTermsPlaceholder}
              placeholderTextColor={theme.colors.textMuted}
              value={specialTerms}
              onChangeText={setSpecialTerms}
              multiline
            />
          </View>

          {/* Calendar Preview */}
          {rentDay && (
            <View style={styles.previewCard}>
              <Ionicons name="calendar" size={20} color={theme.colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.previewTitle}>{tr.tenantWizard.calendarSummary}</Text>
                <Text style={styles.previewText}>
                  {tr.receipts.rent}: {tr.calendar.everyMonth} {rentDay} — ₺{monthlyRent || '0'}
                </Text>
                {duesDay && duesAmount && (
                  <Text style={styles.previewText}>
                    {tr.receipts.dues}: {tr.calendar.everyMonth} {duesDay} — ₺{duesAmount}
                  </Text>
                )}
                <Text style={styles.previewHint}>{tr.tenantWizard.reminderHint}</Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </Animated.View>
  );

  // ═══════════════════════════════════════════════════════════════
  // STEP 3 — Documents
  // ═══════════════════════════════════════════════════════════════
  const renderStep3 = () => (
    <Animated.View entering={FadeInRight.duration(250)} exiting={FadeOutLeft.duration(200)}>
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{tr.tenantWizard.step3Title}</Text>
        <Text style={styles.stepSubtitle}>{tr.tenantWizard.step3Subtitle}</Text>

        <DocumentUploadCard
          title={tr.tenantWizard.identityDocument}
          subtitle={tr.tenantWizard.uploadHint}
          icon="id-card-outline"
          uploaded={identityUploaded}
          onPress={() => setIdentityUploaded(!identityUploaded)}
        />

        <DocumentUploadCard
          title={tr.tenantWizard.incomeProof}
          subtitle={tr.tenantWizard.uploadHint}
          icon="document-text-outline"
          uploaded={incomeUploaded}
          onPress={() => setIncomeUploaded(!incomeUploaded)}
        />

        <DocumentUploadCard
          title={tr.tenantWizard.contract}
          subtitle={tr.tenantWizard.uploadHint}
          icon="newspaper-outline"
          uploaded={contractUploaded}
          onPress={() => setContractUploaded(!contractUploaded)}
        />
      </View>
    </Animated.View>
  );

  // ═══════════════════════════════════════════════════════════════
  // STEP 4 — Review & Finish
  // ═══════════════════════════════════════════════════════════════
  const renderStep4 = () => (
    <Animated.View entering={FadeInRight.duration(250)} exiting={FadeOutLeft.duration(200)}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={styles.stepContent}>
          <Text style={styles.stepTitle}>{tr.tenantWizard.step4Title}</Text>
          <Text style={styles.stepSubtitle}>{tr.tenantWizard.step4Subtitle}</Text>

          {/* Property Info */}
          {property && (
            <View style={styles.propertyBanner}>
              <Ionicons name="business" size={22} color={theme.colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.propertyBannerTitle}>{property.description || property.address}</Text>
                <Text style={styles.propertyBannerSub}>{property.address}</Text>
              </View>
            </View>
          )}

          {/* Summary Card */}
          <View style={styles.reviewCard}>
            <Text style={styles.reviewCardTitle}>{tr.tenantWizard.identityTitle}</Text>
            <ReviewRow label={tr.tenantWizard.fullName} value={fullName} />
            <ReviewRow label={tr.tenantWizard.username} value={`@${generatedUsername}`} />
            {phone && <ReviewRow label={tr.tenantWizard.phone} value={phone} />}
            {email && <ReviewRow label={tr.tenantWizard.email} value={email} />}
          </View>

          <View style={[styles.reviewCard, { marginTop: 12 }]}>
            <Text style={styles.reviewCardTitle}>{tr.tenantWizard.contractDetailsTitle}</Text>
            <ReviewRow label={tr.tenantWizard.contractDuration} value={`${contractDuration} ${tr.tenantWizard.months}`} />
            <ReviewRow label={tr.receipts.rent} value={`₺${monthlyRent}/ay — ${tr.calendar.everyMonth} ${rentDay}`} />
            {duesAmount && duesDay && (
              <ReviewRow label={tr.receipts.dues} value={`₺${duesAmount}/ay — ${tr.calendar.everyMonth} ${duesDay}`} />
            )}
            {depositAmount && <ReviewRow label={tr.tenantWizard.depositAmount} value={`₺${depositAmount}`} />}
            {specialTerms && <ReviewRow label={tr.tenantWizard.specialTerms} value={specialTerms} />}
          </View>

          <View style={[styles.reviewCard, { marginTop: 12 }]}>
            <Text style={styles.reviewCardTitle}>{tr.tenantWizard.documentsTitle}</Text>
            <DocStatusRow label={tr.tenantWizard.identityDocument} uploaded={identityUploaded} />
            <DocStatusRow label={tr.tenantWizard.incomeProof} uploaded={incomeUploaded} />
            <DocStatusRow label={tr.tenantWizard.contract} uploaded={contractUploaded} />
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );

  // ═══════════════════════════════════════════════════════════════
  // MAIN RENDER
  // ═══════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.tenantWizard.title}</Text>
        <View style={{ width: 40 }} />
      </View>

      <StepIndicator currentStep={step} totalSteps={4} labels={STEP_LABELS} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
      </KeyboardAvoidingView>

      <View style={styles.bottomBar}>
        {step < 4 ? (
          <TouchableOpacity style={styles.ctaButton} onPress={handleNext} activeOpacity={0.8}>
            <Text style={styles.ctaButtonText}>{tr.common.next}</Text>
            <Ionicons name="arrow-forward" size={20} color={theme.colors.textInverse} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.ctaButton, styles.ctaComplete, loading && { opacity: 0.6 }]}
            onPress={handleComplete}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.textInverse} />
            ) : (
              <>
                <Text style={styles.ctaButtonText}>{tr.tenantWizard.saveTenant}</Text>
                <Ionicons name="checkmark-circle" size={20} color={theme.colors.textInverse} />
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

// ─── Sub-components ──────────────────────────────────────────────
function DocumentUploadCard({ title, subtitle, icon, uploaded, onPress }: {
  title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap;
  uploaded: boolean; onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.uploadCard, uploaded && styles.uploadCardDone]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.uploadIcon}>
        <Ionicons
          name={uploaded ? 'checkmark-circle' : icon}
          size={32}
          color={uploaded ? theme.colors.success : theme.colors.primary}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.uploadTitle}>{title}</Text>
        <Text style={styles.uploadSubtitle}>
          {uploaded ? tr.tenantWizard.uploaded : subtitle}
        </Text>
      </View>
      <Ionicons name="cloud-upload-outline" size={22} color={theme.colors.textMuted} />
    </TouchableOpacity>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value}</Text>
    </View>
  );
}

function DocStatusRow({ label, uploaded }: { label: string; uploaded: boolean }) {
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <View style={[styles.docStatusPill, { backgroundColor: uploaded ? theme.colors.successLight : theme.colors.warningLight }]}>
        <Ionicons
          name={uploaded ? 'checkmark-circle' : 'time-outline'}
          size={14}
          color={uploaded ? theme.colors.success : theme.colors.warning}
        />
        <Text style={{ fontSize: 12, fontWeight: '600', color: uploaded ? theme.colors.successText : theme.colors.warningText }}>
          {uploaded ? tr.tenantWizard.uploaded : tr.tenantWizard.notUploaded}
        </Text>
      </View>
    </View>
  );
}

function SuccessRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.successRow}>
      <Text style={styles.successRowLabel}>{label}</Text>
      <Text style={styles.successRowValue}>{value}</Text>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  headerBtn: { padding: 6, borderRadius: 8 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },

  stepContent: { flex: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  stepTitle: { fontSize: 24, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 6 },
  stepSubtitle: { fontSize: 14, color: theme.colors.textSecondary, marginBottom: 28 },

  fieldGroup: { marginBottom: 22 },
  fieldLabel: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 8 },
  fieldInput: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 16, color: theme.colors.textPrimary,
  },
  fieldHint: { fontSize: 12, color: theme.colors.textMuted, marginTop: 6 },

  twoCol: { flexDirection: 'row', gap: 12 },

  generatedField: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: theme.colors.surface2, borderRadius: theme.borderRadius.md,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  generatedText: { fontSize: 15, color: theme.colors.textSecondary, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Duration selector
  durationGrid: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  durationChip: {
    paddingHorizontal: 20, paddingVertical: 12,
    backgroundColor: theme.colors.surface, borderWidth: 1.5, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.round,
  },
  durationChipSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryLight },
  durationChipText: { fontSize: 14, fontWeight: '600', color: theme.colors.textSecondary },

  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: 8 },

  previewCard: {
    flexDirection: 'row', gap: 12, backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.lg, padding: 16, marginTop: 8,
  },
  previewTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.primary, marginBottom: 4 },
  previewText: { fontSize: 13, color: theme.colors.textSecondary },
  previewHint: { fontSize: 11, color: theme.colors.textMuted, marginTop: 4 },

  // Document upload
  uploadCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg, padding: 18, marginBottom: 14,
  },
  uploadCardDone: { borderColor: theme.colors.success, backgroundColor: theme.colors.successLight },
  uploadIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' },
  uploadTitle: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary },
  uploadSubtitle: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 2 },

  // Property banner
  propertyBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: theme.colors.primaryLight, borderRadius: theme.borderRadius.lg,
    padding: 14, marginBottom: 16,
  },
  propertyBannerTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.primary },
  propertyBannerSub: { fontSize: 12, color: theme.colors.textSecondary, marginTop: 2 },

  // Review card
  reviewCard: {
    backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg,
    padding: 18, borderWidth: 1, borderColor: theme.colors.border,
  },
  reviewCardTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: 14 },
  reviewRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  reviewLabel: { fontSize: 13, color: theme.colors.textSecondary, flex: 1 },
  reviewValue: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary, flex: 1.5, textAlign: 'right' },
  docStatusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10,
  },

  // Bottom bar
  bottomBar: { padding: 20, paddingBottom: 28, backgroundColor: theme.colors.background },
  ctaButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg,
    paddingVertical: 18, ...theme.shadows.md,
  },
  ctaComplete: { backgroundColor: theme.colors.success },
  ctaButtonText: { fontSize: 17, fontWeight: '700', color: theme.colors.textInverse },

  // Success screen
  successContainer: { flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  successContent: { alignItems: 'center' },
  successIconWrap: { marginBottom: 20 },
  successTitle: { fontSize: 24, fontWeight: '700', color: theme.colors.textPrimary, textAlign: 'center', marginBottom: 8 },
  successMessage: { fontSize: 15, color: theme.colors.textSecondary, textAlign: 'center', marginBottom: 28 },
  successDetails: {
    width: '100%', backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg, padding: 18,
    borderWidth: 1, borderColor: theme.colors.border, marginBottom: 28,
  },
  successRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  successRowLabel: { fontSize: 13, color: theme.colors.textSecondary },
  successRowValue: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
  successBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%',
    backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg,
    paddingVertical: 18, justifyContent: 'center', ...theme.shadows.md,
  },
  successBtnText: { fontSize: 17, fontWeight: '700', color: theme.colors.textInverse },
});
