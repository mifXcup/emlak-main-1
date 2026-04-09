# Is Akislari
Bu dosya uygulamadaki kritik kullanici akislarini canli kurallarla aciklar.

## Giris ve Yonlendirme
1. Kullanici giris yapar.
2. Session `useUserData` ve `userSession` ile hydrate edilir.
3. Rol tipine gore uygun dashboard acilir.
4. `employee` rolu teknik olarak `/agent/*` route ailesini kullanir.

## Kullanici Olusturma
1. Agent veya yetkili actor create ekranini acar.
2. Il ve ilce secilir.
3. `POST /api/users/create` cagrilir.
4. Auth kullanicisi olusur.
5. Trigger veya fallback ile `public.users` profili yazilir.
6. Kayit ofis sahibine baglanir.

## Property Create ve Edit
1. Agent veya full employee formu acar.
2. Scope icindeki landlord, tenant ve employee secilir.
3. Gorseller storage'a yuklenir.
4. Create icin `POST /api/properties/create`, edit icin `PUT /api/properties/{id}` cagrilir.
5. Silme gerekiyorsa `DELETE /api/properties/{id}` kullanilir.

## Team Hub

### Gorev Akisi
1. Manager task formunu acar.
2. Gorev tipi, atanan kisi ve tarih girilir.
3. `POST /api/team/tasks` veya `PATCH /api/team/tasks/{id}` cagrilir.
4. Gorev gecisleri `POST /api/team/tasks/{id}/transition` ile yapilir.

### Duyuru Akisi
1. Manager duyuru yazar.
2. Tum ofise veya secili alicilara gonderir.
3. `announcement_recipients` satirlari olusur.
4. `read` ve `remind` akislarinda backend kullanilir.

### Mesajlasma Akisi
1. Kullanici `messages` sekmesine girer.
2. `GET /api/team/messages` ile office kanali yuklenir.
3. Mesaj gonderildiginde `POST /api/team/messages` cagrilir.
4. Diger ofis uyelerine `team_message` notification kaydi yazilir.

## Maintenance

### Talep Olusturma
1. Tenant kendi mulku icin ariza talebi acar.
2. Agent ve full employee de ofis mulku icin talep olusturabilir.
3. Fotograf varsa storage'a yuklenir.
4. `POST /api/maintenance/create` cagrilir.

### Yonetim
1. Talep `pending` baslar.
2. Sorumlu actor `start`, `reject`, `complete` veya `reopen` gecislerini yapar.
3. Landlord talebi gorur ama yonetmez.
4. Tenant tamamlanan isi onaylar veya reddeder.

## Receipt

### Upload
1. Tenant odeme turunu secer.
2. Tutar ve ay bilgisini girer.
3. Belge image veya PDF olarak eklenir.
4. Istemci tarafinda dosya tipi ve 10 MB boyut kontrolu yapilir.
5. Dosya `receipts` bucket'ina yuklenir.
6. `POST /api/receipts/upload` metadata kaydini acar.
7. Backend ay, tutar ve storage path dogrulamasi yapar.

### Review
1. Landlord dekontu goruntuler.
2. `approve` veya `reject` karari verir.
3. Agent ve employee dekontu gorur ama review otoritesi degildir.

### Geri Alma
1. Tenant `pending` veya `rejected` dekontu geri alabilir.
2. Landlord yanlis verdigi karari geri alabilir.
3. Revoke sonrasi dekont tekrar `pending` olur.

## Archive ve Belge Goruntuleme
1. Landlord veya tenant archive ekranina girer.
2. Dekontlar backend liste endpoint'i ile gelir.
3. Property documents ilgili mulkler icin Supabase read ile yuklenir.
4. Belge acilirken signed URL uretilir.

## Landlord Tenant Gorunumu
1. Landlord dashboard uzerinden kiraci sayisi kartina gider.
2. `/landlord/tenants` ekraninda kendi mulklerindeki tenantlari gorur.
3. Satirdan property detail akisina devam eder.

## Dashboard ve Bildirim
1. Bildirimler dashboard panelinden okunur.
2. `task`, `announcement` ve `team_message` tipleri ilgili team sekmesine deep link verir.
3. Reklam delivery `GET /api/dashboard/campaigns` ile gelir.
4. Interstitial kampanyalarda frekans ve son gosterim kontrolu `ad_impressions` ile yapilir.
