import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  StatusBar,
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { createProperty } from '../../services/appApi';
import { supabase } from '../../services/supabase';
import { uploadFileToSupabaseStorage } from '../../services/supabaseStorage';
import { createThemedStyles, useAppTheme } from '../theme';
import { tr } from '../translations';
import { parseCurrencyInput } from '../../utils/propertyHelpers';
import { CompactDatePicker } from '../../components/Shared/CompactDatePicker';
import DayPickerModal from '../../components/Shared/DayPickerModal';
import LocationPicker from '../../components/Shared/LocationPicker';
import { getUserData } from '../../hooks/useUserData';
import { getOfficeOwnerId, hasFullEmployeeAccess } from '../../utils/employeeAccess';
import { CurrencyInput } from '../../components/Shared/CurrencyInput';

// ─── Types ───────────────────────────────────────────────────────
type PropertyStatus = 'for-rent' | 'for-sale' | 'vacant';
type FurnishingType = 'furnished' | 'unfurnished';

interface UserItem {
  id: string;
  full_name: string;
  email: string;
  property_count?: number;
}

// ─── Progress Bar ────────────────────────────────────────────────
function ProgressBar({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  const styles = useStyles();
  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressRow}>
        {Array.from({ length: totalSteps }, (_, i) => {
          const segStep = i + 1;
          const isCompleted = segStep < currentStep;
          const isActive = segStep === currentStep;
          return (
            <View key={segStep} style={styles.progressSegmentWrapper}>
              <View
                style={[
                  styles.progressSegment,
                  isCompleted && styles.progressSegmentCompleted,
                  isActive && styles.progressSegmentActive,
                ]}
              >
                {isCompleted && (
                  <MaterialIcons name="check" size={10} color="#fff" />
                )}
              </View>
            </View>
          );
        })}
      </View>
      <Text style={styles.progressLabel}>Adım {currentStep} / {totalSteps}</Text>
    </View>
  );
}

// ─── Main Component ──────────────────────────────────────────────
export default function CreatePropertyWizard() {
  const theme = useAppTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      const check = async () => {
        const user = await getUserData();
        setCurrentUser(user);

        const allowedRoles = ['agent', 'admin', 'manager', 'staff'];
        const canAccess = !!user && (allowedRoles.includes(user.role) || hasFullEmployeeAccess(user));
        if (!canAccess) router.replace('/agent/dashboard');
      };
      check();
    }, [])
  );

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const currentUserId = currentUser?.id || null;
  const officeOwnerId = getOfficeOwnerId(currentUser);

  // Step 1
  const [propertyName, setPropertyName] = useState('');

  // Step 2
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [propertyType, setPropertyType] = useState('apartment');
  const [propertyStatus, setPropertyStatus] = useState<PropertyStatus>('for-rent');
  const [furnishing, setFurnishing] = useState<FurnishingType>('furnished');
  const [rentPrice, setRentPrice] = useState('');
  const [maintenanceFee, setMaintenanceFee] = useState('');
  const [rentDay, setRentDay] = useState('');
  const [duesDay, setDuesDay] = useState('');
  const [showRentDayPicker, setShowRentDayPicker] = useState(false);
  const [showDuesDayPicker, setShowDuesDayPicker] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositCurrency, setDepositCurrency] = useState<'TRY' | 'USD' | 'EUR'>('TRY');
  const [photos, setPhotos] = useState<string[]>([]);

  // Step 3 — Özellikler
  const [area, setArea] = useState('');
  const [heating, setHeating] = useState<'kombi' | 'merkezi' | 'yerden' | 'klima' | 'yok'>('kombi');
  const [amenities, setAmenities] = useState({
    parking: false,
    pool: false,
    gym: false,
    elevator: false,
    balcony: false,
    security: false,
    generator: false,
    garden: false,
    storage: false,
    jacuzzi: false,
  });
  const toggleAmenity = (key: keyof typeof amenities) =>
    setAmenities(prev => ({ ...prev, [key]: !prev[key] }));

  // Sözleşme alanları (kiracı atandığında)
  const [contractStart, setContractStart] = useState('');
  const [contractDuration, setContractDuration] = useState<number>(12);

  // Step 4
  const [tenantMode, setTenantMode] = useState<'none' | 'assign'>('none');
  const [tenants, setTenants] = useState<UserItem[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<string | null>(null);
  const [landlords, setLandlords] = useState<UserItem[]>([]);
  const [loadingLandlords, setLoadingLandlords] = useState(false);
  const [selectedLandlord, setSelectedLandlord] = useState<string | null>(null);
  const [staff, setStaff] = useState<UserItem[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null);

  const [tenantAssignments, setTenantAssignments] = useState<
    Record<string, { propertyId: string; label: string }>
  >({});
  const [tenantSearch, setTenantSearch] = useState('');
  const [landlordSearch, setLandlordSearch] = useState('');
  const [staffSearch, setStaffSearch] = useState('');

  // Step 5
  const [daskDoc, setDaskDoc] = useState<string | null>(null);
  const [daskDocName, setDaskDocName] = useState<string | null>(null);
  const [contractDoc, setContractDoc] = useState<string | null>(null);
  const [contractDocName, setContractDocName] = useState<string | null>(null);

  // Date Picker Visibility
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);

  // ─── Data Loaders ─────────────────────────────────────────────
  const loadTenants = async () => {
    if (tenants.length > 0) return;
    if (!officeOwnerId) return;
    setLoadingTenants(true);
    try {
      const { data } = await supabase
        .from('users')
        .select('id, full_name, email')
        .eq('role', 'tenant')
        .eq('created_by', officeOwnerId)
        .order('full_name', { ascending: true });
      const nextTenants = (data || []) as UserItem[];
      setTenants(nextTenants);

      const tenantIds = nextTenants.map((t) => t.id).filter(Boolean);
      if (tenantIds.length > 0) {
        const { data: assignedProps } = await supabase
          .from('properties')
          .select('id, tenant_id, address, description')
          .in('tenant_id', tenantIds)
          .eq('agent_id', officeOwnerId)
          .not('tenant_id', 'is', null);

        const assignmentMap: Record<string, { propertyId: string; label: string }> = {};
        (assignedProps || []).forEach((p: any) => {
          if (!p?.tenant_id) return;
          assignmentMap[p.tenant_id] = {
            propertyId: p.id,
            label: p.description || p.address || 'Mülk',
          };
        });
        setTenantAssignments(assignmentMap);
      }
    } catch {
      // silent
    } finally {
      setLoadingTenants(false);
    }
  };

  const loadLandlords = async () => {
    if (landlords.length > 0) return;
    if (!officeOwnerId) return;
    setLoadingLandlords(true);
    try {
      const { data } = await supabase
        .from('users')
        .select('id, full_name, email')
        .eq('role', 'landlord')
        .eq('created_by', officeOwnerId)
        .order('full_name', { ascending: true });
      setLandlords(data || []);
    } catch {
      // silent
    } finally {
      setLoadingLandlords(false);
    }
  };

  const loadStaff = async () => {
    if (staff.length > 0) return;
    if (!officeOwnerId) return;
    setLoadingStaff(true);
    try {
      const { data } = await supabase
        .from('users')
        .select('id, full_name, email')
        .eq('role', 'employee')
        .eq('created_by', officeOwnerId)
        .order('full_name', { ascending: true });
      setStaff(data || []);
    } catch {
      // silent
    } finally {
      setLoadingStaff(false);
    }
  };

  // ─── Photo Picker ──────────────────────────────────────────────
  const pickPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.7,
      selectionLimit: 10 - photos.length,
    });
    if (!result.canceled) {
      setPhotos(prev => [...prev, ...result.assets.map(a => a.uri)]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  // ─── Document Picker ──────────────────────────────────────────
  const pickDocument = async (type: 'dask' | 'contract') => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      const segments = uri.split('/');
      const fileName = segments[segments.length - 1];
      if (type === 'dask') {
        setDaskDoc(uri);
        setDaskDocName(fileName);
      } else {
        setContractDoc(uri);
        setContractDocName(fileName);
      }
    }
  };

  // ─── Navigation ───────────────────────────────────────────────
  const handleNext = () => {
    if (step === 1) {
      if (!propertyName.trim()) {
        Alert.alert('Uyarı', 'Mülk adı boş olamaz.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!address.trim() || !city.trim() || !district.trim()) {
        Alert.alert('Uyarı', tr.location.bothRequired);
        return;
      }
      if (propertyStatus === 'for-rent' && !rentPrice.trim()) {
        Alert.alert('Uyarı', 'Kiralık mülkler için kira fiyatı girilmelidir.');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      // Özellikler — opsiyonel, doğrulama gerekmez
      setStep(4);
      loadTenants();
      loadLandlords();
      loadStaff();
    } else if (step === 4) {
      if (!selectedLandlord) {
        Alert.alert('Uyarı', 'Lütfen bir ev sahibi seçin.');
        return;
      }
      if (tenantMode === 'assign' && selectedTenant && tenantAssignments[selectedTenant]) {
        Alert.alert(tr.common.warning, tr.properties.tenantAlreadyAssignedError);
        return;
      }
      setStep(5);
    } else if (step === 5) {
      if (photos.length === 0) {
        Alert.alert('Fotoğraf Zorunlu', 'En az 1 fotoğraf yüklemelisiniz');
        return;
      }
      setStep(6);
    } else if (step === 6) {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      router.back();
    }
  };

  // ─── Submit ───────────────────────────────────────────────────
  const handleComplete = async () => {
    setLoading(true);
    // Mevcut kullanıcı kontrolü
    if (!currentUserId || !officeOwnerId) {
      Alert.alert(tr.common.error, 'Kullanıcı bilgisi yüklenemedi. Lütfen uygulamayı yeniden başlatın.');
      setLoading(false);
      return;
    }
    try {
      const status = selectedTenant ? 'occupied' : 'vacant';

      if (tenantMode === 'assign' && selectedTenant && tenantAssignments[selectedTenant]) {
        Alert.alert(tr.common.warning, tr.properties.tenantAlreadyAssignedError);
        return;
      }

      // contractStart already in YYYY-MM-DD from picker
      const contractStartFormatted = contractStart || null;
      const contractEndFormatted = contractStartFormatted && tenantMode === 'assign'
        ? (() => {
            const d = new Date(contractStartFormatted);
            d.setMonth(d.getMonth() + contractDuration);
            return d.toISOString().split('T')[0];
          })()
        : null;

      const result = await createProperty({
        description: propertyName,
        address,
        city,
        district,
        property_type: propertyType,
        status,
        monthly_rent: parseFloat(rentPrice) || 0,
        dues_amount: parseFloat(maintenanceFee) || null,
        rent_day: rentDay ? parseInt(rentDay, 10) : null,
        dues_day: duesDay ? parseInt(duesDay, 10) : null,
        contract_start: tenantMode === 'assign' ? contractStartFormatted : null,
        contract_end: contractEndFormatted,
        contract_duration: tenantMode === 'assign' ? contractDuration : null,
        landlord_id: selectedLandlord,
        tenant_id: selectedTenant || null,
        employee_id: selectedStaff || null,
        is_furnished: furnishing === 'furnished',
        amenities,
        area: area ? parseInt(area, 10) : null,
        heating: heating || null,
        deposit_amount: selectedTenant && depositAmount ? parseCurrencyInput(String(depositAmount)) : null,
        deposit_currency: selectedTenant ? depositCurrency : null,
      });
      const propertyId = result.property_id;
      const error: any = null;

      if (error) {
        Alert.alert('Hata', 'Mülk oluşturulurken bir hata oluştu: ' + error.message);
        return;
      }

      // Fotoğrafları Supabase Storage'a yükle
      if (propertyId && photos.length > 0) {
        const imageUrls: string[] = [];
        for (let i = 0; i < photos.length; i++) {
          try {
            const uri = photos[i];
            const path = `${propertyId}/${Date.now()}_${i}.jpg`;
            const upload = await uploadFileToSupabaseStorage({
              bucket: 'property-images',
              path,
              fileUri: uri,
              contentType: 'image/jpeg',
              upsert: true,
              client: supabase,
            });
            if (upload.publicUrl) imageUrls.push(upload.publicUrl);
          } catch {
            // Başarısız yüklemeleri atla
          }
        }
        if (imageUrls.length > 0) {
          await supabase.from('properties').update({ images: imageUrls }).eq('id', propertyId);
        }
      }

      if (propertyId) {
        router.replace(`/agent/property-detail?id=${propertyId}` as any);
      } else {
        router.replace('/agent/properties');
      }
    } catch {
      Alert.alert('Hata', 'Beklenmeyen bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  // ═════════════════════════════════════════════════════════════
  // STEP 1: Mülk Adı
  // ═════════════════════════════════════════════════════════════
  const DocumentUploadRow = ({ label, fileName, onPress }: { label: string; fileName: string | null; onPress: () => void }) => (
    <TouchableOpacity
      style={styles.docUploadArea}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityLabel={label + ' yükle'}
    >
      <MaterialIcons
        name={fileName ? 'description' : 'insert-drive-file'}
        size={24}
        color={fileName ? theme.colors.primary : theme.colors.textMuted}
      />
      <View style={styles.docInfo}>
        <Text style={[styles.docLabel, fileName ? styles.docLabelActive : null]}>{label}</Text>
        <Text style={styles.docHint}>{fileName ? fileName : 'PDF veya Görsel'}</Text>
      </View>
      <MaterialIcons
        name={fileName ? 'check-circle' : 'upload'}
        size={22}
        color={fileName ? theme.colors.success : theme.colors.textMuted}
      />
    </TouchableOpacity>
  );

  const ReviewRow = ({ label, value, isLast }: { label: string; value: string; isLast?: boolean }) => (
    <View style={[styles.reviewRow, isLast ? styles.reviewRowLast : null]}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value}</Text>
    </View>
  );

  const renderStep1 = () => (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.step1Content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
    >
      <View style={styles.centeredCard}>
        <View style={styles.step1IconWrapper}>
          <MaterialIcons name="apartment" size={48} color={theme.colors.primary} />
        </View>
        <Text style={styles.step1Title}>Mülk Adı</Text>
        <Text style={styles.step1Subtitle}>Mülkünüze akılda kalıcı bir isim verin</Text>
        <TextInput
          style={styles.step1Input}
          placeholder="Örn: Kadıköy 3+1 Daire"
          placeholderTextColor={theme.colors.textMuted}
          value={propertyName}
          onChangeText={setPropertyName}
          autoFocus
        />
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleNext}
          activeOpacity={0.85}
          accessibilityLabel="Devam Et"
        >
          <Text style={styles.primaryButtonText}>Devam Et →</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  // ═════════════════════════════════════════════════════════════
  // STEP 2: Mülk Detayları
  // ═════════════════════════════════════════════════════════════
  const renderStep2 = () => (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.stepContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
    >
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Mülk Detayları</Text>

        {/* Address */}
        <View style={styles.fieldGroup}>
          <View style={styles.fieldLabelRow}>
            <MaterialIcons name="location-on" size={14} color={theme.colors.textMuted} />
            <Text style={styles.fieldLabel}>Adres</Text>
          </View>
          <TextInput
            style={styles.textInput}
            placeholder="Tam adresi girin"
            placeholderTextColor={theme.colors.textMuted}
            value={address}
            onChangeText={setAddress}
            multiline
          />
        </View>

        {/* Şehir & İlçe */}
        <LocationPicker
          province={city}
          district={district}
          onProvinceChange={setCity}
          onDistrictChange={setDistrict}
          required
          layout="row"
        />

        {/* Mülk Tipi */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Mülk Tipi</Text>
          <View style={styles.pillGroup}>
            {(
              [
                { key: 'apartment', label: 'Daire' },
                { key: 'house', label: 'Müstakil' },
                { key: 'office', label: 'Ofis' },
              ]
            ).map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.pill, propertyType === opt.key && styles.pillSelected]}
                onPress={() => setPropertyType(opt.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.pillText, propertyType === opt.key && styles.pillTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Mülk Durumu */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Mülk Durumu</Text>
          <View style={styles.pillGroup}>
            {(
              [
                { key: 'for-rent' as PropertyStatus, label: 'Kiralık' },
                { key: 'for-sale' as PropertyStatus, label: 'Satılık' },
                { key: 'vacant' as PropertyStatus, label: 'Boş' },
              ]
            ).map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.pill, propertyStatus === opt.key && styles.pillSelected]}
                onPress={() => setPropertyStatus(opt.key)}
                activeOpacity={0.8}
                accessibilityLabel={opt.label}
              >
                <Text style={[styles.pillText, propertyStatus === opt.key && styles.pillTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Eşya Durumu */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Eşya Durumu</Text>
          <View style={styles.pillGroup}>
            {(
              [
                { key: 'furnished' as FurnishingType, label: 'Mobilyalı' },
                { key: 'unfurnished' as FurnishingType, label: 'Mobilyasız' },
              ]
            ).map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.pill, furnishing === opt.key && styles.pillSelected]}
                onPress={() => setFurnishing(opt.key)}
                activeOpacity={0.8}
                accessibilityLabel={opt.label}
              >
                <Text style={[styles.pillText, furnishing === opt.key && styles.pillTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Fiyat Alanları */}
        <View style={styles.twoCol}>
          {propertyStatus === 'for-rent' && (
            <View style={[styles.fieldGroup, styles.colHalf]}>
              <Text style={styles.fieldLabel}>Kira Fiyatı (₺)</Text>
              <CurrencyInput
                inputStyle={styles.textInput}
                placeholder="0"
                placeholderTextColor={theme.colors.textMuted}
                value={rentPrice}
                onValueChange={setRentPrice}
              />
            </View>
          )}
          <View style={[styles.fieldGroup, propertyStatus === 'for-rent' ? styles.colHalf : styles.colFull]}>
            <Text style={styles.fieldLabel}>Aidat (₺)</Text>
            <CurrencyInput
              inputStyle={styles.textInput}
              placeholder="0"
              placeholderTextColor={theme.colors.textMuted}
              value={maintenanceFee}
              onValueChange={setMaintenanceFee}
            />
          </View>
        </View>

        {/* Kira Günü & Aidat Günü */}
        <View style={styles.twoCol}>
          <View style={[styles.fieldGroup, styles.colHalf]}>
            <Text style={styles.fieldLabel}>Kira Günü (1-28)</Text>
            <TouchableOpacity
              style={styles.textInput}
              onPress={() => setShowRentDayPicker(true)}
              accessibilityLabel="Kira günü seç"
            >
              <Text style={{ color: rentDay ? theme.colors.textPrimary : theme.colors.textMuted }}>
                {rentDay ? `${rentDay}. gün` : 'Gün Seçin'}
              </Text>
            </TouchableOpacity>
            <DayPickerModal
              visible={showRentDayPicker}
              onClose={() => setShowRentDayPicker(false)}
              onSelect={(day) => setRentDay(String(day))}
              currentValue={rentDay ? parseInt(rentDay) : undefined}
              title="Kira Günü Seçin"
            />
          </View>
          <View style={[styles.fieldGroup, styles.colHalf]}>
            <Text style={styles.fieldLabel}>Aidat Günü (1-28)</Text>
            <TouchableOpacity
              style={styles.textInput}
              onPress={() => setShowDuesDayPicker(true)}
              accessibilityLabel="Aidat günü seç"
            >
              <Text style={{ color: duesDay ? theme.colors.textPrimary : theme.colors.textMuted }}>
                {duesDay ? `${duesDay}. gün` : 'Gün Seçin'}
              </Text>
            </TouchableOpacity>
            <DayPickerModal
              visible={showDuesDayPicker}
              onClose={() => setShowDuesDayPicker(false)}
              onSelect={(day) => setDuesDay(String(day))}
              currentValue={duesDay ? parseInt(duesDay) : undefined}
              title="Aidat Günü Seçin"
            />
          </View>
        </View>

        {/* Fotoğraflar */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Mülk Fotoğrafları</Text>
          <TouchableOpacity
            style={styles.uploadArea}
            onPress={pickPhotos}
            activeOpacity={0.8}
            accessibilityLabel="Fotoğraf Yükle"
          >
            <MaterialIcons name="cloud-upload" size={28} color={theme.colors.primary} />
            <Text style={styles.uploadTitle}>Fotoğraf Yükle</Text>
            <Text style={styles.uploadHint}>Sürükleyip bırakın veya göz atın</Text>
          </TouchableOpacity>
          {photos.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.photoRow}
            >
              {photos.map((uri, i) => (
                <View key={i} style={styles.photoThumb}>
                  <Image source={{ uri }} style={styles.photoImage} />
                  <TouchableOpacity
                    style={styles.photoRemoveBtn}
                    onPress={() => removePhoto(i)}
                    accessibilityLabel="Fotoğrafı kaldır"
                  >
                    <MaterialIcons name="close" size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </ScrollView>
  );

  // ═════════════════════════════════════════════════════════════
  // STEP 3: Özellikler
  // ═════════════════════════════════════════════════════════════
  const AMENITY_OPTIONS: { key: keyof typeof amenities; label: string; icon: string }[] = [
    { key: 'parking',   label: 'Otopark',     icon: 'local-parking' },
    { key: 'pool',      label: 'Havuz',       icon: 'pool' },
    { key: 'gym',       label: 'Spor Salonu', icon: 'fitness-center' },
    { key: 'elevator',  label: 'Asansör',     icon: 'elevator' },
    { key: 'balcony',   label: 'Balkon',      icon: 'balcony' },
    { key: 'security',  label: 'Güvenlik',    icon: 'security' },
    { key: 'generator', label: 'Jeneratör',   icon: 'bolt' },
    { key: 'garden',    label: 'Bahçe',       icon: 'grass' },
    { key: 'storage',   label: 'Depo',        icon: 'archive' },
    { key: 'jacuzzi',   label: 'Jakuzi',      icon: 'spa' },
  ];

  const HEATING_OPTIONS: { key: typeof heating; label: string }[] = [
    { key: 'kombi',   label: 'Kombili' },
    { key: 'merkezi', label: 'Merkezi' },
    { key: 'yerden',  label: 'Yerden' },
    { key: 'klima',   label: 'Klima' },
    { key: 'yok',     label: 'Yok' },
  ];

  const renderStep3 = () => (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.stepContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
    >
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Özellikler</Text>

        {/* Amenity Grid */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Mülk Özellikleri</Text>
          <View style={styles.amenityGrid}>
            {AMENITY_OPTIONS.map(opt => {
              const selected = amenities[opt.key];
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.amenityItem, selected && styles.amenityItemSelected]}
                  onPress={() => toggleAmenity(opt.key)}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name={opt.icon as any}
                    size={22}
                    color={selected ? theme.colors.primary : theme.colors.textMuted}
                  />
                  <Text style={[styles.amenityLabel, selected && styles.amenityLabelSelected]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Metrekare */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Metrekare (m²)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="Örn: 85"
            placeholderTextColor={theme.colors.textMuted}
            value={area}
            onChangeText={setArea}
            keyboardType="numeric"
          />
        </View>

        {/* Isınma Sistemi */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Isınma Sistemi</Text>
          <View style={styles.pillGroup}>
            {HEATING_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.pill, heating === opt.key && styles.pillSelected]}
                onPress={() => setHeating(opt.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.pillText, heating === opt.key && styles.pillTextSelected]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </ScrollView>
  );

  // ═════════════════════════════════════════════════════════════
  // STEP 4: Kiracı & Sorumlu
  // ═════════════════════════════════════════════════════════════
  const renderStep4 = () => (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.stepContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
    >
      <View style={styles.card}>
        {/* Kiracı Bölümü */}
        <View style={styles.sectionHeader}>
          <MaterialIcons name="person-outline" size={20} color={theme.colors.textSecondary} />
          <View style={styles.sectionHeaderText}>
            <Text style={styles.sectionTitle}>Kiracı</Text>
            <Text style={styles.sectionSubtitle}>Atanmış kiracı var mı?</Text>
          </View>
        </View>

        <View style={styles.pillGroup}>
          <TouchableOpacity
            style={[styles.pill, tenantMode === 'none' && styles.pillSelected]}
            onPress={() => {
              setTenantMode('none');
              setSelectedTenant(null);
            }}
            activeOpacity={0.8}
            accessibilityLabel="Kiracı Yok"
          >
            <Text style={[styles.pillText, tenantMode === 'none' && styles.pillTextSelected]}>
              Kiracı Yok
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pill, tenantMode === 'assign' && styles.pillSelected]}
            onPress={() => setTenantMode('assign')}
            activeOpacity={0.8}
            accessibilityLabel="Kiracı Ata"
          >
            <Text style={[styles.pillText, tenantMode === 'assign' && styles.pillTextSelected]}>
              Kiracı Ata
            </Text>
          </TouchableOpacity>
        </View>

        {tenantMode === 'assign' && (
          <View style={styles.userListContainer}>
            <View style={styles.searchRow}>
              <MaterialIcons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder={tr.properties.searchTenantPlaceholder}
                placeholderTextColor={theme.colors.textMuted}
                value={tenantSearch}
                onChangeText={setTenantSearch}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={tr.properties.searchTenantPlaceholder}
              />
              {tenantSearch ? (
                <TouchableOpacity
                  onPress={() => setTenantSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel={tr.common.clear}
                >
                  <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
            {loadingTenants ? (
              <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
            ) : tenants.length === 0 ? (
              <Text style={styles.emptyText}>Kayıtlı kiracı bulunamadı.</Text>
            ) : (
              <>
                {tenants
                  .filter((t) => {
                    const q = tenantSearch.trim().toLowerCase();
                    if (!q) return true;
                    const name = (t.full_name || '').toLowerCase();
                    const email = (t.email || '').toLowerCase();
                    return name.includes(q) || email.includes(q);
                  })
                  .map((item) => {
                    const isSelf = !!currentUserId && item.id === currentUserId;
                    const assignment = tenantAssignments[item.id];
                    const isDisabled = isSelf || !!assignment;

                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.userItem,
                          selectedTenant === item.id && styles.userItemSelected,
                          isDisabled && styles.userItemDisabled,
                        ]}
                        onPress={() => {
                          if (isDisabled) return;
                          setSelectedTenant((prev) => (prev === item.id ? null : item.id));
                        }}
                        disabled={isDisabled}
                        activeOpacity={0.8}
                        accessibilityLabel={item.full_name}
                        accessibilityState={{ disabled: isDisabled }}
                      >
                        <View style={styles.userAvatar}>
                          <Text style={styles.userAvatarText}>
                            {(item.full_name || 'K').charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.userInfo}>
                          <Text style={styles.userName}>{item.full_name}</Text>
                          <Text style={styles.userUsername}>{item.email}</Text>
                          {isSelf ? (
                            <Text style={styles.userMetaText}>{tr.properties.tenantSelfNotSelectable}</Text>
                          ) : assignment ? (
                            <Text style={styles.userMetaText}>
                              {tr.properties.tenantAlreadyAssignedLabel.replace('{property}', assignment.label)}
                            </Text>
                          ) : null}
                        </View>
                        {selectedTenant === item.id && (
                          <MaterialIcons name="check-circle" size={22} color={theme.colors.primary} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
              </>
            )}

            {/* Sözleşme Alanları */}
            <View style={styles.sectionDivider} />
            <View style={styles.sectionHeader}>
              <MaterialIcons name="description" size={20} color={theme.colors.textSecondary} />
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>Sözleşme Bilgileri</Text>
                <Text style={styles.sectionSubtitle}>Kira dönemi detayları</Text>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Sözleşme Başlangıç Tarihi</Text>
              <TouchableOpacity 
                style={styles.textInput} 
                onPress={() => setIsDatePickerVisible(true)}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: contractStart ? theme.colors.textPrimary : theme.colors.textMuted }}>
                    {contractStart ? contractStart.split('-').reverse().join('/') : 'Tarih Seçin'}
                  </Text>
                  <MaterialIcons name="calendar-today" size={20} color={theme.colors.primary} />
                </View>
              </TouchableOpacity>
              <CompactDatePicker
                visible={isDatePickerVisible}
                onClose={() => setIsDatePickerVisible(false)}
                onSelect={(date) => setContractStart(date)}
                currentValue={contractStart}
                mode="date"
                title="Sözleşme Başlangıç"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Sözleşme Süresi</Text>
              <View style={styles.pillGroup}>
                {([6, 12, 24, 36] as const).map(m => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.pill, contractDuration === m && styles.pillSelected]}
                    onPress={() => setContractDuration(m)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillText, contractDuration === m && styles.pillTextSelected]}>
                      {m} Ay
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Depozito Bilgileri */}
        {selectedTenant && (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.propertyWizard.deposit}</Text>
            <Text style={styles.sectionSubtitle}>{tr.propertyWizard.whenTenant}</Text>

            {/* Para Birimi */}
            <Text style={[styles.fieldLabel, { marginTop: theme.spacing.lg }]}>
              {tr.propertyWizard.depositCurrency}
            </Text>
            <View style={styles.pillGroup}>
              {(['TRY', 'USD', 'EUR'] as const).map(curr => (
                <TouchableOpacity
                  key={curr}
                  style={[
                    styles.pill,
                    depositCurrency === curr && styles.pillSelected,
                  ]}
                  onPress={() => setDepositCurrency(curr)}
                >
                  <Text style={[
                    styles.pillText,
                    depositCurrency === curr && styles.pillTextSelected,
                  ]}>
                    {curr === 'TRY' ? tr.propertyWizard.currencyTRY :
                     curr === 'USD' ? tr.propertyWizard.currencyUSD :
                     tr.propertyWizard.currencyEUR}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Depozito Miktarı */}
            <Text style={[styles.fieldLabel, { marginTop: theme.spacing.lg }]}>
              {tr.propertyWizard.depositAmount}
            </Text>
            <CurrencyInput
              inputStyle={styles.textInput}
              placeholder="0"
              placeholderTextColor={theme.colors.textMuted}
              value={depositAmount}
              onValueChange={setDepositAmount}
            />
          </View>
        )}

        <View style={styles.sectionDivider} />

        {/* Ev Sahibi Bölümü */}
        <View style={styles.sectionHeader}>
          <MaterialIcons name="business" size={20} color={theme.colors.textSecondary} />
          <View style={styles.sectionHeaderText}>
            <Text style={styles.sectionTitle}>Ev Sahibi Seçin</Text>
            <Text style={styles.sectionSubtitle}>Zorunlu alan</Text>
          </View>
        </View>

        {loadingLandlords ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
        ) : landlords.length === 0 ? (
          <Text style={styles.emptyText}>Kayıtlı ev sahibi bulunamadı.</Text>
        ) : (
          <>
            <View style={styles.searchRow}>
              <MaterialIcons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder={tr.properties.searchLandlordPlaceholder}
                placeholderTextColor={theme.colors.textMuted}
                value={landlordSearch}
                onChangeText={setLandlordSearch}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={tr.properties.searchLandlordPlaceholder}
              />
              {landlordSearch ? (
                <TouchableOpacity
                  onPress={() => setLandlordSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel={tr.common.clear}
                >
                  <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {landlords.filter((l) => {
              const q = landlordSearch.trim().toLowerCase();
              if (!q) return true;
              const name = (l.full_name || '').toLowerCase();
              const email = (l.email || '').toLowerCase();
              return name.includes(q) || email.includes(q);
            }).map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.userItem,
                  selectedLandlord === item.id && styles.userItemSelected,
                ]}
                onPress={() => setSelectedLandlord(item.id)}
                activeOpacity={0.8}
                accessibilityLabel={item.full_name}
              >
                <View style={styles.userAvatarLandlord}>
                  <Text style={styles.userAvatarText}>
                    {(item.full_name || 'E').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{item.full_name}</Text>
                  <Text style={styles.userUsername}>{item.email}</Text>
                  {item.property_count !== undefined && (
                    <Text style={styles.propertyCount}>{item.property_count} mülk</Text>
                  )}
                </View>
                {selectedLandlord === item.id && (
                  <MaterialIcons name="check-circle" size={22} color={theme.colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </>
        )}

        <View style={styles.sectionDivider} />

        {/* Çalışan Bölümü */}
        <View style={styles.sectionHeader}>
          <MaterialIcons name="badge" size={20} color={theme.colors.textSecondary} />
          <View style={styles.sectionHeaderText}>
            <Text style={styles.sectionTitle}>Çalışan Ata</Text>
            <Text style={styles.sectionSubtitle}>Sorumlu emlak personeli (Opsiyonel)</Text>
          </View>
        </View>

        {loadingStaff ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.loader} />
        ) : staff.length === 0 ? (
          <Text style={styles.emptyText}>Kayıtlı personel bulunamadı.</Text>
        ) : (
          <>
            <View style={styles.searchRow}>
              <MaterialIcons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder={tr.properties.searchEmployeePlaceholder}
                placeholderTextColor={theme.colors.textMuted}
                value={staffSearch}
                onChangeText={setStaffSearch}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel={tr.properties.searchEmployeePlaceholder}
              />
              {staffSearch ? (
                <TouchableOpacity
                  onPress={() => setStaffSearch('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel={tr.common.clear}
                >
                  <MaterialIcons name="close" size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {staff.filter((s) => {
              const q = staffSearch.trim().toLowerCase();
              if (!q) return true;
              const name = (s.full_name || '').toLowerCase();
              const email = (s.email || '').toLowerCase();
              return name.includes(q) || email.includes(q);
            }).map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.userItem,
                  selectedStaff === item.id && styles.userItemSelected,
                ]}
                onPress={() =>
                  setSelectedStaff(prev => (prev === item.id ? null : item.id))
                }
                activeOpacity={0.8}
                accessibilityLabel={item.full_name}
              >
                <View style={[styles.userAvatar, { backgroundColor: theme.colors.infoLight }]}>
                  <Text style={[styles.userAvatarText, { color: theme.colors.info }]}>
                    {(item.full_name || 'P').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{item.full_name}</Text>
                  <Text style={styles.userUsername}>{item.email}</Text>
                </View>
                {selectedStaff === item.id && (
                  <MaterialIcons name="check-circle" size={22} color={theme.colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );

  // ═════════════════════════════════════════════════════════════
  // STEP 5: Belgeler
  // ═════════════════════════════════════════════════════════════
  const renderStep5 = () => (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.stepContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
    >
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Mülk Belgelerini Yükle</Text>

        <DocumentUploadRow
          label="DASK Sigorta Belgesi"
          fileName={daskDocName}
          onPress={() => pickDocument('dask')}
        />

        <View style={styles.docSpacer} />

        <DocumentUploadRow
          label="Kira Sözleşmesi"
          fileName={contractDocName}
          onPress={() => pickDocument('contract')}
        />
      </View>
    </ScrollView>
  );

  // ═════════════════════════════════════════════════════════════
  // STEP 6: İnceleme
  // ═════════════════════════════════════════════════════════════
  const renderStep6 = () => {
    const landlordObj = landlords.find(l => l.id === selectedLandlord);
    const tenantObj = tenants.find(t => t.id === selectedTenant);
    const statusLabel =
      propertyStatus === 'for-rent'
        ? 'Kiralık'
        : propertyStatus === 'for-sale'
        ? 'Satılık'
        : 'Boş';
    const docCount = (daskDoc ? 1 : 0) + (contractDoc ? 1 : 0);

    return (
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.stepContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mülkü İncele</Text>

          <ReviewRow label="Mülk Adı" value={propertyName || '—'} />
          <ReviewRow label="Şehir/İlçe" value={`${city} / ${district}`} />
          <ReviewRow label="Adres" value={address || '—'} />
          <ReviewRow
            label="Mülk Tipi"
            value={propertyType === 'apartment' ? 'Daire' : propertyType === 'house' ? 'Müstakil' : 'Ofis'}
          />
          <View style={styles.reviewRow}>
            <Text style={styles.reviewLabel}>Durum</Text>
            <View
              style={[
                styles.statusBadge,
                propertyStatus === 'for-rent' && styles.statusBadgeRent,
                propertyStatus === 'for-sale' && styles.statusBadgeSale,
                propertyStatus === 'vacant' && styles.statusBadgeVacant,
              ]}
            >
              <Text style={styles.statusBadgeText}>{statusLabel}</Text>
            </View>
          </View>
          <ReviewRow
            label="Eşya Durumu"
            value={furnishing === 'furnished' ? 'Mobilyalı' : 'Mobilyasız'}
          />
          {propertyStatus === 'for-rent' && (
            <ReviewRow label="Kira Fiyatı" value={rentPrice ? `₺${rentPrice}` : '—'} />
          )}
          <ReviewRow label="Aidat" value={maintenanceFee ? `₺${maintenanceFee}` : '—'} />
          <ReviewRow label="Kira Günü" value={rentDay ? `Her ayın ${rentDay}. günü` : '—'} />
          <ReviewRow label="Aidat Günü" value={duesDay ? `Her ayın ${duesDay}. günü` : '—'} />
          {tenantMode === 'assign' && (
            <>
              <ReviewRow label="Sözleşme Başlangıcı" value={contractStart || '—'} />
              <ReviewRow label="Sözleşme Süresi" value={`${contractDuration} Ay`} />
            </>
          )}
          <ReviewRow label="Alan" value={area ? `${area} m²` : '—'} />
          <ReviewRow
            label="Isınma"
            value={HEATING_OPTIONS.find(h => h.key === heating)?.label || '—'}
          />
          <ReviewRow
            label="Özellikler"
            value={`${Object.values(amenities).filter(Boolean).length} seçili`}
          />
          <ReviewRow
            label="Fotoğraflar"
            value={photos.length > 0 ? `${photos.length} fotoğraf` : 'Yok'}
          />
          <ReviewRow
            label="Atanan Kiracı"
            value={tenantObj ? tenantObj.full_name : '—'}
          />
          <ReviewRow
            label="Ev Sahibi"
            value={landlordObj ? landlordObj.full_name : '—'}
          />
          <ReviewRow
            label="Sorumlu Çalışan"
            value={staff.find(s => s.id === selectedStaff)?.full_name || '—'}
          />
          <ReviewRow
            label="Belgeler"
            value={docCount > 0 ? `${docCount} belge yüklendi` : 'Belge yüklenmedi'}
            isLast
          />
        </View>
      </ScrollView>
    );
  };

  // ═════════════════════════════════════════════════════════════
  // RENDER
  // ═════════════════════════════════════════════════════════════
  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleBack}
          accessibilityLabel="Geri"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <MaterialIcons name="arrow-back" size={22} color={theme.colors.textSecondary} />
          <Text style={styles.backBtnText}>Geri</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Yeni Mülk Oluştur</Text>
        <View style={styles.headerRight} />
      </View>

      <ProgressBar currentStep={step} totalSteps={6} />

      {/* Step Content */}
      <View style={styles.flex}>
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
        {step === 5 && renderStep5()}
        {step === 6 && renderStep6()}
      </View>

      {/* Bottom Bar — step 1 has its own button */}
      {step > 1 && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleBack}
            activeOpacity={0.85}
            accessibilityLabel="Geri"
          >
            <Text style={styles.secondaryButtonText}>Geri</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryButton, styles.primaryButtonFlex, loading && styles.buttonDisabled]}
            onPress={handleNext}
            disabled={loading}
            activeOpacity={0.85}
            accessibilityLabel={step === 6 ? 'Mülkü Oluştur' : 'Devam Et'}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : step === 6 ? (
              <Text style={styles.primaryButtonText}>Mülkü Oluştur</Text>
            ) : (
              <Text style={styles.primaryButtonText}>Devam Et →</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

// ─── Document Upload Row ─────────────────────────────────────────
const useStyles = createThemedStyles((theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.colors.background,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 64,
    minHeight: 44,
  },
  backBtnText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    textAlign: 'center',
    flex: 1,
  },
  headerRight: {
    minWidth: 64,
  },

  // Progress Bar
  progressContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: theme.colors.background,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  progressSegmentWrapper: {
    flex: 1,
  },
  progressSegment: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressSegmentCompleted: {
    backgroundColor: theme.colors.primary,
    height: 18,
    borderRadius: 9,
  },
  progressSegmentActive: {
    backgroundColor: theme.colors.primary,
    opacity: 0.5,
    height: 6,
  },
  progressLabel: {
    fontSize: 12,
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontWeight: '500',
  },

  // Scroll & Step Content
  scrollView: {
    flex: 1,
  },
  stepContent: {
    padding: 16,
    paddingBottom: 32,
  },

  // Step 1 centered
  step1Content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  centeredCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    shadowColor: theme.colors.textSecondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  step1IconWrapper: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,87,34,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  step1Title: {
    fontSize: 22,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 6,
  },
  step1Subtitle: {
    fontSize: 14,
    color: theme.colors.textMuted,
    marginBottom: 24,
    textAlign: 'center',
  },
  step1Input: {
    width: '100%',
    backgroundColor: theme.colors.background,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: theme.colors.textSecondary,
    marginBottom: 20,
  },

  // Card
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 20,
    shadowColor: theme.colors.textSecondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 20,
  },

  // Field Group
  fieldGroup: {
    marginBottom: 18,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.colors.textSecondary,
  },

  // Two Col
  twoCol: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 0,
  },
  colHalf: {
    flex: 1,
  },
  colFull: {
    flex: 1,
  },

  // Pill Group
  pillGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    minHeight: 44,
    justifyContent: 'center',
  },
  pillSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  pillText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  pillTextSelected: {
    color: '#fff',
  },

  // Upload Area
  uploadArea: {
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,87,34,0.03)',
  },
  uploadTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  uploadHint: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },

  // Photo Row
  photoRow: {
    marginTop: 12,
  },
  photoThumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    marginRight: 8,
    overflow: 'hidden',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Section
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 20,
  },

  // User List
  userListContainer: {
    marginTop: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  loader: {
    marginVertical: 16,
  },
  emptyText: {
    fontSize: 14,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    marginBottom: 8,
    backgroundColor: theme.colors.background,
  },
  userItemSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(255,87,34,0.05)',
  },
  userItemDisabled: {
    opacity: 0.55,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(93,64,55,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarLandlord: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  userMetaText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  userUsername: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  propertyCount: {
    fontSize: 11,
    color: theme.colors.primary,
    marginTop: 2,
    fontWeight: '500',
  },

  // Amenity Grid
  amenityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  amenityItem: {
    width: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  amenityItemSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(255,87,34,0.06)',
  },
  amenityLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    flexShrink: 1,
  },
  amenityLabelSelected: {
    color: theme.colors.primary,
  },

  // Document Upload
  docUploadArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    borderRadius: 14,
    padding: 16,
    backgroundColor: theme.colors.background,
    minHeight: 64,
  },
  docInfo: {
    flex: 1,
  },
  docLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  docLabelActive: {
    color: theme.colors.primary,
  },
  docHint: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  docSpacer: {
    height: 12,
  },

  // Review
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  reviewRowLast: {
    borderBottomWidth: 0,
  },
  reviewLabel: {
    fontSize: 12,
    color: theme.colors.textMuted,
    flex: 1,
  },
  reviewValue: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    flex: 1.5,
    textAlign: 'right',
  },

  // Status Badge
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: theme.colors.primary,
  },
  statusBadgeRent: {
    backgroundColor: theme.colors.primary,
  },
  statusBadgeSale: {
    backgroundColor: theme.colors.textSecondary,
  },
  statusBadgeVacant: {
    backgroundColor: theme.colors.textMuted,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },

  // Buttons
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 52,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonFlex: {
    flex: 1,
    width: undefined,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  secondaryButton: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: theme.colors.textSecondary,
    minHeight: 52,
    minWidth: 80,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },

  // Bottom Bar
  bottomBar: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: theme.colors.background,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
}));
