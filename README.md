# AI-Based Security Log Analyzer

A lightweight Flask-based security log analyzer that ingests CSV log records, flags suspicious events, and provides a simple web interface for review.

## Features
- Loads CSV security logs from disk
- Extracts basic features such as severity and suspicious keyword counts
- Flags suspicious entries based on severity and content hints
- Serves a simple web UI for uploading logs and training a saved model snapshot

## Project Structure
- app.py: Flask web application
- analyzer.py: log loading, feature extraction, and anomaly detection logic
- train_model.py: saves anomaly predictions to a pickle file
- templates/: HTML UI
- static/: CSS styling
- logs/sample_logs.csv: sample dataset
http://127.0.0.1:5000/
## Setup
1. Create and activate a virtual environment if desired.
2. Install dependencies:
   python -m pip install -r requirements.txt
3. Run the app:
   python app.py
4. Open http://127.0.0.1:5000/

## Usage
- Upload a CSV file through the web interface to analyze new logs.
- Use the Train Model button to save the current analysis results to model/anomaly_model.pkl.

## Verification
Run the tests with:
python -m pytest -q
