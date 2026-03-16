import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { supabase } from '../../services/supabase';
import { uploadFileToSupabaseStorage } from '../../services/supabaseStorage';
import { tr } from '../translations';
import { theme } from '../theme';
import { StepIndicator } from '../../components/Shared/StepIndicator';

type PhotoDoc = {
  uri: string;
  type: string;
};

const PROBLEM_TYPES = [
  { key: 'electrical', label: 'Elektrik',    icon: 'flash-outline' as const,     priority: 'high'   as const },
  { key: 'plumbing',   label: 'Su/Tesisat',  icon: 'water-outline' as const,     priority: 'high'   as const },
  { key: 'structural', label: 'Yapısal',     icon: 'home-outline' as const,      priority: 'medium' as const },
  { key: 'other',      label: 'Diğer',       icon: 'construct-outline' as const, priority: 'low'    as const },
];

export default function MaintenanceRequestScreen() {
  const [loading, setLoading] = useState(false);
  const [loadingProperty, setLoadingProperty] = useState(true);
  const [property, setProperty] = useState<any>(null);

  const [currentStep, setCurrentStep] = useState(1);
  const [problemType, setProblemType] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [photos, setPhotos] = useState<PhotoDoc[]>([]);

  useEffect(() => {
    loadProperty();
  }, []);

  const loadProperty = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) return;
      const user = JSON.parse(userStr);

      const { data, error } = await supabase
        .from('properties')
        .select('*')
        .eq('tenant_id', user.id)
        .limit(1)
        .single();

      if (!error && data) setProperty(data);
    } catch (error) {
      console.error('Load property error:', error);
    } finally {
      setLoadingProperty(false);
    }
  };

  const addPhoto = async (fromCamera: boolean) => {
    if (photos.length >= 5) {
      Alert.alert(tr.errors.limitReached, tr.errors.maxPhotos);
      return;
    }

    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permission.status !== 'granted') {
      Alert.alert(
        tr.errors.permissionRequired,
        fromCamera ? tr.errors.cameraPermission : tr.errors.galleryPermission
      );
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7, base64: false })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.7,
          base64: false,
        });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPhotos(prev => [...prev, { uri: asset.uri, type: asset.mimeType || 'image/jpeg' }]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!property) {
      Alert.alert(tr.common.error, tr.errors.noPropertyAssigned);
      return;
    }

    setLoading(true);
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) throw new Error(tr.auth.enterBoth);
      const user = JSON.parse(userStr);

      const uploadedUrls: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        const p = photos[i];
        const ext = p.type === 'image/png' ? 'png' : 'jpg';
        const objectPath = `${property.id}/${user.id}/${Date.now()}-${i}.${ext}`;
        const upload = await uploadFileToSupabaseStorage({
          bucket: 'maintenance-photos',
          path: objectPath,
          fileUri: p.uri,
          contentType: p.type,
        });
        uploadedUrls.push(upload.publicUrl);
      }

      const { error } = await supabase.from('maintenance_requests').insert({
        property_id: property.id,
        created_by: user.id,
        creator_name: user.full_name,
        creator_role: user.role,
        title,
        description,
        photo_urls: uploadedUrls,
        priority,
        status: 'pending',
      });

      if (error) throw error;

      Alert.alert(tr.common.success, tr.maintenance.requestSubmitted, [
        { text: tr.common.ok, onPress: () => router.back() },
      ]);
    } catch (error: any) {
      console.error('Maintenance create error:', error);
      Alert.alert(tr.common.error, tr.errors.saveFailed);
    } finally {
      setLoading(false);
    }
  };

  const canGoNext = () => {
    if (currentStep === 1) return problemType !== null;
    if (currentStep === 2) return title.trim().length > 0 && description.trim().length > 0;
    if (currentStep === 3) return photos.length > 0;
    return true;
  };

  const goNext = () => {
    if (currentStep === 4) {
      handleSubmit();
      return;
    }
    setCurrentStep(prev => prev + 1);
  };

  const goBack = () => {
    if (currentStep === 1) {
      router.back();
      return;
    }
    setCurrentStep(prev => prev - 1);
  };

  if (loadingProperty) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!property) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{tr.maintenance.reportIssue}</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="home-outline" size={64} color={theme.colors.textMuted} />
          <Text style={styles.emptyText}>{tr.errors.noPropertyAssigned}</Text>
          <Text style={styles.emptySubtext}>{tr.tenant.noActiveProperty}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backButton} accessibilityLabel="Geri">
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.maintenance.reportIssue}</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Step Indicator */}
      <StepIndicator
        currentStep={currentStep}
        totalSteps={4}
        labels={['Sorun Türü', 'Açıklama', 'Fotoğraf', 'Onay']}
      />

      {/* Step Content */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <Animated.View key={`step-${currentStep}`} entering={FadeInRight.duration(250)} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.stepContent}>

            {/* STEP 1 — Sorun Türü */}
            {currentStep === 1 && (
              <View>
                <Text style={styles.stepTitle}>Sorun türünü seçin</Text>
                <View style={styles.problemGrid}>
                  {PROBLEM_TYPES.map(pt => (
                    <TouchableOpacity
                      key={pt.key}
                      style={[styles.problemCard, problemType === pt.key && styles.problemCardActive]}
                      onPress={() => { setProblemType(pt.key); setPriority(pt.priority); }}
                      accessibilityLabel={pt.label}
                    >
                      <Ionicons
                        name={pt.icon}
                        size={32}
                        color={problemType === pt.key ? theme.colors.primary : theme.colors.textSecondary}
                      />
                      <Text style={[styles.problemLabel, problemType === pt.key && { color: theme.colors.primary }]}>
                        {pt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* STEP 2 — Açıklama */}
            {currentStep === 2 && (
              <View>
                <Text style={styles.stepTitle}>Sorunu açıklayın</Text>
                <Text style={styles.inputLabel}>Başlık *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Örn: Mutfak musluğu akıyor"
                  placeholderTextColor={theme.colors.textMuted}
                  value={title}
                  onChangeText={setTitle}
                  accessibilityLabel="Başlık"
                />
                <Text style={styles.inputLabel}>Açıklama *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Detaylı açıklama..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  accessibilityLabel="Açıklama"
                />
              </View>
            )}

            {/* STEP 3 — Fotoğraf */}
            {currentStep === 3 && (
              <View>
                <Text style={styles.stepTitle}>Fotoğraf ekleyin</Text>
                <Text style={styles.stepSubtitle}>En fazla 5 fotoğraf ekleyebilirsiniz</Text>
                <View style={styles.photosGrid}>
                  {photos.map((photo, index) => (
                    <View key={index} style={styles.photoWrapper}>
                      <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() => removePhoto(index)}
                        accessibilityLabel="Fotoğrafı kaldır"
                      >
                        <Ionicons name="close-circle" size={24} color={theme.colors.error} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  {photos.length < 5 && (
                    <>
                      <TouchableOpacity
                        style={styles.addPhotoBtn}
                        onPress={() => addPhoto(true)}
                        accessibilityLabel="Kameradan çek"
                      >
                        <Ionicons name="camera-outline" size={28} color={theme.colors.primary} />
                        <Text style={styles.addPhotoText}>Kamera</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.addPhotoBtn}
                        onPress={() => addPhoto(false)}
                        accessibilityLabel="Galeriden seç"
                      >
                        <Ionicons name="images-outline" size={28} color={theme.colors.primary} />
                        <Text style={styles.addPhotoText}>Galeri</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            )}

            {/* STEP 4 — Özet */}
            {currentStep === 4 && (
              <View>
                <Text style={styles.stepTitle}>Özeti kontrol edin</Text>
                <View style={styles.summaryCard}>
                  {PROBLEM_TYPES.find(p => p.key === problemType) && (() => {
                    const pt = PROBLEM_TYPES.find(p => p.key === problemType)!;
                    return (
                      <View style={styles.summaryRow}>
                        <Ionicons name={pt.icon} size={20} color={theme.colors.primary} />
                        <View style={styles.summaryContent}>
                          <Text style={styles.summaryLabel}>Sorun Türü</Text>
                          <Text style={styles.summaryValue}>{pt.label}</Text>
                        </View>
                      </View>
                    );
                  })()}
                  <View style={styles.summaryRow}>
                    <Ionicons name="text-outline" size={20} color={theme.colors.textSecondary} />
                    <View style={styles.summaryContent}>
                      <Text style={styles.summaryLabel}>Başlık</Text>
                      <Text style={styles.summaryValue}>{title}</Text>
                    </View>
                  </View>
                  <View style={styles.summaryRow}>
                    <Ionicons name="document-text-outline" size={20} color={theme.colors.textSecondary} />
                    <View style={styles.summaryContent}>
                      <Text style={styles.summaryLabel}>Açıklama</Text>
                      <Text style={styles.summaryValue} numberOfLines={3}>{description}</Text>
                    </View>
                  </View>
                  <View style={styles.summaryRow}>
                    <Ionicons name="camera-outline" size={20} color={theme.colors.textSecondary} />
                    <View style={styles.summaryContent}>
                      <Text style={styles.summaryLabel}>Fotoğraflar</Text>
                      <Text style={styles.summaryValue}>{photos.length} fotoğraf eklendi</Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      {/* Bottom Navigation */}
      <View style={styles.bottomBar}>
        {currentStep > 1 && (
          <TouchableOpacity style={styles.backBtn} onPress={goBack} accessibilityLabel="Geri dön">
            <Ionicons name="arrow-back" size={20} color={theme.colors.primary} />
            <Text style={styles.backBtnText}>Geri</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.nextBtn, (!canGoNext() || loading) && styles.nextBtnDisabled]}
          onPress={goNext}
          disabled={!canGoNext() || loading}
          accessibilityLabel={currentStep === 4 ? 'Talebi Gönder' : 'İleri'}
        >
          {loading ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
            <Text style={styles.nextBtnText}>
              {currentStep === 4 ? 'Talebi Gönder' : 'İleri'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xxxl,
  },
  emptyText: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing.lg,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  backButton: {
    padding: theme.spacing.xs,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: theme.fontSize.lg,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  stepContent: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxxl,
  },
  stepTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xl,
  },
  stepSubtitle: {
    fontSize: theme.fontSize.md,
    color: theme.colors.textMuted,
    marginTop: -theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  problemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  problemCard: {
    width: '48%',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    alignItems: 'center',
    gap: theme.spacing.md,
    minHeight: 44,
  },
  problemCardActive: {
    backgroundColor: theme.colors.primaryLight,
    borderColor: theme.colors.primary,
  },
  problemLabel: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    fontSize: theme.fontSize.base,
    color: theme.colors.textPrimary,
  },
  textArea: {
    minHeight: 120,
    paddingTop: theme.spacing.md,
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  photoWrapper: {
    position: 'relative',
    width: 100,
    height: 100,
  },
  photo: {
    width: 100,
    height: 100,
    borderRadius: theme.borderRadius.md,
  },
  removeBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.round,
  },
  addPhotoBtn: {
    width: 100,
    height: 100,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    borderStyle: 'dashed',
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  addPhotoText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.primary,
    fontWeight: theme.fontWeight.semibold,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    gap: theme.spacing.lg,
    ...theme.shadows.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  summaryContent: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.xs,
  },
  summaryValue: {
    fontSize: theme.fontSize.md,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    padding: theme.spacing.xl,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.lg,
    gap: theme.spacing.sm,
  },
  backBtnText: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.primary,
  },
  nextBtn: {
    flex: 1,
    height: 50,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextBtnDisabled: {
    opacity: 0.5,
  },
  nextBtnText: {
    fontSize: theme.fontSize.base,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textInverse,
  },
});
