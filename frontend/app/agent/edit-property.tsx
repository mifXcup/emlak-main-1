import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  StatusBar,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { createThemedStyles, useAppTheme } from '../theme';
import { tr } from '../translations';
import { deleteProperty, updateProperty } from '../../services/appApi';
import { supabase } from '../../services/supabase';
import { uploadFileToSupabaseStorage } from '../../services/supabaseStorage';
import LocationPicker from '../../components/Shared/LocationPicker';
import { getUserData } from '../../hooks/useUserData';
import { getOfficeOwnerId, hasFullEmployeeAccess } from '../../utils/employeeAccess';
import { CurrencyInput } from '../../components/Shared/CurrencyInput';

type PropertyType = 'apartment' | 'house' | 'commercial';
type PropertyStatus = 'vacant' | 'occupied' | 'maintenance';

const PROPERTY_TYPES: { key: PropertyType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'apartment', label: tr.properties.apartment, icon: 'business-outline' },
  { key: 'house', label: tr.properties.house, icon: 'home-outline' },
  { key: 'commercial', label: tr.properties.commercial, icon: 'briefcase-outline' },
];

const PROPERTY_STATUSES: { key: PropertyStatus; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'vacant', label: tr.properties.vacant, icon: 'checkmark-circle-outline' },
  { key: 'occupied', label: tr.properties.occupied, icon: 'people-outline' },
  { key: 'maintenance', label: tr.properties.maintenance, icon: 'construct-outline' },
];

export default function EditPropertyScreen() {
  const theme = useAppTheme();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [landlords, setLandlords] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  const [propertyName, setPropertyName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('apartment');
  const [status, setStatus] = useState<PropertyStatus>('vacant');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [rentDay, setRentDay] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [depositCurrency, setDepositCurrency] = useState<'TRY' | 'USD' | 'EUR'>('TRY');
  const [selectedLandlord, setSelectedLandlord] = useState('');
  const [selectedTenant, setSelectedTenant] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [tenantAssignments, setTenantAssignments] = useState<
    Record<string, { propertyId: string; label: string }>
  >({});
  const [landlordSearch, setLandlordSearch] = useState('');
  const [tenantSearch, setTenantSearch] = useState('');
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const officeOwnerId = getOfficeOwnerId(currentUser);

  const loadData = useCallback(async () => {
    if (!id) {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
      router.back();
      return;
    }
    if (!officeOwnerId) return;

    try {
      setLoading(true);

      const [propertyRes, landlordsRes, tenantsRes, employeesRes] = await Promise.all([
        supabase.from('properties').select('*').eq('id', id).single(),
        supabase.from('users').select('id, full_name, email').eq('role', 'landlord').eq('created_by', officeOwnerId).order('full_name', { ascending: true }),
        supabase.from('users').select('id, full_name, email').eq('role', 'tenant').eq('created_by', officeOwnerId).order('full_name', { ascending: true }),
        supabase.from('users').select('id, full_name, email').eq('role', 'employee').eq('created_by', officeOwnerId).order('full_name', { ascending: true }),
      ]);

      if (propertyRes.error || !propertyRes.data) {
        throw propertyRes.error;
      }

      const prop = propertyRes.data;
      setLandlords(landlordsRes.data || []);
      setTenants(tenantsRes.data || []);
      setEmployees(employeesRes.data || []);

      const tenantIds = (tenantsRes.data || []).map((t: any) => t.id).filter(Boolean);
      if (tenantIds.length > 0) {
        const { data: assignedProps } = await supabase
          .from('properties')
          .select('id, tenant_id, address, description')
          .in('tenant_id', tenantIds)
          .eq('agent_id', officeOwnerId)
          .not('tenant_id', 'is', null)
          .neq('id', id);

        const assignmentMap: Record<string, { propertyId: string; label: string }> = {};
        (assignedProps || []).forEach((p: any) => {
          if (!p?.tenant_id) return;
          assignmentMap[p.tenant_id] = {
            propertyId: p.id,
            label: p.description || p.address || tr.agent.property,
          };
        });
        setTenantAssignments(assignmentMap);
      }

      setPropertyName(prop.description || '');
      setAddress(prop.address || '');
      setCity(prop.city || '');
      setDistrict(prop.district || '');
      setPropertyType((prop.property_type || 'apartment') as PropertyType);
      setStatus((prop.status || 'vacant') as PropertyStatus);
      setMonthlyRent(prop.monthly_rent ? String(prop.monthly_rent) : '');
      setRentDay(prop.rent_day ? String(prop.rent_day) : '');
      setDepositAmount(prop.deposit_amount ? String(prop.deposit_amount) : '');
      setDepositCurrency(prop.deposit_currency || 'TRY');
      setSelectedLandlord(prop.landlord_id || '');
      setSelectedTenant(prop.tenant_id || '');
      setSelectedEmployee(prop.employee_id || '');
      setExistingImages(prop.images || []);
    } catch {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
      router.back();
    } finally {
      setLoading(false);
    }
  }, [id, officeOwnerId]);

  useEffect(() => {
    const checkAccess = async () => {
      const user = await getUserData();
      setCurrentUser(user);

      const allowedRoles = ['agent', 'admin', 'manager', 'staff'];
      const canAccess = !!user && (allowedRoles.includes(user.role) || hasFullEmployeeAccess(user));
      if (!canAccess) {
        router.replace('/agent/dashboard' as any);
      }
    };

    checkAccess();
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadData();
    }
  }, [currentUser, loadData]);

  const selectedLandlordInfo = useMemo(
    () => landlords.find((item) => item.id === selectedLandlord),
    [landlords, selectedLandlord]
  );

  const selectedTenantInfo = useMemo(
    () => tenants.find((item) => item.id === selectedTenant),
    [tenants, selectedTenant]
  );

  const pickNewPhotos = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.7,
      selectionLimit: 10 - existingImages.length - newPhotos.length,
    });
    if (!result.canceled) {
      setNewPhotos(prev => [...prev, ...result.assets.map(a => a.uri)]);
    }
  };

  const removeExistingImage = (index: number) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeNewPhoto = (index: number) => {
    setNewPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const onSelectTenant = (tenantId: string) => {
    if (!tenantId) {
      setSelectedTenant('');
      if (status !== 'vacant') setStatus('vacant');
      return;
    }
    if (tenantId && tenantAssignments[tenantId]) {
      Alert.alert(
        tr.common.warning,
        tr.properties.tenantAlreadyAssignedError
      );
      return;
    }
    setSelectedTenant(tenantId);
    if (tenantId && status === 'vacant') {
      setStatus('occupied');
    }
  };

  const handleSave = async () => {
    if (!id) return;
    if (!address.trim()) {
      Alert.alert(tr.common.warning, tr.propertyWizard.address + ' ' + tr.common.required.toLowerCase());
      return;
    }
    if (!city.trim() || !district.trim()) {
      Alert.alert(tr.common.warning, tr.location.bothRequired);
      return;
    }
    if (!selectedLandlord) {
      Alert.alert(tr.common.warning, tr.properties.landlord + ' ' + tr.common.required.toLowerCase());
      return;
    }

    const parsedRent = Number(monthlyRent);
    if (!Number.isFinite(parsedRent) || parsedRent < 0) {
      Alert.alert(tr.common.warning, tr.errors.invalidInput);
      return;
    }

    const parsedDeposit = depositAmount ? Number(depositAmount) : null;

    const parsedRentDay = rentDay ? Number(rentDay) : null;
    if (parsedRentDay !== null && (!Number.isInteger(parsedRentDay) || parsedRentDay < 1 || parsedRentDay > 31)) {
      Alert.alert(tr.common.warning, tr.propertyWizard.paymentDay + ' 1-31');
      return;
    }

    const tenantId = status === 'vacant' ? null : (selectedTenant || null);
    if (status === 'occupied' && !tenantId) {
      Alert.alert(tr.common.warning, tr.properties.occupied + ' - ' + tr.properties.tenant);
      return;
    }
    if (tenantId && tenantAssignments[tenantId]) {
      Alert.alert(
        tr.common.warning,
        tr.properties.tenantAlreadyAssignedError
      );
      return;
    }

    try {
      setSaving(true);

      // Yeni fotoğrafları yükle
      const uploadedUrls: string[] = [];
      for (let i = 0; i < newPhotos.length; i++) {
        try {
          const uri = newPhotos[i];
          const path = `${id}/${Date.now()}_${i}.jpg`;
          const upload = await uploadFileToSupabaseStorage({
            bucket: 'property-images',
            path,
            fileUri: uri,
            contentType: 'image/jpeg',
            upsert: true,
            client: supabase,
          });
          if (upload.publicUrl) uploadedUrls.push(upload.publicUrl);
        } catch {
          // skip failed uploads
        }
      }

      const finalImages = [...existingImages, ...uploadedUrls];

      await updateProperty(id, {
        description: propertyName.trim() || null,
        address: address.trim(),
        city: city.trim(),
        district: district.trim(),
        property_type: propertyType,
        status,
        landlord_id: selectedLandlord,
        tenant_id: tenantId,
        contract_start: tenantId ? undefined : null,
        contract_end: tenantId ? undefined : null,
        contract_duration: tenantId ? undefined : null,
        employee_id: selectedEmployee || null,
        monthly_rent: parsedRent,
        rent_day: parsedRentDay,
        deposit_amount: tenantId ? parsedDeposit : null,
        deposit_currency: tenantId ? depositCurrency : 'TRY',
        images: finalImages,
      });

      Alert.alert(tr.common.success, tr.properties.propertyUpdated, [
        {
          text: tr.common.ok,
          onPress: () => router.replace(`/agent/property-detail?id=${id}` as any),
        },
      ]);
    } catch {
      Alert.alert(tr.common.error, tr.errors.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      tr.properties.deleteProperty,
      tr.properties.deletePropertyConfirm,
      [
        { text: tr.common.cancel, style: 'cancel' },
        {
          text: tr.common.yes + ', ' + tr.common.delete,
          style: 'destructive',
          onPress: handleDelete,
        },
      ]
    );
  };

  const handleDelete = async () => {
    if (!id) return;
    try {
      setDeleting(true);

      await deleteProperty(id);

      Alert.alert(tr.common.success, tr.properties.deletePropertySuccess, [
        {
          text: tr.common.ok,
          onPress: () => router.replace('/agent/properties'),
        },
      ]);
    } catch {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>{tr.properties.editProperty}</Text>
          <Text style={styles.headerSubtitle}>{tr.properties.editPropertySubtitle}</Text>
        </View>
        <View style={styles.headerBadge}>
          <Ionicons name="create-outline" size={16} color={theme.colors.primary} />
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.formContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>{propertyName || tr.agent.property}</Text>
          <Text style={styles.heroMeta}>{city || '-'} / {district || '-'}</Text>
          <View style={styles.heroStats}>
            <View style={styles.heroPill}>
              <Ionicons name="cash-outline" size={14} color={theme.colors.primary} />
              <Text style={styles.heroPillText}>TL {monthlyRent || '0'}</Text>
            </View>
            <View style={styles.heroPill}>
              <Ionicons name="calendar-outline" size={14} color={theme.colors.primary} />
              <Text style={styles.heroPillText}>{tr.propertyWizard.paymentDay} {rentDay || '-'}</Text>
            </View>
          </View>
        </View>

        {/* Fotoğraflar */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Mülk Fotoğrafları</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            {existingImages.map((uri, i) => (
              <View key={`ex-${i}`} style={styles.photoThumb}>
                <Image source={{ uri }} style={styles.photoImage} />
                <TouchableOpacity style={styles.photoRemoveBtn} onPress={() => removeExistingImage(i)}>
                  <Ionicons name="close" size={12} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
            {newPhotos.map((uri, i) => (
              <View key={`new-${i}`} style={styles.photoThumb}>
                <Image source={{ uri }} style={styles.photoImage} />
                <TouchableOpacity style={styles.photoRemoveBtn} onPress={() => removeNewPhoto(i)}>
                  <Ionicons name="close" size={12} color="#fff" />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
          {(existingImages.length + newPhotos.length) < 10 && (
            <TouchableOpacity style={styles.addPhotoBtn} onPress={pickNewPhotos} activeOpacity={0.8}>
              <Ionicons name="camera-outline" size={20} color={theme.colors.primary} />
              <Text style={styles.addPhotoBtnText}>Fotoğraf Ekle</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr.propertyWizard.step1Title}</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.propertyWizard.propertyName}</Text>
            <TextInput
              style={styles.input}
              value={propertyName}
              onChangeText={setPropertyName}
              placeholder="Orn: 2+1 Daire"
              placeholderTextColor={theme.colors.textMuted}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.propertyWizard.address}</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={address}
              onChangeText={setAddress}
              placeholder="Tam adres"
              placeholderTextColor={theme.colors.textMuted}
              multiline
            />
          </View>

          <LocationPicker
            province={city}
            district={district}
            onProvinceChange={setCity}
            onDistrictChange={setDistrict}
            required
            layout="row"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr.properties.propertyType} & {tr.properties.status}</Text>

          <Text style={styles.fieldLabel}>{tr.properties.propertyType}</Text>
          <View style={styles.segmentGrid}>
            {PROPERTY_TYPES.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={[styles.segmentItem, propertyType === item.key && styles.segmentItemSelected]}
                onPress={() => setPropertyType(item.key)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={propertyType === item.key ? theme.colors.primary : theme.colors.textSecondary}
                />
                <Text style={[styles.segmentText, propertyType === item.key && styles.segmentTextSelected]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>{tr.properties.status}</Text>
          <View style={styles.segmentGrid}>
            {PROPERTY_STATUSES.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={[styles.segmentItem, status === item.key && styles.segmentItemSelected]}
                onPress={() => setStatus(item.key)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={status === item.key ? theme.colors.primary : theme.colors.textSecondary}
                />
                <Text style={[styles.segmentText, status === item.key && styles.segmentTextSelected]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr.propertyWizard.step3Title}</Text>
          <View style={styles.row}>
            <View style={[styles.fieldGroup, styles.rowItem]}>
              <Text style={styles.fieldLabel}>{tr.propertyWizard.monthlyRent}</Text>
              <CurrencyInput
                inputStyle={styles.input}
                value={monthlyRent}
                onValueChange={setMonthlyRent}
                placeholder="15000"
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>
            <View style={[styles.fieldGroup, styles.rowItem]}>
              <Text style={styles.fieldLabel}>{tr.propertyWizard.paymentDay} (1-31)</Text>
              <TextInput
                style={styles.input}
                value={rentDay}
                onChangeText={setRentDay}
                keyboardType="numeric"
                placeholder="10"
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>
          </View>

          {/* Depozito Alanı */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{tr.propertyWizard.deposit}</Text>
            <View style={styles.row}>
              <View style={[styles.fieldGroup, { flex: 2, marginRight: 8 }]}>
                <CurrencyInput
                  inputStyle={styles.input}
                  value={depositAmount}
                  onValueChange={setDepositAmount}
                  placeholder="0"
                  placeholderTextColor={theme.colors.textMuted}
                />
              </View>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <View style={styles.currencySelector}>
                  {(['TRY', 'USD', 'EUR'] as const).map(curr => (
                    <TouchableOpacity
                      key={curr}
                      style={[styles.smallPill, depositCurrency === curr && styles.smallPillSelected]}
                      onPress={() => setDepositCurrency(curr)}
                    >
                      <Text style={[styles.smallPillText, depositCurrency === curr && styles.smallPillTextSelected]}>
                        {curr}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr.properties.peopleInvolved}</Text>

          <Text style={styles.fieldLabel}>{tr.properties.landlord}</Text>
          <View style={styles.summaryRow}>
            <Ionicons name="person-circle-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.summaryText}>{selectedLandlordInfo ? selectedLandlordInfo.full_name : tr.common.required}</Text>
          </View>

          <TextInput
            style={styles.searchField}
            placeholder={tr.properties.searchLandlordPlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            value={landlordSearch}
            onChangeText={setLandlordSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.selectionBox}>
            {landlords
              .filter((l) => {
                const q = landlordSearch.trim().toLowerCase();
                if (!q) return true;
                const name = (l.full_name || '').toLowerCase();
                const email = (l.email || '').toLowerCase();
                return name.includes(q) || email.includes(q);
              })
              .map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.optionItem, selectedLandlord === item.id && styles.optionSelected]}
                onPress={() => setSelectedLandlord(item.id)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, selectedLandlord === item.id && styles.optionTitleSelected]}>{item.full_name}</Text>
                  <Text style={styles.optionSub}>{item.email}</Text>
                </View>
                {selectedLandlord === item.id && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>{tr.properties.tenant}</Text>
          <View style={styles.summaryRow}>
            <Ionicons name="people-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.summaryText}>{selectedTenantInfo ? selectedTenantInfo.full_name : tr.properties.noTenants}</Text>
          </View>

          <TextInput
            style={styles.searchField}
            placeholder={tr.properties.searchTenantPlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            value={tenantSearch}
            onChangeText={setTenantSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.selectionBox}>
            <TouchableOpacity
              style={[styles.optionItem, !selectedTenant && styles.optionSelected]}
              onPress={() => onSelectTenant('')}
              activeOpacity={0.75}
            >
              <Text style={[styles.optionTitle, !selectedTenant && styles.optionTitleSelected]}>{tr.properties.noTenants}</Text>
              {!selectedTenant && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
            </TouchableOpacity>
            {tenants
              .filter((t) => {
                const q = tenantSearch.trim().toLowerCase();
                if (!q) return true;
                const name = (t.full_name || '').toLowerCase();
                const email = (t.email || '').toLowerCase();
                return name.includes(q) || email.includes(q);
              })
              .map((item) => {
                const assignment = tenantAssignments[item.id];
                const isDisabled = !!assignment;

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.optionItem,
                      selectedTenant === item.id && styles.optionSelected,
                      isDisabled && styles.optionDisabled,
                    ]}
                    onPress={() => (isDisabled ? undefined : onSelectTenant(item.id))}
                    disabled={isDisabled}
                    activeOpacity={0.75}
                    accessibilityState={{ disabled: isDisabled }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.optionTitle, selectedTenant === item.id && styles.optionTitleSelected]}>{item.full_name}</Text>
                      <Text style={styles.optionSub}>{item.email}</Text>
                      {assignment ? (
                        <Text style={styles.optionMeta}>
                          {tr.properties.tenantAlreadyAssignedLabel.replace('{property}', assignment.label)}
                        </Text>
                      ) : null}
                    </View>
                    {selectedTenant === item.id && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
                  </TouchableOpacity>
                );
              })}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Sorumlu Çalışan</Text>
          <TextInput
            style={styles.searchField}
            placeholder={tr.properties.searchEmployeePlaceholder}
            placeholderTextColor={theme.colors.textMuted}
            value={employeeSearch}
            onChangeText={setEmployeeSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <View style={styles.selectionBox}>
            <TouchableOpacity
              style={[styles.optionItem, !selectedEmployee && styles.optionSelected]}
              onPress={() => setSelectedEmployee('')}
              activeOpacity={0.75}
            >
              <Text style={[styles.optionTitle, !selectedEmployee && styles.optionTitleSelected]}>Çalışan Yok</Text>
              {!selectedEmployee && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
            </TouchableOpacity>
            {employees
              .filter((e) => {
                const q = employeeSearch.trim().toLowerCase();
                if (!q) return true;
                const name = (e.full_name || '').toLowerCase();
                const email = (e.email || '').toLowerCase();
                return name.includes(q) || email.includes(q);
              })
              .map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.optionItem, selectedEmployee === item.id && styles.optionSelected]}
                onPress={() => setSelectedEmployee(item.id)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, selectedEmployee === item.id && styles.optionTitleSelected]}>{item.full_name}</Text>
                  <Text style={styles.optionSub}>{item.email}</Text>
                </View>
                {selectedEmployee === item.id && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
              </TouchableOpacity>
            ))}
            {employees.length === 0 && (
              <View style={styles.optionItem}>
                <Text style={styles.optionSub}>Kayıtlı çalışan yok</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
          onPress={confirmDelete}
          disabled={deleting || saving}
        >
          {deleting ? (
            <ActivityIndicator color={theme.colors.error} />
          ) : (
            <>
              <Ionicons name="trash-outline" size={17} color={theme.colors.error} />
              <Text style={styles.deleteBtnText}>{tr.properties.deleteProperty}</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving || deleting}
        >
          {saving ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
            <>
              <Ionicons name="save-outline" size={17} color={theme.colors.textInverse} />
              <Text style={styles.saveBtnText}>{tr.common.save}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = createThemedStyles((theme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
  },
  headerTitleWrap: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
  headerSubtitle: { marginTop: 2, fontSize: 12, color: theme.colors.textSecondary },
  headerBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },

  formContent: { padding: 16, paddingBottom: 140, gap: 12 },

  heroCard: {
    backgroundColor: theme.colors.dark,
    borderRadius: 16,
    padding: 16,
  },
  heroTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.textInverse },
  heroMeta: { marginTop: 3, fontSize: 13, color: '#EADFD5' },
  heroStats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroPillText: { color: theme.colors.primaryDark, fontWeight: '600', fontSize: 12 },

  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 12,
  },

  fieldGroup: { marginBottom: 12 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary, marginBottom: 7 },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  textarea: { minHeight: 80, textAlignVertical: 'top' },

  row: { flexDirection: 'row', gap: 10 },
  rowItem: { flex: 1 },

  segmentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segmentItem: {
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#FFF',
  },
  segmentItemSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  segmentText: { fontSize: 13, color: theme.colors.textSecondary, fontWeight: '600' },
  segmentTextSelected: { color: theme.colors.primary },

  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primaryLight,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  summaryText: { color: theme.colors.primaryDark, fontSize: 13, fontWeight: '600' },
  searchField: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    color: theme.colors.textPrimary,
    marginBottom: 10,
  },

  selectionBox: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FFF',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  optionSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  optionDisabled: {
    opacity: 0.55,
  },
  optionTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
  optionTitleSelected: { color: theme.colors.primary },
  optionSub: { marginTop: 2, fontSize: 12, color: theme.colors.textSecondary },
  optionMeta: { marginTop: 4, fontSize: 12, color: theme.colors.textMuted, fontWeight: '600' },

  photoThumb: {
    width: 80,
    height: 80,
    borderRadius: 10,
    marginRight: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  photoImage: { width: '100%', height: '100%' },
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
  addPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 12,
    justifyContent: 'center',
  },
  addPhotoBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.primary,
  },

  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  deleteBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    flexDirection: 'row',
    gap: 6,
  },
  deleteBtnText: { color: theme.colors.error, fontSize: 14, fontWeight: '700' },
  saveBtn: {
    flex: 1.45,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    gap: 6,
  },
  saveBtnText: { color: theme.colors.textInverse, fontSize: 14, fontWeight: '700' },

  currencySelector: { flexDirection: 'row', gap: 4, height: 44, alignItems: 'center' },
  smallPill: { flex: 1, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background },
  smallPillSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  smallPillText: { fontSize: 11, fontWeight: '600', color: theme.colors.textSecondary },
  smallPillTextSelected: { color: '#fff' },
}));
