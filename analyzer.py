import os
from typing import List, Dict, Any

import pandas as pd


def load_logs(csv_path: str) -> List[Dict[str, Any]]:
    path = os.path.abspath(csv_path)
    df = pd.read_csv(path)
    return df.to_dict(orient="records")


def build_features(records: List[Dict[str, Any]]) -> pd.DataFrame:
    df = pd.DataFrame(records)
    if df.empty:
        return pd.DataFrame(columns=["severity_score", "suspicious_count"])

    severity_map = {"low": 1, "medium": 2, "high": 3}
    df["severity_score"] = df.get("severity", "low").map(lambda value: severity_map.get(str(value).lower(), 1))

    suspicious_keywords = ["failed", "unknown", "escalation", "suspicious", "attack", "intrusion", "privilege"]
    df["suspicious_count"] = df.get("message", "").astype(str).str.lower().str.split().apply(
        lambda tokens: sum(1 for token in tokens if any(keyword in token for keyword in suspicious_keywords))
    )

    return df[["severity_score", "suspicious_count"]].copy()


def detect_anomalies(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    features = build_features(records)
    results = []

    for idx, row in enumerate(records):
        score = row.get("severity", "low")
        severity_value = {"low": 1, "medium": 2, "high": 3}.get(str(score).lower(), 1)
        suspicious_hits = int(features.iloc[idx]["suspicious_count"])
        label = "suspicious" if severity_value >= 3 or suspicious_hits >= 1 else "normal"
        results.append({
            "id": idx,
            "timestamp": row.get("timestamp", ""),
            "source": row.get("source", ""),
            "severity": row.get("severity", "low"),
            "message": row.get("message", ""),
            "label": label,
        })

    return results


def summarize_results(results: List[Dict[str, Any]]) -> Dict[str, int]:
    summary = {"total": len(results), "suspicious": 0, "normal": 0}
    for item in results:
        label = item.get("label", "normal")
        if label == "suspicious":
            summary["suspicious"] += 1
        else:
            summary["normal"] += 1
    return summary
