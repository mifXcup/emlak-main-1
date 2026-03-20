import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!;

export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

/**
 * Supabase Auth'ta kullanıcı oluşturur, public.users profilini günceller/oluşturur.
 * Backend'e gerek kalmadan admin işlemi yapar.
 */
export async function adminCreateUser(params: {
  email: string;
  password: string;
  role: string;
  full_name: string;
  phone?: string | null;
  created_by: string;
}): Promise<string> {
  const { email, password, role, full_name, phone, created_by } = params;

  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role, full_name, phone: phone || '' },
  });

  if (authError || !authData.user) {
    throw new Error(authError?.message || 'Kullanıcı oluşturulamadı');
  }

  const authId = authData.user.id;

  // Trigger'ın public.users'a yazması için bekle (retry loop)
  let profile: { id: string } | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    await new Promise(r => setTimeout(r, 500));
    const { data } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('auth_id', authId)
      .maybeSingle();
    if (data) { profile = data; break; }
  }

  if (profile?.id) {
    await supabaseAdmin
      .from('users')
      .update({ created_by, phone: phone || null })
      .eq('id', profile.id);
    return profile.id;
  }

  // Trigger çalışmadıysa doğrudan insert
  const { data: inserted, error: insertError } = await supabaseAdmin
    .from('users')
    .insert({ auth_id: authId, email, full_name, role, phone: phone || null, created_by })
    .select('id')
    .single();

  if (insertError || !inserted) {
    throw new Error(insertError?.message || 'Profil oluşturulamadı');
  }
  return inserted.id;
}

/**
 * public.users tablosundan kullanıcıları listeler.
 * created_by filtresiyle agent sadece kendi oluşturduklarını görür.
 */
export async function adminListUsers(role?: string, created_by?: string): Promise<any[]> {
  let query = supabaseAdmin
    .from('users')
    .select('id, email, full_name, role, phone, active, created_at')
    .order('created_at', { ascending: false });

  if (role) query = query.eq('role', role);
  if (created_by) query = query.eq('created_by', created_by);

  const { data } = await query;
  return data || [];
}
