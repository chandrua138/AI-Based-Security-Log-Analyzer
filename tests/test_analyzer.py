import os

from analyzer import build_features, detect_anomalies, load_logs, summarize_results


def test_load_logs_and_build_features():
    csv_path = os.path.join(os.path.dirname(__file__), "..", "logs", "sample_logs.csv")
    records = load_logs(csv_path)

    assert len(records) >= 3
    features = build_features(records)

    assert features.shape[0] == len(records)
    assert "severity_score" in features.columns
    assert "suspicious_count" in features.columns


def test_detect_anomalies_flags_suspicious_entries():
    records = [
        {"timestamp": "2026-08-01T10:00:00", "source": "auth", "severity": "high", "message": "Failed login attempt from unknown host"},
        {"timestamp": "2026-08-01T10:05:00", "source": "web", "severity": "low", "message": "User visited home page"},
    ]

    results = detect_anomalies(records)

    assert any(item["label"] == "suspicious" for item in results)
    assert any(item["label"] == "normal" for item in results)


def test_summarize_results_counts_labels():
    results = [
        {"label": "suspicious"},
        {"label": "normal"},
        {"label": "suspicious"},
    ]

    summary = summarize_results(results)

    assert summary["total"] == 3
    assert summary["suspicious"] == 2
    assert summary["normal"] == 1
