/**
 * Mülk ekranlarında paylaşılan sabitler ve yardımcı fonksiyonlar.
 * agent/properties ve landlord/properties'te kopyalanmış kodu ortaklaştırır.
 */

// ─── Placeholder görsel listesi ──────────────────────────────────────────────
export const PROPERTY_IMAGES = [
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=600',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=600',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600',
  'https://images.unsplash.com/photo-1560185893-a55cbc8c57e8?w=600',
  'https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=600',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=600',
  'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=600',
  'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=600',
];

export const getPropertyImage = (index: number): string =>
  PROPERTY_IMAGES[index % PROPERTY_IMAGES.length];

// ─── Durum etiketleri (tutarlı Türkçe) ───────────────────────────────────────
export const getStatusLabel = (status: string): string => {
  switch (status) {
    case 'occupied':    return 'Kirada';
    case 'vacant':      return 'Boş';
    case 'maintenance': return 'Bakımda';
    default:            return status;
  }
};

// ─── Para formatlama ──────────────────────────────────────────────────────────
export const formatCurrency = (amount: number | null | undefined): string =>
  `₺${Number(amount || 0).toLocaleString('tr-TR')}`;

// ─── Kira günü formatlama ────────────────────────────────────────────────────
export const formatRentDay = (day: number): string => {
  const now = new Date();
  const nextPayment = new Date(now.getFullYear(), now.getMonth(), day);
  if (nextPayment < now) nextPayment.setMonth(nextPayment.getMonth() + 1);
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  return `${nextPayment.getDate()} ${months[nextPayment.getMonth()]} ${nextPayment.getFullYear()}`;
};
