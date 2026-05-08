import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { submitQuickInputs } from "../api.js";

const QUICK_INPUTS_STORAGE_KEY = "geoa-quick-inputs";

const defaultForm = {
  consumer_category: "Commercial",
  sanctioned_load_kw: "",
  monthly_consumption_mwh: "",
  monthly_shifts: "1",
};

export default function QuickInputsPage({ onSessionCreated }) {
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem(QUICK_INPUTS_STORAGE_KEY);
      return saved ? { ...defaultForm, ...JSON.parse(saved) } : defaultForm;
    } catch {
      return defaultForm;
    }
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    localStorage.setItem(QUICK_INPUTS_STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleClearInputs() {
    setForm(defaultForm);
    setError("");
    localStorage.removeItem(QUICK_INPUTS_STORAGE_KEY);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload = {
        consumer_category: form.consumer_category,
        sanctioned_load_kw: Number(form.sanctioned_load_kw),
        monthly_consumption_mwh: Number(form.monthly_consumption_mwh),
        monthly_shifts: Number(form.monthly_shifts),
      };
      const response = await submitQuickInputs(payload);
      onSessionCreated(response.session_id);
      navigate("/quick-results");
    } catch (requestError) {
      setError("Quick inputs could not be submitted. Confirm the FastAPI server is running and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Step 1</p>
          <h2>Quick Inputs</h2>
        </div>
        <span className="badge">Assumption based</span>
      </div>

      <form className="grid-form" onSubmit={handleSubmit}>
        <label>
          Consumer Category
          <select name="consumer_category" value={form.consumer_category} onChange={updateField}>
            <option value="Commercial">Commercial</option>
            <option value="Industrial">Industrial</option>
          </select>
        </label>

        <label>
          Sanctioned Load (kW)
          <input
            min="0"
            name="sanctioned_load_kw"
            required
            step="0.01"
            type="number"
            value={form.sanctioned_load_kw}
            onChange={updateField}
          />
        </label>

        <label>
          Monthly Consumption (MWh)
          <input
            min="0"
            name="monthly_consumption_mwh"
            required
            step="0.01"
            type="number"
            value={form.monthly_consumption_mwh}
            onChange={updateField}
          />
        </label>

        <label>
          Monthly Shifts
          <select name="monthly_shifts" value={form.monthly_shifts} onChange={updateField}>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </label>

        <div className="form-actions">
          <button className="ghost-button small-button" type="button" onClick={handleClearInputs}>
            Clear Inputs
          </button>
          <button className="primary-button" disabled={submitting} type="submit">
            {submitting ? "Submitting..." : "Generate Quick Results"}
          </button>
        </div>

        {error ? <p className="error-text">{error}</p> : null}
      </form>
    </section>
  );
}