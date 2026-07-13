"""
NagarSetu — Admin Account Seeder
==================================
Run from the backend/ directory:
    python seed_admins.py

Uses the Supabase service key (from .env) to create BMC ward officer accounts.
Safe to re-run — existing accounts are updated, not duplicated.
"""

import sys
import os

sys.path.append(os.path.dirname(__file__))

from config import settings
from supabase import create_client

# ─────────────────────────────────────────────
#  CONFIGURE YOUR ADMIN ACCOUNTS HERE
#  Format: { ward, email, password, display_name }
# ─────────────────────────────────────────────
ADMINS = [
    {
        "ward": "A",
        "email": "ward.a@nagarsetu.bmc.gov.in",
        "password": "NagarSetu@WardA1",
        "display_name": "Ward A Officer — Colaba",
    },
    {
        "ward": "B",
        "email": "ward.b@nagarsetu.bmc.gov.in",
        "password": "NagarSetu@WardB1",
        "display_name": "Ward B Officer — Mazgaon",
    },
    {
        "ward": "D",
        "email": "ward.d@nagarsetu.bmc.gov.in",
        "password": "NagarSetu@WardD1",
        "display_name": "Ward D Officer — Worli",
    },
    {
        "ward": "K/E",
        "email": "ward.ke@nagarsetu.bmc.gov.in",
        "password": "NagarSetu@WardKE1",
        "display_name": "Ward K/E Officer — Andheri East",
    },
    {
        "ward": "H/W",
        "email": "ward.hw@nagarsetu.bmc.gov.in",
        "password": "NagarSetu@WardHW1",
        "display_name": "Ward H/W Officer — Bandra West",
    },
]
# ─────────────────────────────────────────────


def seed_admin(supabase, admin: dict) -> None:
    email = admin["email"]
    print(f"\n  → Seeding: {email} (Ward {admin['ward']})")

    # Step 1: Create auth user (or update if exists)
    try:
        response = supabase.auth.admin.create_user({
            "email": email,
            "password": admin["password"],
            "email_confirm": True,
            "user_metadata": {
                "role": "bmc_admin",
                "ward": admin["ward"],
                "display_name": admin["display_name"],
            },
        })
        user_id = response.user.id
        print(f"    ✅ Auth user created — ID: {user_id}")

    except Exception as e:
        err = str(e).lower()
        if "already registered" in err or "already been registered" in err:
            print(f"    ⚠️  Already exists — updating password + metadata...")
            users = supabase.auth.admin.list_users()
            target = next((u for u in users if u.email == email), None)
            if not target:
                print(f"    ❌ Could not find existing user {email}")
                return
            supabase.auth.admin.update_user_by_id(
                target.id,
                {
                    "password": admin["password"],
                    "user_metadata": {
                        "role": "bmc_admin",
                        "ward": admin["ward"],
                        "display_name": admin["display_name"],
                    },
                },
            )
            user_id = target.id
            print(f"    ✅ Auth user updated — ID: {user_id}")
        else:
            print(f"    ❌ Unexpected error: {e}")
            return

    # Step 2: Upsert public.profiles row (the trigger may have already done this,
    #          but we force it to ensure role + ward are correct)
    try:
        supabase.table("profiles").upsert({
            "id": user_id,
            "role": "bmc_admin",
            "ward": admin["ward"],
            "display_name": admin["display_name"],
        }).execute()
        print(f"    ✅ Profile synced — role=bmc_admin, ward={admin['ward']}")
    except Exception as e:
        print(f"    ❌ Profile upsert failed: {e}")


def main():
    print("=" * 50)
    print("NagarSetu — Admin Seeder")
    print("=" * 50)

    try:
        supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
        print("✅ Supabase service client initialized")
    except Exception as e:
        print(f"❌ Failed to connect to Supabase: {e}")
        sys.exit(1)

    print(f"\nSeeding {len(ADMINS)} admin account(s)...")
    for admin in ADMINS:
        seed_admin(supabase, admin)

    print("\n" + "=" * 50)
    print("Done! Login credentials:")
    print("=" * 50)
    for a in ADMINS:
        print(f"  Ward {a['ward']:5s} | {a['email']:40s} | {a['password']}")
    print()


if __name__ == "__main__":
    main()
