# What the numbers mean

The eight starter crop calendars, water bands, prices, costs and yields are teaching examples. The same starting values appear in every state. Replace them with locally reviewed values. Soil notes, previous crop and weather inform the user and optional chat. They do not automatically change a ranking. A selected crop can be outside the example filters. District comparisons require an exact historical district name and the requested target year.

## Yield experiment

The included JSON contains derived results for 1,915 district, crop and season series across 28 historical state or territory labels. Target years range from 2007 through 2016. No present-year yield is supplied. District boundaries, irrigation, climate and crop varieties may have changed.

Source mirror [India crop production CSV](https://github.com/priyankj11/India-Crop-Production-Visualisation-PowerBI/blob/main/crop_production.csv). The repository attributes its data to data.gov.in. Its processed values and units were not independently reconciled to the official district tables. The original CSV is excluded. Check provenance, units and reuse rights before publication. The SHA-256 of the input is in data/models.json. Official comparison source [District area, production and yield](https://data.desagri.gov.in/website/apy-query-report-web).

For the mirror importer only, production is assumed in tonnes and area in hectares for selected crops. Their ratio is multiplied by 4.0468564224 for quintals per acre. Ambiguous duplicate group-years are removed. The last consecutive segment must contain at least ten years. Implausible series above 500 q/acre and all-zero series are excluded. These filters can bias coverage. Names are harmonized for the planner, including rice to paddy and bajra to pearl millet.

Within each retained series, ridge regression uses the previous two yields. Each of the last three observations is predicted from its predecessors only. Mean absolute errors are averaged equally across groups. The model scored 2.44 q/acre against 2.63 for repeating the previous year. Some groups performed worse. The comparison is descriptive on selected historical series. It does not measure current farm accuracy, probability of profit or prediction intervals. The final fit uses the entire series to estimate the following year.

## Refresh with reviewed data

Use a separate Python environment and run the following from the project root.

    python -m pip install -r ml/requirements.txt
    python ml/train.py verified.csv --out data/candidate.json

Use ml/template.csv with one row per state, district, crop, season and year, already in q/acre. Keep crop names consistent with Wheat, Mustard, Gram, Potato, Paddy, Pearl millet, Maize or Mung bean. Use the same state and district spelling as the app. Record provenance and conversions separately. Include at least ten consecutive years through the year before your target. Review missing years, outliers, local error and recent holdout performance with an agronomist. Back up data/models.json and replace it with the reviewed candidate only when acceptable. Redeploy. To reproduce the historical experiment use the original mirror CSV with --mirror.

Research lists estimates and errors. Crop planner filters by saved month, water and budget and provides a separate district ranking for the specified year. Check season manually. No model match means no model ranking. The ordinary planner stays usable with editable assumptions.

## Market and money

The price experiment fits an ordinary least-squares line to at least twelve observations in chronological order and extrapolates one reporting step. Four rolling errors are compared with the last-price baseline. This ignores irregular gaps, shocks and seasonality. Use the same unit, grade and market. No pre-trained current market model is supplied. The market panel can request up to 30 days of history. Missing reports remain gaps. The net estimate uses a dated reported modal price and user inputs. Actual sale prices can differ.

Total cost equals acres times all per-acre expenses. Revenue equals saleable quintals times sale price. Net equals revenue minus cost. ROI divides net by cost. Break-even price and yield round up. Enter land rent, family labour, financing, storage and losses yourself. Slider changes assume fixed costs. Scenario percentages are stress tests, not likelihoods or maximum possible losses. Budget mix searches two crops in five-percentage-point steps over the full field. Fixed overheads, correlation, fallow land and cash-flow timing are omitted.
