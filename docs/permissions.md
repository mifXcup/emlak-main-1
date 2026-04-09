# Yetkiler ve Izinler
Bu dosya canli erisim matrisine odaklanir. RLS implementation ayrintilari icin `docs/rls.md` kullanilir.

## Roller
- `admin`
- `agent`
- `employee (full)`
- `employee (limited)`
- `landlord`
- `tenant`

## Ekran Erisim Matrisi

| Ekran / Alan | Admin | Agent | Employee Full | Employee Limited | Landlord | Tenant |
|---|---|---|---|---|---|---|
| Admin paneli | Evet | Hayir | Hayir | Hayir | Hayir | Hayir |
| Dashboard | Evet | Evet | Evet | Evet | Evet | Evet |
| Profil / Ayarlar | Evet | Evet | Evet | Evet | Evet | Evet |
| Mulk listesi | Evet | Evet | Evet | Evet (scope) | Evet (kendi) | Evet (kendi) |
| Mulk detay | Evet | Evet | Evet | Evet (scope) | Evet (kendi) | Evet (kendi) |
| Mulk create / update / delete | Evet | Evet | Evet | Hayir | Hayir | Hayir |
| Landlord / tenant create | Evet | Evet | Evet | Hayir | Hayir | Hayir |
| Employee create / delete | Evet | Evet | Hayir | Hayir | Hayir | Hayir |
| Team roster | Evet | Evet | Evet | Evet (read-only) | Hayir | Hayir |
| Team member detail | Evet | Evet | Evet | Hayir | Hayir | Hayir |
| Team report | Evet | Evet | Evet | Hayir | Hayir | Hayir |
| Team tasks | Evet | Evet | Evet | Kendi gorevleri | Hayir | Hayir |
| Team announcements | Evet | Evet | Evet | Alici oldugu duyurular | Hayir | Hayir |
| Team messages | Evet | Evet | Evet | Evet | Hayir | Hayir |
| Landlord tenant listesi | Evet | Hayir | Hayir | Hayir | Evet | Hayir |
| Archive receipts | Evet | Evet | Evet | Evet (scope) | Evet | Evet |
| Archive property documents | Evet | Evet | Evet | Evet (scope read) | Evet | Evet |
| Receipt review | Evet | Hayir | Hayir | Hayir | Evet | Hayir |
| Tenant support contact karti | Evet | Hayir | Hayir | Hayir | Hayir | Evet |

## Team Hub Kurallari

### Manager Tanimi
- `agent`
- `employee_access_level = full`

### Limited Employee
- Team roster gorur.
- Team member detayina gidemez.
- Report sekmesini goremez.
- Gorev veya duyuru olusturamaz.
- Mesaj sekmesini gorur ve ofis kanalini okuyabilir.

### Full Employee
- Team hub icinde manager davranir.
- Gorev atayabilir.
- Duyuru olusturabilir.
- Team report ve employee detail akislarini kullanabilir.
- Employee create veya delete yetkisi kazanmaz.

## CRUD Matrisi

| Kaynak | Admin | Agent | Employee Full | Employee Limited | Landlord | Tenant |
|---|---|---|---|---|---|---|
| `users` | Tum CRUD | Ofisindeki tenant, landlord, employee CRUD | Tenant ve landlord create, employee read, employee update | Cok sinirli read | Kendi profili | Kendi profili |
| `properties` | Tum CRUD | Tum CRUD | Ofis scope CRUD | Scope read | Kendi scope read | Kendi scope read |
| `maintenance_requests` | Tum CRUD | Scope create, read, update | Scope create, read; atanmissa update | Scope read; atanmissa update | Kendi mulklerinde read ve bilgi notu | Kendi mulkunde create ve read |
| `receipts` | Tum CRUD | Scope read | Scope read | Scope read | Review ve revoke | Upload, withdraw, read |
| `team_tasks` | Tum CRUD | Scope create, read, update, transition | Scope create, read, update; manager yetkileri acik | Kendi task read, start, complete | Hayir | Hayir |
| `announcements` | Tum CRUD | Scope create, read, remind | Scope create, read, remind | Alici oldugu kayitlari read | Hayir | Hayir |
| `announcement_recipients` | Tum CRUD | Scope read ve write | Scope read ve write | Kendi satirini read ve mark-read | Hayir | Hayir |
| `team_messages` | Tum CRUD | Office channel read ve write | Office channel read ve write | Office channel read ve write | Hayir | Hayir |
| `property_documents` | Tum CRUD | Scope read ve write | Scope read ve write | Scope read | Kendi mulklerinde read | Kendi mulklerinde read |
| `ad_campaigns` | Tum CRUD | Hayir | Hayir | Hayir | Hayir | Hayir |
| `ad_impressions` | Tum CRUD | Kendi satiri read ve write | Kendi satiri read ve write | Kendi satiri read ve write | Kendi satiri read ve write | Kendi satiri read ve write |

## Ofis Izolasyonu
- Agent yalniz kendi ofisinin kayitlarini gorur.
- Employee icin ofis sahibi `get_office_owner_id(current_user)` ile cozulur.
- Team gorevleri `office_owner_id` ile izole edilir.
- Team mesajlari `office_id` ile izole edilir.
- Baska ofisin gorevleri, duyurulari ve mesajlari gorunmez.

## Reklam Delivery
- Kampanya yazma ve yonetme sadece admin ve backend uzerindedir.
- Mobil read delivery artik `GET /api/dashboard/campaigns` uzerinden backend tarafinda filtrelenir.
- Hedefleme frontend tarafinda karar verme sorumlulugu tasimaz.

## Teknik Referans
- `backend/core/access.py`
- `backend/api/routes/users.py`
- `backend/api/routes/properties.py`
- `backend/api/routes/maintenance.py`
- `backend/api/routes/receipts.py`
- `backend/api/routes/team.py`
- `backend/api/routes/dashboard.py`
- `supabase/24_team_hub.sql`
- `supabase/25_team_messages.sql`
