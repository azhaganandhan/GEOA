import yaml
import pandas as pd
from .utils import read_normalized_profile, read_normalised_re_profile

class DemandDataGenerator:
    def __init__(self, config_path="config.yaml"):
        with open(config_path, 'r') as f:
            self.config = yaml.safe_load(f)
        self.excel_file = self.config['excel_file']
        self.demand_profile_sheet = self.config['demand_profile_sheet']
        # self.profile_table = self.config['profile_table']

    def generate_8760(self, consumer_category, sanctioned_load_kw, monthly_consumption_mwh, monthly_shifts, advanced_slot_avgs=None):
        # For each month, get number of days
        months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        days_in_month = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]  # Non-leap year
        all_hours = []
        for i, month in enumerate(months):
            days = days_in_month[i]
            if advanced_slot_avgs and month in advanced_slot_avgs:
                # Advanced: slot-wise averages provided
                slot_avgs = advanced_slot_avgs[month]
                hourly = self._distribute_slot_avgs(slot_avgs, days)
            else:
                # Quick: use normalized profile
                profile = read_normalized_profile(self.excel_file, self.demand_profile_sheet, monthly_shifts)
                profile = [float(x) for x in profile]
                # Repeat for all days in month
                month_profile = profile * days
                # Scale so sum matches monthly_consumption_mwh
                scale = monthly_consumption_mwh / sum(profile * 30) # 30 days * 24 hours = 720 values, here 30 days is assumed for uniformity in hourly distribution, actual data will be adjusted in advanced case as per monthly consumption
                hourly = [x * scale for x in month_profile]
            all_hours.extend(hourly)
        # Ensure 8760 length
        if len(all_hours) != 8760:
            raise ValueError(f"Expected 8760 hourly values, got {len(all_hours)}")
        return pd.DataFrame({"Hour": range(1, 8761), "Demand_MW": all_hours})

    def _distribute_slot_avgs(self, slot_avgs, days):
        # slot_avgs: dict with keys C1, C4, C2, C5 (monthly slot totals)
        # Spread each monthly slot total evenly across its hours in the month.
        slot_hours = {"C1": range(6, 10), "C4": range(10, 18), "C2": range(18, 22), "C5": list(range(22, 24)) + list(range(0, 6))}
        day_profile = [0] * 24
        for slot, hours in slot_hours.items():
            monthly_total = slot_avgs.get(slot, 0)
            n = len(hours)
            # hourly_value = monthly_total / (days * n) if n and days else 0
            hourly_value = monthly_total / (30 * n) if n and days else 0 # Here 30 days is assumed for uniformity in hourly distribution, actual data will be adjusted in advanced case if there is monthly variation
            for h in hours:
                day_profile[h % 24] = hourly_value
        return day_profile * days


class REProfileGenerator:
    def __init__(self, config_path="config.yaml"):
        with open(config_path, 'r') as f:
            self.config = yaml.safe_load(f)
        self.excel_file = self.config['excel_file']
        self.profile_sheet = self.config['re_profile_sheet']
        self.annual_hours = 8764
        self.default_capacities_mw = {
            "Solar": float(self.config.get('solar_capacity_mw', 2.0)),
            "Wind": float(self.config.get('wind_capacity_mw', 2.0)),
        }
        self.capacity_utilisation_factors = {
            "Solar": float(self.config.get('solar_cuf', 0.19)),
            "Wind": float(self.config.get('wind_cuf', 0.24)),
        }

    def generate_8760(self, technology, capacity_mw=None):
        profile = read_normalised_re_profile(self.excel_file, self.profile_sheet, technology)
        if len(profile) != 8760:
            raise ValueError(f"Expected 8760 hourly values, got {len(profile)}")
        resolved_capacity_mw = self.default_capacities_mw[technology] if capacity_mw is None else float(capacity_mw)
        annual_energy_mwh = resolved_capacity_mw * self.annual_hours * self.capacity_utilisation_factors[technology]
        scaled_generation = [float(value) * annual_energy_mwh for value in profile]
        return pd.DataFrame({"Hour": range(1, 8761), "Generation_MW": scaled_generation})
