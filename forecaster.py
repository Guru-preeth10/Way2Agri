import numpy as np, pandas as pd
from statsmodels.tsa.statespace.sarimax import SARIMAX

def replayed_months(s, min_run=6):
    """Months that repeat an earlier run of >= min_run values (ignores flat stretches)."""
    v, bad = s.values, np.zeros(len(s), bool)
    for lag in range(1, len(v)):
        i = 0
        while i < len(v) - lag:
            j = i
            while j < len(v) - lag and v[j] == v[j + lag]:
                j += 1
            if j - i >= min_run and len(set(v[i:j])) > 2:
                bad[i + lag:j + lag] = True
            i = j + 1
    return pd.Series(bad, index=s.index)

def naive(log_y, h=12):
    return np.repeat(np.exp(log_y.dropna().iloc[-1]), h)

def mean_reverting(log_y, h=12):
    fit = SARIMAX(log_y, order=(1, 0, 0), trend="c").fit(disp=False)
    return np.exp(fit.forecast(h).values)

def blend(log_y, h=12):
    return np.sqrt(naive(log_y, h) * mean_reverting(log_y, h))
