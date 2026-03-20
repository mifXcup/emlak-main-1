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
import * as DocumentPicker from 'expo-document-picker';
import { Picker } from '@react-native-picker/picker';
import { supabase } from '../../services/supabase';
import { uploadFileToSupabaseStorage } from '../../services/supabaseStorage';
import { tr } from '../translations';
import { theme } from '../theme';

type UploadedDoc = {
  uri: string;
  type: string;
  name: string;
  size?: number;
};

function getFileExt(contentType: string, fallbackName: string) {
  if (fallbackName.includes('.')) return fallbackName.split('.').pop() || 'bin';
  if (contentType === 'image/jpeg') return 'jpg';
  if (contentType === 'image/png') return 'png';
  if (contentType === 'application/pdf') return 'pdf';
  return 'bin';
}

export default function UploadReceiptScreen() {
  const [loading, setLoading] = useState(false);
  const [loadingProperty, setLoadingProperty] = useState(true);
  const [property, setProperty] = useState<any>(null);

  const [receiptType, setReceiptType] = useState('rent');
  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState('');
  const [notes, setNotes] = useState('');
  const [document, setDocument] = useState<UploadedDoc | null>(null);

  useEffect(() => {
    setMonth(getCurrentMonth());
    loadProperty();
  }, []);

  const getCurrentMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${currentMonth}`;
  };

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
    } catch {
    } finally {
      setLoadingProperty(false);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(tr.errors.permissionRequired, tr.errors.galleryPermission);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
      base64: false,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setDocument({
        uri: asset.uri,
        type: asset.mimeType || 'image/jpeg',
        name: asset.fileName || `receipt-${Date.now()}.jpg`,
        size: asset.fileSize,
      });
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(tr.errors.permissionRequired, tr.errors.cameraPermission);
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.8,
      base64: false,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setDocument({
        uri: asset.uri,
        type: asset.mimeType || 'image/jpeg',
        name: asset.fileName || `receipt-${Date.now()}.jpg`,
        size: asset.fileSize,
      });
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setDocument({
          uri: asset.uri,
          type: asset.mimeType || 'application/pdf',
          name: asset.name || `receipt-${Date.now()}.pdf`,
          size: asset.size,
        });
      }
    } catch {
      Alert.alert(tr.common.error, tr.errors.loadFailed);
    }
  };

  const handleUpload = async () => {
    if (!property) {
      Alert.alert(tr.common.error, tr.errors.noPropertyAssigned);
      return;
    }

    if (!amount.trim() || !document) {
      Alert.alert(tr.common.error, tr.errors.fillRequired);
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      Alert.alert(tr.common.error, tr.errors.invalidAmount);
      return;
    }

    setLoading(true);
    try {
      const userStr = await AsyncStorage.getItem('user_data');
      if (!userStr) throw new Error(tr.auth.enterBoth);
      const user = JSON.parse(userStr);

      const ext = getFileExt(document.type, document.name);
      const objectPath = `${property.id}/${user.id}/${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext}`;

      const upload = await uploadFileToSupabaseStorage({
        bucket: 'receipts',
        path: objectPath,
        fileUri: document.uri,
        contentType: document.type,
      });

      const { error } = await supabase.from('receipts').insert({
        property_id: property.id,
        uploaded_by: user.id,
        uploader_name: user.full_name,
        receipt_type: receiptType,
        amount: amountNum,
        month,
        document_url: upload.publicUrl,
        notes: notes || null,
        status: 'pending',
      });

      if (error) throw error;

      Alert.alert(tr.common.success, tr.receipts.receiptUploaded, [
        { text: tr.common.ok, onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert(tr.common.error, tr.errors.saveFailed);
    } finally {
      setLoading(false);
    }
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
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{tr.receipts.uploadReceipt}</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="home-outline" size={64} color={theme.colors.textSecondary} />
          <Text style={styles.emptyText}>{tr.errors.noPropertyAssigned}</Text>
          <Text style={styles.emptySubtext}>{tr.tenant.noActiveProperty}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.receipts.uploadReceipt}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        <ScrollView style={styles.scrollView}>
          <View style={styles.form}>
            <View style={styles.propertyInfo}>
              <Ionicons name="home" size={24} color={theme.colors.primary} />
              <View style={styles.propertyDetails}>
                <Text style={styles.propertyAddress}>{property.address}</Text>
                <Text style={styles.propertyCity}>{property.city}, {property.district}</Text>
              </View>
            </View>

            <Text style={styles.label}>{tr.receipts.type} *</Text>
            <View style={styles.pickerContainer}>
              <Picker selectedValue={receiptType} onValueChange={setReceiptType} style={styles.picker} dropdownIconColor={theme.colors.textMuted}>
                <Picker.Item label={tr.receipts.rent} value="rent" />
                <Picker.Item label={tr.receipts.dues} value="dues" />
                <Picker.Item label={tr.receipts.other} value="other" />
              </Picker>
            </View>

            <Text style={styles.label}>{tr.receipts.amount} (TL) *</Text>
            <TextInput style={styles.input} placeholder="5000" placeholderTextColor={theme.colors.textSecondary} value={amount} onChangeText={setAmount} keyboardType="numeric" />

            <Text style={styles.label}>{tr.receipts.month} *</Text>
            <TextInput style={styles.input} placeholder="YYYY-MM" placeholderTextColor={theme.colors.textSecondary} value={month} onChangeText={setMonth} />

            <Text style={styles.label}>{tr.maintenance.description}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="..."
              placeholderTextColor={theme.colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <Text style={styles.label}>{tr.receipts.receipt} * (Image or PDF)</Text>

            {document ? (
              <View style={styles.documentPreview}>
                {document.type.startsWith('image/') ? (
                  <Image source={{ uri: document.uri }} style={styles.previewImage} resizeMode="cover" />
                ) : (
                  <View style={styles.pdfPreview}>
                    <Ionicons name="document-text" size={48} color={theme.colors.primary} />
                    <Text style={styles.pdfName}>{document.name}</Text>
                  </View>
                )}
                <TouchableOpacity style={styles.removeButton} onPress={() => setDocument(null)}>
                  <Ionicons name="close-circle" size={32} color={theme.colors.error} />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.uploadButtons}>
                <TouchableOpacity style={styles.uploadButton} onPress={takePhoto}>
                  <Ionicons name="camera" size={32} color={theme.colors.primary} />
                  <Text style={styles.uploadButtonText}>{tr.receipts.takePhoto}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
                  <Ionicons name="images" size={32} color={theme.colors.primary} />
                  <Text style={styles.uploadButtonText}>{tr.receipts.fromGallery}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.uploadButton} onPress={pickDocument}>
                  <Ionicons name="document" size={32} color={theme.colors.primary} />
                  <Text style={styles.uploadButtonText}>{tr.receipts.pickPDF}</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={[styles.submitButton, loading && styles.buttonDisabled]} onPress={handleUpload} disabled={loading}>
              {loading ? <ActivityIndicator color={theme.colors.textInverse} /> : <Text style={styles.submitButtonText}>{tr.receipts.uploadReceipt}</Text>}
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
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { fontSize: theme.fontSize.xl, fontWeight: theme.fontWeight.bold, color: theme.colors.textPrimary, marginTop: theme.spacing.lg },
  emptySubtext: { fontSize: theme.fontSize.md, color: theme.colors.textMuted, marginTop: theme.spacing.sm },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.lg, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: theme.fontSize.lg, fontWeight: theme.fontWeight.bold, color: theme.colors.textPrimary },
  content: { flex: 1 },
  scrollView: { flex: 1 },
  form: { padding: theme.spacing.xl },
  propertyInfo: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.primaryLight, padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg, marginBottom: theme.spacing.xxl, borderWidth: 1, borderColor: theme.colors.primary,
  },
  propertyDetails: { marginLeft: theme.spacing.md, flex: 1 },
  propertyAddress: { fontSize: theme.fontSize.base, fontWeight: theme.fontWeight.bold, color: theme.colors.textPrimary },
  propertyCity: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 2 },
  label: { fontSize: theme.fontSize.md, fontWeight: theme.fontWeight.semibold, color: theme.colors.textPrimary, marginBottom: theme.spacing.sm, marginTop: theme.spacing.lg },
  input: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.lg, paddingVertical: 14, fontSize: theme.fontSize.base, color: theme.colors.textPrimary,
  },
  textArea: { minHeight: 80, paddingTop: 14 },
  pickerContainer: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.borderRadius.lg, overflow: 'hidden' },
  picker: { color: theme.colors.textPrimary, backgroundColor: 'transparent' },
  uploadButtons: { flexDirection: 'row', gap: 12 },
  uploadButton: {
    flex: 1, backgroundColor: theme.colors.surface, borderWidth: 2, borderColor: theme.colors.primary, borderStyle: 'dashed',
    borderRadius: theme.borderRadius.lg, padding: theme.spacing.xl, alignItems: 'center', gap: theme.spacing.sm,
  },
  uploadButtonText: { fontSize: theme.fontSize.sm, color: theme.colors.primary, fontWeight: theme.fontWeight.semibold, textAlign: 'center' },
  documentPreview: { position: 'relative', borderRadius: theme.borderRadius.lg, overflow: 'hidden', backgroundColor: theme.colors.surface2 },
  previewImage: { width: '100%', height: 250 },
  pdfPreview: { width: '100%', height: 200, justifyContent: 'center', alignItems: 'center', gap: 12 },
  pdfName: { fontSize: theme.fontSize.md, color: theme.colors.textSecondary },
  removeButton: { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16 },
  submitButton: { backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg, paddingVertical: theme.spacing.lg, alignItems: 'center', marginTop: theme.spacing.xxxl },
  buttonDisabled: { opacity: 0.6 },
  submitButtonText: { color: theme.colors.textInverse, fontSize: theme.fontSize.base, fontWeight: theme.fontWeight.semibold },
});



