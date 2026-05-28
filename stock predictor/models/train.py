"""
Phase 3: Model Development
Trains Linear Regression, Random Forest, and LSTM models.
Run: python models/train.py
"""

import os
import numpy as np
import joblib
import matplotlib.pyplot as plt
import warnings
warnings.filterwarnings('ignore')

from sklearn.linear_model    import LinearRegression
from sklearn.ensemble        import RandomForestRegressor
from sklearn.metrics         import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GridSearchCV

os.makedirs('models', exist_ok=True)

SYMBOL   = 'AAPL'          # Change to any processed symbol
SYM_CLEAN = SYMBOL.replace('.', '_')


# ─── Load processed data ──────────────────────────────────────────────────────
def load_data(sym_clean: str):
    X_train = np.load(f'data/processed/{sym_clean}_X_train.npy')
    X_test  = np.load(f'data/processed/{sym_clean}_X_test.npy')
    y_train = np.load(f'data/processed/{sym_clean}_y_train.npy')
    y_test  = np.load(f'data/processed/{sym_clean}_y_test.npy')
    return X_train, X_test, y_train, y_test


def evaluate(name: str, y_true, y_pred):
    mae  = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    r2   = r2_score(y_true, y_pred)
    print(f"\n  [{name}]  MAE={mae:.2f}  RMSE={rmse:.2f}  R²={r2:.4f}")
    return mae, rmse, r2


# ─── 3.1–3.4  Linear Regression ──────────────────────────────────────────────
def train_linear(X_train, X_test, y_train, y_test):
    print("\n── Linear Regression ──────────────────────────────")
    model = LinearRegression()
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    evaluate('Linear Regression', y_test, preds)
    joblib.dump(model, 'models/linear_model.pkl')
    print("  Saved → models/linear_model.pkl")
    plot_predictions('Linear Regression', y_test, preds)
    return model


# ─── 3.5–3.8  Random Forest ──────────────────────────────────────────────────
def train_random_forest(X_train, X_test, y_train, y_test):
    print("\n── Random Forest ──────────────────────────────────")
    rf = RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1)
    rf.fit(X_train, y_train)
    preds = rf.predict(X_test)
    evaluate('Random Forest', y_test, preds)

    # Feature importance (Step 3.6)
    feat_names = ['Open','High','Low','Volume','MA7','MA21','RSI','MACD','Return']
    importances = rf.feature_importances_
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.barh(feat_names, importances, color='steelblue')
    ax.set_title('Random Forest — Feature Importances')
    ax.set_xlabel('Importance')
    plt.tight_layout()
    plt.savefig('models/rf_feature_importance.png', dpi=120)
    plt.close()
    print("  Feature importance plot saved → models/rf_feature_importance.png")

    joblib.dump(rf, 'models/rf_model.pkl')
    print("  Saved → models/rf_model.pkl")
    plot_predictions('Random Forest', y_test, preds)
    return rf


# ─── 3.9–3.14  LSTM ───────────────────────────────────────────────────────────
def train_lstm():
    print("\n── LSTM Neural Network ────────────────────────────")
    try:
        import tensorflow as tf
        from tensorflow.keras.models import Sequential
        from tensorflow.keras.layers import LSTM, Dense, Dropout
        from tensorflow.keras.callbacks import EarlyStopping

        X_train = np.load(f'data/processed/{SYM_CLEAN}_lstm_X_train.npy')
        X_test  = np.load(f'data/processed/{SYM_CLEAN}_lstm_X_test.npy')
        y_train = np.load(f'data/processed/{SYM_CLEAN}_lstm_y_train.npy')
        y_test  = np.load(f'data/processed/{SYM_CLEAN}_lstm_y_test.npy')

        # Step 3.9 – architecture
        model = Sequential([
            LSTM(50, return_sequences=True, input_shape=(X_train.shape[1], X_train.shape[2])),
            Dropout(0.2),
            LSTM(50, return_sequences=False),
            Dropout(0.2),
            Dense(25),
            Dense(1)
        ])
        # Step 3.10
        model.compile(optimizer='adam', loss='mean_squared_error')
        model.summary()

        early_stop = EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)

        # Step 3.11
        history = model.fit(
            X_train, y_train,
            epochs=50,
            batch_size=32,
            validation_split=0.1,
            callbacks=[early_stop],
            verbose=1
        )

        # Step 3.12 – plot loss
        plt.figure(figsize=(8, 4))
        plt.plot(history.history['loss'],     label='Train Loss')
        plt.plot(history.history['val_loss'], label='Val Loss')
        plt.title('LSTM Training Loss')
        plt.xlabel('Epoch')
        plt.ylabel('MSE Loss')
        plt.legend()
        plt.tight_layout()
        plt.savefig('models/lstm_loss.png', dpi=120)
        plt.close()
        print("  Loss plot saved → models/lstm_loss.png")

        # Step 3.13 – predict & evaluate
        preds = model.predict(X_test).flatten()
        evaluate('LSTM', y_test, preds)
        plot_predictions('LSTM', y_test, preds)

        # Step 3.14
        model.save('models/lstm_model.h5')
        print("  Saved → models/lstm_model.h5")

    except ImportError:
        print("  TensorFlow not installed — skipping LSTM training.")
        print("  Install: pip install tensorflow")


def plot_predictions(name: str, y_true, y_pred):
    plt.figure(figsize=(10, 4))
    plt.plot(y_true,  label='Actual',    color='royalblue')
    plt.plot(y_pred,  label='Predicted', color='tomato', alpha=0.8)
    plt.title(f'{name} — Actual vs Predicted ({SYMBOL})')
    plt.xlabel('Days')
    plt.ylabel('Price (USD)')
    plt.legend()
    plt.tight_layout()
    safe = name.lower().replace(' ', '_')
    plt.savefig(f'models/{safe}_predictions.png', dpi=120)
    plt.close()
    print(f"  Prediction plot saved → models/{safe}_predictions.png")


# ─── Main ─────────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    print("=" * 55)
    print("  AI Stock Prediction — Model Training Pipeline")
    print("=" * 55)

    try:
        X_train, X_test, y_train, y_test = load_data(SYM_CLEAN)
    except FileNotFoundError:
        print("\nERROR: Processed data not found.")
        print("Run `python data/preprocess.py` first.\n")
        exit(1)

    train_linear(X_train, X_test, y_train, y_test)
    train_random_forest(X_train, X_test, y_train, y_test)
    train_lstm()

    print("\n✅ Training complete! Models saved to models/")
