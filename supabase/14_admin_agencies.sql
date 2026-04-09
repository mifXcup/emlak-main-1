-- 14_admin_agencies.sql
-- Emlakçı Şirketleri (agencies) tablosunun oluşturulması ve user ilişkilendirmesi

-- 1. agencies Tablosunu Oluştur
CREATE TABLE IF NOT EXISTS public.agencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    address TEXT,
    active_regions TEXT[] DEFAULT '{}',
    contact_email TEXT,
    contact_phone TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. users tablosuna agency_id ekle
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS agency_id UUID REFERENCES public.agencies(id) ON DELETE SET NULL;

-- 3. RLS (Row Level Security) Politikaları
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;

-- Eski politikaları sil (eğer varsa)
DROP POLICY IF EXISTS "Admins can view all agencies" ON public.agencies;
DROP POLICY IF EXISTS "Admins can insert agencies" ON public.agencies;
DROP POLICY IF EXISTS "Admins can update agencies" ON public.agencies;
DROP POLICY IF EXISTS "Admins can delete agencies" ON public.agencies;
DROP POLICY IF EXISTS "Users can view their own agency" ON public.agencies;

-- Politikalar
-- Adminler tüm şirketleri görebilir, ekleyebilir, güncelleyebilir ve silebilir.
CREATE POLICY "Admins can view all agencies" 
ON public.agencies FOR SELECT 
USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can insert agencies" 
ON public.agencies FOR INSERT 
WITH CHECK (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can update agencies" 
ON public.agencies FOR UPDATE 
USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can delete agencies" 
ON public.agencies FOR DELETE 
USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- Agent'lar ve Employee'ler kendi şirketlerini görebilir (NOT: auth_id yerine id karşılaştırması kullanılıyor — 15. migration'da düzeltilecek)
CREATE POLICY "Users can view their own agency" 
ON public.agencies FOR SELECT 
USING (
  id = (SELECT agency_id FROM public.users WHERE id = auth.uid())
);

-- Trigger for updated_at on agencies
DROP TRIGGER IF EXISTS handle_updated_at ON public.agencies;

CREATE OR REPLACE FUNCTION public.update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.agencies
FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();
