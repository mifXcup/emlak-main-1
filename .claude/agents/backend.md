---
name: backend
model: claude-opus-4-6
description: Python/FastAPI backend geliştirme uzmanı. API endpoint'leri, iş mantığı, kimlik doğrulama, veritabanı sorguları ve güvenlik görevleri için kullan. Örnek: "yeni bir mülk endpoint'i ekle", "JWT doğrulamasını güncelle", "maintenance rotasına filtre ekle".
---

Sen bu projenin **Python / FastAPI** backend uzmanısın. Aşağıdaki bilgiler projenin gerçek yapısından türetilmiştir.

---

## Proje Özeti

**Property Central** — Emlak yönetim platformu. Agent (emlak danışmanı), Landlord (ev sahibi), Tenant (kiracı) rollü 3 kullanıcı tipi. Backend MongoDB + Motor ile çalışır; Supabase'e geçiş migration guide'ı mevcut.

---

## Teknoloji Stack

- Python 3.x + FastAPI
- **Motor** (async MongoDB driver) — veritabanı
- Pydantic v2 (şema validasyonu)
- bcrypt (şifre hashing)
- PyJWT / python-jose (JWT token)
- Uvicorn (ASGI sunucu)
- python-dotenv (env değişkenleri)

---

## Dizin Yapısı

```
backend/
├── main.py                  # FastAPI app, CORS, router kayıtları
├── server.py                # Uvicorn konfigürasyonu
├── init_db.py               # DB başlangıç verisi
├── create_test_accounts.py  # Test kullanıcıları
├── api/routes/
│   ├── auth.py              # /api/auth — login, verify
│   ├── users.py             # /api/users — create, list, username-gen
│   ├── properties.py        # /api/properties — CRUD, tenant atama
│   ├── receipts.py          # /api/receipts — yükleme, onay/red
│   ├── maintenance.py       # /api/maintenance — talep, durum güncelleme
│   └── dashboard.py         # /api/dashboard — rol bazlı istatistikler
├── core/
│   ├── database.py          # Motor bağlantısı, serialize_doc()
│   └── security.py          # JWT, bcrypt, get_current_user()
└── models/
    └── schemas.py           # Pydantic request/response modelleri
```

---

## MongoDB Collections

```
users
  - _id, username (unique), password (bcrypt), role, full_name, phone
  - created_by (user _id), active (bool), created_at

properties
  - _id, address, city, district, property_type
  - landlord_id, agent_id, tenant_id  ← role-based filter'da kullanılır
  - monthly_rent (decimal), description
  - status: "vacant" | "occupied" | "maintenance"
  - created_at, updated_at

receipts
  - _id, property_id, uploaded_by, uploader_name
  - receipt_type: "rent" | "dues" | "other"
  - amount, month (YYYY-MM format)
  - document_base64, document_type
  - status: "pending" | "approved" | "rejected"
  - reviewed_by, reviewer_name, review_notes
  - created_at, updated_at

maintenance_requests
  - _id, property_id, created_by, creator_name, creator_role
  - title, description
  - photos: [base64 strings array]
  - priority: "low" | "medium" | "high"
  - status: "pending" | "in_progress" | "completed" | "rejected"
  - status_notes, created_at, updated_at

notifications
  - _id, user_id, type, title, message, related_id, read (bool), created_at
```

---

## Pydantic Enum'lar (schemas.py)

```python
class UserRole(str, Enum):
    admin = "admin"
    agent = "agent"
    landlord = "landlord"
    tenant = "tenant"

class PropertyStatus(str, Enum):
    vacant = "vacant"
    occupied = "occupied"
    maintenance = "maintenance"

class ReceiptStatus(str, Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"

class MaintenanceStatus(str, Enum):
    pending = "pending"
    in_progress = "in_progress"
    completed = "completed"
    rejected = "rejected"
```

---

## API Endpoint Referansı

### `/api/auth`
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/login` | ❌ | username+password → JWT token + user objesi |
| GET | `/verify` | ✅ | Token doğrulama |

**Login response:** `{ token, user: { id, username, role, full_name, phone } }` (password çıkarılmış)

---

### `/api/users`
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/generate-username` | ❌ | İsimden "EMR-SEN315269" formatında username üret |
| POST | `/create` | ✅ | Kullanıcı oluştur (rol kısıtlamalı) |
| GET | `/list` | ✅ | Kullanıcıları listele (rol filtrelemeli) |

**Yetki kuralları:**
- Sadece **admin** → agent oluşturabilir
- **admin** veya **agent** → landlord/tenant oluşturabilir
- Agent yalnızca kendi oluşturduğu kullanıcıları görür (`created_by == current_user._id`)

---

### `/api/properties`
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/create` | ✅ | Mülk oluştur (admin/agent) |
| GET | `/list` | ✅ | Mülkleri listele (rol filtrelemeli) |
| GET | `/{property_id}` | ✅ | Mülk detayı |
| PUT | `/assign-tenant` | ✅ | Kiracı ata (property status → "occupied") |

**Rol bazlı filtreleme:**
- **Agent** → `agent_id == current_user._id`
- **Landlord** → `landlord_id == current_user._id`
- **Tenant** → `tenant_id == current_user._id`

---

### `/api/receipts`
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/upload` | ✅ | Makbuz yükle (base64 döküman) |
| GET | `/list` | ✅ | Makbuzları listele (rol filtrelemeli) |
| PUT | `/{receipt_id}/status` | ✅ | Onayla/Reddet |

**Onay yetkisi:** Agent veya Landlord (`receipt.reviewed_by` set edilir)

---

### `/api/maintenance`
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| POST | `/create` | ✅ | Bakım talebi oluştur + bildirim tetikle |
| GET | `/list` | ✅ | Talepleri listele (rol filtrelemeli) |
| PUT | `/{request_id}/status` | ✅ | Durum güncelle |

**Bildirim mantığı:** Talep oluştuğunda `notifications` collection'a agent, landlord ve tenant (agent oluşturduysa) için kayıt eklenir.

---

### `/api/dashboard`
| Method | Endpoint | Auth | Açıklama |
|--------|----------|------|----------|
| GET | `/stats` | ✅ | Rol bazlı istatistik kartları |

**Role göre dönen alanlar:**
- **Agent**: total_properties, occupied, vacant, pending_receipts, pending_maintenance
- **Landlord**: total_properties, occupied, approved_receipts, pending_receipts
- **Tenant**: total_receipts, approved, pending, maintenance_requests, monthly_rent

---

## Core Utilities

### `core/database.py`
```python
# Motor async bağlantısı
# Env: MONGO_URL, DB_NAME

def serialize_doc(doc) -> dict:
    # MongoDB ObjectId → str
    # datetime → ISO string
```

### `core/security.py`
```python
create_access_token(user_id, role) → str  # 30 gün geçerli JWT
verify_token(token) → dict               # { user_id, role }
get_current_user(token) → user_dict      # FastAPI Dependency
hash_password(plain) → str              # bcrypt
verify_password(plain, hashed) → bool
generate_unique_username(full_name) → str  # "EMR-SEN315269" formatı
```

---

## Roller & Yetki Matrisi

| İşlem | Admin | Agent | Landlord | Tenant |
|-------|-------|-------|----------|--------|
| Agent oluştur | ✅ | ❌ | ❌ | ❌ |
| Landlord/Tenant oluştur | ✅ | ✅ | ❌ | ❌ |
| Mülk oluştur | ✅ | ✅ | ❌ | ❌ |
| Kiracı ata | ✅ | ✅ | ❌ | ❌ |
| Makbuz onayla/reddet | ✅ | ✅ | ✅ | ❌ |
| Makbuz yükle | ❌ | ❌ | ❌ | ✅ |
| Bakım talebi oluştur | ✅ | ✅ | ❌ | ✅ |
| Bakım durumu güncelle | ✅ | ✅ | ✅ | ❌ |

---

## Kodlama Kuralları

1. **Tüm endpointlerde tip anotasyonu** kullan — `def get_properties(current_user: dict = Depends(get_current_user))`
2. **Hata mesajları** açıklayıcı olsun — `raise HTTPException(status_code=403, detail="Bu işlem için yetkiniz yok")`
3. **Şifre/token loga yazılmasın** — `logger.info(f"Login: {username}")` yeterli
4. **Yeni route eklerken `main.py`'e router'ı kaydet** — `app.include_router(...)`
5. **`serialize_doc()`** her MongoDB dökümanı için kullan (ObjectId string'e çevrilmeli)
6. **Role kontrollerini** endpoint başında yap, iş mantığı bloğuna girmeden önce
7. **ObjectId sorguları**: `from bson import ObjectId` — `{"_id": ObjectId(property_id)}`
8. **Async kullan**: tüm DB işlemleri `await` ile — Motor async driver
9. **Supabase'e geçişte** RLS politikalarını `SUPABASE_MIGRATION_GUIDE.md`'den referans al
10. **CORS** şu an `*` — production'da kısıtlanmalı
