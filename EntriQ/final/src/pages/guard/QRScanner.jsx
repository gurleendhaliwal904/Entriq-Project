
import { useState, useEffect } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { guardApi } from "../../services/guardApi";
import "./QRScanner.css";

function QRScanner() {
  const [qrCode, setQrCode] = useState("");
  const [visitor, setVisitor] = useState(null);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [visitorStatus, setVisitorStatus] = useState("approved");
  const [cameraError, setCameraError] = useState("");


useEffect(() => {
  let scanner = null;
  let cancelled = false;

  const startCamera = async () => {
    // Wait until React renders the scanner element
    await new Promise((resolve) => setTimeout(resolve, 100));

    if (cancelled) return;

    const reader = document.getElementById("qr-reader");

    if (!reader) {
      console.error("QR reader element not found");
      return;
    }

    try {
      scanner = new Html5Qrcode("qr-reader");

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1
        },
        (decodedText) => {
          if (!cancelled) {
            setQrCode(decodedText);
            setError("");
          }
        },
        () => {}
      );

    } catch (err) {
      if (!cancelled) {
        setCameraError(
          "Camera could not start. Please allow camera permission."
        );
      }

      console.error("Camera error:", err);
    }
  };

  startCamera();

  return () => {
    cancelled = true;

    if (scanner) {
      if (scanner.isScanning) {
        scanner.stop()
          .then(() => scanner.clear())
          .catch(console.error);
      } else {
        scanner.clear().catch(console.error);
      }
    }
  };
}, []);


  const handleVerify = async () => {
    const code = qrCode.trim();

    setError("");
    setActionMessage("");
    setVisitor(null);

    if (!code) {
      setError("Please enter a visitor pass code.");
      return;
    }

    try {
      setLoading(true);

      const response = await guardApi.verifyQR(code);

      if (response.data.verified) {
        setVisitor(response.data.visitor);

setVisitorStatus(
  response.data.visitor.status === "Entered"
    ? "inside"
    : "approved"
);
      } else {
        setError(response.data.message || "Verification failed.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to verify visitor. Check the backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAllowEntry = async () => {
    try {
      setLoading(true);
      await guardApi.recordEntry(visitor.id);

      setVisitorStatus("inside");
      setActionMessage(
        `${visitor.name} has been granted entry successfully.`
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "Unable to record visitor entry."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMarkExit = async () => {
    try {
      setLoading(true);
      await guardApi.recordExit(visitor.id);

      setVisitorStatus("exited");
      setActionMessage(
        `${visitor.name} has been marked as exited.`
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "Unable to record visitor exit."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="qr-page">
      <div className="qr-page-header">
        <div>
          <span className="qr-label">
            SECURITY VERIFICATION
          </span>

          <h2>QR Scanner</h2>

          <p>
            Scan or enter a visitor QR code to verify access.
          </p>
        </div>

        <div className="scanner-status">
          <span className="status-dot"></span>
          Scanner Ready
        </div>
      </div>

      <div className="scanner-layout">
        <div className="scanner-card">
          <div className="scanner-card-header">
            <div>
              <h3>Visitor Pass</h3>
              <p>
                Enter the pass code displayed on the visitor's QR.
              </p>
            </div>

            <div className="scanner-icon">▣</div>
          </div>

          <div className="scanner-box">
            <div id="qr-reader"></div>

          <div className="scanner-corners">
            <span className="corner top-left"></span>
            <span className="corner top-right"></span>
            <span className="corner bottom-left"></span>
            <span className="corner bottom-right"></span>
          </div>
        </div>

        {cameraError && (
          <p className="camera-error">{cameraError}</p>
        )}

          <div className="scanner-info">
            <span>●</span>
            Database verification enabled
          </div>
        </div>

        <div className="verification-card">
          <div className="verification-header">
            <div>
              <h3>Manual Verification</h3>
              <p>
                Enter the visitor pass code
              </p>
            </div>
          </div>

          <label>Visitor Pass Code</label>

          <div className="qr-input-wrapper">
            <span>#</span>

            <input
              type="text"
              placeholder="Enter pass code"
              value={qrCode}
              onChange={(e) => {
                setQrCode(e.target.value);
                setError("");
                setVisitor(null);
                setActionMessage("");
              }}
            />
          </div>

          <button
            className="verify-button"
            onClick={handleVerify}
            disabled={loading}
          >
            <span>✓</span>
            {loading ? "Please wait..." : "Verify Pass"}
          </button>

          {error && (
            <div className="qr-result error-result">
              <div className="result-icon">!</div>

              <div>
                <strong>Verification Failed</strong>
                <p>{error}</p>
              </div>
            </div>
          )}

          {visitor && (
            <div className="visitor-verification-result">
              <div className="verified-heading">
                <div className="result-icon">✓</div>

                <div>
                  <strong>Visitor Verified</strong>
                  <p>Valid visitor pass detected.</p>
                </div>
              </div>

              <div className="visitor-details">
                <div>
                  <span>Visitor</span>
                  <strong>{visitor.name}</strong>
                </div>

                <div>
                  <span>Flat</span>
                  <strong>{visitor.flat || "--"}</strong>
                </div>

                <div>
                  <span>Purpose</span>
                  <strong>{visitor.purpose || "--"}</strong>
                </div>

                <div>
                  <span>Phone</span>
                  <strong>{visitor.phone || "--"}</strong>
                </div>

                <div>
                  <span>Valid From</span>
                  <strong>
                    {visitor.validFrom
                      ? new Date(visitor.validFrom).toLocaleString()
                      : "--"}
                  </strong>
                </div>

                <div>
                  <span>Valid Until</span>
                  <strong>
                    {visitor.validUntil
                      ? new Date(visitor.validUntil).toLocaleString()
                      : "--"}
                  </strong>
                </div>

                <div>
                  <span>Pass Code</span>
                  <strong>{visitor.passCode}</strong>
                </div>
              </div>

              <div className="visitor-status">
                <span className="status-dot"></span>

                {visitorStatus === "approved" &&
                  "Approved — Waiting for Entry"}

                {visitorStatus === "inside" &&
                  "Visitor Currently Inside"}

                {visitorStatus === "exited" &&
                  "Visitor Exited"}
              </div>

              {visitorStatus === "approved" && (
                <button
                  className="allow-entry-button"
                  onClick={handleAllowEntry}
                  disabled={loading}
                >
                  {loading ? "Please wait..." : "✓ Allow Entry"}
                </button>
              )}

              {visitorStatus === "inside" && (
                <button
                  className="exit-button"
                  onClick={handleMarkExit}
                  disabled={loading}
                >
                  {loading ? "Please wait..." : "↗ Mark Exit"}
                </button>
              )}
            </div>
          )}

          {actionMessage && (
            <div className="action-message">
              ✓ {actionMessage}
            </div>
          )}
        </div>
      </div>

      <div className="security-note">
        <span className="security-note-icon">🔒</span>

        <div>
          <strong>Secure Verification</strong>

          <p>
            Always verify visitor details before allowing
            entry into the society.
          </p>
        </div>
      </div>
    </section>
  );
}

export default QRScanner;
