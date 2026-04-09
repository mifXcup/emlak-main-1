-- ═══════════════════════════════════════════════════════════════
-- BHP GROUP TEST VERİSİ — 10 MÜLK (Düzce / Merkez)
-- Supabase SQL Editor'de çalıştırın
-- ═══════════════════════════════════════════════════════════════

-- Ev sahibi ID'sini al
DO $$
DECLARE
  landlord_uuid UUID;
BEGIN
  SELECT id INTO landlord_uuid FROM users WHERE username IN ('landlord1','evsahibi') ORDER BY CASE WHEN username='landlord1' THEN 0 ELSE 1 END LIMIT 1;
  
  INSERT INTO properties (address, city, district, property_type, landlord_id, monthly_rent, rent_day, description, status) VALUES
    ('Tuva Evleri, Üniversite Bölgesi, Ara Kat', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 10500, 10, 'Tuva Evleri, Eşyalı, Ara Kat, Üniv.Bölg. Kiralık Daire', 'occupied'),
    ('Hastaneye Yürüme Mesafesi, Güney Cephe', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 15000, 5, 'Hastaneye Yürüme Mesafesi! Güney Cephe! 2+1 Eşyasız!', 'vacant'),
    ('Safir Sitesi, Bölgenin En Huzurlu Sitesi', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 10000, 1, 'Safir Sitesi! Bölgenin En Huzurlu Sitesi! 2+1 Kiralık!', 'occupied'),
    ('Geniş Kullanım Alanlı, Lüks ve Temiz Eşya', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 18000, 15, 'Geniş Kullanım Alanı, Lüks ve Temiz Eşya! Ara Kat!', 'occupied'),
    ('Üni Bölgesi Güzelvadi Sitesi', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 8500, 10, 'Üni Bölgesi! Güzelvadi Sitesi! Eşyasız Kiralık 1+1!', 'vacant'),
    ('Sıfır Bina, Kafeler Bölgesi', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 16000, 1, 'Sıfır Bina! Sıfır Daire! Kafeler Bölgesi! 1+1 Daire!', 'vacant'),
    ('Site İçi, Temiz Eşyalı', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 11500, 20, 'Ara Kat! Site İçi! Temiz Eşyalı 1+1 Kiralık Daire!', 'occupied'),
    ('Vadi 1923, Araştırma Hastanesi Karşısı', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 13500, 10, 'Vadi 1923! Araştırma Hastanesi Karşısı! Temiz Eşyalı 1+1!', 'maintenance'),
    ('Uygun Fiyat, Yerden Isıtma', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 10500, 5, 'Uygun Fiyat, Yerden Isıtma, Eşyalı 1+1!', 'occupied'),
    ('GreenPark, Ebeveyn Banyolu', 'Düzce', 'Merkez', 'apartment', landlord_uuid, 21000, 1, 'GreenPark! Sıfır Daire! Ebeveyn Banyolu, 3+1 Daire!', 'vacant');
END $$;

