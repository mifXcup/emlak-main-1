# CLAUDE.md — Emlak Projesi Rehberi

Bu dosya Claude'un her konuşmada otomatik okuduğu kalıcı rehberdir.
**Her konuşmada önce bu dosyayı oku. Tamamlanan işleri tekrar yapma. Kararlaştırılan prensiplerden sapma.**

---

## Proje Genel Yapısı

```
emlak-main-1/
├── frontend/                        # React Native + Expo (Expo Router)
│   ├── app/
│   │   ├── agent/                   # Agent ekranları (veya re-export'lar)
│   │   ├── landlord/                # Landlord ekranları (veya re-export'lar)
│   │   ├── tenant/                  # Tenant ekranları (veya re-export'lar)
│   │   ├── _layout.tsx              # Root layout — AppBottomNav burada
│   │   ├── login.tsx
│   │   ├── translations.ts          # Tüm Türkçe metinler
│   │   └── theme.ts                 # Tüm renkler ve tasarım token'ları
│   ├── components/Shared/           # Ortak bileşenler (tek kaynak)
│   │   ├── DashboardScreen.tsx      # Tüm roller için dashboard
│   │   ├── SettingsScreen.tsx       # Tüm roller için settings
│   │   ├── AppBottomNav.tsx         # Global alt navigasyon
│   │   ├── CalendarWidget.tsx
│   │   ├── DashboardMarketingSection.tsx
│   │   ├── DashboardStatCard.tsx
│   │   ├── ShimmerPlaceholder.tsx
│   │   ├── StepIndicator.tsx
│   │   └── UserListScreen.tsx
│   ├── hooks/
│   │   └── useUserData.ts           # Merkezi kullanıcı verisi hook'u
│   ├── utils/
│   │   └── propertyHelpers.ts       # Paylaşılan mülk yardımcıları
│   └── services/supabase.ts
└── backend/                         # FastAPI + Supabase
    ├── api/routes/                  # auth, dashboard, maintenance, properties, receipts, users
    ├── core/                        # database.py, security.py (JWT)
    ├── models/schemas.py
    └── main.py / server.py
```

---

## Teknoloji Stack

- **Frontend**: React Native, Expo SDK, Expo Router (file-based routing), TypeScript
- **Backend**: FastAPI (Python), Supabase (PostgreSQL + Auth + Storage)
- **State**: `useUserData()` hook'u (AsyncStorage), local `useState`
- **Tema**: `theme.ts` — tüm renkler buradan; `theme.colors.stitch` (kısa: `const c = theme.colors.stitch`)
- **Çeviri**: `translations.ts` — tüm UI metinleri buradan (`tr.xxx`)

## Roller

| Rol | Açıklama |
|-----|----------|
| `agent` | Tüm sistemi yönetir. Ana veri sahibi. |
| `landlord` | Mülk sahipleri. Kendi mülkleri ve kiracıları. |
| `tenant` | Kiracılar. Kendi mülkü ve ödemeleri. |
| `employee` | Çalışan. Agent ile aynı ekranlar (`/agent/` route), sadece employee ekleyemez. Agent → Ayarlar → Çalışanlar sekmesinden oluşturulur. |

---

## MİMARİ KARAR: Shared Component + Re-export Paterni

**Bu projenin temel mimarisi budur. Her yeni ekran/özellik için bu prensibi uygula.**

### Neden?
- Aynı ekranı 3 kez yazmak bakımı zorlaştırır, hata riskini artırır.
- Reklamlar, duyurular, ortak UI değişiklikleri tek yerden yapılabilmeli.
- Uygulama yükü azalır.

### Nasıl Uygulanır?

1. **Ortak mantığı** `components/Shared/XxxScreen.tsx`'e yaz.
2. **Rol farklılıklarını** bileşen içinde `userData.role` ile yönet.
3. **Her rolün dosyasını** tek satır re-export'a indir:

```tsx
// app/agent/xxx.tsx
export { default } from '../../components/Shared/XxxScreen';

// app/landlord/xxx.tsx
export { default } from '../../components/Shared/XxxScreen';

// app/tenant/xxx.tsx
export { default } from '../../components/Shared/XxxScreen';
```

### Rol bazlı içerik yönetimi şablonu:

```tsx
const role = userData?.role ?? 'tenant';

// Rol bazlı metin/değer lookup'ı
const BANNER_SUB: Record<string, string> = {
  agent:    'Agent metni',
  landlord: 'Landlord metni',
  tenant:   'Tenant metni',
};

// Render içinde koşullu bölümler
{role === 'agent' && <AgentOnlySection />}
{role === 'landlord' && <LandlordOnlySection />}
```

---

## TAMAMLANAN İŞLER — TEKRAR YAPMA

### Phase 1 (Tamamlandı)

| Dosya | Ne Yapıldı |
|-------|-----------|
| `hooks/useUserData.ts` | Oluşturuldu — `useUserData()` + `getUserData()` |
| `utils/propertyHelpers.ts` | Oluşturuldu — `PROPERTY_IMAGES`, `getPropertyImage`, `getStatusLabel`, `formatCurrency`, `formatRentDay` |
| `components/Shared/SettingsScreen.tsx` | Oluşturuldu — 3 settings ekranı → 1 |
| `agent/settings.tsx` | Re-export'a çevrildi |
| `landlord/settings.tsx` | Re-export'a çevrildi |
| `tenant/settings.tsx` | Re-export'a çevrildi |
| `agent/receipts.tsx` | Hardcoded renkler → theme token; approve/reject tenant'a göre gizlendi |
| `agent/maintenance.tsx` | "Ekle" butonu role-aware yapıldı |
| `agent/properties.tsx` | Kullanılmayan Reanimated import'ları kaldırıldı; shared utils kullanıyor |
| `landlord/properties.tsx` | Shared utils'den import ediyor |
| `theme.ts` | Kullanılmayan stitch namespace kaldırıldı |

### Phase 2 (Tamamlandı)

| Dosya | Ne Yapıldı |
|-------|-----------|
| `components/Shared/DashboardScreen.tsx` | Oluşturuldu — 3 dashboard ekranı → 1 |
| `agent/dashboard.tsx` | Re-export'a çevrildi |
| `landlord/dashboard.tsx` | Re-export'a çevrildi |
| `tenant/dashboard.tsx` | Re-export'a çevrildi |

**DashboardScreen.tsx içeriği:**
- **Ortak (tüm roller)**: Header (logo + bildirim), bildirim paneli, banner, CalendarWidget, DashboardMarketingSection
- **Sadece Agent**: 4 mini istatistik kartı + son aktiviteler listesi
- **Sadece Landlord**: finansal kart (aylık gelir) + 4 DashboardStatCard
- **Sadece Tenant**: banner + takvim + marketing (istatistik yok, API çağrısı yok)
- Veri çekimi: `useEffect([userData.id, userData.role])` ile tetiklenir
- Kullanıcı verisi: `useUserData()` hook'undan

### Phase 3 (Tamamlandı)

| Dosya | Ne Yapıldı |
|-------|-----------|
| `components/Shared/CalendarWidget.tsx` | 2x yeniden yazıldı — liste → grid → görsel revizyon |

**CalendarWidget son hali (Phase 3 revizyon sonrası):**
- **Header**: Sol "Takvim" başlık + subtitle / Sağ `< Mart / 2026 >` dikey dizili navigasyon
- **Gün kısaltmaları**: PT SA ÇAR PER CU CM PA
- **Overflow günler**: Önceki/sonraki ay günleri gri renkte gösterilir (boş hücre yok)
- **Bugün**: Dolu koyu daire (`#14181e`) + beyaz yazı
- **Renk haritası**: Kira=turuncu, Aidat=mavi (`reminderDay`), Sözleşme=sarı (`colors.warning`)
- **Legend satırı**: Grid altında ● Kira ● Aidat ● Sözleşme
- **"Yaklaşan İşlemler"** kartlı liste: ikon kutusu + başlık + mülk + kiracı adı + tarih + durum badge'i
- **Durum badge'leri**: GECİKTİ / BUGÜN / YAKLAŞIYOR / PLANLI
- **"Tümünü Gör"** butonu → `router.push('/{role}/calendar')`
- Kiracı adı: `users!tenant_id(full_name)` join ile çekilir; tenant rolünde gizlenir
- Supabase sadece `userId`/`role` değişince sorgulanır; ay navigasyonu `useMemo` ile anında
- Props API değişmedi: `<CalendarWidget role="..." userId="..." />`
- `DashboardScreen.tsx` üzerinden 3 rol otomatik etkilendi

### Phase 5 — Backend Railway Deploy + Düzeltmeler (Tamamlandı)

| Dosya | Ne Yapıldı |
|-------|-----------|
| `backend/requirements.txt` | Gereksiz 120+ paket temizlendi → 6 temel paket; Python 3.13 uyumlu versiyonlar |
| `backend/core/security.py` | `_auth_client` anon key → service_role key (auth.get_user için) |
| `backend/main.py` + tüm route'lar | `from backend.xxx` → `from xxx` (Railway root dir uyumu) |
| `frontend/.env` | `EXPO_PUBLIC_BACKEND_URL` → `https://emlak-main-1-production.up.railway.app` |

**Backend:** Railway'de deploy edildi → `https://emlak-main-1-production.up.railway.app`
- Root Directory: `backend/`
- Environment Variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Artık yerel IP gerekmez, her yerden erişilebilir

---

### Phase 4 — Davet Sistemi (Tamamlandı)

**Sistem:** Emlakçı artık şifre girmez. Supabase davet e-postası gönderir, kullanıcı kendi şifresini belirler.

| Dosya | Ne Yapıldı |
|-------|-----------|
| `backend/models/schemas.py` | `password: Optional[str] = None` — artık zorunlu değil |
| `backend/api/routes/users.py` | `password` varsa `create_user`, yoksa `invite_user_by_email` |
| `frontend/app/agent/add-tenant.tsx` | Şifre/kullanıcıadı alanları kaldırıldı; backend API'ye geçildi; e-posta zorunlu; başarı ekranı "davet gönderildi" mesajıyla güncellendi |
| `frontend/app/agent/create-user.tsx` | Şifre alanı kaldırıldı; API body'den password çıkarıldı; başarı ekranı güncellendi |
| `frontend/app.json` | `"scheme": "emlak"` — deep link şeması |
| `frontend/app/_layout.tsx` | Deep link listener: `emlak://auth/callback` URL'ini yakalar, `verifyOtp` çağırır, `/set-password` ekranına yönlendirir |
| `frontend/app/set-password.tsx` | YENİ — davetkar tasarım, shake/spring animasyonu, şifre toggle, hata satır içi |

**Davet akışı:**
```
Emlakçı → ad + email girer (şifre YOK)
→ backend: invite_user_by_email() → Supabase davet maili gönderir
→ kullanıcı linke tıklar → emlak://auth/callback açılır
→ _layout.tsx verifyOtp() → /set-password ekranı
→ supabase.auth.updateUser({ password }) → AsyncStorage kayıt → rol bazlı dashboard
```

**Supabase Dashboard'da Manuel Yapılması Gereken (bir kez):**
- Authentication → URL Configuration → Redirect URLs → `emlak://auth/callback` ekle

---

### Phase 6 — Kullanıcı Ekleme Bypass + Listeleme Düzeltmesi + Employee Sistemi (Tamamlandı)

**Amaç:** Test sürecini hızlandırmak; davet maili beklemeden kullanıcı oluşturmak, listeleme sorunlarını çözmek, çalışan rolü eklemek.

#### 6a — Otomatik "1234" Şifresi (Davet Bypass)

| Dosya | Ne Yapıldı |
|-------|-----------|
| `frontend/app/agent/add-tenant.tsx` | API body'e `password: '1234'` eklendi; başarı metni "Kullanıcı oluşturuldu. Şifre: 1234" olarak güncellendi |
| `frontend/app/agent/create-user.tsx` | Aynı değişiklik (landlord ve tenant için); başarı metni güncellendi |

**Akış (yeni):** Kullanıcı anında aktif oluşturulur, mail linki beklenmez. Email + 1234 ile giriş yapılabilir.

#### 6b — UserListScreen Listeleme Düzeltmesi

| Dosya | Ne Yapıldı |
|-------|-----------|
| `components/Shared/UserListScreen.tsx` | Direkt Supabase anon sorgusu → backend `/api/users/list?role=` endpoint'ine geçildi; `username` → `email` ile değiştirildi |

**Neden:** Anon key ile yapılan sorgu RLS'ye takılıyordu; backend service role key ile bypass ediyor ve `created_by` filtreliyor.

#### 6c — Employee (Çalışan) Sistemi

| Dosya | Ne Yapıldı |
|-------|-----------|
| `backend/models/schemas.py` | `role: Literal[..., "employee"]` eklendi |
| `backend/api/routes/users.py` | Agent `employee` oluşturabilir; employee `/list` endpoint'ine erişebilir |
| `frontend/app/login.tsx` | `case 'employee'` → `/agent/dashboard`'a yönlendirir |
| `components/Shared/SettingsScreen.tsx` | Agent rolünde "Profil \| Çalışanlar" sekme bar'ı; Çalışanlar sekmesi: liste + inline ekle formu (ad, email, tel; şifre: 1234 otomatik) |
| `frontend/app/agent/create-property.tsx` | Staff sorgusu `role IN ('agent','staff','admin')` → `role='employee'`; `username` → `email` |
| `frontend/app/agent/edit-property.tsx` | Employee state eklendi; "Sorumlu Çalışan" dropdown eklendi; `agent_id` kaydediliyor; `username` → `email` |

**Employee kuralları:**
- `/agent/` route'larını kullanır (AppBottomNav değişmedi — path prefix'e göre otomatik çalışır)
- SettingsScreen'de "Çalışanlar" sekmesi görünmez (sadece `role === 'agent'`)
- Employee başka employee ekleyemez (backend yetki kontrolü)
- Mülk oluştur/düzenle ekranında "Sorumlu Çalışan" dropdown'ında listelenir, `properties.agent_id` alanına kaydedilir

---

### Zaten İyi Yapılmış — Dokunma

- `landlord/maintenance.tsx` → agent'a re-export ✅
- `tenant/maintenance.tsx` → agent'a re-export ✅
- `landlord/calendar.tsx` → agent'a re-export ✅
- `tenant/calendar.tsx` → agent'a re-export ✅
- `landlord/receipts.tsx` → agent'a re-export ✅

---

## KURALLAR — MUTLAKA UY

### Kod yazarken
1. **Önce oku, sonra yaz.** Dosyayı okumadan değişiklik önerme.
2. **Hardcoded renk yazma.** `theme.ts`'den `theme.colors.stitch` token'larını kullan.
3. **Mevcut utility'leri kullan.** `useUserData`, `getUserData`, `PROPERTY_IMAGES`, `getStatusLabel`, `formatCurrency`, `formatRentDay` zaten var.
4. **Re-export pattern'ini uygula.** Aynı ekran birden fazla rolde görünüyorsa → Shared bileşen + re-export.
5. **Sadece istenen değişikliği yap.** "Temizleme", "iyileştirme", yorum ekleme — istenmeden yapma.
6. **`node_modules/` dizinine asla dokunma**, arama bile yapma.

### Navigasyon & Layout
- Expo Router: dosya yolu = route yolu (`app/agent/dashboard.tsx` → `/agent/dashboard`)
- Bottom nav: `components/Shared/AppBottomNav.tsx` — route path'leri değişmeden bileşen re-export edilebilir
- `app/_layout.tsx`: global Stack navigator + AppBottomNav buraya gömülü
- Header: her ekranda custom (headerShown: false)

### Backend
- Route'lar: `backend/api/routes/` altında
- JWT: `backend/core/security.py`
- Supabase bağlantısı: `backend/core/database.py`

---

### Phase 7 — Backend'siz Mimari: Supabase Admin Client (Tamamlandı)

**Karar:** Backend (FastAPI) Python gerektirdiğinden ve Railway kullanılmadığından, kullanıcı oluşturma ve listeleme işlemleri doğrudan Supabase admin client üzerinden yapılacak. Backend'e bağımlılık kaldırıldı.

| Dosya | Ne Yapıldı |
|-------|-----------|
| `frontend/services/supabaseAdmin.ts` | YENİ — service_role_key ile admin client; `adminCreateUser()` ve `adminListUsers()` helper'ları |
| `frontend/.env` | `EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY` eklendi |
| `frontend/app/agent/create-user.tsx` | `fetch(BACKEND_URL)` → `adminCreateUser()` |
| `frontend/app/agent/add-tenant.tsx` | `fetch(BACKEND_URL)` → `adminCreateUser()` |
| `components/Shared/UserListScreen.tsx` | `fetch(BACKEND_URL)` → `adminListUsers()` |
| `components/Shared/SettingsScreen.tsx` | `fetch(BACKEND_URL)` → `adminCreateUser()` + `adminListUsers()` |

**adminCreateUser() akışı:**
```
1. supabaseAdmin.auth.admin.createUser({ email, password:'1234', email_confirm:true })
2. 800ms bekle (trigger için)
3. public.users'dan profil çek (maybeSingle)
4. Bulunduysa: created_by + phone güncelle
5. Bulunamadıysa: doğrudan insert (trigger çalışmadıysa fallback)
6. user_id döndür
```

**adminListUsers() akışı:**
```
supabaseAdmin.from('users').select(...).eq('role', role).eq('created_by', agentId)
→ RLS bypass (service_role_key), agent sadece kendi oluşturduklarını görür
```

**Önemli:** `EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY` frontend bundle'ına gömülüyor.
Bu sadece test/geliştirme ortamı için kabul edilebilir. Production'da backend zorunludur.

---

## YAPILMASI GEREKENLER

Bu liste güncel tutulmalıdır. Görev tamamlandığında buradan sil, yukarıdaki "Tamamlanan" bölümüne ekle.

- [ ] *(Şu an bilinen görev yok)*

---

## Genel Notlar

- Kullanıcı Türkçe konuşuyor — sen de Türkçe yanıt ver.
- Yanıtlar kısa ve öz olsun; uzun açıklama istenmeden yazma.
- Memory dosyaları: `C:\Users\user\.claude\projects\c--Users-user-Downloads-emlak-main-1\memory\`
