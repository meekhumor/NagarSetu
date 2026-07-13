import sys
import os
# Add backend to path to reuse config
sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'backend'))

from config import settings
from supabase import create_client

def main():
    print("--- NagarSetu Tech-Auth-Fix ---")
    
    # Initialize service client
    try:
        supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
    except Exception as e:
        print(f"❌ Failed to init Supabase client: {e}")
        return

    email = "admin_tech@mumbai.gov.in"
    password = "Admin_Password_123"
    
    print(f"Target: {email}")
    
    # 1. Create User via Admin API
    try:
        response = supabase.auth.admin.create_user({
            "email": email,
            "password": password,
            "email_confirm": True,
            "user_metadata": {
                "role": "bmc_admin",
                "ward": "A",
                "display_name": "Mumbai Admin Principal"
            }
        })
        
        user = response.user
        if not user:
            print(f"❌ User creation returned empty response: {response}")
            return
            
        user_id = user.id
        print(f"✅ Auth User Created/Found! ID: {user_id}")
        
        # 2. Force Sync Profile
        # The trigger should handle this, but we force it to be 100% sure for the demo
        res = supabase.table("profiles").upsert({
            "id": user_id,
            "role": "bmc_admin",
            "ward": "A",
            "display_name": "Mumbai Admin Principal"
        }).execute()
        
        print(f"✅ Public Profile Synced.")
        print(f"\n--- SUCCESS ---")
        print(f"Login with:")
        print(f"Email: {email}")
        print(f"Password: {password}")
        
    except Exception as e:
        if "already registered" in str(e).lower():
            print(f"⚠️ User already exists. Attempting to update password and metadata...")
            # If user exists, we retrieve by email then update
            users = supabase.auth.admin.list_users()
            target_user = next((u for u in users if u.email == email), None)
            if target_user:
                supabase.auth.admin.update_user_by_id(
                    target_user.id,
                    {
                        "password": password,
                        "user_metadata": {
                            "role": "bmc_admin",
                            "ward": "A",
                            "display_name": "Mumbai Admin Principal"
                        }
                    }
                )
                print(f"✅ User {email} updated with new password and role.")
            else:
                print(f"❌ Could not find user {email} to update.")
        else:
            print(f"❌ Technical error during creation: {e}")

if __name__ == "__main__":
    main()
