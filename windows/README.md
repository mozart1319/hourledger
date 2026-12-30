# HourLedger self-built Microsoft Store MSIX

This folder builds the Store MSIX on GitHub Actions (windows-latest) instead of
depending on the PWABuilder generation service.

- `HourLedgerHost/` — tiny .NET Framework 4.8 WebView2 host that opens the
  deployed PWA at https://mozart1319.github.io/hourledger/
- `package/AppxManifest.xml` — Store identity values reserved in Partner
  Center for "HourLedger" (Store ID 9NMQ8TRFJ0R2):
  Package/Identity/Name `MozaCreator.HourLedger`, Publisher
  `CN=4F159005-4F27-47FC-BF7D-B25C1CA5B5C2`, PublisherDisplayName `Moza Creator`.
- `build-msix.ps1` — publishes the host, packs with `makeappx`, signs with a
  self-signed certificate whose subject matches the reserved Publisher
  (the Store re-signs accepted packages), and writes `build-info.txt`.
- `.github/workflows/build-msix.yml` — dispatch with `workflow_dispatch`;
  the signed `.msix` is uploaded as the `HourLedger-MSIX` workflow artifact.
