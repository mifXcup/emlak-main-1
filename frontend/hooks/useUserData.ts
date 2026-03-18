import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';

export interface UserData {
  id: string;       // public.users UUID
  auth_id: string;  // auth.users UUID
  email: string;
  full_name: string;
  role: 'agent' | 'landlord' | 'tenant';
  [key: string]: any;
}

/**
 * Merkezi kullanıcı verisi hook'u.
 * AsyncStorage'dan okur, tüm ekranlarda tekrarlanan boilerplate'i ortadan kaldırır.
 */
export function useUserData() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      // Supabase session geçerli mi kontrol et
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        await AsyncStorage.removeItem('user_data');
        setUserData(null);
        setLoading(false);
        return;
      }

      const str = await AsyncStorage.getItem('user_data');
      setUserData(str ? JSON.parse(str) : null);
    } catch {
      setUserData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { userData, loading, reload: load };
}

/**
 * Kullanıcı verisini bir kez okuyan, state olmayan yardımcı.
 * Veri fetch eden fonksiyonların içinde kullanım için.
 */
export async function getUserData(): Promise<UserData | null> {
  try {
    const str = await AsyncStorage.getItem('user_data');
    return str ? JSON.parse(str) : null;
  } catch {
    return null;
  }
}

/**
 * Supabase oturumunu kapatır ve yerel kullanıcı verisini temizler.
 */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  await AsyncStorage.removeItem('user_data');
}
