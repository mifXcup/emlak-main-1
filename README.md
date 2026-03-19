# Property Central - Real Estate Management Ecosystem

A comprehensive mobile application for managing real estate properties with role-based access for Agents, Landlords, and Tenants.

## 🎯 Overview

Property Central is a closed-loop real estate management system that streamlines communication and financial transparency between Property Managers (Agents), Property Owners (Landlords), and Residents (Tenants).

## 👥 User Roles

### Admin
- Manually added to the system
- Can create Agent accounts
- Full system access

### Agent (Property Manager)
- Creates and manages landlord and tenant accounts
- Manages property portfolio
- Approves/rejects rent receipts
- Handles maintenance requests
- Assigns tenants to properties

### Landlord (Property Owner)
- Views their properties
- Monitors occupancy status
- Tracks rental income
- Reviews payment receipts
- Views maintenance requests for their properties

### Tenant (Resident)
- Uploads rent payment receipts (images + PDFs)
- Reports maintenance issues with photos
- Views payment history
- Tracks maintenance request status

## 🔑 Authentication

**Username-based authentication** with unique usernames generated in the format: `EMR-SEN315269`

### Default Credentials

```
Admin:
Username: admin
Password: admin123

Test Agent:
Username: agent1
Password: agent123
```

## 🚀 Features

### Agent Features
- **User Management**: Create landlords and tenants with auto-generated usernames
- **Property Management**: Add properties, assign landlords, assign tenants
- **Receipt Management**: Review and approve/reject rent receipts
- **Maintenance**: Track and manage maintenance requests
- **Dashboard**: Real-time overview of portfolio stats

### Landlord Features
- **Portfolio View**: See all owned properties
- **Rental Tracking**: Monitor income and payment status
- **Receipt Review**: Approve tenant payments
- **Maintenance Oversight**: View property maintenance issues

### Tenant Features
- **Receipt Upload**: Submit rent payments (images or PDFs)
- **Maintenance Reporting**: Report issues with photo evidence
- **Payment History**: Track all submitted receipts
- **Request Tracking**: Monitor maintenance request status

## 📱 Tech Stack

### Frontend
- **Framework**: Expo (React Native)
- **Navigation**: Expo Router (file-based routing)
- **State Management**: AsyncStorage
- **UI Components**: React Native (Native components)
- **Image Handling**: Expo Image Picker
- **Document Handling**: Expo Document Picker

### Backend
- **Framework**: FastAPI
- **Database**: MongoDB
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcrypt
- **File Storage**: Base64 encoding in MongoDB

## 🔐 API Endpoints

### Authentication
- `POST /api/auth/login` - Login with username/password
- `GET /api/auth/verify` - Verify JWT token

### User Management
- `POST /api/users/generate-username` - Generate unique username
- `POST /api/users/create` - Create user (role-based)
- `GET /api/users/list` - List users (filtered by role)

### Property Management
- `POST /api/properties/create` - Create property
- `GET /api/properties/list` - List properties (role-filtered)
- `GET /api/properties/{id}` - Get property details
- `PUT /api/properties/assign-tenant` - Assign tenant to property

### Receipt Management
- `POST /api/receipts/upload` - Upload receipt (base64)
- `GET /api/receipts/list` - List receipts (role-filtered)
- `PUT /api/receipts/{id}/status` - Approve/reject receipt

### Maintenance Requests
- `POST /api/maintenance/create` - Create maintenance request
- `GET /api/maintenance/list` - List requests (role-filtered)
- `PUT /api/maintenance/{id}/status` - Update request status

### Dashboard
- `GET /api/dashboard/stats` - Get role-specific stats

## 🔧 Setup & Installation

### Backend Setup
```bash
cd /app/backend
pip install -r requirements.txt
python init_db.py  # Initialize database with admin and test agent
```

### Frontend Setup
```bash
cd /app/frontend
yarn install
expo start
```

---

**Property Central** - Streamlining real estate management, one property at a time. 🏠
