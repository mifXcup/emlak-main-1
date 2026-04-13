# EstateFlow Supabase Audit Raporu
Tarih: 2026-04-13 | Migration 26 sonrasi tam durum

Bu rapor 26 migration dosyasini, backend schema'sini (Pydantic modelleri),
frontend servislerini, shared tipleri ve dokumantasyonu karsilastirarak
uretilmistir.

---

## KRITIK BULGULAR OZETI

| # | Sorun | Seviye | Dosya |
|---|-------|--------|-------|
| 1 | Core tablolar (users, properties, receipts, maintenance_requests, calendar_events) hicbir migration dosyasinda CREATE TABLE ile tanimlanmamis | HIGH | 00_MASTER_SCHEMA.sql ile giderildi |
| 2 | Kac numara catismasi: 16, 17, 18, 19 numarali iki farkli dosya var | HIGH | Belgelendi |
| 3 | team_tasks, announcements, announcement_recipients, team_messages tablolarinda RLS politikasi yok | HIGH | 00_MASTER_SCHEMA.sql ile eklendi |
| 4 | ad_campaigns tablosunda company_name, company_description, company_logo, company_banner, contact_address, contact_website, client_title, client_company kolonlari SQL'de yok ama Pydantic schema'da ve frontend'de var | HIGH | 00_MASTER_SCHEMA.sql ile eklendi |
| 5 | receipts tablosunda reviewed_by ve reviewer_name kolonlari migration'larda yok ama backend kodu bu kolonlari yaziyor | HIGH | 00_MASTER_SCHEMA.sql ile eklendi |
| 6 | properties tablosunda updated_at trigger'i yok; backend her guncellemede updated_at manuel set ediyor, trigger yoksa tutarsizlik riski | MEDIUM | 00_MASTER_SCHEMA.sql'de update_modified_column trigger eklendi |
| 7 | notifications tablosunda INSERT policy "WITH CHECK (TRUE)" tum authenticated kullanicilara acik | MEDIUM | Belgelendi; backend servis rolu ile kontrol ediliyor |
| 8 | tenant-documents, task-photos, announcement-files bucket'larinda ayni authenticated check ile herkese yazma hakkı var; dosya yolu bazli kontrol yok | MEDIUM | Belgelendi |
| 9 | pg_cron auto-approve-receipts job'u 09_migration'da notification fan-out iceriyor; sifir kurulumda bu job ayri eklenmelidir | MEDIUM | 00_MASTER_SCHEMA'da yorum olarak birakildi |
| 10 | calendar_events tablosunda tenant_id kolonu var (migration 06'da policy icinde referenced) ama property_id ile dogrudan FK tanimlama tutarsiz | LOW | 00_MASTER_SCHEMA.sql'de duzeltildi |

---

## BOLUM 1 — TABLO KATALOGU

### users
| Kolon | Tip | Kisitlar |
|-------|-----|---------|
| id | UUID PK | DEFAULT uuid_generate_v4() |
| auth_id | UUID | UNIQUE NOT NULL, FK → auth.users(id) ON DELETE CASCADE |
| email | TEXT | UNIQUE NOT NULL |
| full_name | TEXT | NOT NULL DEFAULT '' |
| phone | TEXT | nullable |
| role | TEXT | NOT NULL, CHECK IN (admin, agent, employee, landlord, tenant) |
| agency_id | UUID | FK → agencies(id) ON DELETE SET NULL |
| created_by | UUID | FK → users(id) ON DELETE SET NULL |
| employee_access_level | TEXT | CHECK (NULL OR IN 'full','limited') |
| avatar_url | TEXT | nullable |
| brand_color_primary | TEXT | nullable |
| brand_color_secondary | TEXT | nullable |
| city | TEXT | nullable |
| district | TEXT | nullable |
| push_token | TEXT | nullable |
| active | BOOLEAN | NOT NULL DEFAULT TRUE |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

Backend route: users.py (okuma), admin.py (yazma/guncelleme)
Frontend: appApi.ts — profil guncelleme, push_token yazma
Tespit: password ve username kolonlari 05_cleanup.sql ile kaldirilmis (dogrulanmis).

---

### agencies
| Kolon | Tip | Kisitlar |
|-------|-----|---------|
| id | UUID PK | DEFAULT uuid_generate_v4() |
| entity_type | TEXT | NOT NULL DEFAULT 'office', CHECK IN (office, company) |
| name | TEXT | NOT NULL |
| location | TEXT | NOT NULL |
| address | TEXT | nullable |
| active_regions | TEXT[] | DEFAULT '{}' |
| contact_email | TEXT | nullable |
| contact_phone | TEXT | nullable |
| logo_url | TEXT | nullable |
| banner_url | TEXT | nullable |
| brand_color_primary | TEXT | DEFAULT '#D4622B' |
| brand_color_secondary | TEXT | DEFAULT '#2C1810' |
| subscription_plan | TEXT | DEFAULT 'basic', CHECK IN (free, basic, premium) |
| max_properties | INTEGER | DEFAULT 20 |
| contract_start | DATE | nullable |
| contract_end | DATE | nullable |
| notes | TEXT | nullable |
| status | TEXT | DEFAULT 'active', CHECK IN (active, suspended, inactive) |
| created_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT NOW() |

Backend route: admin.py — GET/POST/PATCH agencies
RLS: Sadece admin tum islemleri yapabilir; agent/employee kendi ofisini okuyabilir.

---

### properties
CREATE TABLE bu tabloda yoktu. Kolonlar migration ALTER TABLE'lardan sentezlendi.

Onemli kolonlar: agent_id, employee_id, landlord_id, tenant_id, address, city, district,
property_type, description, status, monthly_rent, dues_amount, dues_day, rent_day,
deposit_amount, deposit_currency, contract_start, contract_end, contract_duration,
area, heating, amenities, is_furnished, images,
identity_doc_url, income_doc_url, contract_doc_url,
created_at, updated_at

Eksik tespiti: Hicbir migration'da CREATE TABLE tanimlanmadi.

---

### receipts
CREATE TABLE bu tabloda yoktu. Kolonlar migration ALTER TABLE ve backend kod analizi ile sentezlendi.

Kritik eksiklik: reviewed_by ve reviewer_name kolonlari migration'larda tanimlanmamis
ama receipts.py bu kolonlari acik sekilde yaziyor (update review):
  "reviewed_by": current_user["id"],
  "reviewer_name": current_user.get("full_name") or current_user.get("email"),

00_MASTER_SCHEMA.sql bu kolonlari ekledi.

---

### maintenance_requests
CREATE TABLE bu tabloda yoktu. Kolonlar migration ALTER TABLE'lardan sentezlendi.

---

### notifications
CREATE TABLE 09_notifications.sql ile eklendi.
Sonraki migration'larda body kolonu eklendi (22_receipt_events_grants.sql).

---

### calendar_events
CREATE TABLE HICBIR MIGRATION DOSYASINDA YOK. Bu tablo Supabase'de muhtemelen
elle olusturulmustu. 00_MASTER_SCHEMA.sql bu tabloyu ilk kez resmi olarak tanimliyor.

Gozlem: Migration 03, 06, 08, 12, 21'de "IF EXISTS" kontrolu ile RLS politikalari
uygulanmis — bu da tablonun baska bir yerden manuel geldigini dogruluyor.

---

### property_documents
CREATE TABLE 10_property_documents.sql ve 21_office_isolation_receipt_undo.sql'de
ikisi de IF NOT EXISTS ile tanimlanmis. Tutarli.
storage_path kolonu 21'de eklendi.

---

### receipt_events
CREATE TABLE 21_office_isolation_receipt_undo.sql ile eklendi.
Grant eksikligi 22_receipt_events_grants.sql ile duzeltildi.

---

### maintenance_logs
CREATE TABLE 16_maintenance_logs.sql ve 21_office_isolation_receipt_undo.sql'de
ikisi de IF NOT EXISTS ile tanimlanmis. Tutarli.
Grant eksikligi 23_maintenance_logs_grants.sql ile duzeltildi.

---

### ad_campaigns
CREATE TABLE 18_ad_system.sql ile eklendi.
Interstitial alanlari 19_interstitial_settings.sql ile eklendi.

Kritik eksiklik: Pydantic AdminCampaignPayload ve shared/campaign.ts'de
asagidaki kolonlar var ama SQL'de hic tanimlanmamis:
- company_name
- company_description
- company_logo
- company_banner
- contact_email
- contact_phone
- contact_address
- contact_website
- client_title
- client_company

00_MASTER_SCHEMA.sql bu kolonlari ekledi.

---

### ad_impressions
CREATE TABLE 18_ad_system.sql ile eklendi.
last_shown_at 19_interstitial_settings.sql ile eklendi.

---

### team_tasks / announcements / announcement_recipients
CREATE TABLE 24_team_hub.sql ile eklendi.
KRITIK: Bu tablolar icin RLS POLITIKASI TANIMLANMADI.
Her authenticated kullanici her satiri okuyabilir/yazabilir durumdaydi.
00_MASTER_SCHEMA.sql tum RLS politikalari ekledi.

---

### team_messages
CREATE TABLE 25_team_messages.sql ile eklendi.
KRITIK: Bu tablo icin RLS POLITIKASI TANIMLANMADI.
Tum mesajlar tum kullanicilara acikti.
00_MASTER_SCHEMA.sql politika ekledi.

---

## BOLUM 2 — KRITIK SORUN TESPİTİ

### 2.1 Migration Numara Catismasi (HIGH)
Asagidaki numaralar iki farkli dosyada kullanilmis:

- 16: `16_fix_storage_policies.sql` ve `16_maintenance_logs.sql`
- 17: `17_brand_entity_types.sql` ve `17_fix_users_update_rls.sql`
- 18: `18_ad_system.sql` ve `18_unique_tenant_per_property.sql`
- 19: `19_interstitial_settings.sql` ve `19_user_city_district.sql`

Bu durum migration sira belirsizligine yol acar. Hangi migration'in once
calistirilacagi bilinmiyor. 00_MASTER_SCHEMA.sql bu sorunu ortadan kaldiriyor
cunku tek dosyada dogru sirali tum tanimlar var.

### 2.2 Bos CREATE TABLE (HIGH)
Asagidaki tablolarin CREATE TABLE ifadesi HICBIR migration dosyasinda yok:
- public.users
- public.properties
- public.receipts
- public.maintenance_requests
- public.calendar_events

Bu tablolar muhtemelen Supabase projesinde elle ya da eski bir dokumante
edilmemis komutla olusturulmus. Yeni bir Supabase projesinde bu tablolar
olmadan hicbir migration calismiyor.

### 2.3 RLS Eksikligi — Team Tablolari (HIGH)
team_tasks, announcements, announcement_recipients, team_messages tablolarinda
RLS politikasi yok. Bu tablolar authenticate olan herhangi bir kullaniciya
tamamen acik durumda. Office izolasyonu tamamen devre disi.

### 2.4 Ad Campaigns Eksik Kolonlar (HIGH)
AdminCampaignPayload ve AdCampaign interface'inde asagidaki alanlar var:
company_name, company_description, company_logo, company_banner,
contact_address, contact_website, client_title, client_company

SQL'de bu kolonlar hic tanimlanmamis. Backend bu alanlari insert/update ederken
PostgreSQL sessizce ignore eder (kolon yok hatasi PostgREST'te 400 dondurebilir
veya data kaybi yasanir).

### 2.5 Receipts reviewed_by/reviewer_name Kolonu Eksik (HIGH)
receipts.py review_receipt fonksiyonu:
```python
supabase.table("receipts").update({
    "reviewed_by": current_user["id"],
    "reviewer_name": current_user.get("full_name") or ...,
})
```
Bu kolonlar migration'larda tanimlanmamis. Gercek veritabaninda bu satirlar
ya bos gitmis ya da hata vermistir.

### 2.6 pg_cron Free Plan Uyarisi (MEDIUM)
Migration 09 ve 12'de cron.schedule kullaniliyor. Supabase Free plan'da
pg_cron aktif degil. Yeni kurulumda bu satirlar cron.job tablosu bulunamadi
hatasi verecek.

### 2.7 notifications INSERT Policy (MEDIUM)
"notif_insert" politikasi WITH CHECK (TRUE) olarak tanimlanmis.
Bu authenticated olan herhangi bir kullanicinin herhangi bir user_id'ye
bildirim yazmasina izin verir. Backend service_role ile yazarken bu
onemli degil ama istemci dogrudan POST atabiliyorsa istismar edilebilir.
00_MASTER_SCHEMA.sql bu politikayi korudu cunku notification fan-out backend
uzerinden yapiliyor; istemci sadece okundu isareti yapiyor.

### 2.8 Storage tenant-documents/task-photos/announcement-files (MEDIUM)
Bu bucket'larda file path bazli erisim kontrolu yok; giris yapan herhangi
bir kullanici her turlu dosya yukleyebilir. Icerik dogrulama backend'de
yapilmali.

---

## BOLUM 3 — SIFIRDAN KURULUM ADIMLARI

### Adim 1: Supabase Projesi Olustur
1. https://supabase.com/dashboard adresinden yeni proje olustur.
2. Proje URL ve anahtar bilgilerini kaydet:
   - SUPABASE_URL
   - SUPABASE_ANON_KEY (public/frontend icin)
   - SUPABASE_SERVICE_ROLE_KEY (sadece backend icin; asla frontend'e verme)

### Adim 2: Auth Ayarlari
Supabase Dashboard > Authentication > Settings:
- Site URL: production URL'in
- Email Confirm: Enabled (yeni kayit akisina gore ayarla)
- Password min length: 6 veya daha fazla
- Redirect URLs: Frontend ve admin-web URL'lerini ekle

### Adim 3: SQL Calistir
Supabase Dashboard > SQL Editor:
1. `supabase/00_MASTER_SCHEMA.sql` dosyasinin tamamini kopyalayip yapistir.
2. "Run" tusuna bas.
3. Dogrulama sorgularini calistir (dosyanin sonunda yorum satirlari var).

### Adim 4: Storage Bucket Dogrulamasi
Supabase Dashboard > Storage:
00_MASTER_SCHEMA.sql asagidaki bucket'lari otomatik olusturur:
- receipts (private)
- property-documents (private)
- maintenance-photos (private)
- avatars (public)
- agency-branding (public)
- ad-media (public)
- property-images (public)
- tenant-documents (public)
- task-photos (public)
- announcement-files (public)

Manuel kontrol: Bucket'larin olustugunu Storage ekranindan dogrula.

### Adim 5: pg_cron (Sadece Pro Plan)
Pro plan kullaniyorsan Supabase Dashboard > SQL Editor:

```sql
-- Auto-approve: 4 gunluk pending receipt'leri onayla
SELECT cron.schedule(
  'auto-approve-receipts',
  '1 0 * * *',
  $$
  UPDATE public.receipts
    SET status = 'approved', auto_approved_at = NOW(), updated_at = NOW()
  WHERE status = 'pending'
    AND created_at < NOW() - INTERVAL '4 days';
  $$
);

-- Eski takvim etkinliklerini temizle
SELECT cron.schedule(
  'cleanup-old-calendar-events',
  '0 2 * * *',
  'SELECT public.cleanup_old_calendar_events()'
);
```

Free plan'da bu ozelligi backend zamanlamasi (APScheduler, Celery, vb.) ile
ya da manuel cagri ile sagla.

### Adim 6: Backend .env Ayarlari
backend/.env dosyasini asagidaki referans ile doldur:

```
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_KEY=<service_role_key>        # backend icin
SUPABASE_ANON_KEY=<anon_key>           # frontend icin (baska bir .env dosyasinda)
JWT_SECRET=<supabase_jwt_secret>       # Dashboard > Settings > API > JWT Secret
ALLOWED_ORIGINS=https://your-domain.com,http://localhost:8081
```

### Adim 7: Frontend .env Ayarlari
frontend/.env veya .env.local:

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
EXPO_PUBLIC_API_BASE_URL=https://your-backend.com
```

### Adim 8: Admin Kullanici Olustur
Backend calisir hale geldikten sonra:

1. Supabase Dashboard > Authentication > Users > "Invite user"
   - Rol: admin
2. Veya backend uzerinden:
   ```
   POST /api/admin/agents/standalone
   ```
   Not: admin kullanicisini olusturmak icin once manuel bir admin
   gerektigi icin ilk admin'i Supabase Dashboard > SQL uzerinden olustur:
   ```sql
   -- 1. Auth'da kullanici olustur (Dashboard UI uzerinden)
   -- 2. Sonra role'u admin yap:
   UPDATE public.users SET role = 'admin'
   WHERE email = 'admin@yourdomain.com';
   ```

---

## BOLUM 4 — BACKEND .ENV REFERANS LISTESİ

| Degisken | Aciklama | Gerekli |
|----------|----------|---------|
| SUPABASE_URL | Supabase proje URL | Evet |
| SUPABASE_KEY | service_role anahtari (backend only) | Evet |
| SUPABASE_ANON_KEY | anon anahtari (frontend icin ayri) | Hayir (backend kullanmaz) |
| JWT_SECRET | Supabase JWT dogrulama sirri | Evet |
| ALLOWED_ORIGINS | CORS origin listesi (virgul ayrili) | Evet |
| PORT | Backend sunucu portu (varsayilan 8000) | Hayir |

Kaynak: `backend/.env.example` dosyasindan dogrulanmistir.

---

## BOLUM 5 — BILINÇLI TASARIM KARARLARI

1. **Backend-first yazma**: Kritik mutasyon akislari (receipt review, maintenance
   transition, agency CRUD, campaign CRUD) service_role ile backend uzerinden
   yapilir. Client'in dogrudan Supabase'e yazma yetkisi kasitli olarak sinirlidir.

2. **receipts/property-documents/maintenance-photos bucket'lari private**:
   Migration 21'de alinan bu karar korundu. Path bazli URL dogrulama RLS ile
   saglanir. Eski migration'larda bu bucket'lar public'ti; bu geri alindi.

3. **get_current_user_role() SECURITY DEFINER**: users tablosunda recursive RLS
   tetiklenmesini onler. Migration 08'de tanimlanan bu cozum en sonki migration'a
   kadar korundu ve 00_MASTER_SCHEMA.sql'de de korundu.

4. **notifications INSERT WITH CHECK (TRUE)**: Backend service_role ile
   bildirim yazarken RLS bypass zaten otomatik gerceklesiyor. istemci katmanindan
   dogrudan notification INSERT yolu yok (appApi.ts'de bu endpoint mevcut degil).
   Bu kasitli bir tasarim karari.

5. **tenant_id UNIQUE partial index**: Bir kiracinin ayni anda sadece bir mulke
   atanabilmesi icin unique constraint uygulanmis (migration 18). Bu korundu.

---

## BOLUM 6 — UYARILAR

1. **Mevcut veri**: Sifir kurulum yapilacaksa mevcut Supabase projesindeki
   veriler tasima gerektirir. Verisi olan tablo icin BEFORE DROP adimi atlanmali.

2. **Auth user'lari**: auth.users tablosu Supabase'in dahili tablosudur; SQL ile
   tasinamaz. Kullanicilarin yeniden kayit olmasi veya Supabase Auth migration
   araci kullanilmasi gerekir.

3. **company_name/company_description alanlarinin retrofit edilmesi**: Mevcut
   sistemde ad_campaigns tablosuna bu kolonlar eklenmemis olabilir. Eski projede
   calistirmak icin:
   ```sql
   ALTER TABLE public.ad_campaigns
     ADD COLUMN IF NOT EXISTS company_name TEXT,
     ADD COLUMN IF NOT EXISTS company_description TEXT,
     ADD COLUMN IF NOT EXISTS company_logo TEXT,
     ADD COLUMN IF NOT EXISTS company_banner TEXT,
     ADD COLUMN IF NOT EXISTS contact_address TEXT,
     ADD COLUMN IF NOT EXISTS contact_website TEXT,
     ADD COLUMN IF NOT EXISTS client_title TEXT,
     ADD COLUMN IF NOT EXISTS client_company TEXT;
   ```

4. **Team tablolari RLS retrofit**: Mevcut sistemde team tablolarina acik erisim
   varsa, bu politikalar eklendikten sonra mevcut istemci sorgulari 403 alabilir.
   Frontend'in RLS uyumlu sorgular yaptigi dogrulanmali.

5. **Storage bucket public/private degisimi**: receipt, property-documents ve
   maintenance-photos bucket'lari artik private. Onceden bu bucket'lardan public
   URL ile erisim yapan istemci kodlari guncellenmeli. signed URL kullanimi
   gerekebilir.
