# Android Wi-Fi Companion

The Android project is in `android-wifi-scanner/`. Ordinary browser JavaScript cannot scan nearby Wi-Fi networks or read BSSID/RSSI values.

## Requirements

- Android phone
- Wi-Fi enabled
- Fine location permission
- Location services enabled
- CampusNav backend reachable over HTTPS
- Temporary pairing token

## Build status

Java 21, `javac`, ADB, `ANDROID_HOME`, and `ANDROID_SDK_ROOT` are available on the development PC.
A project-local Gradle 8.9 wrapper is included. From the repository root, build a debug APK with:

```powershell
Push-Location .\android-wifi-scanner
.\gradlew.bat assembleDebug
Pop-Location
```

The debug APK is `android-wifi-scanner/app/build/outputs/apk/debug/app-debug.apk`.
It compiled successfully with the available Android SDK. It has not been installed on a physical phone or tested against a reachable HTTPS backend.

## Pair a browser and Android scanner

The backend issues a temporary session and returns a session ID and pairing token. With the backend running locally, this PowerShell snippet reads the admin token from the ignored `backend/.env`, sends it only to the local API, and prints only the temporary values needed for pairing:

```powershell
$lines = Get-Content .\backend\.env
$adminToken = (($lines | Where-Object { $_ -match '^ADMIN_API_TOKEN=' } | Select-Object -First 1) -split '=', 2)[1]
$pair = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/positioning/pair -Headers @{ Authorization = "Bearer $adminToken" }
$pair | Select-Object sessionId, pairingToken, expiresInSeconds
Remove-Variable adminToken
```

Create a live tracking session in `wifi-calibration.html`, then enter its session ID and pairing token in the website's Indoor Wi-Fi positioning section. Enter the HTTPS backend URL and the same temporary token in the Android companion. The token expires after 24 hours; do not reuse it for calibration or share it publicly. For an on-campus phone, the backend must be reachable over HTTPS; the local HTTP URL is not accepted by the Android app.

The visitor website switches to a building's ground-floor map after two accurate GPS fixes inside its administrator-saved boundary. Two distinct resolved Wi-Fi scans are required to locate the visitor on their actual indoor floor. Survey the geographic boundary and calibrate multiple points per floor first. The browser cannot scan nearby networks; a stale or throttled Android scan is not submitted as a new position.

## User-controlled operation

The foreground service submits real BSSID/RSSI readings only after the user accepts the in-app consent checkbox, enters an HTTPS API URL and pairing token, and taps Start. The app displays upload/permission errors in its foreground notification and retries on later scans. Stopping the service stops submission.

## Security

Use an expired, temporary pairing token.
Never send or store a visitor's token without consent.
The backend stores only a SHA-256 hash of pairing tokens.
Use HTTPS for real-device testing.
