import React, { useEffect, useState } from 'react';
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
import { Picker } from '@react-native-picker/picker';
import { supabase } from '../../services/supabase';
import { uploadFileToSupabaseStorage } from '../../services/supabaseStorage';
import { tr } from '../translations';
import { theme } from '../theme';

type PhotoDoc = {
  uri: string;
  type: string;
};

export default function AgentMaintenanceRequestScreen() {
  const [loading, setLoading] = useState(false);
  const [loadingProperties, setLoadingProperties] = useState(true);
  const [properties, setProperties] = useState<any[]>([]);

  const [selectedPropertyId, setSelectedPropertyId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [photos, setPhotos] = useState<PhotoDoc[]>([]);

  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) return;
      const user = JSON.parse(userStr);

      const { data, error } = await supabase
        .from('properties')
        .select('id,address,city,district')
        .eq('agent_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProperties(data || []);
      if (data && data.length > 0) setSelectedPropertyId(data[0].id);
    } catch (error) {
      console.error('Load properties error:', error);
    } finally {
      setLoadingProperties(false);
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
      Alert.alert(tr.errors.permissionRequired, fromCamera ? tr.errors.cameraPermission : tr.errors.galleryPermission);
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7, base64: false })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: false });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPhotos((prev) => [...prev, { uri: asset.uri, type: asset.mimeType || 'image/jpeg' }]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!selectedPropertyId) {
      Alert.alert(tr.common.error, tr.maintenance.selectProperty);
      return;
    }

    if (!title.trim() || !description.trim()) {
      Alert.alert(tr.common.error, tr.errors.fillRequired);
      return;
    }

    if (photos.length === 0) {
      Alert.alert(tr.common.error, tr.errors.addPhotoError);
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
        const objectPath = `${selectedPropertyId}/${user.id}/${Date.now()}-${i}.${ext}`;
        const upload = await uploadFileToSupabaseStorage({
          bucket: 'maintenance-photos',
          path: objectPath,
          fileUri: p.uri,
          contentType: p.type,
        });
        uploadedUrls.push(upload.publicUrl);
      }

      const { error } = await supabase.from('maintenance_requests').insert({
        property_id: selectedPropertyId,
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

  if (loadingProperties) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textInverse} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.maintenance.createRequest}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        <ScrollView style={styles.scrollView}>
          <View style={styles.form}>
            <Text style={styles.label}>{tr.common.property} *</Text>
            <View style={styles.pickerContainer}>
              <Picker selectedValue={selectedPropertyId} onValueChange={setSelectedPropertyId} style={styles.picker} dropdownIconColor={theme.colors.textMuted}>
                {properties.length === 0 ? (
                  <Picker.Item label={tr.errors.loadFailed} value="" />
                ) : (
                  properties.map((p) => (
                    <Picker.Item key={p.id} label={`${p.address} (${p.city}/${p.district})`} value={p.id} />
                  ))
                )}
              </Picker>
            </View>

            <Text style={styles.label}>{tr.maintenance.issueTitle} *</Text>
            <TextInput style={styles.input} placeholder="..." placeholderTextColor={theme.colors.textMuted} value={title} onChangeText={setTitle} />

            <Text style={styles.label}>{tr.maintenance.priority} *</Text>
            <View style={styles.pickerContainer}>
              <Picker selectedValue={priority} onValueChange={setPriority} style={styles.picker} dropdownIconColor={theme.colors.textMuted}>
                <Picker.Item label={tr.maintenance.low} value="low" />
                <Picker.Item label={tr.maintenance.medium} value="medium" />
                <Picker.Item label={tr.maintenance.high} value="high" />
              </Picker>
            </View>

            <Text style={styles.label}>{tr.maintenance.description} *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="..."
              placeholderTextColor={theme.colors.textMuted}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />

            <Text style={styles.label}>{tr.maintenance.photosMax}</Text>

            <View style={styles.photosContainer}>
              {photos.map((photo, index) => (
                <View key={index} style={styles.photoWrapper}>
                  <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
                  <TouchableOpacity style={styles.removePhotoButton} onPress={() => removePhoto(index)}>
                    <Ionicons name="close-circle" size={24} color={theme.colors.error} />
                  </TouchableOpacity>
                </View>
              ))}

              {photos.length < 5 && (
                <>
                  <TouchableOpacity style={styles.addPhotoButton} onPress={() => addPhoto(true)}>
                    <Ionicons name="camera" size={32} color={theme.colors.primary} />
                    <Text style={styles.addPhotoText}>{tr.receipts.takePhoto}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.addPhotoButton} onPress={() => addPhoto(false)}>
                    <Ionicons name="images" size={32} color={theme.colors.primary} />
                    <Text style={styles.addPhotoText}>{tr.receipts.fromGallery}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <TouchableOpacity style={[styles.submitButton, loading && styles.buttonDisabled]} onPress={handleSubmit} disabled={loading}>
              {loading ? <ActivityIndicator color={theme.colors.textInverse} /> : <Text style={styles.submitButtonText}>{tr.maintenance.submitRequest}</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.lg,
    backgroundColor: theme.colors.primary,
  },
  backButton: { padding: theme.spacing.xs },
  headerTitle: { fontSize: theme.fontSize.lg, fontWeight: theme.fontWeight.bold, color: theme.colors.textInverse },
  content: { flex: 1 },
  scrollView: { flex: 1 },
  form: { padding: theme.spacing.xl },
  label: { fontSize: theme.fontSize.sm, fontWeight: theme.fontWeight.semibold, color: theme.colors.textPrimary, marginBottom: 8, marginTop: 16 },
  hint: { fontSize: theme.fontSize.xs, color: theme.colors.textMuted, marginTop: -4, marginBottom: 12 },
  input: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg, paddingHorizontal: theme.spacing.lg, paddingVertical: 14,
    fontSize: theme.fontSize.base, color: theme.colors.textPrimary,
  },
  textArea: { minHeight: 120, paddingTop: 14 },
  pickerContainer: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.borderRadius.lg, overflow: 'hidden' },
  picker: { color: theme.colors.textPrimary, backgroundColor: 'transparent' },
  photosContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photoWrapper: { position: 'relative', width: 100, height: 100 },
  photo: { width: 100, height: 100, borderRadius: theme.borderRadius.lg },
  removePhotoButton: { position: 'absolute', top: -8, right: -8, backgroundColor: theme.colors.background, borderRadius: 12 },
  addPhotoButton: {
    width: 100, height: 100, backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.primary,
    borderStyle: 'dashed', borderRadius: theme.borderRadius.lg, justifyContent: 'center', alignItems: 'center', gap: 6,
  },
  addPhotoText: { fontSize: theme.fontSize.xs, color: theme.colors.primary, fontWeight: theme.fontWeight.semibold, textAlign: 'center' },
  submitButton: { backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg, paddingVertical: 16, alignItems: 'center', marginTop: 32 },
  buttonDisabled: { opacity: 0.6 },
  submitButtonText: { color: theme.colors.textInverse, fontSize: theme.fontSize.base, fontWeight: theme.fontWeight.semibold },
});


