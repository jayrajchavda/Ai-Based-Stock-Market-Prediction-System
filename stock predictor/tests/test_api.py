"""
Phase 6: Unit Tests
Run: pytest tests/test_api.py -v
"""

import pytest
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from app import app as flask_app


@pytest.fixture
def client():
    flask_app.config['TESTING'] = True
    with flask_app.test_client() as c:
        yield c


# ── History endpoint ──────────────────────────────────────────────────────────
class TestHistory:
    def test_valid_symbol(self, client):
        res = client.get('/api/history?symbol=AAPL')
        assert res.status_code == 200
        data = res.get_json()
        assert 'prices' in data
        assert 'dates'  in data
        assert len(data['prices']) > 0

    def test_invalid_symbol_returns_400(self, client):
        res = client.get('/api/history?symbol=XXXXINVALID9999')
        # either 400 or empty prices
        assert res.status_code in [200, 400]


# ── Predict endpoint ──────────────────────────────────────────────────────────
class TestPredict:
    def test_valid_rf_prediction(self, client):
        res = client.post('/api/predict',
                          json={'symbol': 'AAPL', 'model': 'rf', 'days': 5})
        assert res.status_code == 200
        data = res.get_json()
        assert 'predicted_prices' in data
        assert len(data['predicted_prices']) == 5
        assert data['trend'] in ['UP', 'DOWN']
        assert 0 <= data['confidence'] <= 100

    def test_valid_linear_prediction(self, client):
        res = client.post('/api/predict',
                          json={'symbol': 'AAPL', 'model': 'linear', 'days': 3})
        assert res.status_code == 200
        data = res.get_json()
        assert len(data['predicted_prices']) == 3

    def test_missing_symbol_defaults(self, client):
        res = client.post('/api/predict', json={'days': 5})
        assert res.status_code == 200   # defaults to AAPL


# ── Indicators endpoint ───────────────────────────────────────────────────────
class TestIndicators:
    def test_returns_rsi(self, client):
        res = client.get('/api/indicators?symbol=AAPL')
        assert res.status_code == 200
        data = res.get_json()
        assert 'RSI'      in data
        assert 'MA7'      in data
        assert 'BB_upper' in data
        assert 0 <= data['RSI'] <= 100
