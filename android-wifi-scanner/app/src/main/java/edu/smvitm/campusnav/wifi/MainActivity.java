package edu.smvitm.campusnav.wifi;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

public class MainActivity extends Activity {
  private static final int REQUEST_PERMISSIONS = 1001;

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    LinearLayout layout = new LinearLayout(this);
    layout.setOrientation(LinearLayout.VERTICAL);
    layout.setPadding(32, 32, 32, 32);

    EditText baseUrl = new EditText(this);
    baseUrl.setHint("https://your-campusnav-api.example");
    EditText pairingToken = new EditText(this);
    pairingToken.setHint("Temporary pairing token");
    pairingToken.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
    EditText referencePointId = new EditText(this);
    referencePointId.setHint("Calibration reference point ID (optional)");
    CheckBox consent = new CheckBox(this);
    consent.setText("I consent to sending live Wi-Fi RSSI scans for this session. No location history is stored.");
    TextView status = new TextView(this);
    status.setText("Enter HTTPS API URL and pairing token.");

    Button start = new Button(this);
    start.setText("Start real Wi-Fi scanning");
    start.setOnClickListener(v -> {
      String endpoint = baseUrl.getText().toString().trim();
      String token = pairingToken.getText().toString().trim();
      if (!consent.isChecked()) {
        status.setText("Consent is required before Wi-Fi scans are sent.");
        return;
      }
      Uri uri = Uri.parse(endpoint);
      if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
        status.setText("Enter a reachable HTTPS backend URL.");
        return;
      }
      if (token.length() < 24) {
        status.setText("Enter a valid temporary pairing token.");
        return;
      }
      if (!hasPermissions()) {
        requestPermissions();
        return;
      }
      Intent intent = new Intent(this, WifiScannerService.class);
      intent.putExtra(WifiScannerService.EXTRA_BASE_URL, endpoint);
      intent.putExtra(WifiScannerService.EXTRA_PAIRING_TOKEN, token);
      intent.putExtra(WifiScannerService.EXTRA_REFERENCE_POINT_ID, referencePointId.getText().toString().trim());
      ContextCompat.startForegroundService(this, intent);
      status.setText("Scanning and submitting real RSSI measurements.");
    });

    Button stop = new Button(this);
    stop.setText("Stop");
    stop.setOnClickListener(v -> stopService(new Intent(this, WifiScannerService.class)));

    layout.addView(baseUrl);
    layout.addView(pairingToken);
    layout.addView(referencePointId);
    layout.addView(consent);
    layout.addView(start);
    layout.addView(stop);
    layout.addView(status);
    setContentView(layout);
  }

  private boolean hasPermissions() {
    return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED &&
      ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_WIFI_STATE) == PackageManager.PERMISSION_GRANTED;
  }

  private void requestPermissions() {
    ActivityCompat.requestPermissions(this, new String[]{
      Manifest.permission.ACCESS_FINE_LOCATION,
      Manifest.permission.ACCESS_COARSE_LOCATION,
      Manifest.permission.NEARBY_WIFI_DEVICES,
      Manifest.permission.ACCESS_WIFI_STATE,
      Manifest.permission.POST_NOTIFICATIONS
    }, REQUEST_PERMISSIONS);
  }
}
