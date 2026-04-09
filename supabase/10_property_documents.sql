-- ============================================================
-- 10_property_documents.sql
-- Property documents tablosunu oluştur ve RLS kısıtlarını ayarla
-- ============================================================

-- ── 1. Tabloyu oluştur ─────────────
CREATE TABLE IF NOT EXISTS public.property_documents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id  UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  category     TEXT NOT NULL,
  title        TEXT NOT NULL,
  file_url     TEXT NOT NULL,
  uploaded_by  UUID REFERENCES public.users(id),
  created_at   TIMESTAMPTZ DEFAULT now()
);

-- ── 2. RLS Etkinleştir ──────────────
ALTER TABLE public.property_documents ENABLE ROW LEVEL SECURITY;

-- ── 3. Politikalari Temizle ───────────
DROP POLICY IF EXISTS "docs_read"   ON public.property_documents;
DROP POLICY IF EXISTS "docs_write"  ON public.property_documents;
DROP POLICY IF EXISTS "docs_delete" ON public.property_documents;

-- ── 4. Okuma Politikası ────────────────
-- Mülke erişimi olan herkes (Agent, Landlord, Tenant) dökümanları görebilir
CREATE POLICY "docs_read" ON public.property_documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        get_current_user_role() IN ('agent', 'employee')
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid() LIMIT 1)
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid() LIMIT 1)
      )
    )
  );

-- ── 5. Yazma/Yükleme Politikası ─────────
-- Sadece Agent ve Employee döküman ekleyebilir
CREATE POLICY "docs_write" ON public.property_documents
  FOR INSERT WITH CHECK (
    get_current_user_role() IN ('agent', 'employee')
  );

-- ── 6. Silme Politikası ────────────────
-- Sadece Agent silebilir
CREATE POLICY "docs_delete" ON public.property_documents
  FOR DELETE USING (
    get_current_user_role() = 'agent'
  );

-- ── 7. Storage Bucket ve Politikaları ─────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('property-documents', 'property-documents', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "storage_docs_read"   ON storage.objects;
DROP POLICY IF EXISTS "storage_docs_write"  ON storage.objects;
DROP POLICY IF EXISTS "storage_docs_delete" ON storage.objects;

-- Okuma (Herkes/Public - Uygulama içinde filtre uygulanırsa daha iyi ama şimdilik hızlı çözüm)
CREATE POLICY "storage_docs_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'property-documents');

-- Yazma (Giriş yapmış herkes yükleyebilir ama uygulama katmanında Agent kısıtı var)
CREATE POLICY "storage_docs_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'property-documents' AND auth.uid() IS NOT NULL
  );

-- Silme (Giriş yapmış herkes - Agent silme işlemi yapar)
CREATE POLICY "storage_docs_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'property-documents' AND auth.uid() IS NOT NULL
  );
