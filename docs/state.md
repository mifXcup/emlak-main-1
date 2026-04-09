# Proje Durumu
Bu dosya canli durum kaydidir. Tarihsel faz ozeti icin `docs/phases.md` kullanilir.

## Mevcut Asama
- Durum: Phase 35 tamamlandi.
- Son buyuk paket: cikis hazirlik sertlestirmesi, team mesajlasma, landlord ve tenant akis tamamlama, backend-first campaign delivery.

## Son Tamamlanan Basliklar

### Phase 34 - Release Hardening
- Backend env validation eklendi.
- `ALLOWED_ORIGINS` env tabanli hale getirildi.
- `POST /api/auth/resolve-identifier` icin rate limit eklendi.
- Admin public upload endpoint'ine MIME type ve 10 MB limiti eklendi.
- `PUT /api/properties/{id}` ve `DELETE /api/properties/{id}` tamamlandi.
- Mobil `appApi` wrapper'lari property update ve delete icin eklendi.
- Team report mock akisi kaldirildi.
- Bildirim toggle'lari persistence gelene kadar disabled hale getirildi.
- Eski `requests` route'lari kaldirildi.
- `backend/.env.example` ve `admin-web/.env.example` eklendi.

### Phase 35 - Team ve Role Completion
- `supabase/25_team_messages.sql` eklendi.
- `GET /api/team/messages` ve `POST /api/team/messages` endpoint'leri eklendi.
- Team hub'a `messages` sekmesi eklendi.
- Team task formundaki not ve ilgili metinler translation katmanina tasindi.
- Landlord icin `/landlord/tenants` route'u eklendi.
- Tenant dashboard'a agent ve landlord iletisim karti eklendi.
- Archive ekranina landlord ve tenant icin property documents destegi eklendi.
- Dashboard campaign read delivery `GET /api/dashboard/campaigns` ile backend-first hale getirildi.
- Dekont upload akisina istemci tipi ve boyut kontrolu ile backend path dogrulamasi eklendi.
- `frontend/app/agent/tenants.tsx` ve `frontend/services/teamReportMock.ts` kaldirildi.

## Bilinen Acik Konular
- Repo genelinde eski TypeScript ve lint borcu tamamen temiz degil.
- Notification preference persistence icin backend user preference modeli henuz yok.
- Interstitial impression yazimi hala istemci tarafinda yapiliyor.

## Siradaki Planlanan Isler
- Repo geneli type ve lint borcunu azaltmak
- Bildirim tercihlerini kalici backend preference modeline baglamak
- Team, landlord ve tenant akislarina e2e veya smoke test eklemek
- Gerekirse interstitial impression yazimini da backend-first hale getirmek

## Son Mimari Kararlar
- Son kullanici kritik akislarinda backend-first model korunur.
- Team gorevleri `office_owner_id`, team mesajlari `office_id` ile izole edilir.
- Kampanya delivery read karari backend tarafinda verilir.
- Archive ekraninin landlord ve tenant varyanti dekont ile birlikte property belgelerini de kapsar.
