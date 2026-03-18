# Supabase SQL Migration Dosyalari

Bu dosyalar Supabase SQL Editor'da sirasiyla calistirilmalidir.

## Calistirma Sirasi

1. **01_schema_migration.sql** -- users tablosuna email ve auth_id kolonlari ekle
2. Supabase Dashboard > Auth > Users'dan mevcut kullanicilari auth'a tasi (veya `backend/migrate_to_auth.py` calistir)
3. **02_auth_trigger.sql** -- Yeni kullanici olusturunca otomatik profil trigger'i
4. **03_rls_policies.sql** -- Row Level Security politikalari (migration bittikten sonra)
5. **04_storage_policies.sql** -- Storage bucket politikalari
6. **05_cleanup.sql** -- Temizlik: password ve username kolonlarini sil (her sey calisir hale geldikten sonra)

## Dikkat

- `03_rls_policies.sql` calistirmadan once tum kullanicilarin `auth_id` alaninin dolu oldugundan emin ol
- `05_cleanup.sql`'i ancak frontend guncellemesi tamamlandiktan sonra calistir
- Service Role Key'i asla frontend koduna koyma
