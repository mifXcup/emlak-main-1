# SUPABASE GEÇİŞ REHBERİ
# Emlak Yönetim Merkezi - Supabase Migration Guide

## 1. SUPABASE HESAP AÇMA

1. https://supabase.com adresine gidin
2. Ücretsiz hesap oluşturun
3. Yeni proje oluşturun
4. Database password'u kaydedin
5. API keys'leri kaydedin (anon key ve service_role key)

---

## 2. DATABASE ŞEMASI (SUPABASE SQL EDITOR'DE ÇALIŞTIRIN)

```sql
-- Users tablosu
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'agent', 'landlord', 'tenant')),
    full_name TEXT NOT NULL,
    phone TEXT,
    created_by UUID REFERENCES users(id),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Properties tablosu
CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    district TEXT NOT NULL,
    property_type TEXT NOT NULL,
    landlord_id UUID REFERENCES users(id),
    agent_id UUID REFERENCES users(id),
    tenant_id UUID REFERENCES users(id),
    monthly_rent DECIMAL(10,2) NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'vacant' CHECK (status IN ('vacant', 'occupied', 'maintenance')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Receipts tablosu
CREATE TABLE receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id),
    uploaded_by UUID REFERENCES users(id),
    uploader_name TEXT,
    receipt_type TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    month TEXT NOT NULL,
    document_base64 TEXT,
    document_type TEXT,
    notes TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by UUID REFERENCES users(id),
    reviewer_name TEXT,
    review_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Maintenance Requests tablosu
CREATE TABLE maintenance_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID REFERENCES properties(id),
    created_by UUID REFERENCES users(id),
    creator_name TEXT,
    creator_role TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    photos TEXT[], -- Array of base64 strings
    priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'rejected')),
    status_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Notifications tablosu
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    related_id UUID,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes (performans için)
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_properties_landlord ON properties(landlord_id);
CREATE INDEX idx_properties_agent ON properties(agent_id);
CREATE INDEX idx_properties_tenant ON properties(tenant_id);
CREATE INDEX idx_receipts_property ON receipts(property_id);
CREATE INDEX idx_receipts_status ON receipts(status);
CREATE INDEX idx_maintenance_property ON maintenance_requests(property_id);
CREATE INDEX idx_maintenance_status ON maintenance_requests(status);
CREATE INDEX idx_notifications_user ON notifications(user_id);
```

---

## 3. BACKEND DEĞİŞİKLİKLERİ

### requirements.txt'e ekleyin:
```
supabase==2.3.4
asyncpg==0.29.0
sqlalchemy==2.0.25
```

### backend/.env dosyasını güncelleyin:
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-role-key
JWT_SECRET_KEY=your-jwt-secret
```

### server.py'yi güncelleyin:
```python
from supabase import create_client, Client
import os
from dotenv import load_dotenv

load_dotenv()

# Supabase client
supabase: Client = create_client(
    os.environ['SUPABASE_URL'],
    os.environ['SUPABASE_SERVICE_KEY']
)

# Örnek kullanım:
# Login
response = supabase.table('users').select('*').eq('username', username).execute()

# Insert
supabase.table('users').insert(user_data).execute()

# Update
supabase.table('properties').update({'status': 'occupied'}).eq('id', property_id).execute()
```

---

## 4. FRONTEND DEĞİŞİKLİKLERİ

### Supabase SDK yükleyin:
```bash
cd /app/frontend
yarn add @supabase/supabase-js
```

### Supabase client oluşturun:
```typescript
// app/lib/supabase.ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

### .env dosyasını güncelleyin:
```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_BACKEND_URL=https://your-backend.com
```

---

## 5. AVANTAJLAR (Supabase ile)

✅ **Otomatik Ölçeklendirme** - Kullanıcı sayısı arttıkça otomatik büyür
✅ **Real-time Güncellemeler** - Anlık bildirimler
✅ **Built-in Authentication** - Hazır auth sistemi
✅ **File Storage** - Fotoğraf ve PDF depolama
✅ **Row Level Security** - Güvenlik kuralları
✅ **Automatic Backups** - Otomatik yedekleme
✅ **Global CDN** - Hızlı erişim
✅ **API Auto-generation** - Otomatik REST API

---

## 6. ÜCRETLENDİRME

**Ücretsiz Plan:**
- 500 MB database
- 1 GB dosya depolama
- 50,000 monthly active users
- Sınırsız API requests

**Pro Plan ($25/ay):**
- 8 GB database
- 100 GB dosya depolama
- 100,000 monthly active users
- Daha hızlı performans

---

## 7. GEÇİŞ ADIMLARI (Özet)

1. ✅ Supabase hesabı aç
2. ✅ SQL şemasını çalıştır
3. ✅ Backend'i Supabase'e bağla
4. ✅ Frontend'i güncelle
5. ✅ Mevcut verileri migrate et
6. ✅ Test et
7. ✅ Deploy et

---

## 8. ALTERNATİFLER

### MongoDB Atlas (Mevcut sistem için):
- MongoDB'u bulutta kullan
- Daha az kod değişikliği
- $0-57/ay arası

### Firebase:
- Google'ın çözümü
- Real-time database
- $0-25/ay arası

### AWS RDS PostgreSQL:
- Tam kontrol
- Daha pahalı
- $15-100+/ay

---

## SONUÇ

Supabase kullanmanızı ÖNERİRİM çünkü:
1. Ücretsiz planı cömert
2. App Store/Play Store için hazır
3. Çoklu kullanıcı desteği
4. Kolay entegrasyon
5. Otomatik ölçeklendirme

Geçiş için yardım ister misiniz?
