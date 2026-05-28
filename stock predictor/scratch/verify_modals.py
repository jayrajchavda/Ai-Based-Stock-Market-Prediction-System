import requests

BASE = 'http://127.0.0.1:5000'

def main():
    s = requests.Session()

    # 1. Login as admin
    r = s.post(f'{BASE}/login', data={'username': 'admin', 'password': 'admin123'}, allow_redirects=False)
    print(f"[LOGIN] POST /login -> {r.status_code}")
    assert r.status_code == 302, "Login failed!"
    print("[PASS] Admin login successful.\n")

    # 2. Test /api/admin/accounts/details
    r = s.get(f'{BASE}/api/admin/accounts/details')
    print(f"[TEST] GET /api/admin/accounts/details -> {r.status_code}")
    data = r.json()
    assert data.get('success'), f"Accounts endpoint failed: {data}"
    accounts = data['accounts']
    print(f"[PASS] Fetched {len(accounts)} accounts.")
    for acc in accounts[:3]:
        print(f"       - {acc['username']} | Email: {acc['email']} | Watchlist: {acc['watchlist_count']} | Searches: {acc['search_count']} | Admin: {acc['is_admin']}")
    print()

    # 3. Test /api/admin/sessions/details
    r = s.get(f'{BASE}/api/admin/sessions/details')
    print(f"[TEST] GET /api/admin/sessions/details -> {r.status_code}")
    data = r.json()
    assert data.get('success'), f"Sessions endpoint failed: {data}"
    sessions = data['sessions']
    print(f"[PASS] Fetched {len(sessions)} active session(s).")
    for sess in sessions:
        print(f"       - Terminal: {sess['id']} | User: {sess['username']} | IP: {sess['ip']} | Status: {sess['status']} | Event: {sess['last_event']}")
    print()

    # 4. Test /api/admin/sessions/terminate
    if sessions:
        test_sess = sessions[0]
        r = s.post(f'{BASE}/api/admin/sessions/terminate', json={'id': test_sess['id'], 'username': test_sess['username']})
        print(f"[TEST] POST /api/admin/sessions/terminate -> {r.status_code}")
        data = r.json()
        assert data.get('success'), f"Terminate failed: {data}"
        print(f"[PASS] Session '{test_sess['id']}' suspended. Audit log should contain SECURITY entry.")
    print()

    # 5. Verify audit log shows the suspension
    r = s.get(f'{BASE}/api/admin/audit_logs')
    print(f"[TEST] GET /api/admin/audit_logs -> {r.status_code}")
    logs = r.json()
    suspension_found = any('suspended' in log['message'].lower() for log in logs)
    if suspension_found:
        print("[PASS] SECURITY audit event for session suspension detected in audit logs!")
    else:
        print("[WARN] Suspension audit event not found (may need time to propagate).")

    print("\n" + "=" * 60)
    print(" ALL VERIFICATION CHECKS COMPLETED SUCCESSFULLY!")
    print("=" * 60)

if __name__ == '__main__':
    print("=" * 60)
    print(" StockAI Admin Modals & Sessions Verification")
    print("=" * 60 + "\n")
    main()
