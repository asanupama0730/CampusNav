package edu.smvitm.campusnav.wifi;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.wifi.ScanResult;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;

public class WifiScannerService extends Service {
  public static final String EXTRA_BASE_URL = "base_url";
  public static final String EXTRA_PAIRING_TOKEN = "pairing_token";
  public static final String EXTRA_REFERENCE_POINT_ID = "reference_point_id";
  private static final String CHANNEL_ID = "campusnav_wifi";
  private static final String TAG = "CampusNavWifi";

  private WifiManager wifiManager;
  private Handler handler;
  private boolean receiverRegistered;
  private final Runnable scanRunnable = new Runnable() {
    @Override public void run() {
      if (wifiManager == null) {
        updateNotification("Wi-Fi service is unavailable on this device.");
        stopSelf();
        return;
      }
      try {
        if (!wifiManager.startScan()) updateNotification("Scan throttled; retrying shortly.");
      } catch (SecurityException e) {
        Log.w(TAG, "Wi-Fi scan permission is unavailable.", e);
        updateNotification("Wi-Fi permission is unavailable. Reopen the app to grant it.");
        stopSelf();
        return;
      }
      handler.postDelayed(this, 15000);
    }
  };

  private final BroadcastReceiver scanReceiver = new BroadcastReceiver() {
    @Override public void onReceive(Context context, Intent intent) {
      if (intent.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false)) submitCurrentScan();
      else updateNotification("No fresh Wi-Fi scan; waiting for a new measurement.");
    }
  };

  private String baseUrl;
  private String pairingToken;
  private String referencePointId;

  @Override
  public void onCreate() {
    super.onCreate();
    wifiManager = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
    handler = new Handler(Looper.getMainLooper());
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent != null) {
      baseUrl = intent.getStringExtra(EXTRA_BASE_URL);
      pairingToken = intent.getStringExtra(EXTRA_PAIRING_TOKEN);
      referencePointId = intent.getStringExtra(EXTRA_REFERENCE_POINT_ID);
    }
    createNotificationChannel();
    Notification notification = new Notification.Builder(this, CHANNEL_ID)
      .setContentTitle("CampusNav Wi-Fi tracking")
      .setContentText("Submitting real RSSI measurements only while this foreground service is running.")
      .setSmallIcon(android.R.drawable.ic_menu_mylocation)
      .build();
    startForeground(101, notification);

    IntentFilter filter = new IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION);
    if (!receiverRegistered) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        registerReceiver(scanReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
      } else {
        registerReceiver(scanReceiver, filter);
      }
      receiverRegistered = true;
    }
    handler.removeCallbacks(scanRunnable);
    handler.post(scanRunnable);
    return START_REDELIVER_INTENT;
  }

  private void submitCurrentScan() {
    if (baseUrl == null || pairingToken == null || baseUrl.isEmpty() || pairingToken.isEmpty()) return;
    List<ScanResult> results;
    try {
      results = wifiManager.getScanResults();
    } catch (SecurityException e) {
      Log.w(TAG, "Wi-Fi scan permission is unavailable.", e);
      updateNotification("Wi-Fi permission is unavailable. Reopen the app to grant it.");
      return;
    }
    if (results == null || results.isEmpty()) return;

    new Thread(() -> {
      HttpURLConnection connection = null;
      try {
        JSONArray measurements = new JSONArray();
        long now = System.currentTimeMillis();
        for (ScanResult r : results) {
          if (r.BSSID == null) continue;
          JSONObject m = new JSONObject();
          m.put("bssid", r.BSSID.toUpperCase());
          m.put("ssid", r.SSID);
          m.put("rssi", r.level);
          m.put("frequency", r.frequency);
          m.put("timestamp", now);
          measurements.put(m);
        }
        JSONObject body = new JSONObject();
        body.put("pairingToken", pairingToken);
        body.put("measurements", measurements);

        String path = referencePointId == null || referencePointId.isEmpty()
          ? "/api/wifi/position" : "/api/wifi/calibration/submit";
        if (referencePointId != null && !referencePointId.isEmpty()) body.put("referencePointId", referencePointId);
        URL url = new URL(baseUrl.replaceAll("/+$", "") + path);
        connection = (HttpURLConnection) url.openConnection();
        connection.setRequestMethod("POST");
        connection.setRequestProperty("Content-Type", "application/json");
        connection.setConnectTimeout(10000);
        connection.setReadTimeout(10000);
        connection.setDoOutput(true);
        try (OutputStream out = connection.getOutputStream()) {
          out.write(body.toString().getBytes("UTF-8"));
        }
        int responseCode = connection.getResponseCode();
        if (responseCode < 200 || responseCode >= 300) {
          Log.w(TAG, "Wi-Fi upload rejected with HTTP " + responseCode);
          updateNotification("Upload rejected (HTTP " + responseCode + "); check the session.");
        } else {
          updateNotification("Live Wi-Fi measurements submitted.");
        }
      } catch (IOException | JSONException e) {
        Log.w(TAG, "Wi-Fi scan upload failed; the next scan will retry.", e);
        updateNotification("Upload failed; check the network and HTTPS API URL.");
      } finally {
        if (connection != null) connection.disconnect();
      }
    }).start();
  }

  private void updateNotification(String message) {
    Notification notification = new Notification.Builder(this, CHANNEL_ID)
      .setContentTitle("CampusNav Wi-Fi tracking")
      .setContentText(message)
      .setSmallIcon(android.R.drawable.ic_menu_mylocation)
      .build();
    NotificationManager manager = getSystemService(NotificationManager.class);
    if (manager != null) manager.notify(101, notification);
  }

  private void createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      NotificationManager manager = getSystemService(NotificationManager.class);
      NotificationChannel channel = new NotificationChannel(CHANNEL_ID,
        "CampusNav Wi-Fi tracking", NotificationManager.IMPORTANCE_LOW);
      manager.createNotificationChannel(channel);
    }
  }

  @Override
  public void onDestroy() {
    handler.removeCallbacks(scanRunnable);
    if (receiverRegistered) unregisterReceiver(scanReceiver);
    super.onDestroy();
  }

  @Override public IBinder onBind(Intent intent) { return null; }
}
