
import { useState, useEffect } from "react";
import axios from "axios";
import { QRCodeSVG } from "qrcode.react";
import {
  FaTicketAlt,
  FaPlus,
  FaQrcode,
  FaShareAlt,
  FaCopy,
  FaCheck,
  FaBan,
  FaExclamationCircle,
  FaTimes
} from "react-icons/fa";

import "./VisitorPass.css";

const API_URL = "http://localhost:5000/api/visitor_passes";

export default function VisitorPass({ residentId = 1, residentid }) {

  const activeResidentId = residentid || residentId;

  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [copiedCode, setCopiedCode] = useState("");
  const [showModal, setShowModal] = useState(false);


  const getDefaultUntilDate = () => {
    const tomorrow = new Date();
    tomorrow.setHours(tomorrow.getHours() + 24);

    const localDate = new Date(
      tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 16);
  };


  const getCurrentDate = () => {
    const now = new Date();

    const localDate = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 16);
  };


  const initialFormData = () => ({
    visitorName: "",
    visitorPhone: "",
    visitorType: "Guest",
    validFrom: getCurrentDate(),
    validUntil: getDefaultUntilDate()
  });


  const [formData, setFormData] = useState(initialFormData());


  // Fetch passes belonging to this resident
  const fetchPasses = async () => {
    try {
      setLoading(true);
      setErrorMsg("");

      const response = await axios.get(
        `${API_URL}/${activeResidentId}`
      );

      setPasses(
        Array.isArray(response.data) ? response.data : []
      );

    } catch (error) {
      console.error("Fetch Passes Error:", error);

      setErrorMsg(
        error.response?.data?.error ||
        "Failed to load visitor passes."
      );

    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    if (activeResidentId) {
      fetchPasses();
    }
  }, [activeResidentId]);


  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };


  // Generate a new visitor pass
  const handleCreatePass = async (e) => {
    e.preventDefault();

    if (submitting) return;

    if (!formData.visitorName.trim()) {
      setErrorMsg("Please enter the visitor name.");
      return;
    }

    if (!/^[0-9+\-\s]{10,15}$/.test(formData.visitorPhone.trim())) {
      setErrorMsg("Please enter a valid visitor phone number.");
      return;
    }

    if (
      new Date(formData.validUntil) <=
      new Date(formData.validFrom)
    ) {
      setErrorMsg("Valid Until must be later than Valid From.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");
      setSuccessMsg("");

      const payload = {
        residentId: activeResidentId,
        visitorName: formData.visitorName.trim(),
        visitorPhone: formData.visitorPhone.trim(),
        visitorType: formData.visitorType,
        validFrom: formData.validFrom,
        validUntil: formData.validUntil
      };

      const response = await axios.post(API_URL, payload);

      const generatedCode =
        response.data.passCode ||
        response.data.passcode;

      setSuccessMsg(
        `QR Pass Generated Successfully! Passcode: ${generatedCode}`
      );

      setShowModal(false);
      setFormData(initialFormData());

      await fetchPasses();

    } catch (error) {
      console.error("Create Pass Error:", error);

      setErrorMsg(
        error.response?.data?.error ||
        "Failed to generate visitor pass."
      );

    } finally {
      setSubmitting(false);
    }
  };


  // Cancel a pass
  const handleRevokePass = async (passId) => {
    try {
      setErrorMsg("");

      await axios.put(`${API_URL}/revoke/${passId}`);

      setSuccessMsg("Pass cancelled successfully.");

      await fetchPasses();

    } catch (error) {
      console.error("Cancel Pass Error:", error);

      setErrorMsg(
        error.response?.data?.error ||
        "Failed to cancel pass."
      );
    }
  };


  // Copy passcode
  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);

      setCopiedCode(code);

      setTimeout(() => setCopiedCode(""), 2000);

    } catch (error) {
      setErrorMsg("Unable to copy passcode.");
    }
  };


  // Share pass details
  const handleSharePass = async (pass) => {

    const code = pass.passCode || pass.passcode;
    const name = pass.visName || "Visitor";

    const shareText =
      `Hello ${name}, here is your EntriQ Gate Entry Pass.\n` +
      `Passcode: ${code}\n` +
      "Please show this pass at the gate on arrival.";

    try {

      if (navigator.share) {
        await navigator.share({
          title: "EntriQ Gate Pass",
          text: shareText
        });

      } else {
        await navigator.clipboard.writeText(shareText);

        setSuccessMsg(`Pass details copied for ${name}.`);
      }

    } catch (error) {
      console.log("Share cancelled:", error);
    }
  };


  return (

    <div className="pass-page">

      {errorMsg && (
        <div className="alert-banner error-alert">
          <FaExclamationCircle /> {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="alert-banner success-alert">
          <FaCheck /> {successMsg}
        </div>
      )}


      {loading ? (

        <div className="pass-loading">
          Loading Visitor Passes...
        </div>

      ) : passes.length === 0 ? (

        <div className="pass-empty">
          <FaTicketAlt className="empty-icon" />
          <p>No Active or Past Visitor Passes Generated yet.</p>
        </div>

      ) : (

        <div className="passes-grid">

          {passes.map((p) => {

            const passId = p.id;
            const passCode = p.passCode || p.passcode || "PASS-00";
            const visitorName = p.visName || "Guest";
            const visitorPhone = p.visPhone || "N/A";
            const visitorType = p.type || "Guest";

            const status = (p.status || "Active").toLowerCase();
            const validUntil = p.validUpto;

            return (

              <div
                key={passId}
                className={`pass-card ${
                  status === "cancelled" ? "pass-revoked" : ""
                }`}
              >

                <div className="pass-header">

                  <span className="pass-badge">
                    <FaTicketAlt /> {visitorType.toUpperCase()}
                  </span>

                  <span className={`status-${status}`}>
                    {p.status || "Active"}
                  </span>

                </div>


                <div className="qr-container">

                  <QRCodeSVG
                    value={JSON.stringify({
                      passId,
                      passCode,
                      visitor: visitorName
                    })}
                    size={130}
                    level="H"
                  />

                  <div className="code-box">
                    <span className="pass-code-label">
                      PASSCODE :
                    </span>

                    <strong className="pass-code">
                      {passCode}
                    </strong>
                  </div>

                </div>


                <div className="pass-details">

                  <h4>{visitorName}</h4>

                  <p>📞 {visitorPhone}</p>

                  {validUntil && (
                    <small>
                      Valid Until:{" "}
                      {new Date(validUntil).toLocaleString()}
                    </small>
                  )}

                </div>


                <div className="pass-actions">

                  <button
                    className="copy-btn"
                    onClick={() => handleCopyCode(passCode)}
                  >
                    {copiedCode === passCode ? (
                      <>
                        <FaCheck style={{ color: "#2e7d32" }} />
                        Copied
                      </>
                    ) : (
                      <>
                        <FaCopy /> Copy Code
                      </>
                    )}
                  </button>


                  <button
                    className="share-btn"
                    onClick={() => handleSharePass(p)}
                  >
                    <FaShareAlt /> Share
                  </button>

                </div>


                {status === "active" && (

                  <button
                    className="cancel-pass-btn"
                    onClick={() => handleRevokePass(passId)}
                  >
                    <FaBan /> Cancel Pass
                  </button>

                )}

              </div>
            );
          })}

        </div>
      )}


      {/* CREATE PASS MODAL */}

      {showModal && (

        <div className="vis-pass-form">

          <div className="vis-form-card">

            <div className="vis-form-header">

              <h3>Generate QR Pass</h3>

              <button
                className="close-btn"
                type="button"
                onClick={() => setShowModal(false)}
              >
                <FaTimes />
              </button>

            </div>


            <form onSubmit={handleCreatePass}>

              <div className="vis-form-field">

                <label>Visitor Name</label>

                <input
                  type="text"
                  name="visitorName"
                  placeholder="e.g. Kayra Mehra"
                  required
                  value={formData.visitorName}
                  onChange={handleChange}
                />

              </div>


              <div className="vis-form-field">

                <label>Visitor Phone</label>

                <input
                  type="tel"
                  name="visitorPhone"
                  placeholder="e.g. 9876543210"
                  maxLength="15"
                  required
                  value={formData.visitorPhone}
                  onChange={handleChange}
                />

              </div>


              <div className="vis-form-field">

                <label>Category / Purpose</label>

                <select
                  name="visitorType"
                  value={formData.visitorType}
                  onChange={handleChange}
                >
                  <option value="Guest">Guest</option>
                  <option value="Delivery">Delivery</option>
                  <option value="Cab">Cab</option>
                  <option value="Service">Service Provider</option>
                </select>

              </div>


              <div className="vis-form-field">

                <label>Valid From</label>

                <input
                  type="datetime-local"
                  name="validFrom"
                  required
                  value={formData.validFrom}
                  onChange={handleChange}
                />

              </div>


              <div className="vis-form-field">

                <label>Valid Until *</label>

                <input
                  type="datetime-local"
                  name="validUntil"
                  required
                  value={formData.validUntil}
                  onChange={handleChange}
                />

              </div>


              <div className="vis-form-btns">

                <button
                  type="submit"
                  className="submit-btn"
                  disabled={submitting}
                >
                  <FaQrcode />
                  {submitting ? "Generating..." : "Generate QR Pass"}
                </button>


                <button
                  type="button"
                  className="cancelpass-btn"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

              </div>

            </form>

          </div>

        </div>
      )}


      <div className="pass-footer">

        <button
          className="create-pass-btn"
          onClick={() => {
            setErrorMsg("");
            setShowModal(true);
          }}
        >
          <FaPlus /> Create Pass
        </button>

      </div>

    </div>
  );
}
