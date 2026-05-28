"""
Phase 2: Data Collection & Preprocessing
Run: python data/preprocess.py
"""

import os
import numpy as np
import pandas as pd
import yfinance as yf
from sklearn.preprocessing import MinMaxScaler
import joblib
import warnings
warnings.filterwarnings('ignore')

# ── Config ──────────────────────────────────────────────────────────────────
STOCKS      = ['TCS.NS', 'INFY.NS', 'RELIANCE.NS', 'AAPL', 'TSLA']
START_DATE  = '2018-01-01'
END_DATE    = '2024-01-01'
SEQUENCE_LEN = 60            # LSTM lookback window
TRAIN_RATIO  = 0.8

os.makedirs('data/raw',       exist_ok=True)
os.makedirs('data/processed', exist_ok=True)


def download_stock(symbol: str) -> pd.DataFrame:
    print(f"  Downloading {symbol}...")
    df = yf.download(symbol, start=START_DATE, end=END_DATE, auto_adjust=True)
    df.to_csv(f'data/raw/{symbol.replace(".", "_")}.csv')
    print(f"  Saved {len(df)} rows to data/raw/{symbol.replace('.','_')}.csv")
    return df


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """Add technical indicators as features."""
    df = df[['Open', 'High', 'Low', 'Close', 'Volume']].copy()
    df.ffill(inplace=True)                        # Step 2.4 – handle nulls

    # Moving averages (Step 2.5)
    df['MA7']  = df['Close'].rolling(7).mean()
    df['MA21'] = df['Close'].rolling(21).mean()

    # RSI
    delta = df['Close'].diff()
    gain  = delta.clip(lower=0).rolling(14).mean()
    loss  = (-delta.clip(upper=0)).rolling(14).mean()
    rs    = gain / loss.replace(0, np.nan)
    df['RSI']  = 100 - (100 / (1 + rs))

    # MACD
    ema12 = df['Close'].ewm(span=12, adjust=False).mean()
    ema26 = df['Close'].ewm(span=26, adjust=False).mean()
    df['MACD']        = ema12 - ema26
    df['MACD_signal'] = df['MACD'].ewm(span=9, adjust=False).mean()

    # Bollinger Bands
    df['BB_mid']    = df['Close'].rolling(20).mean()
    rolling_std     = df['Close'].rolling(20).std()
    df['BB_upper']  = df['BB_mid'] + 2 * rolling_std
    df['BB_lower']  = df['BB_mid'] - 2 * rolling_std

    # Daily return
    df['Return'] = df['Close'].pct_change()

    df.dropna(inplace=True)
    return df


def split_and_scale(df: pd.DataFrame, symbol: str):
    """Normalise, split, and save processed data + scaler."""
    feature_cols = ['Open', 'High', 'Low', 'Volume',
                    'MA7', 'MA21', 'RSI', 'MACD', 'Return']
    target_col   = 'Close'

    X = df[feature_cols].values
    y = df[target_col].values

    split   = int(len(X) * TRAIN_RATIO)
    X_train, X_test = X[:split], X[split:]
    y_train, y_test = y[:split], y[split:]

    # Step 2.6 – MinMaxScaler
    scaler = MinMaxScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s  = scaler.transform(X_test)

    sym_clean = symbol.replace('.', '_')
    joblib.dump(scaler, f'data/processed/{sym_clean}_scaler.pkl')

    np.save(f'data/processed/{sym_clean}_X_train.npy', X_train_s)
    np.save(f'data/processed/{sym_clean}_X_test.npy',  X_test_s)
    np.save(f'data/processed/{sym_clean}_y_train.npy', y_train)
    np.save(f'data/processed/{sym_clean}_y_test.npy',  y_test)

    print(f"  Train: {X_train_s.shape}, Test: {X_test_s.shape}")
    return X_train_s, X_test_s, y_train, y_test, scaler


def make_lstm_sequences(X_scaled, y, seq_len=SEQUENCE_LEN):
    """Step 2.7 – reshape to (samples, timesteps, features) for LSTM."""
    Xs, ys = [], []
    for i in range(seq_len, len(X_scaled)):
        Xs.append(X_scaled[i - seq_len:i])
        ys.append(y[i])
    return np.array(Xs), np.array(ys)


if __name__ == '__main__':
    print("=" * 55)
    print("  AI Stock Prediction — Data Preprocessing Pipeline")
    print("=" * 55)
    for sym in STOCKS:
        print(f"\n[{sym}]")
        try:
            df = download_stock(sym)
            df = add_features(df)
            print(f"  After feature engineering: {df.shape}")
            X_tr, X_te, y_tr, y_te, scaler = split_and_scale(df, sym)
            # LSTM sequences for training notebook
            Xl_tr, yl_tr = make_lstm_sequences(X_tr)
            Xl_te, yl_te = make_lstm_sequences(X_te)
            sym_clean = sym.replace('.', '_')
            np.save(f'data/processed/{sym_clean}_lstm_X_train.npy', Xl_tr)
            np.save(f'data/processed/{sym_clean}_lstm_y_train.npy', yl_tr)
            np.save(f'data/processed/{sym_clean}_lstm_X_test.npy',  Xl_te)
            np.save(f'data/processed/{sym_clean}_lstm_y_test.npy',  yl_te)
            print(f"  LSTM sequences — X_train: {Xl_tr.shape}")
        except Exception as e:
            print(f"  ERROR: {e}")
    print("\nAll done! Check data/raw/ and data/processed/")
