import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  db, auth, GoogleAuthProvider, signInWithCredential, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  doc, setDoc, getDoc, collection, deleteDoc, getDocs, addDoc,
  storage, ref, uploadBytes, getDownloadURL
} from "../firebase"; // Ensure Firestore imports
import { onSnapshot } from "firebase/firestore";
import "./ViewReport.css";
import Navbar from "../NavbarAdmin/Navbaradmin";

const ViewReport = () => {
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedReports, setSelectedReports] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "reports"), (snapshot) => {
      const reportsList = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setReports(reportsList);
    });
    return () => unsubscribe();
  }, []);

  const handleSelectReport = (index) => {
    setSelectedReports((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const handleSelectAll = () => {
    setSelectAll(!selectAll);
    setSelectedReports(selectAll ? [] : reports.map((_, index) => index));
  };

  const handleDeleteSelected = async () => {
    const filteredReports = reports.filter((_, index) => !selectedReports.includes(index));
    setReports(filteredReports);
    for (const index of selectedReports) {
      const reportToDelete = reports[index];
      await deleteDoc(doc(db, "reports", reportToDelete.id));
    }
    setSelectedReports([]);
    setSelectAll(false);
  };

  return (
    <>
      <Navbar />
      <div className="viewreport-container" style={{ backgroundColor: "#00264d" }}>
        <h2 style={{ textAlign: "center", color: "#ffffff" }}>View Submitted Reports</h2>
        {reports.length > 0 && (
          <div className="viewreport-controls" style={{ textAlign: "center" }}>
            <div className="select-all-container">
              <input type="checkbox" checked={selectAll} onChange={handleSelectAll} />
              <label className="view-all" style={{ color: "#ffffff" }}>Select All</label>
            </div>
            <button className="viewreport-delete-btn" onClick={handleDeleteSelected} disabled={selectedReports.length === 0}>
              Delete Selected
            </button>
          </div>
        )}
        <div className="viewreport-table-wrapper" style={{ textAlign: "center" }}>
          <table className="viewreport-table" style={{ margin: "0 auto" }}>
            <thead>
              <tr>
                <th></th>
                <th>Name</th>
                <th>Phone</th>
                <th>Date of Last Seen</th>
                <th>Coordinates</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report, index) => (
                <tr key={report.id}>
                  <td>
                    <input type="checkbox" checked={selectedReports.includes(index)} onChange={() => handleSelectReport(index)} />
                  </td>
                  <td>{report.name || "Anonymous"}</td>
                  <td>{report.phone || "N/A"}</td>
                  <td>{report.dateLastSeen || "N/A"}</td>
                  <td>
                    {report.coordinates && typeof report.coordinates === "object" && "lat" in report.coordinates && "lng" in report.coordinates
                      ? `${report.coordinates.lat}, ${report.coordinates.lng}`
                      : "Not Provided"}
                  </td>
                  <td>
                    <button className="viewreport-view-btn" onClick={() => setSelectedReport(report)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {selectedReport && (
          <div className="viewreport-modal">
            <div className="viewreport-modal-content">
              <h3>Report Details</h3>
              <p><strong>Name:</strong> {selectedReport.name || "Anonymous"}</p>
              <p><strong>Phone:</strong> {selectedReport.phone || "N/A"}</p>
              <p><strong>Date of Last Seen:</strong> {selectedReport.dateLastSeen || "N/A"}</p>
              <p><strong>Coordinates:</strong> {selectedReport.coordinates ? `${selectedReport.coordinates.lat}, ${selectedReport.coordinates.lng}` : "Not Provided"}</p>
              <button className="viewreport-maps-btn" onClick={() => navigate("/Maps")}>
                View on Map
              </button>
              {selectedReport.imageUrl && (
                <div className="viewreport-image-container">
                  <img src={selectedReport.imageUrl} alt="Uploaded" />
                </div>
              )}
              <button className="viewreport-close-btn" onClick={() => setSelectedReport(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default ViewReport;
