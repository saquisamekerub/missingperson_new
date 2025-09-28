import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { doc, deleteDoc, collection, onSnapshot, updateDoc, getDoc, setDoc } from "firebase/firestore";
import Sidebar from "../Sidebar/sidebar";
import "./Reports.css";

const Reports = () => {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [reports, setReports] = useState([]);
  const [selectedReports, setSelectedReports] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [sidebarVisible, setSidebarVisible] = useState(true);

  const toggleSidebar = () => {
    setSidebarVisible(!sidebarVisible);
  };

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "reports"), (snapshot) => {
      const reportsList = snapshot.docs.map((doc) => ({
        id: doc.id, 
        ...doc.data(),
      }));

      // Sort reports by timestamp (newest first)
      const sortedReports = reportsList.sort((a, b) => {
        if (a.timestamp && b.timestamp) {
          return b.timestamp.seconds - a.timestamp.seconds;
        }
        return 0;
      });

      setReports(sortedReports);
    });

    return () => unsubscribe();
  }, []);

  const handleSelectReport = (id) => {
    setSelectedReports((prev) =>
      prev.includes(id) ? prev.filter((reportId) => reportId !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectAll(!selectAll);
    setSelectedReports(selectAll ? [] : reports.map((report) => report.id));
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this report?")) {
      return;
    }

    try {
      await deleteDoc(doc(db, "reports", id));
      setReports((prevReports) => prevReports.filter((report) => report.id !== id));
      console.log(`Report with ID: ${id} deleted successfully.`);
    } catch (error) {
      console.error("Error deleting report:", error);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedReports.length === 0) return;

    if (!window.confirm("Are you sure you want to delete the selected reports?")) {
      return;
    }

    try {
      const deletePromises = selectedReports.map((id) => deleteDoc(doc(db, "reports", id)));
      await Promise.all(deletePromises);

      setReports((prevReports) => prevReports.filter((report) => !selectedReports.includes(report.id)));

      setSelectedReports([]);
      setSelectAll(false);

      console.log("Selected reports deleted successfully.");
    } catch (error) {
      console.error("Error deleting selected reports:", error);
    }
  };

  const handleStatusChange = async (id, currentStatus) => {
    try {
      const reportRef = doc(db, "reports", id);
      let newStatus =
        currentStatus === "Pending"
          ? "Under Reviewed"
          : currentStatus === "Under Reviewed"
          ? "Resolved"
          : "Pending";

      await updateDoc(reportRef, { status: newStatus });

      setReports((prevReports) =>
        prevReports.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
      );
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  const handleAddReport = async (reportData) => {
    try {
      const currentDate = new Date();
      const formattedDate = currentDate.toISOString().slice(0, 10).replace(/-/g, ""); // YYYYMMDD
      const tableName = "reports"; // Table name for reports
      const sequenceDocId = `${tableName}_${formattedDate}`; // Use tableName_date as the document ID

      const sequenceDocRef = doc(db, "sequences", sequenceDocId);

      // Use a transaction to ensure atomic updates
      const sequenceNumber = await db.runTransaction(async (transaction) => {
        const sequenceDoc = await transaction.get(sequenceDocRef);

        let newSequence = 1; // Default to 1 if no sequence exists for the date
        if (sequenceDoc.exists()) {
          newSequence = sequenceDoc.data().lastSequence + 1; // Increment the last sequence
        }

        transaction.set(sequenceDocRef, { lastSequence: newSequence });
        return newSequence;
      });

      // Pad the sequence number to 3 digits
      const paddedSequence = sequenceNumber.toString().padStart(3, "0");

      const reportId = `REPORTS_${formattedDate}-${paddedSequence}`; // Generate the unique report ID

      // Add the report ID to the report data
      const postData = {
        ...reportData,
        reportId: reportId,
        status: "Pending", // Default status
      };

      // Use setDoc with the custom document ID
      await setDoc(doc(db, "reports", reportId), postData);

      console.log("Report added successfully:", postData);
      alert("Report added successfully!");
    } catch (error) {
      console.error("Error adding report:", error);
      alert("Error adding report. Please try again.");
    }
  };

  const filteredReports = reports.filter(
    (report) =>
      (filter === "All" || report.status === filter) &&
      report.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={sidebarVisible} />

        <button
          className={`sidebar-toggle-icon ${sidebarVisible ? "open" : "closed"}`}
          onClick={toggleSidebar}
          aria-label="Toggle Sidebar"
        >
          <span className="chevron">
            <i className={`bx ${sidebarVisible ? "bx-chevron-left" : "bx-chevron-right"}`}></i>
          </span>
        </button>

        <div className={`admin-page ${!sidebarVisible ? "sidebar-hidden" : ""}`}>
          <div className="reports-management-page">
            <h1 className="reports-title">Reports Management</h1>

            <div className="reports-container">
              <div className="reports-controls">
                <select className="reports-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="All">All</option>
                  <option value="Pending">Pending</option>
                  <option value="Under Reviewed">Under Reviewed</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <input
                  type="text"
                  className="reports-search"
                  placeholder="Search by name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="reports-table-container">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Report ID</th> {/* Moved Report ID column to be first */}
                      <th>Name</th>
                      <th>Gender</th>
                      <th>Age Range</th>
                      <th>Clothing Description</th>
                      <th>Date & Time Last Seen</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.length > 0 ? (
                      filteredReports.map((report) => (
                        <tr key={report.id}>
                          <td>{report.reportId || "N/A"}</td>
                          <td>{report.name || "Anonymous"}</td>
                          <td>{report.gender || "N/A"}</td>
                          <td>{report.age || "N/A"}</td>
                          <td>{report.clothing || "N/A"}</td>
                          <td>
                            {report.dateTimeLastSeen
                              ? new Date(report.dateTimeLastSeen.seconds * 1000).toLocaleString()
                              : "N/A"}
                          </td>
                          <td
                            className={`reports-status ${
                              report.status === "Pending"
                                ? "reports-status-pending"
                                : report.status === "Under Reviewed"
                                ? "reports-status-unresolved"
                                : "reports-status-resolved"
                            }`}
                          >
                            {report.status || "Pending"}
                          </td>
                          <td>
                            <button
                              className="reports-btn reports-view"
                              onClick={() => setSelectedReport(report)}
                            >
                              View
                            </button>
                            <button
                              className="reports-btn reports-delete"
                              onClick={() => handleDelete(report.id)}
                            >
                              Delete
                            </button>
                            <button
                              className="reports-btn reports-status-button"
                              onClick={() => handleStatusChange(report.id, report.status)}
                            >
                              {report.status === "Pending"
                                ? "Under Reviewed"
                                : report.status === "Under Reviewed"
                                ? "Resolved"
                                : "Pending"}
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="reports-no-data"> {/* Updated colspan to 8 */}
                          No reports found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedReport && (
        <div className="viewreport-modal">
          <div className="viewreport-modal-content">
            <h3>Report Details</h3>
              <p><strong>Status:</strong> {selectedReport.status || "N/A"}</p> {/* Moved Status to the top */}
            <p><strong>Report ID:</strong> {selectedReport.reportId || "N/A"}</p>
            <p><strong>Name:</strong> {selectedReport.name || "Anonymous"}</p>
            <p><strong>Gender:</strong> {selectedReport.gender || "N/A"}</p>
            <p><strong>Age Range:</strong> {selectedReport.age || "N/A"}</p>
            <p><strong>Clothing Description:</strong> {selectedReport.clothing || "N/A"}</p>
            <p><strong>Hair Color:</strong> {selectedReport.hairColor || "N/A"}</p>
            <p><strong>Distinguishing Features:</strong> {selectedReport.features || "N/A"}</p> {/* Added Distinguishing Features */}
            <p><strong>Date & Time Last Seen:</strong> 
              {selectedReport.dateTimeLastSeen
                ? new Date(selectedReport.dateTimeLastSeen.seconds * 1000).toLocaleString()
                : "N/A"}
            </p>
            <p><strong>Coordinates:</strong> {selectedReport.coordinates ? `${selectedReport.coordinates.lat}, ${selectedReport.coordinates.lng}` : "Not Provided"}</p>
            <p><strong>Additional Description:</strong> {selectedReport.description || "N/A"}</p> {/* Updated to Additional Description */}
            <p><strong>Created At:</strong> 
              {selectedReport.timestamp
                ? new Date(selectedReport.timestamp.seconds * 1000).toLocaleString()
                : "N/A"}
            </p>
            {selectedReport.imageUrl ? (
              <div className="viewreport-image-container">
                <img src={selectedReport.imageUrl} alt="Uploaded" />
              </div>
            ) : (
              <p><strong>Image:</strong> Not Provided</p>
            )}
            <button className="viewreport-close-btn" onClick={() => setSelectedReport(null)}>Close</button>
          </div>
        </div>
      )}
    </>
  );
};

export default Reports;
