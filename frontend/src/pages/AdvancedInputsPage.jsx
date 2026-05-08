import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { submitAdvancedInputs } from "../api.js";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ADVANCED_INPUTS_STORAGE_KEY = "geoa-advanced-inputs";
const defaultFieldValues = {
  C1: "100",
  C4: "200",
  C2: "200",
  C5: "100",
  solarCapacityMw: "2",
  windCapacityMw: "2",
};

function normalizeInputs(savedInputs) {
  return Object.fromEntries(
    Object.entries(defaultFieldValues).map(([key, defaultValue]) => {
      const savedValue = savedInputs?.[key];
      return [key, savedValue === "" || savedValue == null ? defaultValue : String(savedValue)];
    }),
  );
}

export default function AdvancedInputsPage({ sessionId }) {
  const [inputs, setInputs] = useState(() => {
    try {
      const saved = localStorage.getItem(ADVANCED_INPUTS_STORAGE_KEY);
      return normalizeInputs(saved ? JSON.parse(saved) : null);
    } catch {
      return normalizeInputs();
    }
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    localStorage.setItem(ADVANCED_INPUTS_STORAGE_KEY, JSON.stringify(inputs));
  }, [inputs]);

  function updateInput(event) {
    const { name, value } = event.target;
    setInputs((current) => ({ ...current, [name]: value }));
  }

  function handleClearInputs() {
    setInputs(normalizeInputs());
    setError("");
    localStorage.removeItem(ADVANCED_INPUTS_STORAGE_KEY);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!sessionId) {
      setError("Create a quick-input session before submitting advanced inputs.");
      return;
    }

    setSaving(true);
    setError("");

    const normalizedSlots = Object.fromEntries(
      Object.entries(inputs)
        .filter(([key]) => ["C1", "C4", "C2", "C5"].includes(key))
        .filter(([, value]) => value !== "")
        .map(([slot, value]) => [slot, Number(value)]),
    );
    const hasSlotOverrides = Object.keys(normalizedSlots).length > 0;

    const payload = {
      slot_avgs: hasSlotOverrides ? Object.fromEntries(months.map((month) => [month, normalizedSlots])) : {},
      solar_capacity_mw: Number(inputs.solarCapacityMw || 2),
      wind_capacity_mw: Number(inputs.windCapacityMw || 2),
    };

    try {
      await submitAdvancedInputs(sessionId, payload);
      navigate("/dashboard");
    } catch {
      setError("Advanced inputs could not be submitted.");
    } finally {
      setSaving(false);
    }
  }

  if (!sessionId) {
    return (
      <section className="panel">
        <h2>Advanced Inputs</h2>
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
          <p className="eyebrow">Step 3</p>
          <h2>Advanced Inputs</h2>
        </div>
        <span className="badge">Uniform across all months</span>
      </div>

      <form className="advanced-simple-layout" onSubmit={handleSubmit}>
        <div className="month-panel">
          <p className="hint-text advanced-summary">
            These slot averages will be applied to every month from January through December.
          </p>

          <div className="grid-form compact">
            <label>
              Solar Capacity (MW)
              <input
                name="solarCapacityMw"
                min="0"
                step="0.01"
                type="number"
                value={inputs.solarCapacityMw}
                onChange={updateInput}
              />
            </label>
            <label>
              Wind Capacity (MW)
              <input
                name="windCapacityMw"
                min="0"
                step="0.01"
                type="number"
                value={inputs.windCapacityMw}
                onChange={updateInput}
              />
            </label>
            <label>
              C1: 06:00 to 10:00
              <input name="C1" step="0.01" type="number" value={inputs.C1} onChange={updateInput} />
            </label>
            <label>
              C4: 10:00 to 18:00
              <input name="C4" step="0.01" type="number" value={inputs.C4} onChange={updateInput} />
            </label>
            <label>
              C2: 18:00 to 22:00
              <input name="C2" step="0.01" type="number" value={inputs.C2} onChange={updateInput} />
            </label>
            <label>
              C5: 22:00 to 06:00
              <input name="C5" step="0.01" type="number" value={inputs.C5} onChange={updateInput} />
            </label>
          </div>

          {error ? <p className="error-text">{error}</p> : null}

          <div className="link-row">
            <button className="ghost-button small-button" type="button" onClick={handleClearInputs}>
              Clear Inputs
            </button>
            <Link className="secondary-button" to="/quick-results">
              Show Quick Results
            </Link>
            <button className="primary-button" disabled={saving} type="submit">
              {saving ? "Submitting..." : "Submit Advanced Inputs"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}