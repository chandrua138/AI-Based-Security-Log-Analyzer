import os
import pickle
from flask import Flask, render_template, request, jsonify

from analyzer import load_logs, detect_anomalies, summarize_results

app = Flask(__name__)

BASE_DIR = os.path.dirname(__file__)
MODEL_PATH = os.path.join(BASE_DIR, "model", "anomaly_model.pkl")
SAMPLE_LOGS = os.path.join(BASE_DIR, "logs", "sample_logs.csv")


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/analyze", methods=["POST"])
def analyze():
    uploaded_file = request.files.get("file")
    if uploaded_file and uploaded_file.filename:
        data_path = os.path.join(BASE_DIR, "uploads", uploaded_file.filename)
        os.makedirs(os.path.dirname(data_path), exist_ok=True)
        uploaded_file.save(data_path)
        records = load_logs(data_path)
    else:
        records = load_logs(SAMPLE_LOGS)

    results = detect_anomalies(records)
    summary = summarize_results(results)
    return jsonify({"results": results, "summary": summary})


@app.route("/train")
def train():
    records = load_logs(SAMPLE_LOGS)
    predictions = detect_anomalies(records)
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    with open(MODEL_PATH, "wb") as handle:
        pickle.dump(predictions, handle)
    return jsonify({"status": "trained", "saved_to": MODEL_PATH})


if __name__ == "__main__":
    app.run(debug=True)
