# Frontend Dokumantasyonu
Bu dosya mobil uygulamanin canli frontend desenlerini ve aktif veri akisi kurallarini ozetler.

## Temel Desen
- Ortak ekran mantigi `frontend/components/Shared/` altinda tutulur.
- Rol route'lari tek satir re-export olarak kalir.
- Rol farklari ekran icinde `useUserData()` ve capability helper'lari ile yonetilir.

Ornek:
```tsx
export { default } from '../../components/Shared/DashboardScreen';
```

## Veri Akisi Kurali

### Backend-first
Asagidaki yazma veya karar verme akislarinda once backend kullanilir:
- user CRUD
- property create, update, delete
- maintenance create ve transition
- receipt upload metadata, review, withdraw, revoke
- team gorevleri, duyurulari ve mesajlari
- admin panel CRUD
- dashboard campaign delivery read

### Direct Supabase ne zaman kullanilir
- guvenli read sorgulari
- signed URL veya public URL uretimi
- notification listeleme ve read isaretleme
- interstitial impression kaydi

## Startup ve Oturum
- `frontend/services/supabase.ts` eksik env varsa acik hata verir.
- `frontend/app/index.tsx` ve `frontend/app/login.tsx` bu hatayi kullaniciya tasir.
- API katmani `frontend/services/appApi.ts` icinde toplanir.
- `401` durumunda lokal session temizlenir ve Supabase sign-out calisir.

## Cevri ve Metin
- Yeni team metinleri `frontend/app/translations.ts` altina tasinmistir.
- Team sekmeleri, task tipleri, report araliklari ve task form metinleri ortak translation kaynagindan gelir.

## Team Hub
- Ana bilesen: `frontend/components/Shared/TeamHubScreen.tsx`
- Sekmeler:
  - `team`
  - `tasks`
  - `announcements`
  - `messages`
  - `report`
- `messages` sekmesi office ici tek kanal mesajlasmayi gosterir.
- `report` yalniz agent ve full employee icin gorunur.
- Mock report payload kaldirildi; ekran yalniz gercek backend verisi kullanir.

## Rol Bazli Tamamlanan Yuzeyler

### Agent ve Employee
- Edit property ekranlari backend `updateProperty` ve `deleteProperty` wrapper'larini kullanir.
- Limited employee icin FAB gizlidir.
- Full employee agent ailesindeki operasyonel akislarin yonetilebilir alt kumesini kullanir.

### Landlord
- Yeni read-only kiraci listesi vardir: `/landlord/tenants`
- Dashboard uzerinden kiraci sayisi gorunur ve bu route'a gidilir.
- Archive ekraninda kendi mulk belgeleri de gorunur.

### Tenant
- Dashboard uzerinde agent ve landlord hizli iletisim karti vardir.
- Archive ekraninda dekontlara ek olarak mulk belgeleri de listelenir.
- Dekont yukleme ekraninda dosya tipi ve 10 MB boyut kontrolu vardir.

## Reklam Delivery
- Dashboard pazarlama bolumleri:
  - `inline_ad`
  - `news`
  - `testimonial`
  - `service`
  - `interstitial`
- Kampanya secimi mobil istemcide dogrudan tablo okumaz.
- Aktif kampanyalar backend `GET /api/dashboard/campaigns` uzerinden gelir.
- Interstitial frekans ve son gosterim araligi istemcide `ad_impressions` ile izlenir.

## Route ve Navigasyon
- Expo Router dosya yapisi route kaynagidir.
- Eski `requests.tsx` redirect route'lari tamamen kaldirildi.
- Ana transition helper'lari:
  - `getMainSurfaceScreenOptions()`
  - `getDetailScreenOptions()`
  - `getWizardScreenOptions()`

## Ayarlar
- Bildirim toggle'lari su anda persistence'a bagli degildir.
- Bu nedenle UI tarafinda disabled ve `Yakinda` durumundadir.
- Profil, sifre degistirme ve cikis akislarinin tamamlanmis hali ayarlar uzerindedir.

## Temizlik Notlari
- `frontend/services/teamReportMock.ts` kaldirildi.
- `frontend/app/agent/tenants.tsx` kaldirildi.
- Eski `requests` route kalintilari kaldirildi.
