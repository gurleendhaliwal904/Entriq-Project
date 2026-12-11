
import { useState, useEffect } from "react";
import { Html5Qrcode } from "html5-qrcode";
import jsQR from "jsqr";
import { guardApi } from "../../services/guardApi";
import "./QRScanner.css";

function extractPassCode(value) {
  const rawValue = String(value || "").trim();

  try {
    const parsed = JSON.parse(rawValue);

    if (parsed.passCode) {
      return String(parsed.passCode).trim();
    }
  } catch (err) {
    // QR contains plain text instead of JSON.
  }

  return rawValue;
}

function QRScanner() {
  const [qrCode, setQrCode] = useState("");
  const [visitor, setVisitor] = useState(null);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [visitorStatus, setVisitorStatus] = useState("approved");
  const [cameraError, setCameraError] = useState("");
  const [uploadLoading, setUploadLoading] = useState(false);

  // WEBCAM QR SCANNER
  useEffect(() => {
    let scanner = null;
    let cancelled = false;
    let hasDetected = false;

    const startCamera = async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));

      if (cancelled) return;

      try {
        const cameras = await Html5Qrcode.getCameras();

        if (cancelled) return;

        if (!cameras || cameras.length === 0) {
          throw new Error("No camera detected on this device.");
        }

        console.log("Available cameras:", cameras);

        const selectedCamera =
          cameras.find((camera) =>
            /webcam|integrated|built.?in|hd camera/i.test(camera.label)
          ) || cameras[0];

        console.log("Selected camera:", selectedCamera.label);

        scanner = new Html5Qrcode("qr-reader");

        await scanner.start(
          selectedCamera.id,
          {
            fps: 15,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1,
            disableFlip: false,
          },
          (decodedText) => {
            if (!cancelled && !hasDetected) {
              hasDetected = true;

              console.log("QR CODE DETECTED:", decodedText);

              setQrCode(decodedText);
              setError("");
              setVisitor(null);
              setActionMessage("QR detected. Click Verify Pass.");
            }
          },
          () => {}
        );

        if (cancelled) {
          await scanner.stop();
          scanner.clear();
          return;
        }

        console.log("Camera started successfully.");
      } catch (err) {
        console.error("Camera error:", err);

        if (!cancelled) {
          setCameraError(
            err.message ||
              "Camera could not start. Please check camera permission."
          );
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;

      if (scanner && scanner.isScanning) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch((err) => {
            console.error("Scanner cleanup error:", err);
          });
      }
    };
  }, []);

  // UPLOAD AND DECODE QR IMAGE USING jsQR
  const handleQRImageUpload = async (event) => {
    const file = event.target.files?.[0];
    const inputElement = event.target;

    if (!file) return;

    setError("");
    setActionMessage("");
    setVisitor(null);
    setQrCode("");

    let bitmap = null;

    try {
      setUploadLoading(true);

      if (!file.type.startsWith("image/")) {
        throw new Error("Please select a valid image file.");
      }

      // Read the uploaded image.
      bitmap = await createImageBitmap(file);

      console.log(
        "Uploaded image dimensions:",
        bitmap.width,
        "x",
        bitmap.height
      );

      // Draw the image onto a canvas.
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", {
        willReadFrequently: true,
      });

      if (!context) {
        throw new Error("Unable to process the uploaded image.");
      }

      canvas.width = bitmap.width;
      canvas.height = bitmap.height;

      context.drawImage(bitmap, 0, 0);

      // Extract image pixel data.
      const imageData = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
      );

      // Decode QR using jsQR.
      const decodedQR = jsQR(
        imageData.data,
        imageData.width,
        imageData.height,
        {
          inversionAttempts: "attemptBoth",
        }
      );

      if (!decodedQR) {
        console.error("jsQR could not detect a QR code in this image.");

        throw new Error(
          "QR code could not be detected. Please try uploading the original QR screenshot."
        );
      }

      console.log("UPLOADED QR DETECTED:", decodedQR.data);

      setQrCode(decodedQR.data);
      setActionMessage("QR image scanned successfully. Click Verify Pass.");
    } catch (err) {
      console.error("QR image scanning error:", err);

      setError(
        err.message ||
          "Could not read the QR code from this image."
      );
    } finally {
      if (bitmap) {
        bitmap.close();
      }

      setUploadLoading(false);
      inputElement.value = "";
    }
  };

  // VERIFY VISITOR PASS
  const handleVerify = async () => {
    const code = extractPassCode(qrCode);

    setError("");
    setActionMessage("");
    setVisitor(null);

    if (!code) {
      setError("Please enter a visitor pass code.");
      return;
    }

    try {
      setLoading(true);

      console.log("Pass code sent for verification:", code);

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
      console.error("Verification error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to verify visitor. Check the backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  // ALLOW ENTRY
  const handleAllowEntry = async () => {
    try {
      setLoading(true);
      setError("");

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

  // MARK EXIT
  const handleMarkExit = async () => {
    try {
      setLoading(true);
      setError("");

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
          <span className="qr-label">SECURITY VERIFICATION</span>
          <h2>QR Scanner</h2>
          <p>Scan or enter a visitor QR code to verify access.</p>
        </div>

        <div className="scanner-status">
          <span className="status-dot"></span>
          Scanner Ready
        </div>
      </div>

      <div className="scanner-layout">
        {/* SCANNER CARD */}
        <div className="scanner-card">
          <div className="scanner-card-header">
            <div>
              <h3>Visitor Pass</h3>
              <p>Scan the QR displayed on the visitor's pass.</p>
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

          {/* UPLOAD QR IMAGE */}
          <div className="qr-upload-section">
            <div className="upload-divider">
              <span>OR</span>
            </div>

            <div className="upload-content">
              <div className="upload-icon">▧</div>

              <div>
                <h4>Upload QR Image</h4>
                <p>Scan a QR code from an image or screenshot.</p>
              </div>
            </div>

            <label
              htmlFor="qr-image-upload"
              className={`upload-qr-button ${
                uploadLoading ? "upload-disabled" : ""
              }`}
            >
              {uploadLoading
                ? "Scanning Image..."
                : "↑ Choose QR Image"}
            </label>

            <input
              id="qr-image-upload"
              type="file"
              accept="image/*"
              onChange={handleQRImageUpload}
              disabled={uploadLoading}
              hidden
            />

            <p className="upload-hint">
              Supported: JPG, JPEG, PNG
            </p>
          </div>
        </div>

        {/* VERIFICATION CARD */}
        <div className="verification-card">
          <div className="verification-header">
            <div>
              <h3>Manual Verification</h3>
              <p>Enter the visitor pass code</p>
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
            disabled={loading || uploadLoading}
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
            Always verify visitor details before allowing entry
            into the society.
          </p>
        </div>
      </div>
    </section>
  );
}

export default QRScanner;
