# Backend Dokumantasyonu
Bu dosya canli backend mimarisini, aktif endpoint yuzeyini ve cikis oncesi sertlestirme kararlarini ozetler.

## Mimari
- Mobil uygulama `frontend/services/appApi.ts` uzerinden FastAPI'ye gider.
- Backend Supabase'e yalnizca service-role ile baglanir.
- Yetki kararlarinin kaynagi backend'dir; frontend gorunurluk ve UX katmanidir.
- Baslangicta `SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` dogrulanir. Eksikse backend acilmaz.

## Giris Noktasi
- Ana uygulama: `backend/main.py`
- Router kayitlari:
  - `auth`
  - `users`
  - `properties`
  - `receipts`
  - `maintenance`
  - `dashboard`
  - `team`
  - `admin`

## Guvenlik Katmani
- JWT dogrulama: `backend/core/security.py`
- Scope ve role helper'lari: `backend/core/access.py`
- Supabase client ve env validation: `backend/core/database.py`
- Notification insert ve push fan-out: `backend/core/notifications.py`
- CORS kaynagi: `ALLOWED_ORIGINS`
- Public brute-force korumasi: `POST /api/auth/resolve-identifier` icin rate limit

## Aktif Endpointler

### Auth
- `POST /api/auth/resolve-identifier`
  - Telefon veya e-posta girdisini cozer.
  - Rate limit uygulanir.

### Users
- `POST /api/users/create`
- `GET /api/users/list`
- `GET /api/users/{user_id}`
- `PATCH /api/users/{user_id}`
- `DELETE /api/users/{user_id}`

Notlar:
- Agent tenant, landlord ve employee create edebilir.
- Full employee tenant ve landlord create akislarinda yardimci olabilir.
- Employee update team hub ve employee detail akislarinda vardir.
- Employee delete yalniz agent veya admin'dedir.

### Properties
- `POST /api/properties/create`
- `GET /api/properties/list`
- `GET /api/properties/{property_id}`
- `PUT /api/properties/{property_id}`
- `DELETE /api/properties/{property_id}`
- `PUT /api/properties/assign-tenant`

Notlar:
- Update ve delete cikis hazirlik turunda tamamlandi.
- Scope kontrolu property sahibi agent veya ilgili full employee uzerinden yapilir.

### Maintenance
- `POST /api/maintenance/create`
- `GET /api/maintenance/list`
- `GET /api/maintenance/{request_id}`
- `POST /api/maintenance/{request_id}/transition`
- `POST /api/maintenance/{request_id}/tenant-review`
- `POST /api/maintenance/{request_id}/log`
- `POST /api/maintenance/{request_id}/landlord-note`

### Receipts
- `POST /api/receipts/upload`
- `GET /api/receipts/list`
- `GET /api/receipts/{receipt_id}`
- `POST /api/receipts/{receipt_id}/review`
- `POST /api/receipts/{receipt_id}/withdraw`
- `POST /api/receipts/{receipt_id}/revoke-review`

Notlar:
- Upload endpoint metadata kaydi alir; dosya storage'a istemciden gider.
- Backend tarafinda ay formati, tutar, not uzunlugu ve storage path uzantisi dogrulanir.
- Izinli uzantilar: `jpg`, `jpeg`, `png`, `webp`, `pdf`

### Dashboard
- `GET /api/dashboard/stats`
- `GET /api/dashboard/campaigns`

Notlar:
- `GET /api/dashboard/campaigns` mobil reklam delivery icin aktif kampanyalari backend tarafinda filtreler.
- Hedefleme server-side uygulanir:
  - rol
  - il
  - ilce
  - agency
- Interstitial impression sayimi halen istemcide `ad_impressions` uzerinden izlenir.

### Team
- `GET /api/team/members`
- `GET /api/team/members/{member_id}`
- `GET /api/team/tasks`
- `POST /api/team/tasks`
- `GET /api/team/tasks/{task_id}`
- `PATCH /api/team/tasks/{task_id}`
- `POST /api/team/tasks/{task_id}/transition`
- `GET /api/team/announcements`
- `POST /api/team/announcements`
- `POST /api/team/announcements/{id}/read`
- `POST /api/team/announcements/{id}/remind`
- `GET /api/team/messages`
- `POST /api/team/messages`
- `GET /api/team/report`

Notlar:
- Team gorevleri `office_owner_id` ile izole edilir.
- Team mesajlari `team_messages` tablosunda tutulur.
- Team mesajlari tum ofis icin tek kanal mantigiyla calisir.
- Mesaj gonderiminde ofisteki diger kullanicilara `team_message` bildirimi yazilir.

### Admin
- `GET /api/admin/session`
- `GET /api/admin/dashboard`
- `GET /api/admin/structures`
- `GET /api/admin/contacts`
- `GET /api/admin/agency-options`
- `GET /api/admin/agencies/{agency_id}`
- `POST /api/admin/agencies`
- `PATCH /api/admin/agencies/{agency_id}`
- `POST /api/admin/agents/standalone`
- `GET /api/admin/agents/{user_id}`
- `PATCH /api/admin/agents/{user_id}`
- `GET /api/admin/campaigns`
- `GET /api/admin/campaigns/{campaign_id}`
- `POST /api/admin/campaigns`
- `PATCH /api/admin/campaigns/{campaign_id}`
- `DELETE /api/admin/campaigns/{campaign_id}`
- `POST /api/admin/campaigns/{campaign_id}/toggle`
- `POST /api/admin/campaigns/{campaign_id}/duplicate`
- `POST /api/admin/uploads/public`

Notlar:
- `uploads/public` yalniz admin icindir.
- Izinli bucket'lar:
  - `avatars`
  - `agency-branding`
  - `ad-media`
- Upload guard:
  - yalniz gorsel MIME type
  - 10 MB limit

## Smoke Test
- Script: `backend/scripts/smoke_admin_api.py`
- Bu script admin session, kampanya CRUD, upload ve dashboard akisini test eder.

## Ilgili Migrationlar
- `supabase/20_employee_access_level.sql`
- `supabase/21_office_isolation_receipt_undo.sql`
- `supabase/22_receipt_events_grants.sql`
- `supabase/24_team_hub.sql`
- `supabase/25_team_messages.sql`
