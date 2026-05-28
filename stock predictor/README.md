# 📈 AI Stock Prediction System

A full-stack machine learning project that predicts stock prices using Linear Regression, Random Forest, and LSTM neural networks — served via a Flask REST API and a Bootstrap dashboard.

---

## 🗂️ Project Structure

```
stock-prediction/
├── app.py                   # Flask backend (Phase 4)
├── requirements.txt
├── Procfile                 # Render / Heroku deployment
├── data/
│   ├── preprocess.py        # Phase 2 — data collection & feature engineering
│   ├── raw/                 # Downloaded CSVs from Yahoo Finance
│   └── processed/           # Scaled arrays + scalers (.pkl, .npy)
├── models/
│   ├── train.py             # Phase 3 — model training
│   ├── linear_model.pkl     # (generated after training)
│   ├── rf_model.pkl         # (generated after training)
│   └── lstm_model.h5        # (generated after training)
├── notebooks/               # EDA & experiments (use Google Colab / Jupyter)
├── static/
│   ├── css/style.css
│   └── js/main.js
├── templates/
│   └── index.html           # Phase 5 — frontend dashboard
└── tests/
    └── test_api.py          # Phase 6 — pytest unit tests
```

---

## 🚀 Quick Start (Phase 1 — Environment Setup)

```bash
# 1. Clone / create project folder
git init stock-prediction && cd stock-prediction

# 2. Create virtual environment
python -m venv stockenv
source stockenv/bin/activate        # Windows: stockenv\Scripts\activate

# 3. Install all dependencies
pip install -r requirements.txt
```

---

## 📊 Data Collection & Preprocessing (Phase 2)

```bash
python data/preprocess.py
```

- Downloads 5+ years of OHLCV data via **yfinance**
- Adds: MA7, MA21, RSI, MACD, Bollinger Bands, Daily Return
- Normalises with **MinMaxScaler** (saves scaler to `data/processed/`)
- Splits 80/20 chronologically
- Creates LSTM sequences shaped `(samples, 60, features)`

---

## 🤖 Model Training (Phase 3)

```bash
python models/train.py
```

| Model | File saved | Notes |
|---|---|---|
| Linear Regression | `models/linear_model.pkl` | Baseline |
| Random Forest | `models/rf_model.pkl` | Best accuracy/speed balance |
| LSTM | `models/lstm_model.h5` | Requires TensorFlow; use Colab for GPU |

Plots are saved to `models/` (predictions, feature importance, LSTM loss curve).

---

## 🌐 Running the Flask Backend (Phase 4)

```bash
python app.py
# → http://localhost:5000
```

| Endpoint | Method | Description |
|---|---|---|
| `/api/history?symbol=AAPL` | GET | 6-month Close price history |
| `/api/predict` | POST `{symbol, model, days}` | N-day price predictions |
| `/api/indicators?symbol=AAPL` | GET | RSI, MA, Bollinger Bands |

Test with **Postman** or curl:
```bash
curl -X POST http://localhost:5000/api/predict \
  -H "Content-Type: application/json" \
  -d '{"symbol":"TCS.NS","model":"rf","days":5}'
```

---

## 🖥️ Frontend Dashboard (Phase 5)

Visit `http://localhost:5000` after starting Flask.

Features:
- Search any stock symbol (NSE/BSE/US markets)
- 3 model options (Linear / RF / LSTM)
- 3, 5, or 10-day forecast
- Historical + predicted price overlay chart (Chart.js)
- Live RSI, MA crossover, Bollinger Bands indicators
- Mobile responsive via Bootstrap 5

---

## ✅ Running Tests (Phase 6)

```bash
pip install pytest
pytest tests/test_api.py -v
```

---

## ☁️ Deployment (Phase 7)

### Render.com (Free)

```bash
# 1. Push to GitHub
git add . && git commit -m "initial commit" && git push

# 2. On render.com → New Web Service → Connect GitHub repo
# Build command: pip install -r requirements.txt
# Start command: gunicorn app:app
# Set env var: MONGO_URI = <your Atlas URI>
```

### MongoDB Atlas (Free 512MB)

Replace the local MongoDB URI in `app.py`:
```python
MONGO_URI = os.environ.get('MONGO_URI', 'mongodb://localhost:27017/stockdb')
```

---

## 🔮 Future Scope

- Real-time polling via Alpha Vantage API
- Buy/Sell recommendations (+2% threshold)
- Portfolio tracker (multiple stocks)
- Risk metrics: Sharpe Ratio, Volatility
- Email alerts via SendGrid
- AI chatbot with OpenAI API

---

## ⚠️ Disclaimer

> This project is for **educational purposes only**. Stock predictions are not financial advice. Past performance does not guarantee future results.

---

## 📚 Suggested Titles

- *"AI-Based Future Stock Price Prediction Using LSTM"*
- *"Stock Market Forecasting System Using Machine Learning"*
- *"Real-Time Stock Price Forecasting with LSTM and Flask"*
