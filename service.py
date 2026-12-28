import joblib, numpy as np, pandas as pd
from forecaster import blend

def forecast(months=12, path="model.joblib"):
    if not 1 <= months <= 12:
        raise ValueError("months must be between 1 and 12")
    a = joblib.load(path)            # load only model files you created yourself
    y, e = a["log_series"], a["errors"]
    p = blend(y)
    dates = pd.date_range(y.index[-1], periods=13, freq="MS")[1:]
    return {"model_version": a["version"], "data_up_to": str(y.index[-1].date()),
            "forecast": [{"month": str(dates[h].date()), "price": round(float(p[h]), 2),
                          "low_80": round(float(p[h]*np.exp(np.quantile(e[:, h], .1))), 2),
                          "high_80": round(float(p[h]*np.exp(np.quantile(e[:, h], .9))), 2)}
                         for h in range(months)]}


def history(path="model.joblib"):
    a = joblib.load(path)            # load only model files you created yourself
    y = a["log_series"]
    s = np.exp(y)
    return {
        "model_version": a["version"],
        "data_up_to": str(y.index[-1].date()),
        "history": [
            {
                "month": str(dt.date()),
                "price": None if pd.isna(val) else round(float(val), 2),
            }
            for dt, val in s.items()
        ],
    }
