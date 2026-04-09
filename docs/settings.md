# Ayarlar ve Profil
Bu dosya `SettingsScreen.tsx`, `ProfileEditScreen.tsx`, `ChangePasswordScreen.tsx` ve `OfficeAvatarMenu` akislarini ozetler.

## Genel Yapi
- `SettingsScreen.tsx` ana ayarlar ekranidir.
- `ProfileEditScreen.tsx` profil duzenleme akisidir.
- `ChangePasswordScreen.tsx` sifre degistirme akisidir.
- Agent ve employee tarafinda profil tab'i bottom nav'dan kalkmistir; erisim ust bardaki `OfficeAvatarMenu` uzerindendir.

## Office Avatar Menu
Agent ve employee icin su yuzeylerde gorunur:
- dashboard
- properties
- maintenance
- team

Menu aksiyonlari:
- `Profilim`
- `Bildirimler`
- `Ayarlar`
- `Cikis`

## Settings Tab Yapisi

### Agent
- Profil
- Rehber

### Employee
- Profil
- Rehber

### Landlord
- Profil

### Tenant
- Profil

## Bildirim Tercihleri
- Push ve e-posta toggle'lari kalici backend preference modeline bagli degildir.
- Bu nedenle UI tarafinda bilincli olarak disabled durumdadir.
- Kullaniciya `Yakinda` etiketi gosterilir.

## Profil Akisi
Duzenlenebilir alanlar:
- ad soyad
- telefon
- il
- ilce
- avatar

## Team Hub ile Iliski
- Employee create veya delete settings ekranindan yapilmaz.
- Employee yonetimi team hub roster ve employee detail akislarindan ilerler.
- Team'e yonlendiren kisayol butonu settings tarafinda tutulmaz.

## Cikis
- Supabase session kapanir.
- Lokal user verisi temizlenir.
- Uygulama `/login` ekranina doner.

## Ilgili Dosyalar
- `frontend/components/Shared/SettingsScreen.tsx`
- `frontend/components/Shared/ProfileEditScreen.tsx`
- `frontend/components/Shared/ChangePasswordScreen.tsx`
- `frontend/components/Shared/OfficeAvatarMenu.tsx`
