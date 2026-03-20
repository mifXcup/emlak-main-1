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
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { tr } from '../translations';
import { supabase } from '../../services/supabase';
import { supabaseAdmin } from '../../services/supabaseAdmin';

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
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
  const [selectedLandlord, setSelectedLandlord] = useState('');
  const [selectedTenant, setSelectedTenant] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    if (!id) {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
      router.back();
      return;
    }

    try {
      setLoading(true);

      const [propertyRes, landlordsRes, tenantsRes, employeesRes] = await Promise.all([
        supabase.from('properties').select('*').eq('id', id).single(),
        supabaseAdmin.from('users').select('id, full_name, email').eq('role', 'landlord').order('full_name', { ascending: true }),
        supabaseAdmin.from('users').select('id, full_name, email').eq('role', 'tenant').order('full_name', { ascending: true }),
        supabaseAdmin.from('users').select('id, full_name, email').eq('role', 'employee').order('full_name', { ascending: true }),
      ]);

      if (propertyRes.error || !propertyRes.data) {
        throw propertyRes.error;
      }

      const prop = propertyRes.data;
      setLandlords(landlordsRes.data || []);
      setTenants(tenantsRes.data || []);
      setEmployees(employeesRes.data || []);

      setPropertyName(prop.description || '');
      setAddress(prop.address || '');
      setCity(prop.city || '');
      setDistrict(prop.district || '');
      setPropertyType((prop.property_type || 'apartment') as PropertyType);
      setStatus((prop.status || 'vacant') as PropertyStatus);
      setMonthlyRent(prop.monthly_rent ? String(prop.monthly_rent) : '');
      setRentDay(prop.rent_day ? String(prop.rent_day) : '');
      setSelectedLandlord(prop.landlord_id || '');
      setSelectedTenant(prop.tenant_id || '');
      setSelectedEmployee(prop.agent_id || '');
      setExistingImages(prop.images || []);
    } catch {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
      router.back();
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
    if (!selectedLandlord) {
      Alert.alert(tr.common.warning, tr.properties.landlord + ' ' + tr.common.required.toLowerCase());
      return;
    }

    const parsedRent = Number(monthlyRent.replace(',', '.'));
    if (!Number.isFinite(parsedRent) || parsedRent < 0) {
      Alert.alert(tr.common.warning, tr.errors.invalidInput);
      return;
    }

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

    try {
      setSaving(true);

      // Yeni fotoğrafları yükle
      const uploadedUrls: string[] = [];
      for (let i = 0; i < newPhotos.length; i++) {
        try {
          const uri = newPhotos[i];
          const response = await fetch(uri);
          const blob = await response.blob();
          const path = `${id}/${Date.now()}_${i}.jpg`;
          const { error: uploadError } = await supabaseAdmin.storage
            .from('property-images')
            .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
          if (!uploadError) {
            const { data: urlData } = supabaseAdmin.storage
              .from('property-images')
              .getPublicUrl(path);
            if (urlData?.publicUrl) uploadedUrls.push(urlData.publicUrl);
          }
        } catch {
          // skip failed uploads
        }
      }

      const finalImages = [...existingImages, ...uploadedUrls];

      const { error } = await supabase
        .from('properties')
        .update({
          description: propertyName.trim() || null,
          address: address.trim(),
          city: city.trim(),
          district: district.trim(),
          property_type: propertyType,
          status,
          landlord_id: selectedLandlord,
          tenant_id: tenantId,
          agent_id: selectedEmployee || null,
          monthly_rent: parsedRent,
          rent_day: parsedRentDay,
          images: finalImages,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) {
        Alert.alert(tr.common.error, tr.errors.saveFailed + ': ' + error.message);
        return;
      }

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
      const { error } = await supabase.from('properties').delete().eq('id', id);

      if (error) {
        Alert.alert(tr.common.error, tr.errors.saveFailed + ': ' + error.message);
        return;
      }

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

      <ScrollView contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false}>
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

          <View style={styles.row}>
            <View style={[styles.fieldGroup, styles.rowItem]}>
              <Text style={styles.fieldLabel}>{tr.propertyWizard.city}</Text>
              <TextInput
                style={styles.input}
                value={city}
                onChangeText={setCity}
                placeholder={tr.propertyWizard.city}
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>
            <View style={[styles.fieldGroup, styles.rowItem]}>
              <Text style={styles.fieldLabel}>{tr.propertyWizard.district}</Text>
              <TextInput
                style={styles.input}
                value={district}
                onChangeText={setDistrict}
                placeholder={tr.propertyWizard.district}
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>
          </View>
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
              <TextInput
                style={styles.input}
                value={monthlyRent}
                onChangeText={setMonthlyRent}
                keyboardType="numeric"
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
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{tr.properties.peopleInvolved}</Text>

          <Text style={styles.fieldLabel}>{tr.properties.landlord}</Text>
          <View style={styles.summaryRow}>
            <Ionicons name="person-circle-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.summaryText}>{selectedLandlordInfo ? selectedLandlordInfo.full_name : tr.common.required}</Text>
          </View>

          <View style={styles.selectionBox}>
            {landlords.map((item) => (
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

          <View style={styles.selectionBox}>
            <TouchableOpacity
              style={[styles.optionItem, !selectedTenant && styles.optionSelected]}
              onPress={() => onSelectTenant('')}
              activeOpacity={0.75}
            >
              <Text style={[styles.optionTitle, !selectedTenant && styles.optionTitleSelected]}>{tr.properties.noTenants}</Text>
              {!selectedTenant && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
            </TouchableOpacity>
            {tenants.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.optionItem, selectedTenant === item.id && styles.optionSelected]}
                onPress={() => onSelectTenant(item.id)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, selectedTenant === item.id && styles.optionTitleSelected]}>{item.full_name}</Text>
                  <Text style={styles.optionSub}>{item.email}</Text>
                </View>
                {selectedTenant === item.id && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Sorumlu Çalışan</Text>
          <View style={styles.selectionBox}>
            <TouchableOpacity
              style={[styles.optionItem, !selectedEmployee && styles.optionSelected]}
              onPress={() => setSelectedEmployee('')}
              activeOpacity={0.75}
            >
              <Text style={[styles.optionTitle, !selectedEmployee && styles.optionTitleSelected]}>Çalışan Yok</Text>
              {!selectedEmployee && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
            </TouchableOpacity>
            {employees.map((item) => (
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  optionTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
  optionTitleSelected: { color: theme.colors.primary },
  optionSub: { marginTop: 2, fontSize: 12, color: theme.colors.textSecondary },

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
});
