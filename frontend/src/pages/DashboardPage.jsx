import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Plotly from "plotly.js-dist-min";
import { getResults } from "../api.js";

function buildTimestampSeries(hours) {
  const start = new Date("2025-01-01T00:00:00");
  return hours.map((hour) => {
    const timestamp = new Date(start);
    timestamp.setHours(start.getHours() + Number(hour) - 1);
    return timestamp.toISOString();
  });
}

export default function DashboardPage({ sessionId }) {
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

    getResults(sessionId)
      .then((response) => {
        if (active) {
          setResult(response);
        }
      })
      .catch(() => {
        if (active) {
          setError("Dashboard data could not be loaded.");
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
        {
          x: timestamps,
          y: result.solar_generation_mw,
          type: "scattergl",
          mode: "lines",
          line: {
            color: "#d97706",
            width: 1.2,
          },
          hovertemplate: "%{x|%b %d, %Y %H:%M}<br>Solar %{y:.3f} MW<extra></extra>",
          name: "Solar",
        },
        {
          x: timestamps,
          y: result.wind_generation_mw,
          type: "scattergl",
          mode: "lines",
          line: {
            color: "#0f766e",
            width: 1.2,
          },
          hovertemplate: "%{x|%b %d, %Y %H:%M}<br>Wind %{y:.3f} MW<extra></extra>",
          name: "Wind",
        },
      ],
      {
        margin: { l: 56, r: 20, t: 30, b: 52 },
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "#f5f9fc",
        legend: {
          orientation: "h",
          y: 1.1,
        },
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
          title: "MW",
          gridcolor: "#d7e3ee",
          zeroline: false,
          tickformat: ",.3f",
          exponentformat: "none",
          showexponent: "none",
          hoverformat: ".3f",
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
        <h2>Dashboard</h2>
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
          <p className="eyebrow">Step 4</p>
          <h2>Detailed Results / Summary</h2>
        </div>
        <span className="badge">Final output</span>
      </div>

      {loading ? <p>Loading dashboard...</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      {result ? (
        <>
          <div className="stats-grid">
            <article className="stat-card large">
              <span>Final Annual Demand</span>
              <strong>{Number(result.total_mwh).toLocaleString(undefined, { maximumFractionDigits: 2 })} MWh</strong>
            </article>
            <article className="stat-card">
              <span>Solar Capacity</span>
              <strong>{Number(result.solar_capacity_mw).toLocaleString(undefined, { maximumFractionDigits: 2 })} MW</strong>
            </article>
            <article className="stat-card">
              <span>Wind Capacity</span>
              <strong>{Number(result.wind_capacity_mw).toLocaleString(undefined, { maximumFractionDigits: 2 })} MW</strong>
            </article>
            <article className="stat-card">
              <span>Solar Annual Generation</span>
              <strong>{Number(result.solar_total_mwh).toLocaleString(undefined, { maximumFractionDigits: 2 })} MWh</strong>
            </article>
            <article className="stat-card">
              <span>Wind Annual Generation</span>
              <strong>{Number(result.wind_total_mwh).toLocaleString(undefined, { maximumFractionDigits: 2 })} MWh</strong>
            </article>
            <article className="stat-card">
              <span>Solar Peak Output</span>
              <strong>{Number(result.solar_peak_mw).toLocaleString(undefined, { maximumFractionDigits: 3 })} MW</strong>
            </article>
            <article className="stat-card">
              <span>Wind Peak Output</span>
              <strong>{Number(result.wind_peak_mw).toLocaleString(undefined, { maximumFractionDigits: 3 })} MW</strong>
            </article>
          </div>

          <div className="chart-card">
            <div className="chart-header">
              <div>
                <span className="eyebrow">8760 Profiles</span>
                <h3>Demand, Solar, and Wind Output</h3>
              </div>
            </div>
            <div className="plotly-chart" ref={chartRef} />
          </div>
        </>
      ) : null}

      <div className="link-row">
        <Link className="secondary-button" to="/advanced-inputs">
          Edit Advanced Inputs
        </Link>
        <Link className="primary-button" to="/">
          Start New Run
        </Link>
      </div>
    </section>
  );
}