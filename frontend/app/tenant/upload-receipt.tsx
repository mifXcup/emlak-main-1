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
    } catch (error) {
      console.error('Load property error:', error);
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
      console.error('Receipt upload error:', error);
      Alert.alert(tr.common.error, tr.errors.saveFailed);
    } finally {
      setLoading(false);
    }
  };

  if (loadingProperty) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!property) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{tr.receipts.uploadReceipt}</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="home-outline" size={64} color="#64748b" />
          <Text style={styles.emptyText}>{tr.errors.noPropertyAssigned}</Text>
          <Text style={styles.emptySubtext}>{tr.tenant.noActiveProperty}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{tr.receipts.uploadReceipt}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        <ScrollView style={styles.scrollView}>
          <View style={styles.form}>
            <View style={styles.propertyInfo}>
              <Ionicons name="home" size={24} color="#2563eb" />
              <View style={styles.propertyDetails}>
                <Text style={styles.propertyAddress}>{property.address}</Text>
                <Text style={styles.propertyCity}>{property.city}, {property.district}</Text>
              </View>
            </View>

            <Text style={styles.label}>{tr.receipts.type} *</Text>
            <View style={styles.pickerContainer}>
              <Picker selectedValue={receiptType} onValueChange={setReceiptType} style={styles.picker} dropdownIconColor="#94a3b8">
                <Picker.Item label={tr.receipts.rent} value="rent" />
                <Picker.Item label={tr.receipts.dues} value="dues" />
                <Picker.Item label={tr.receipts.other} value="other" />
              </Picker>
            </View>

            <Text style={styles.label}>{tr.receipts.amount} (TL) *</Text>
            <TextInput style={styles.input} placeholder="5000" placeholderTextColor="#64748b" value={amount} onChangeText={setAmount} keyboardType="numeric" />

            <Text style={styles.label}>{tr.receipts.month} *</Text>
            <TextInput style={styles.input} placeholder="YYYY-MM" placeholderTextColor="#64748b" value={month} onChangeText={setMonth} />

            <Text style={styles.label}>{tr.maintenance.description}</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="..."
              placeholderTextColor="#64748b"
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
                    <Ionicons name="document-text" size={48} color="#2563eb" />
                    <Text style={styles.pdfName}>{document.name}</Text>
                  </View>
                )}
                <TouchableOpacity style={styles.removeButton} onPress={() => setDocument(null)}>
                  <Ionicons name="close-circle" size={32} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.uploadButtons}>
                <TouchableOpacity style={styles.uploadButton} onPress={takePhoto}>
                  <Ionicons name="camera" size={32} color="#2563eb" />
                  <Text style={styles.uploadButtonText}>{tr.receipts.takePhoto}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
                  <Ionicons name="images" size={32} color="#2563eb" />
                  <Text style={styles.uploadButtonText}>{tr.receipts.fromGallery}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.uploadButton} onPress={pickDocument}>
                  <Ionicons name="document" size={32} color="#2563eb" />
                  <Text style={styles.uploadButtonText}>{tr.receipts.pickPDF}</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={[styles.submitButton, loading && styles.buttonDisabled]} onPress={handleUpload} disabled={loading}>
              {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitButtonText}>{tr.receipts.uploadReceipt}</Text>}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { fontSize: 20, fontWeight: 'bold', color: '#ffffff', marginTop: 16 },
  emptySubtext: { fontSize: 14, color: '#94a3b8', marginTop: 8 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#1e293b',
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#ffffff' },
  content: { flex: 1 },
  scrollView: { flex: 1 },
  form: { padding: 20 },
  propertyInfo: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', padding: 16,
    borderRadius: 12, marginBottom: 24, borderWidth: 1, borderColor: '#2563eb',
  },
  propertyDetails: { marginLeft: 12, flex: 1 },
  propertyAddress: { fontSize: 16, fontWeight: 'bold', color: '#ffffff' },
  propertyCity: { fontSize: 13, color: '#94a3b8', marginTop: 2 },
  label: { fontSize: 14, fontWeight: '600', color: '#e2e8f0', marginBottom: 8, marginTop: 16 },
  input: {
    backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: '#ffffff',
  },
  textArea: { minHeight: 80, paddingTop: 14 },
  pickerContainer: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 12, overflow: 'hidden' },
  picker: { color: '#ffffff', backgroundColor: 'transparent' },
  uploadButtons: { flexDirection: 'row', gap: 12 },
  uploadButton: {
    flex: 1, backgroundColor: '#1e293b', borderWidth: 2, borderColor: '#2563eb', borderStyle: 'dashed',
    borderRadius: 12, padding: 20, alignItems: 'center', gap: 8,
  },
  uploadButtonText: { fontSize: 12, color: '#2563eb', fontWeight: '600', textAlign: 'center' },
  documentPreview: { position: 'relative', borderRadius: 12, overflow: 'hidden', backgroundColor: '#1e293b' },
  previewImage: { width: '100%', height: 250 },
  pdfPreview: { width: '100%', height: 200, justifyContent: 'center', alignItems: 'center', gap: 12 },
  pdfName: { fontSize: 14, color: '#e2e8f0' },
  removeButton: { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(15, 23, 42, 0.8)', borderRadius: 16 },
  submitButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 32 },
  buttonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});



