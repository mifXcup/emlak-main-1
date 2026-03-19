"""
Create test accounts for all roles
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import bcrypt
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

async def create_test_accounts():
    # Connect to MongoDB
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    # Get agent1 to use as creator
    agent = await db.users.find_one({"username": "agent1"})
    agent_id = str(agent["_id"]) if agent else None
    
    print("Creating test accounts...\n")
    
    # Create Test Landlord
    landlord_exists = await db.users.find_one({"username": "landlord1"})
    if not landlord_exists:
        landlord_doc = {
            "username": "landlord1",
            "password": hash_password("landlord123"),
            "role": "landlord",
            "full_name": "John Smith",
            "phone": "+90 555 111 2222",
            "created_by": agent_id,
            "active": True
        }
        result = await db.users.insert_one(landlord_doc)
        landlord_id = str(result.inserted_id)
        print(f"✅ Created Landlord")
        print(f"   Username: landlord1")
        print(f"   Password: landlord123")
        print(f"   Full Name: John Smith\n")
    else:
        landlord_id = str(landlord_exists["_id"])
        print("✅ Landlord already exists (landlord1/landlord123)\n")
    
    # Create Test Property for the landlord
    property_exists = await db.properties.find_one({"landlord_id": landlord_id})
    if not property_exists:
        property_doc = {
            "address": "456 Test Avenue, Apt 10B",
            "city": "Istanbul",
            "district": "Kadıköy",
            "property_type": "apartment",
            "landlord_id": landlord_id,
            "agent_id": agent_id,
            "monthly_rent": 8500.0,
            "description": "Modern 2-bedroom apartment near metro station",
            "status": "occupied",
            "tenant_id": None,
            "created_at": None,
            "updated_at": None
        }
        result = await db.properties.insert_one(property_doc)
        property_id = str(result.inserted_id)
        print(f"✅ Created Test Property")
        print(f"   Address: 456 Test Avenue, Apt 10B")
        print(f"   City: Istanbul, Kadıköy")
        print(f"   Rent: ₺8,500\n")
    else:
        property_id = str(property_exists["_id"])
        print("✅ Property already exists\n")
    
    # Create Test Tenant
    tenant_exists = await db.users.find_one({"username": "tenant1"})
    if not tenant_exists:
        tenant_doc = {
            "username": "tenant1",
            "password": hash_password("tenant123"),
            "role": "tenant",
            "full_name": "Sarah Johnson",
            "phone": "+90 555 333 4444",
            "created_by": agent_id,
            "active": True
        }
        result = await db.users.insert_one(tenant_doc)
        tenant_id = str(result.inserted_id)
        print(f"✅ Created Tenant")
        print(f"   Username: tenant1")
        print(f"   Password: tenant123")
        print(f"   Full Name: Sarah Johnson\n")
        
        # Assign tenant to property
        await db.properties.update_one(
            {"_id": result.inserted_id if property_exists else property_doc["_id"]},
            {"$set": {"tenant_id": tenant_id, "status": "occupied"}}
        )
        print(f"✅ Tenant assigned to property\n")
    else:
        print("✅ Tenant already exists (tenant1/tenant123)\n")
    
    print("=" * 60)
    print("ALL TEST ACCOUNTS READY!")
    print("=" * 60)
    print("\n📱 LOGIN CREDENTIALS:\n")
    print("1️⃣  ADMIN:")
    print("   Username: admin")
    print("   Password: admin123")
    print("   Role: System Administrator\n")
    
    print("2️⃣  AGENT (Property Manager):")
    print("   Username: agent1")
    print("   Password: agent123")
    print("   Role: Real Estate Agent\n")
    
    print("3️⃣  LANDLORD (Property Owner):")
    print("   Username: landlord1")
    print("   Password: landlord123")
    print("   Role: Property Owner (John Smith)\n")
    
    print("4️⃣  TENANT (Resident):")
    print("   Username: tenant1")
    print("   Password: tenant123")
    print("   Role: Tenant (Sarah Johnson)")
    print("   Property: 456 Test Avenue, Apt 10B\n")
    
    print("=" * 60)
    print("🌐 Access the app at:")
    print("https://emlak-yonetim-6.preview.emergentagent.com")
    print("=" * 60)
    
    client.close()

if __name__ == "__main__":
    asyncio.run(create_test_accounts())
