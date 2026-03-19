#!/usr/bin/env python3
"""
Mevcut kullanicilari Supabase Auth'a tasir.
Tek seferlik calistirilir. Sonra silinebilir.

Calistirma:
    SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... python migrate_to_auth.py
"""
import os
import sys
from supabase import create_client

SUPABASE_URL = os.environ.get('SUPABASE_URL')
SERVICE_ROLE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY')

if not SUPABASE_URL or not SERVICE_ROLE_KEY:
    print("Hata: SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY environment variable gerekli")
    sys.exit(1)

sb = create_client(SUPABASE_URL, SERVICE_ROLE_KEY)

# Mevcut kullanicilari cek
result = sb.table('users').select('*').execute()
users = result.data

print(f"{len(users)} kullanici bulundu")

success = 0
errors = 0

for u in users:
    email = u.get('email') or (u.get('username', 'user') + '@emlak.local')
    password = u.get('password', 'Emlak2024!')

    # auth_id zaten varsa atla
    if u.get('auth_id'):
        print(f"  ATLA: {email} (auth_id zaten var)")
        continue

    try:
        # Supabase Auth'a ekle
        auth_res = sb.auth.admin.create_user({
            'email': email,
            'password': password,
            'email_confirm': True,
            'user_metadata': {
                'role': u.get('role', 'tenant'),
                'full_name': u.get('full_name', '')
            }
        })

        # auth_id ve email'i public.users'a yaz
        sb.table('users').update({
            'auth_id': str(auth_res.user.id),
            'email': email
        }).eq('id', u['id']).execute()

        print(f"  OK: {email} -> {auth_res.user.id}")
        success += 1

    except Exception as e:
        print(f"  HATA: {email} -> {e}")
        errors += 1

print(f"\nTamamlandi: {success} basarili, {errors} hatali")
