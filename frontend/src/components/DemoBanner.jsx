export default function DemoBanner() {
  return (
    <aside className="demo-banner" role="note">
      <strong>Read-only demonstration.</strong> Maps, search, QR starts and shortest routes use a static campus-data snapshot.
      GPS shows actual browser readings only; map alignment is not surveyed. Indoor Wi-Fi, calibration and database writes are disabled.
    </aside>
  );
}
