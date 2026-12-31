/** The shape of dashboard/src/data/phytoguard.json, written by scripts/export_data.py. */

export type Meta = {
  generated_at: string;
  repo: string;
  commit: string | null;
  generated_by: string;
  operational: boolean;
  publication_run: boolean;
};

export type Completion = { slice: string; percent: number; blocker: string };
export type GateOutcome = { track: string; decision: string; why: string };

export type Status = {
  question: string;
  completion: Completion[];
  gate_outcomes: GateOutcome[];
  would_change_decision: string[];
  gate_date: string;
  status_date: string;
  publication_scoring_refused: boolean;
};

export type BrazilSite = {
  name: string;
  state: string;
  lat: number;
  lon: number;
  n: number;
  incidence_mean: number;
  first_year: number;
  last_year: number;
};

export type Sites = {
  coffee: {
    name: string;
    detail: string;
    lat: number;
    lon: number;
    country: string;
    crop: string;
    disease: string;
    n: number;
    date_range: string;
    licence: string;
    source: string;
    intended_use: string;
  };
  brazil: {
    label: string;
    crop: string;
    disease: string;
    n: number;
    source: string;
    note: string;
    sites: BrazilSite[];
  };
};

export type WeekRow = {
  year: number;
  week: number;
  date: string;
  incidence: number;
  severity: number;
  tmin: number;
  tmax: number;
  rh_morning: number;
  rh_evening: number;
  rainfall: number;
};

export type YearSummary = {
  n: number;
  incidence_mean: number;
  incidence_peak: number;
  incidence_peak_week: number;
  rainfall_total: number;
};

export type Weekly = {
  rows: WeekRow[];
  by_year: Record<string, YearSummary>;
  pearson_with_incidence: Record<string, number>;
  correlation_note: string;
  week_range: [number, number];
  source_file: string;
};

export type ModelResult = {
  key: string;
  label: string;
  baseline: boolean;
  mae: number;
  rmse: number;
  r2: number;
  predictions: number[];
};

export type ModelInput = {
  key: string;
  label: string;
  unit: string;
  step: number;
  min: number;
  max: number;
  median: number;
  train_mean: number;
};

export type Models = {
  split: {
    protocol: string;
    train_season: number[];
    test_season: number;
    n_train: number;
    n_test: number;
    target: string;
    features: string[];
  };
  note: string;
  models: ModelResult[];
  points: { feature_week: number; target_week: number; actual: number }[];
  logistic_outbreak: {
    pr_auc: number;
    brier: number;
    prevalence_test: number;
    threshold: number;
  } | null;
  linear_model: {
    features: string[];
    mean: number[];
    scale: number[];
    coef: number[];
    intercept: number;
    inputs: ModelInput[];
    trained_on: string;
  };
  recorded_artefact: {
    file: string;
    matches_live_run: Record<string, boolean>;
    all_match: boolean;
    models_recorded: string[];
    differs: Record<
      string,
      { live: { mae: number; rmse: number; r2: number }; recorded: { mae: number; rmse: number; r2: number } }
    >;
    xgboost_version: string | null;
  };
  published_paper: {
    label: string;
    model: string;
    rmse: number;
    mae: number;
    r2: number;
    caveat: string;
    source: string;
  };
};

export type TransportRow = {
  label: string;
  correlation_log: number | null;
  rmse_log: number | null;
  fac2_detects: number | null;
  mae: number | null;
  source: string;
};

export type Tracer = {
  source_file: string;
  release: { lat: number; lon: number; time: string };
  /** Latitude and longitude of each station. */
  stations: [number, number][];
  times: {
    hours: number;
    time: string;
    /** Station index and the concentration the file records there. */
    samples: [number, number][];
    /** Kilometres east and north of the release, or null when too few stations found gas. */
    centre_km: [number, number] | null;
  }[];
};

export type Transport = {
  dataset: string;
  biological_validity: string;
  hysplit: string;
  sha256: string;
  n_total: number;
  n_stations: number;
  n_detect: number;
  zero_frac: number;
  hour_range: [number, number];
  measured_max: number;
  zero_baseline_rmse_log: number;
  ordered_holdout: {
    n_train: number;
    n_test: number;
    train_hour_range: [number, number];
    test_hour_range: [number, number];
    rows: TransportRow[];
  };
  splits: {
    key: string;
    label: string;
    n_train: number;
    n_test: number;
    puff_correlation: number | null;
    wind_correlation: number | null;
    puff_fac2: number | null;
    puff_corr_positive: boolean;
  }[];
  puff_fit: { bearing_deg: number; speed_kmh: number; crosswind_growth: number };
  tracer: Tracer;
  meteo: {
    mean_era5_bearing_holdout_deg: number;
    mean_era5_speed_holdout_kmh: number;
    fitted_constant_bearing_deg: number;
    rows: TransportRow[];
  };
  failure_mechanisms: string[];
  limitations: string[];
  hour_bins: {
    hours_lo: number;
    hours_hi: number;
    n: number;
    n_detect: number;
    puff_corr_log: number;
    puff_fac2_detects: number;
    puff_rmse_log: number;
    zero_rmse_log: number;
  }[];
};

export type FarmerCard = {
  crop: string;
  horizon_days: number;
  evidence_level: string;
  message: string;
  actions: string[];
  chemical_advice: null;
};

export type Product = {
  cards: Record<string, FarmerCard>;
  default_level: string;
  fusion: { allowed: boolean; mode: string; reason: string };
  operational: boolean;
  source_file: string;
};

export type Payload = {
  meta: Meta;
  status: Status;
  sites: Sites;
  weekly: Weekly;
  models: Models;
  transport: Transport;
  product: Product;
};
