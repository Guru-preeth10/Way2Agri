import os
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from service import forecast, history

app = FastAPI(title="Price Forecast API")

cors_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_methods=["GET"],
    allow_headers=["*"],
)

@app.get("/v1/forecast")
def get_forecast(months: int = Query(12, ge=1, le=12)):
    return forecast(months)                # uvicorn api:app

@app.get("/v1/history")
def get_history():
    return history()
