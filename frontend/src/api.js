const API_URL = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  return response.json();
}

export function submitQuickInputs(data) {
  return request("/quick-inputs", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getQuickResults(sessionId) {
  return request(`/quick-results?session_id=${encodeURIComponent(sessionId)}`);
}

export function submitAdvancedInputs(sessionId, payload) {
  return request(`/advanced-inputs?session_id=${encodeURIComponent(sessionId)}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getResults(sessionId) {
  return request(`/results?session_id=${encodeURIComponent(sessionId)}`);
}
