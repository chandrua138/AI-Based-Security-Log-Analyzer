import os
import pickle
from analyzer import load_logs, detect_anomalies


def train_model(csv_path: str, model_path: str) -> str:
    records = load_logs(csv_path)
    predictions = detect_anomalies(records)

    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    with open(model_path, "wb") as handle:
        pickle.dump(predictions, handle)

    return model_path


if __name__ == "__main__":
    csv_path = os.path.join(os.path.dirname(__file__), "logs", "sample_logs.csv")
    model_path = os.path.join(os.path.dirname(__file__), "model", "anomaly_model.pkl")
    train_model(csv_path, model_path)
    print(f"Model saved to {model_path}")
