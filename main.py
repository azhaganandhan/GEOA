from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from data_generator.core import DemandDataGenerator, REProfileGenerator

app = FastAPI()
generator = DemandDataGenerator("data_generator/config.yaml")
re_generator = REProfileGenerator("data_generator/config.yaml")
user_sessions = {}  # For demo: {session_id: {"quick":..., "advanced":...}}
api = APIRouter(prefix="/api", tags=["demand"])

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"
FRONTEND_INDEX_FILE = FRONTEND_DIST_DIR / "index.html"

class QuickInput(BaseModel):
    consumer_category: str
    sanctioned_load_kw: float
    monthly_consumption_mwh: float
    monthly_shifts: int

class AdvancedInput(BaseModel):
    slot_avgs: dict = Field(default_factory=dict)  # {month: {slot: avg_MW}}
    solar_capacity_mw: float | None = None
    wind_capacity_mw: float | None = None

# Allow CORS for local frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@api.get("/health")
def health_check():
    return {"status": "ok"}


@api.post("/quick-inputs")
def quick_inputs(input: QuickInput):
    session_id = str(uuid4())
    user_sessions[session_id] = {"quick": input.model_dump(), "advanced": None}
    return {"session_id": session_id}


def _get_session(session_id: str):
    session = user_sessions.get(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def _normalize_advanced_payload(advanced: dict | None):
    if not advanced:
        return {
            "slot_avgs": None,
            "solar_capacity_mw": None,
            "wind_capacity_mw": None,
            "override_applied": False,
        }

    if "slot_avgs" in advanced:
        slot_avgs = advanced.get("slot_avgs") or None
        solar_capacity_mw = advanced.get("solar_capacity_mw")
        wind_capacity_mw = advanced.get("wind_capacity_mw")
    else:
        slot_avgs = advanced
        solar_capacity_mw = None
        wind_capacity_mw = None

    return {
        "slot_avgs": slot_avgs,
        "solar_capacity_mw": solar_capacity_mw,
        "wind_capacity_mw": wind_capacity_mw,
        "override_applied": bool(slot_avgs) or solar_capacity_mw is not None or wind_capacity_mw is not None,
    }


def _build_results_payload(session: dict):
    quick = session["quick"]
    advanced = _normalize_advanced_payload(session.get("advanced"))
    advanced_slot_avgs = advanced["slot_avgs"]
    solar_capacity_mw = advanced["solar_capacity_mw"]
    wind_capacity_mw = advanced["wind_capacity_mw"]
    df = generator.generate_8760(**quick, advanced_slot_avgs=advanced_slot_avgs)
    solar_df = re_generator.generate_8760("Solar", capacity_mw=solar_capacity_mw)
    wind_df = re_generator.generate_8760("Wind", capacity_mw=wind_capacity_mw)
    resolved_solar_capacity_mw = solar_capacity_mw if solar_capacity_mw is not None else re_generator.default_capacities_mw["Solar"]
    resolved_wind_capacity_mw = wind_capacity_mw if wind_capacity_mw is not None else re_generator.default_capacities_mw["Wind"]
    return {
        "total_mwh": float(df["Demand_MW"].sum()),
        "peak_mw": float(df["Demand_MW"].max()),
        "hours": df["Hour"].tolist(),
        "demand_mw": df["Demand_MW"].tolist(),
        "solar_capacity_mw": float(resolved_solar_capacity_mw),
        "wind_capacity_mw": float(resolved_wind_capacity_mw),
        "solar_generation_mw": solar_df["Generation_MW"].tolist(),
        "wind_generation_mw": wind_df["Generation_MW"].tolist(),
        "solar_total_mwh": float(solar_df["Generation_MW"].sum()),
        "wind_total_mwh": float(wind_df["Generation_MW"].sum()),
        "solar_peak_mw": float(solar_df["Generation_MW"].max()),
        "wind_peak_mw": float(wind_df["Generation_MW"].max()),
        "override_applied": advanced["override_applied"],
    }


@api.get("/quick-results")
def quick_results(session_id: str):
    session = _get_session(session_id)
    return _build_results_payload(session)


@api.post("/advanced-inputs")
def advanced_inputs(session_id: str, input: AdvancedInput):
    cleaned_slot_avgs = {
        month: slot_values
        for month, slot_values in input.slot_avgs.items()
        if slot_values
    }
    _get_session(session_id)["advanced"] = {
        "slot_avgs": cleaned_slot_avgs,
        "solar_capacity_mw": input.solar_capacity_mw,
        "wind_capacity_mw": input.wind_capacity_mw,
    }
    return {"status": "advanced inputs saved"}


@api.get("/results")
def results(session_id: str):
    session = _get_session(session_id)
    return _build_results_payload(session)


app.include_router(api)


if (FRONTEND_DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST_DIR / "assets"), name="frontend-assets")


@app.get("/{full_path:path}")
def serve_frontend(full_path: str):
    if full_path.startswith("api"):
        raise HTTPException(status_code=404, detail="Not Found")

    if not FRONTEND_INDEX_FILE.exists():
        return JSONResponse(
            status_code=503,
            content={
                "detail": "Frontend build not found. Run `cd frontend && npm run build` before starting the server.",
            },
        )

    candidate = FRONTEND_DIST_DIR / full_path
    if full_path and candidate.exists() and candidate.is_file():
        return FileResponse(candidate)

    return FileResponse(FRONTEND_INDEX_FILE)
