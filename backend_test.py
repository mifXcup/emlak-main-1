#!/usr/bin/env python3
"""
Real Estate Management System Backend API Tests
Tests all backend APIs according to the specified test sequence
"""

import requests
import json
import base64
from datetime import datetime
import sys

# Configuration
BASE_URL = "http://localhost:8000/api"
TEST_CREDENTIALS = {
    "admin": {"username": "admin", "password": "admin123"},
    "agent1": {"username": "agent1", "password": "agent123"}
}

# Global variables to store test data
tokens = {}
test_data = {
    "users": {},
    "properties": {},
    "receipts": {},
    "maintenance": {}
}

class TestResult:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
    
    def success(self, message):
        print(f"✅ {message}")
        self.passed += 1
    
    def failure(self, message, details=None):
        print(f"❌ {message}")
        if details:
            print(f"   Details: {details}")
        self.errors.append(f"{message}: {details}" if details else message)
        self.failed += 1
    
    def summary(self):
        total = self.passed + self.failed
        print(f"\n=== TEST SUMMARY ===")
        print(f"Total Tests: {total}")
        print(f"Passed: {self.passed}")
        print(f"Failed: {self.failed}")
        if self.errors:
            print(f"\nERRORS:")
            for error in self.errors:
                print(f"  - {error}")
        return self.failed == 0

def make_request(method, endpoint, data=None, token=None, params=None):
    """Make HTTP request with proper headers"""
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    try:
        if method.upper() == "GET":
            response = requests.get(url, headers=headers, params=params, timeout=30)
        elif method.upper() == "POST":
            response = requests.post(url, headers=headers, json=data, timeout=30)
        elif method.upper() == "PUT":
            response = requests.put(url, headers=headers, json=data, timeout=30)
        else:
            raise ValueError(f"Unsupported method: {method}")
        
        return response
    except requests.exceptions.Timeout:
        print(f"Timeout for {method} {endpoint}")
        return None
    except Exception as e:
        print(f"Request error for {method} {endpoint}: {e}")
        return None

def test_authentication(result):
    """Test authentication endpoints"""
    print("\n=== 1. AUTHENTICATION TESTS ===")
    
    # Test admin login
    response = make_request("POST", "/auth/login", TEST_CREDENTIALS["admin"])
    if response and response.status_code == 200:
        data = response.json()
        if "token" in data and "user" in data:
            tokens["admin"] = data["token"]
            result.success("Admin login successful")
        else:
            result.failure("Admin login missing token or user data", response.text)
    else:
        result.failure("Admin login failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Test agent1 login
    response = make_request("POST", "/auth/login", TEST_CREDENTIALS["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if "token" in data and "user" in data:
            tokens["agent1"] = data["token"]
            test_data["agent1_user"] = data["user"]
            result.success("Agent1 login successful")
        else:
            result.failure("Agent1 login missing token or user data", response.text)
    else:
        result.failure("Agent1 login failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Test invalid credentials
    response = make_request("POST", "/auth/login", {"username": "invalid", "password": "invalid"})
    if response and response.status_code == 401:
        result.success("Invalid login correctly rejected")
    else:
        result.failure("Invalid login not properly rejected", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Test token verification with valid token
    if "admin" in tokens:
        response = make_request("GET", "/auth/verify", token=tokens["admin"])
        if response and response.status_code == 200:
            data = response.json()
            if data.get("valid") == True:
                result.success("Valid token verification successful")
            else:
                result.failure("Valid token verification failed", response.text)
        else:
            result.failure("Valid token verification request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Test token verification with invalid token
    response = make_request("GET", "/auth/verify", token="invalid_token")
    if response and response.status_code == 401:
        result.success("Invalid token correctly rejected")
    else:
        result.failure("Invalid token not properly rejected", f"Status: {response.status_code if response else 'Connection Error'}")

def test_user_management(result):
    """Test user management endpoints"""
    print("\n=== 2. USER MANAGEMENT TESTS ===")
    
    if "agent1" not in tokens:
        result.failure("Cannot test user management - agent1 token not available")
        return
    
    # Generate username for first landlord
    response = make_request("POST", "/users/generate-username", 
                          {"full_name": "Emir Şenocak"}, 
                          token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if "username" in data and len(data["username"]) > 3:
            test_data["landlord1_username"] = data["username"]
            result.success(f"Username generation successful: {data['username']}")
        else:
            result.failure("Username generation format incorrect", response.text)
    else:
        result.failure("Username generation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Create first landlord
    if "landlord1_username" in test_data:
        landlord1_data = {
            "username": test_data["landlord1_username"],
            "password": "test123",
            "role": "landlord",
            "full_name": "Emir Şenocak"
        }
        response = make_request("POST", "/users/create", landlord1_data, token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            if data.get("success") and "user_id" in data:
                test_data["landlord1_id"] = data["user_id"]
                result.success(f"First landlord created: {data['user_id']}")
            else:
                result.failure("First landlord creation response invalid", response.text)
        else:
            result.failure("First landlord creation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Generate and create second landlord
    response = make_request("POST", "/users/generate-username", 
                          {"full_name": "Ayşe Yılmaz"}, 
                          token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        landlord2_data = {
            "username": data["username"],
            "password": "test123",
            "role": "landlord", 
            "full_name": "Ayşe Yılmaz"
        }
        response = make_request("POST", "/users/create", landlord2_data, token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            if data.get("success") and "user_id" in data:
                test_data["landlord2_id"] = data["user_id"]
                result.success(f"Second landlord created: {data['user_id']}")
            else:
                result.failure("Second landlord creation response invalid", response.text)
        else:
            result.failure("Second landlord creation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Generate and create tenant
    response = make_request("POST", "/users/generate-username", 
                          {"full_name": "Mehmet Demir"}, 
                          token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        tenant_data = {
            "username": data["username"],
            "password": "test123",
            "role": "tenant",
            "full_name": "Mehmet Demir"
        }
        response = make_request("POST", "/users/create", tenant_data, token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            if data.get("success") and "user_id" in data:
                test_data["tenant_id"] = data["user_id"]
                test_data["tenant_username"] = tenant_data["username"]
                result.success(f"Tenant created: {data['user_id']}")
            else:
                result.failure("Tenant creation response invalid", response.text)
        else:
            result.failure("Tenant creation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # List landlords
    response = make_request("GET", "/users/list", token=tokens["agent1"], params={"role": "landlord"})
    if response and response.status_code == 200:
        data = response.json()
        if "users" in data and len(data["users"]) >= 1:
            result.success(f"Landlord list retrieved: {len(data['users'])} landlords")
        else:
            result.failure("Landlord list incomplete", response.text)
    else:
        result.failure("Landlord list request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # List tenants
    response = make_request("GET", "/users/list", token=tokens["agent1"], params={"role": "tenant"})
    if response and response.status_code == 200:
        data = response.json()
        if "users" in data and len(data["users"]) >= 1:
            result.success(f"Tenant list retrieved: {len(data['users'])} tenants")
        else:
            result.failure("Tenant list incomplete", response.text)
    else:
        result.failure("Tenant list request failed", f"Status: {response.status_code if response else 'Connection Error'}")

def test_property_management(result):
    """Test property management endpoints"""
    print("\n=== 3. PROPERTY MANAGEMENT TESTS ===")
    
    if "agent1" not in tokens or "landlord1_id" not in test_data:
        result.failure("Cannot test property management - prerequisites not met")
        return
    
    # Create first property
    property1_data = {
        "address": "123 Main St",
        "city": "Istanbul", 
        "district": "Kadıköy",
        "property_type": "apartment",
        "landlord_id": test_data["landlord1_id"],
        "monthly_rent": 5000
    }
    response = make_request("POST", "/properties/create", property1_data, token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if data.get("success") and "property_id" in data:
            test_data["property1_id"] = data["property_id"]
            result.success(f"First property created: {data['property_id']}")
        else:
            result.failure("First property creation response invalid", response.text)
    else:
        result.failure("First property creation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Create second property 
    if "landlord2_id" in test_data:
        property2_data = {
            "address": "456 Park Ave",
            "city": "Ankara",
            "district": "Çankaya", 
            "property_type": "house",
            "landlord_id": test_data["landlord2_id"],
            "monthly_rent": 8000
        }
        response = make_request("POST", "/properties/create", property2_data, token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            if data.get("success") and "property_id" in data:
                test_data["property2_id"] = data["property_id"]
                result.success(f"Second property created: {data['property_id']}")
            else:
                result.failure("Second property creation response invalid", response.text)
        else:
            result.failure("Second property creation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # List properties
    response = make_request("GET", "/properties/list", token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if "properties" in data and len(data["properties"]) >= 1:
            result.success(f"Property list retrieved: {len(data['properties'])} properties")
        else:
            result.failure("Property list empty or invalid", response.text)
    else:
        result.failure("Property list request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Get first property details
    if "property1_id" in test_data:
        response = make_request("GET", f"/properties/{test_data['property1_id']}", token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            if "_id" in data and data["address"] == "123 Main St":
                result.success("Property details retrieved successfully")
            else:
                result.failure("Property details incorrect", response.text)
        else:
            result.failure("Property details request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Assign tenant to first property
    if "property1_id" in test_data and "tenant_id" in test_data:
        assign_data = {
            "property_id": test_data["property1_id"],
            "tenant_id": test_data["tenant_id"]
        }
        response = make_request("PUT", "/properties/assign-tenant", assign_data, token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            if data.get("success"):
                result.success("Tenant assigned to property successfully")
            else:
                result.failure("Tenant assignment response invalid", response.text)
        else:
            result.failure("Tenant assignment failed", f"Status: {response.status_code if response else 'Connection Error'}")

def test_receipt_management(result):
    """Test receipt management endpoints"""
    print("\n=== 4. RECEIPT MANAGEMENT TESTS (AS TENANT) ===")
    
    if "tenant_username" not in test_data or "property1_id" not in test_data:
        result.failure("Cannot test receipt management - prerequisites not met")
        return
    
    # Login as tenant
    tenant_login = {"username": test_data["tenant_username"], "password": "test123"}
    response = make_request("POST", "/auth/login", tenant_login)
    if response and response.status_code == 200:
        data = response.json()
        if "token" in data:
            tokens["tenant"] = data["token"]
            result.success("Tenant login successful")
        else:
            result.failure("Tenant login missing token", response.text)
    else:
        result.failure("Tenant login failed", f"Status: {response.status_code if response else 'Connection Error'}")
        return
    
    # Upload receipt
    receipt_data = {
        "property_id": test_data["property1_id"],
        "receipt_type": "rent",
        "amount": 5000,
        "month": "2025-07", 
        "document_base64": "test_base64_string",
        "document_type": "image/jpeg"
    }
    response = make_request("POST", "/receipts/upload", receipt_data, token=tokens["tenant"])
    if response and response.status_code == 200:
        data = response.json()
        if data.get("success") and "receipt_id" in data:
            test_data["receipt_id"] = data["receipt_id"]
            result.success(f"Receipt uploaded: {data['receipt_id']}")
        else:
            result.failure("Receipt upload response invalid", response.text)
    else:
        result.failure("Receipt upload failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # List receipts as tenant
    response = make_request("GET", "/receipts/list", token=tokens["tenant"])
    if response and response.status_code == 200:
        data = response.json()
        if "receipts" in data and len(data["receipts"]) >= 1:
            result.success(f"Tenant receipts retrieved: {len(data['receipts'])} receipts")
        else:
            result.failure("Tenant receipts list empty or invalid", response.text)
    else:
        result.failure("Tenant receipts list request failed", f"Status: {response.status_code if response else 'Connection Error'}")

def test_receipt_approval(result):
    """Test receipt approval endpoints"""
    print("\n=== 5. RECEIPT APPROVAL TESTS (AS AGENT) ===")
    
    if "agent1" not in tokens or "receipt_id" not in test_data:
        result.failure("Cannot test receipt approval - prerequisites not met")
        return
    
    # List pending receipts as agent
    response = make_request("GET", "/receipts/list", token=tokens["agent1"], params={"status": "pending"})
    if response and response.status_code == 200:
        data = response.json()
        if "receipts" in data and len(data["receipts"]) >= 1:
            result.success(f"Pending receipts retrieved: {len(data['receipts'])} receipts")
        else:
            result.failure("Pending receipts list empty", response.text)
    else:
        result.failure("Pending receipts list request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Approve receipt
    approve_data = {
        "status": "approved",
        "notes": "Payment verified"
    }
    response = make_request("PUT", f"/receipts/{test_data['receipt_id']}/status", approve_data, token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if data.get("success"):
            result.success("Receipt approved successfully")
        else:
            result.failure("Receipt approval response invalid", response.text)
    else:
        result.failure("Receipt approval failed", f"Status: {response.status_code if response else 'Connection Error'}")

def test_maintenance_requests(result):
    """Test maintenance request endpoints"""
    print("\n=== 6. MAINTENANCE REQUEST TESTS (AS TENANT) ===")
    
    if "tenant" not in tokens or "property1_id" not in test_data:
        result.failure("Cannot test maintenance requests - prerequisites not met")
        return
    
    # Create maintenance request
    maintenance_data = {
        "property_id": test_data["property1_id"],
        "title": "Leaking pipe",
        "description": "Kitchen sink is leaking",
        "photos": ["base64_photo1"],
        "priority": "high"
    }
    response = make_request("POST", "/maintenance/create", maintenance_data, token=tokens["tenant"])
    if response and response.status_code == 200:
        data = response.json()
        if data.get("success") and "request_id" in data:
            test_data["maintenance_id"] = data["request_id"]
            result.success(f"Maintenance request created: {data['request_id']}")
        else:
            result.failure("Maintenance request creation response invalid", response.text)
    else:
        result.failure("Maintenance request creation failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # List maintenance requests as tenant
    response = make_request("GET", "/maintenance/list", token=tokens["tenant"])
    if response and response.status_code == 200:
        data = response.json()
        if "maintenance_requests" in data and len(data["maintenance_requests"]) >= 1:
            result.success(f"Tenant maintenance requests retrieved: {len(data['maintenance_requests'])} requests")
        else:
            result.failure("Tenant maintenance requests list empty", response.text)
    else:
        result.failure("Tenant maintenance requests list request failed", f"Status: {response.status_code if response else 'Connection Error'}")

def test_maintenance_management(result):
    """Test maintenance management endpoints"""
    print("\n=== 7. MAINTENANCE MANAGEMENT TESTS (AS AGENT) ===")
    
    if "agent1" not in tokens or "maintenance_id" not in test_data:
        result.failure("Cannot test maintenance management - prerequisites not met")
        return
    
    # List maintenance requests as agent
    response = make_request("GET", "/maintenance/list", token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if "maintenance_requests" in data and len(data["maintenance_requests"]) >= 1:
            result.success(f"Agent maintenance requests retrieved: {len(data['maintenance_requests'])} requests")
        else:
            result.failure("Agent maintenance requests list empty", response.text)
    else:
        result.failure("Agent maintenance requests list request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Update maintenance status
    update_data = {
        "status": "in_progress",
        "notes": "Plumber scheduled"
    }
    response = make_request("PUT", f"/maintenance/{test_data['maintenance_id']}/status", update_data, token=tokens["agent1"])
    if response and response.status_code == 200:
        data = response.json()
        if data.get("success"):
            result.success("Maintenance status updated successfully")
        else:
            result.failure("Maintenance status update response invalid", response.text)
    else:
        result.failure("Maintenance status update failed", f"Status: {response.status_code if response else 'Connection Error'}")

def test_dashboard_stats(result):
    """Test dashboard stats endpoints"""
    print("\n=== 8. DASHBOARD STATS TESTS ===")
    
    # Test agent stats
    if "agent1" in tokens:
        response = make_request("GET", "/dashboard/stats", token=tokens["agent1"])
        if response and response.status_code == 200:
            data = response.json()
            required_fields = ["total_properties", "occupied_properties", "vacant_properties", "pending_receipts", "pending_maintenance"]
            if all(field in data for field in required_fields):
                result.success("Agent dashboard stats retrieved successfully")
            else:
                result.failure("Agent dashboard stats missing required fields", response.text)
        else:
            result.failure("Agent dashboard stats request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Test tenant stats  
    if "tenant" in tokens:
        response = make_request("GET", "/dashboard/stats", token=tokens["tenant"])
        if response and response.status_code == 200:
            data = response.json()
            if "total_receipts" in data or "message" in data:  # Tenant might not have property assigned
                result.success("Tenant dashboard stats retrieved successfully")
            else:
                result.failure("Tenant dashboard stats invalid format", response.text)
        else:
            result.failure("Tenant dashboard stats request failed", f"Status: {response.status_code if response else 'Connection Error'}")
    
    # Login and test landlord stats
    if "landlord1_username" in test_data:
        landlord_login = {"username": test_data["landlord1_username"], "password": "test123"}
        response = make_request("POST", "/auth/login", landlord_login)
        if response and response.status_code == 200:
            data = response.json()
            if "token" in data:
                tokens["landlord"] = data["token"]
                
                # Get landlord stats
                response = make_request("GET", "/dashboard/stats", token=tokens["landlord"])
                if response and response.status_code == 200:
                    data = response.json()
                    required_fields = ["total_properties", "occupied_properties", "approved_receipts", "pending_receipts"]
                    if all(field in data for field in required_fields):
                        result.success("Landlord dashboard stats retrieved successfully")
                    else:
                        result.failure("Landlord dashboard stats missing required fields", response.text)
                else:
                    result.failure("Landlord dashboard stats request failed", f"Status: {response.status_code if response else 'Connection Error'}")
            else:
                result.failure("Landlord login missing token", response.text)
        else:
            result.failure("Landlord login failed", f"Status: {response.status_code if response else 'Connection Error'}")

def main():
    """Main test runner"""
    print("🚀 Starting Real Estate Management System Backend API Tests")
    print(f"Testing against: {BASE_URL}")
    
    result = TestResult()
    
    # Run all test suites in sequence
    test_authentication(result)
    test_user_management(result)
    test_property_management(result)
    test_receipt_management(result)
    test_receipt_approval(result)
    test_maintenance_requests(result)
    test_maintenance_management(result)
    test_dashboard_stats(result)
    
    # Print final summary
    success = result.summary()
    
    print(f"\n=== TEST DATA COLLECTED ===")
    for key, value in test_data.items():
        print(f"{key}: {value}")
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())