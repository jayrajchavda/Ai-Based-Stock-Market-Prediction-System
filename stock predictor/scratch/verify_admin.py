import requests

def test_authenticated_admin_flow():
    # Use requests.Session to persist login cookies
    session = requests.Session()
    
    # 1. Login as default admin
    login_url = 'http://127.0.0.1:5000/login'
    login_data = {
        'username': 'admin',
        'password': 'admin123'
    }
    
    try:
        # Perform POST to login
        r_login = session.post(login_url, data=login_data, allow_redirects=False)
        print(f"[TEST] POST /login -> Status: {r_login.status_code}")
        if r_login.status_code == 302:
            print("[PASS] Login successful! Redirect received.")
        else:
            print(f"[FAIL] Login failed! Status: {r_login.status_code}")
            return
            
        # 2. Query authenticated /api/ipo
        r_ipo = session.get('http://127.0.0.1:5000/api/ipo')
        print(f"[TEST] Authenticated GET /api/ipo -> Status: {r_ipo.status_code}")
        if r_ipo.status_code == 200:
            try:
                ipos = r_ipo.json()
                print(f"[PASS] Successfully fetched {len(ipos)} IPOs from SQLite database!")
                for idx, ipo in enumerate(ipos[:3]):
                    print(f"       - IPO #{idx+1}: {ipo['name']} ({ipo['symbol']}) - Status: {ipo['status']}, Price: {ipo['price_band']}, GMP: {ipo['gmp']}")
            except Exception as e:
                print(f"[FAIL] Failed parsing IPO response JSON: {str(e)}")
        else:
            print(f"[FAIL] Failed to fetch IPO data: {r_ipo.status_code}")
            
        # 3. Query authenticated /api/admin/metrics
        r_metrics = session.get('http://127.0.0.1:5000/api/admin/metrics')
        print(f"[TEST] Authenticated GET /api/admin/metrics -> Status: {r_metrics.status_code}")
        if r_metrics.status_code == 200:
            try:
                metrics = r_metrics.json()
                print("[PASS] System Health Metrics parsed successfully!")
                print(f"       - Registered Accounts: {metrics.get('total_users')}")
                print(f"       - Database size: {metrics.get('db_size')}")
                print(f"       - Active online sessions: {metrics.get('active_sessions')}")
                print(f"       - Gemini Proxy Status: {metrics.get('gemini_proxy_allowed')}")
            except Exception as e:
                print(f"[FAIL] Failed parsing Metrics response JSON: {str(e)}")
        else:
            print(f"[FAIL] Failed to fetch metrics: {r_metrics.status_code}")

    except Exception as e:
        print(f"[ERROR] Connection failed: {str(e)}")

if __name__ == '__main__':
    print("=" * 60)
    print(" StockAI Authenticated Admin Verification Checks")
    print("=" * 60)
    test_authenticated_admin_flow()
    print("=" * 60)
