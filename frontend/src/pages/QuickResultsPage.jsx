import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Plotly from "plotly.js-dist-min";
import { getQuickResults } from "../api.js";

function buildTimestampSeries(hours) {
  const start = new Date("2025-01-01T00:00:00");
  return hours.map((hour) => {
    const timestamp = new Date(start);
    timestamp.setHours(start.getHours() + Number(hour) - 1);
    return timestamp.toISOString();
  });
}

export default function QuickResultsPage({ sessionId }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!sessionId) {
      setLoading(false);
      return;
    }

    let active = true;

    getQuickResults(sessionId)
      .then((response) => {
        if (active) {
          setResult(response);
        }
      })
      .catch(() => {
        if (active) {
          setError("Quick results could not be loaded.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (!result || !chartRef.current) {
      return undefined;
    }

    const timestamps = buildTimestampSeries(result.hours);

    Plotly.newPlot(
      chartRef.current,
      [
        {
          x: timestamps,
          y: result.demand_mw,
          type: "scattergl",
          mode: "lines",
          line: {
            color: "#0d5c34",
            width: 1.2,
          },
          hovertemplate: "%{x|%b %d, %Y %H:%M}<br>Demand %{y:.3f} MW<extra></extra>",
          name: "Demand",
        },
      ],
      {
        margin: { l: 56, r: 20, t: 30, b: 52 },
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "#f5f9fc",
        xaxis: {
          type: "date",
          title: "Month, Date, and Time",
          ticklabelmode: "period",
          tickformat: "%b",
          tickformatstops: [
            {
              dtickrange: [null, 3_600_000],
              value: "%H:%M",
            },
            {
              dtickrange: [3_600_000, 86_400_000],
              value: "%b %d %H:%M",
            },
            {
              dtickrange: [86_400_000, 2_678_400_000],
              value: "%b %d",
            },
            {
              dtickrange: [2_678_400_000, null],
              value: "%b",
            },
          ],
          gridcolor: "#d7e3ee",
          zeroline: false,
        },
        yaxis: {
          title: "Demand (MW)",
          gridcolor: "#d7e3ee",
          zeroline: false,
        },
      },
      {
        responsive: true,
        displaylogo: false,
      },
    );

    return () => {
      if (chartRef.current) {
        Plotly.purge(chartRef.current);
      }
    };
  }, [result]);

  if (!sessionId) {
    return (
      <section className="panel">
        <h2>Quick Results</h2>
        <p>No active session found. Start from the quick inputs page.</p>
        <Link className="primary-button" to="/">
          Go to Quick Inputs
        </Link>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Step 2</p>
          <h2>Quick Results</h2>
        </div>
        <span className="badge">{result?.override_applied ? "Advanced override applied" : "Auto-generated"}</span>
      </div>

      {loading ? <p>Loading results...</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      {result ? (
        <>
          <div className="stats-grid">
          <article className="stat-card">
            <span>Total Annual Demand</span>
            <strong>{Number(result.total_mwh).toLocaleString(undefined, { maximumFractionDigits: 2 })} MWh</strong>
          </article>
          <article className="stat-card">
            <span>Peak Demand</span>
            <strong>{Number(result.peak_mw).toLocaleString(undefined, { maximumFractionDigits: 3 })} MW</strong>
          </article>
          </div>

          <div className="chart-card">
            <div className="chart-header">
              <div>
                <span className="eyebrow">8760 Profile</span>
                <h3>Hourly Demand Curve</h3>
              </div>
            </div>
            <div className="plotly-chart" ref={chartRef} />
          </div>
        </>
      ) : null}

      <div className="link-row">
        <Link className="secondary-button" to="/advanced-inputs">
          Override with Advanced Inputs
        </Link>
        <Link className="primary-button" to="/dashboard">
          Detailed Results / Summary
        </Link>
      </div>
    </section>
  );
}