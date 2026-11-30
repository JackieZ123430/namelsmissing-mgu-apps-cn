# Remote Start Diagnostics 0.1.0 (experimental)
Read-only initial diagnostic app for ID7. No start/stop command, coding, immobilizer override, or remote network endpoint is implemented.
## Signals
All three interfaces use instance 1 in the supplied SOME/IP catalog. ClimateMaster advertises the RES capability separately from its boolean RES flag. Climate2's statusSetupRemoteStart is an on/off setup status, not proof of running. CDS reports engine state independently. Engine speed is deliberately shown unscaled until the conversion is verified. Missing, invalid, or old observations do not establish compatibility. The timestamp is the local receipt time.
## Test
Install with the normal Store source build or build via python3 tools/build_store_app.py remote_start_diagnostics. Open while parked outdoors and awake; select Refresh, then Export JSON. The file res-diagnostics.json is saved in the app data directory (path logged). It contains raw samples, provider states and up to 100 in-session state changes. No background autostart or external upload.
Run node apps/remote_start_diagnostics/model.test.js for decoder checks.
## Limits
No live vehicle validation or SDK build has been performed. BDC history and IHKA/DDE diagnostic jobs are deliberately deferred until the matching ECU variants and read-only job definitions are independently verified. A positive capability advertisement is not evidence that the specific diesel can remote-start.
