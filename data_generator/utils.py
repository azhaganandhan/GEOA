import pandas as pd

def read_normalized_profile(excel_path, sheet_name, shift):
    # Reads the normalized hourly profile for a given shift from Excel
    df = pd.read_excel(excel_path, sheet_name=sheet_name, engine='openpyxl')
    # Find the header row
    header_row = df.columns.tolist() == ['Hours', 1, 2, 3]
    if not header_row:
        raise ValueError(f"Header row not found in sheet {sheet_name}")
    try:
        profile = df[shift]
        # Return normalized hourly profile as list
        return profile.to_list()
    except KeyError:
        print(f"ERROR: Shift {shift} not found in table {sheet_name}")
        return None
    

def read_normalised_re_profile(excel_path, sheet_name, technology):
    # Reads the normalized hourly profile for a given renewable technology from Excel
    df = pd.read_excel(excel_path, sheet_name=sheet_name, engine='openpyxl')
    required_columns = {'Hours', 'Solar (MW)', 'Wind (MW)'}
    if not required_columns.issubset(df.columns):
        raise ValueError(f"Required columns not found in sheet {sheet_name}")
    try:
        profile = df[technology + " (MW)"]
        # Return normalized hourly profile for all 8760 hours as list
        return profile.to_list()
    except KeyError:
        print(f"ERROR: Technology {technology} not found in table {sheet_name}")
        return None