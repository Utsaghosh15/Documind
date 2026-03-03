from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from dotenv import load_dotenv

# Load .env from evaluation directory so OPENAI_API_KEY is available for RAGAS
load_dotenv(Path(__file__).resolve().parent / ".env")

import pandas as pd
from datasets import Dataset
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from ragas import evaluate
from ragas.metrics import (
    faithfulness,
    answer_relevancy,
    context_precision,
    context_recall,
)


app = FastAPI(title="DocuMind Evaluation Service", version="1.0.0")


class EvaluateRequest(BaseModel):
    question: str = Field(min_length=1)
    answer: str = Field(min_length=1)
    contexts: List[str] = Field(min_length=1)
    ground_truth: Optional[str] = None


@app.post("/evaluate")
def evaluate_endpoint(payload: EvaluateRequest):
    try:
        # RAGAS context_precision and context_recall require 'reference' (and ground_truth). Include when provided.
        reference = payload.ground_truth if payload.ground_truth else ""
        df = pd.DataFrame(
            {
                "question": [payload.question],
                "answer": [payload.answer],
                "contexts": [payload.contexts],
                "ground_truth": [payload.ground_truth] if payload.ground_truth else [None],
                "reference": [reference],
            }
        )
        dataset = Dataset.from_pandas(df)

        metrics = [faithfulness, answer_relevancy]
        if payload.ground_truth:
            metrics.append(context_precision)
            metrics.append(context_recall)

        result = evaluate(dataset=dataset, metrics=metrics)
        out = result.to_pandas().iloc[0].to_dict()

        return {
            "faithfulness": float(out.get("faithfulness")) if out.get("faithfulness") is not None else None,
            "answer_relevancy": float(out.get("answer_relevancy")) if out.get("answer_relevancy") is not None else None,
            "context_precision": float(out.get("context_precision")) if out.get("context_precision") is not None else None,
            "context_recall": float(out.get("context_recall")) if (payload.ground_truth and out.get("context_recall") is not None) else None,
        }
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Evaluation failed: {str(e)}")


@app.get("/health")
def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}

