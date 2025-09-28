import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom"; // <-- add useNavigate
import SignaturePad from "react-signature-canvas";
import Navbar from "../Navbar/Navbar";
import { db, storage, auth } from "../firebase";
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  serverTimestamp,
  doc, // <-- Make sure only 'doc' is imported, not 'doc2'
  updateDoc,
  setDoc, // <-- Add setDoc here
  orderBy, // <-- Add orderBy here
  getDoc, // <-- Add this import
} from "firebase/firestore";
import { ref, uploadBytes, uploadString, getDownloadURL } from "firebase/storage";
import Swal from "sweetalert2"; // <-- add this import
import axios from "axios"; // <-- add axios import

import "./EvidenceUpload.css";
 
const EvidenceUpload = ({ totalNumber }) => {
  const [showModal, setShowModal] = useState(false); // Updated default state
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  // Get caseId and name fields from query string
  const location = useLocation();
  const navigate = useNavigate(); // <-- add this line
  const queryParams = new URLSearchParams(location.search);
  const caseId = queryParams.get("caseId");

  // Transform IRF- to ALARM- for evidence operations (for storing in CaseEvidence/alarm_id only)
  const alarmCaseId = caseId && caseId.startsWith("IRF-")
    ? caseId.replace("IRF-", "ALARM-")
    : caseId;

  // Get possible name fields
  const firstName = queryParams.get("firstName");
  const middleName = queryParams.get("middleName");
  const familyName = queryParams.get("familyName");
  const name = queryParams.get("name");

  // Compose missing person name (same logic as CaseTracker)
  let missingPersonName = "N/A";
  if (firstName || name) {
    missingPersonName = [
      firstName || name || "",
      middleName || "",
      familyName || ""
    ].join(" ").replace(/\s+/g, " ").trim();
  }
 
  const [photo, setPhoto] = useState(null);
  const [signature, setSignature] = useState(null);
  const [docName, setDocName] = useState(null); // <-- renamed from 'doc'
  const [statement, setStatement] = useState("");
  const [sigPad, setSigPad] = useState(null); // was {}
  const [drawMode, setDrawMode] = useState(false);
  const [photoFile, setPhotoFile] = useState(null); // store file for upload
  const [evidenceList, setEvidenceList] = useState([]); // fetched evidence
 
  const API_KEY = "AIzaSyBpeXXTgrLeT9PuUT-8H-AXPTW6sWlnys0"; // Add API key here
  const visionAPIURL = `https://vision.googleapis.com/v1/images:annotate?key=${API_KEY}`; // Add your API key here

  const handlePhotoChange = async (e) => {
    const file = e.target.files[0];
    if (!file) {
      alert("No file selected. Please upload an image.");
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      alert("Invalid file type. Please upload an image file.");
      e.target.value = ""; // Clear file input text
      return;
    }

    // Validate file size (e.g., max 5MB)
    const maxSizeInBytes = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSizeInBytes) {
      alert("File size exceeds the 5MB limit. Please upload a smaller image.");
      e.target.value = ""; // Clear file input text
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const base64String = reader.result.replace(/^data:image\/[a-z]+;base64,/, "");

      try {
        const response = await axios.post(visionAPIURL, {
          requests: [
            {
              image: { content: base64String },
              features: [
                { type: "LABEL_DETECTION", maxResults: 10 },
                { type: "FACE_DETECTION" },
              ],
            },
          ],
        });

        const labels = response.data.responses[0].labelAnnotations || [];
        const faces = response.data.responses[0].faceAnnotations || [];

        const personDetected = labels.some(
          (label) =>
            ["person", "human", "man", "woman", "boy", "girl", "face", "human face"].includes(
              label.description.toLowerCase()
            ) && label.score > 0.5
        );

        const faceDetected = faces.length > 0;

        if (!personDetected && !faceDetected) {
          alert("No person detected in the image. Please upload a valid image.");
          setPhoto(null); // Clear photo preview
          setPhotoFile(null); // Clear photo file
          e.target.value = ""; // Clear file input text
          return;
        }

        // Clear error if a valid image is detected
        setPhoto(URL.createObjectURL(file));
        setPhotoFile(file);
      } catch (error) {
        console.error("Error with face detection:", error);
        alert("Failed to process the image for face detection. Please try again.");
        e.target.value = ""; // Clear file input text
      }
    };
    reader.readAsDataURL(file);
  };
 
  const handleDocChange = (e) => {
    const file = e.target.files[0];
    if (file) setDocName(file.name); // <-- renamed from setDoc
  };
 
  const clearSignature = () => {
    if (sigPad) {
      sigPad.clear();
      setSignature(null);
    }
  };
 
  const saveSignature = () => {
    if (sigPad && !sigPad.isEmpty()) {
      // Use getCanvas() instead of getTrimmedCanvas()
      const dataUrl = sigPad.getCanvas().toDataURL("image/png");
      setSignature(dataUrl); // Save as Data URL image
      sigPad.clear(); // Optional: clear pad after saving
    } else {
      alert("Please provide a signature before saving.");
    }
  };
 
  const handleSubmit = async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) {
        Swal.fire({
            icon: 'error',
            title: 'Submission Failed',
            text: 'You must be logged in to submit evidence.',
            confirmButtonColor: '#00264d',
            customClass: { popup: 'evidence-error-swal' }
        });
        return;
    }

    // Require all fields
    if (!photoFile || !statement.trim() || !signature) {
        Swal.fire({
            icon: 'error',
            title: 'Submission Failed',
            text: 'All fields are required.',
            confirmButtonColor: '#00264d',
            customClass: { popup: 'evidence-error-swal' }
        });
        return;
    }

    // SweetAlert2 confirmation before proceeding
    const result = await Swal.fire({
        icon: "question",
        title: "Confirmation",
        html: `
            <div style="text-align:left">
                <b>Please check the following information if correct.</b><br/>
                Are you sure you want to proceed with the information you have entered?<br/><br/>
                If there are corrections that have to be made, you may still edit your information.
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: "Proceed",
        cancelButtonText: "Edit",
        confirmButtonColor: "#00264d",
        cancelButtonColor: "#2196f3"
    });

    if (!result.isConfirmed) {
        // User chose to edit, do not proceed
        return;
    }

    // Show loading indicator
    Swal.fire({
        title: "Please wait...",
        text: "Uploading EVIDENCE. This may take a few seconds.",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    let photoUrl = "";
    let signatureUrl = "";

    try {
        // Upload photo if present
        if (photoFile) {
            const photoStorageRef = ref(
                storage,
                `caseEvidencePhotos/${alarmCaseId}_${user.uid}_${Date.now()}_${photoFile.name}`
            );
            await uploadBytes(photoStorageRef, photoFile);
            photoUrl = await getDownloadURL(photoStorageRef);
        }

        // Upload signature as image if present
        if (signature) {
            const sigStorageRef = ref(
                storage,
                `caseEvidenceSignatures/${alarmCaseId}_${user.uid}_${Date.now()}.png`
            );
            await uploadString(sigStorageRef, signature, "data_url");
            signatureUrl = await getDownloadURL(sigStorageRef);
        }

        // Save evidence to Firestore
        const evidenceId = await generateEvidenceId();
        await setDoc(doc(db, "CaseEvidence", evidenceId), {
            evidence_id: evidenceId,
            EvidenceimageUrl: photoUrl,
            MissingPersonName: missingPersonName,
            Statement: statement,
            eSignature: signatureUrl,
            alarm_id: alarmCaseId,
            status: "Evidence Submitted",
            userId: user.uid,
            createdAt: serverTimestamp(),
            caseId: alarmCaseId,
        });

        // Update status in missingPersons only after evidence is successfully submitted
        const missingPersonRef = doc(db, "missingPersons", alarmCaseId);
        const missingPersonSnap = await getDoc(missingPersonRef);
        if (missingPersonSnap.exists()) {
            await updateDoc(missingPersonRef, { status: "Evidence Submitted" });
        } else {
            console.error("No missingPersons document found with ID:", alarmCaseId);
        }

        // Update status in incidents
        const incidentId = alarmCaseId.replace("ALARM-", "IRF-");
        const incidentRef = doc(db, "incidents", incidentId);
        const incidentSnap = await getDoc(incidentRef);
        if (incidentSnap.exists()) {
            await updateDoc(incidentRef, { status: "Evidence Submitted" });
        }

        Swal.close();
        await Swal.fire({
            icon: "success",
            title: "Evidence Submitted",
            text: "Evidence submitted successfully!",
            timer: 2000,
            showConfirmButton: false,
            confirmButtonColor: "#00264d"
        });

        setPhoto(null);
        setPhotoFile(null);
        setStatement("");
        fetchEvidence();
        navigate("/CaseTracker");

    } catch (err) {
        Swal.close();
        console.error("Error submitting evidence:", err);
        await Swal.fire({
            icon: "error",
            title: "Error",
            text: "Failed to submit evidence. " + err.message,
            confirmButtonColor: "#00264d"
        });
    }
};

const generateEvidenceId = async () => {
    try {
        const currentDate = new Date();
        const formattedDate = currentDate.toISOString().slice(0, 10).replace(/-/g, ""); // YYYYMMDD
        const tableName = "CaseEvidence";
        const sequenceDocId = `${tableName}_${formattedDate}`;

        // Fetch the last sequence number from the database
        const sequenceDocRef = doc(db, "sequences", sequenceDocId);
        const sequenceDoc = await getDoc(sequenceDocRef);

        let sequenceNumber = 1; // Default to 1 if no sequence exists for the current date
        if (sequenceDoc.exists()) {
            sequenceNumber = sequenceDoc.data().lastSequence + 1;
        }

        // Update the sequence number in Firestore
        await setDoc(sequenceDocRef, { lastSequence: sequenceNumber });

        // Generate the evidence ID
        const paddedSequence = sequenceNumber.toString().padStart(3, "0"); // Ensure 3-digit padding
        const evidenceId = `EVD-${formattedDate}-${paddedSequence}`;

        console.log("Generated Evidence ID:", evidenceId);

        return evidenceId;
    } catch (error) {
        console.error("Error generating evidence ID:", error);
        throw error;
    }
};

  // Fetch evidence for this user and case
  const fetchEvidence = async () => {
    const user = auth.currentUser;
    if (!user) return;
    const q = query(
      collection(db, "CaseEvidence"),
      where("userId", "==", user.uid),
      where("alarm_id", "==", alarmCaseId) // Use alarmCaseId to match CaseEvidence
    );
    const snap = await getDocs(q);
    setEvidenceList(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
  };

  useEffect(() => {
    fetchEvidence();
    // Hide query string after extracting values
    if (window.location.search) {
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );
    }
  }, []);
 
  return (
    
    <>
      <Navbar totalNumber={totalNumber} /> {/* Pass totalNumber to Navbar */}
    
      {/* First Modal - Warning about False Information */}
      {showModal && (
        <div className="evidence-modal-overlay">
          <div className="evidence-modal-content">
            <h2>⚠️ Important Notice</h2>
            <p>
              Submitting false information in this <strong>Evidence Upload Form</strong> is a <strong>criminal offense</strong>.
              Misuse of this form can lead to <strong>legal consequences, including imprisonment</strong>.
              Ensure all details provided are accurate and truthful.
            </p>
            <p>By proceeding, you acknowledge and agree to these terms.</p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                onClick={() => {
                  setShowModal(false); // Close first modal
                  setTimeout(() => setShowPrivacyModal(true), 100); // Open second modal with a tiny delay
                }}
                className="evidence-modal-button"
              >
                ✅ I Understand
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Second Modal - Data Privacy Act of the Philippines */}
      {showPrivacyModal && (
        <div className="evidence-modal-overlay">
          <div className="evidence-modal-content">
            <h2>Data Privacy Act Compliance</h2>
            <p>
              In accordance with **Republic Act No. 10173**, the **Data Privacy Act of 2012**, we ensure that your personal data will be
              processed securely and used solely for law enforcement purposes.
            </p>
            <p>
              By submitting this form, you **voluntarily provide your personal data** for official police use.
              Your information will not be disclosed to unauthorized entities.
            </p>
            <p>For more details, visit the **National Privacy Commission** website.</p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                onClick={() => {
                  localStorage.setItem("hasAcceptedEvidencePrivacy", "true"); // Save acceptance in localStorage
                  setShowPrivacyModal(false);
                  setShowModal(false);
                }}
                className="evidence-modal-button"
              >
                ✅ Agree & Proceed
              </button>
              <button
                onClick={() => {
                  setShowPrivacyModal(false);
                  setShowModal(false);
                  navigate("/");
                }}
                className="evidence-modal-button"
                style={{ background: "#e74c3c", color: "#fff" }}
              >
                ❌ Disagree
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Evidence Upload Form */}
      <div className={`evidence-container ${showModal ? "blurred" : ""}`}>
        <h2 className="evidence-title">Reunion Evidence Submission</h2>
        <p className="evidence-subtitle">
          Please provide all required evidence to verify reunification.
        </p>

        {/* Display previously submitted evidence */}
        {evidenceList.length > 0 && (
          <div className="evidence-upload-section">
            <h3>Submitted Evidence</h3>
            {evidenceList.map((ev) => (
              <div key={ev.id} className="evidence-preview">
                <div>
                  <strong>Name:</strong> {ev.MissingPersonName}
                </div>
                <div>
                  <strong>Statement:</strong> {ev.Statement}
                </div>
                {ev.EvidenceimageUrl && (
                  <div>
                    <strong>Photo:</strong>
                    <img src={ev.EvidenceimageUrl} alt="Evidence" />
                  </div>
                )}
                {ev.eSignature && (
                  <div>
                    <strong>Signature:</strong>
                    <img src={ev.eSignature} alt="Signature" />
                  </div>
                )}
                <div>
                  <strong>Status:</strong> {ev.status === "Evidence Submitted" ? "Evidence Submitted" : ev.status}
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="evidence-form">
 
           {/* Name Display*/}
           <div className="evidence-upload-section">
            <label className="evidence-label">Missing Person Name</label>
            <input
              type="text"
              className="evidence-input"
              value={missingPersonName}
              readOnly
            />
          </div>
 
          {/* Photo Upload */}
          <div className="evidence-upload-section">
            <label className="evidence-label">Upload Photo Evidence:</label>
            <input type="file" accept="image/*" onChange={handlePhotoChange} className="evidence-input" />
            {photo && (
              <div className="evidence-preview">
                <img src={photo} alt="Uploaded Evidence" />
                <button type="button" onClick={() => setPhoto(null)}>Remove</button>
              </div>
            )}
          </div>
 
          {/* Statement */}
          <div className="evidence-upload-section">
            <label className="evidence-label">Statement of Reunion:</label>
            <textarea
              className="evidence-textarea"
              rows="4"
              placeholder="Describe the circumstances of the reunion..."
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
            ></textarea>
          </div>
 
          {/* Signature */}
          <div className="evidence-upload-section">
            <label className="evidence-label">E-Signature:</label>
            <div className="evidence-signature-pad">
              <SignaturePad
                ref={setSigPad}
                penColor="black"
                canvasProps={{ className: "evidence-signature-canvas" }}
              />
              <div className="evidence-signature-actions">
                <button type="button" onClick={clearSignature}>Clear</button>
                <button
                  type="button"
                  onClick={saveSignature}
                >
                  Save
                </button>
              </div>
            </div>
            {signature && (
              <div className="evidence-preview">
                <img src={signature} alt="E-Signature" />
                <button type="button" onClick={() => setSignature(null)}>Remove</button>
              </div>
            )}
          </div>
 
          {/* Submit */}
          <button
            type="submit"
            className="evidence-submit-btn"
          >
            Submit Evidence
          </button>
        </form>
      </div>
    </>
  );
};


export default EvidenceUpload;


