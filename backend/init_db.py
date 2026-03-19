"""
Database initialization script
Run this once to create initial admin and agent accounts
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

async def init_database():
    # Connect to MongoDB
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    # Check if admin already exists
    admin_exists = await db.users.find_one({"role": "admin"})
    if admin_exists:
        print("✓ Admin user already exists")
    else:
        # Create admin user
        admin_doc = {
            "username": "admin",
            "password": hash_password("admin123"),
            "role": "admin",
            "full_name": "System Administrator",
            "phone": None,
            "created_by": None,
            "active": True
        }
        result = await db.users.insert_one(admin_doc)
        print(f"✓ Created admin user (ID: {result.inserted_id})")
        print("  Username: admin")
        print("  Password: admin123")
    
    # Check if test agent exists
    agent_exists = await db.users.find_one({"role": "agent", "username": "agent1"})
    if agent_exists:
        print("✓ Test agent already exists")
    else:
        # Get admin ID to set as creator
        admin = await db.users.find_one({"role": "admin"})
        
        # Create test agent
        agent_doc = {
            "username": "agent1",
            "password": hash_password("agent123"),
            "role": "agent",
            "full_name": "Test Agent",
            "phone": "+90 555 123 4567",
            "created_by": str(admin["_id"]) if admin else None,
            "active": True
        }
        result = await db.users.insert_one(agent_doc)
        print(f"✓ Created test agent (ID: {result.inserted_id})")
        print("  Username: agent1")
        print("  Password: agent123")
    
    print("\n✓ Database initialization complete!")
    print("\nYou can now login with:")
    print("  Admin: admin / admin123")
    print("  Agent: agent1 / agent123")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(init_database())
