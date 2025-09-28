import React, { useState, useEffect } from "react";
import Sidebar from "../Sidebar/sidebar";
import "./ArchivedMPAS.custom.css";
import { useNavigate, useLocation } from "react-router-dom";
import { db } from "../firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import { Timestamp } from "firebase/firestore";
import Swal from "sweetalert2"; // <-- Add this import
import logo from "../assets/Logo.jpg"; // Add this import

const ArchivedMPAS = () => {
  const navigate = useNavigate();
  const location = useLocation(); // <-- Add this
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [selectedCase, setSelectedCase] = useState(null);
  const [cases, setCases] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [casesPerPage] = useState(10);
  const [loading, setLoading] = useState(true); // Add loading state

  const handleView = (caseData) => {
    setSelectedCase(caseData);
  };

  const handleCloseModal = () => {
    setSelectedCase(null);
  };

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  useEffect(() => {
    // Only show Swal if navigated from another page (not if already here)
    if (location.state && location.state.showSwal) {
      Swal.fire({
        icon: "success",
        title: "Login Successful!",
        text: "Welcome to Archived MPAS Cases!",
        timer: 800,
        showConfirmButton: false,
        timerProgressBar: true,
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
          // Remove focus from any button
          Swal.getPopup().blur();
        }
      });
      // Remove state after showing
      window.history.replaceState({}, document.title);
    }

    const fetchArchivedRecords = async () => {
      const snapshot = await getDocs(collection(db, "archivedCases"));
      const archivedData = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          ...data,
          datetime_reported: data.datetime_reported instanceof Timestamp
            ? data.datetime_reported.toDate().toLocaleString()
            : data.datetime_reported || "N/A",
        };
      });

      // Sort: newest date first, then by newest ALARM ID first
      const getCaseTimestamp = (c) => {
        if (c.datetime_reported) {
          const dt = new Date(c.datetime_reported);
          if (!isNaN(dt.getTime())) return dt.getTime();
        }
        return 0;
      };
      archivedData.sort((a, b) => {
        const timeA = getCaseTimestamp(a);
        const timeB = getCaseTimestamp(b);
        if (timeA !== timeB) return timeB - timeA;
        // Use alarm_id for sorting if present, fallback to id
        const idA = a.alarm_id || a.id || "";
        const idB = b.alarm_id || b.id || "";
        if (idB > idA) return 1;
        if (idB < idA) return -1;
        return 0;
      });

      setCases(archivedData);
      setLoading(false); // Set loading to false after fetching
    };

    fetchArchivedRecords();
  }, [navigate, location]);

  const filteredCases = cases.filter(
    (c) =>
      (filter === "All" || c.status === filter) &&
      c.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filteredCases.length / casesPerPage);
  const indexOfLastCase = currentPage * casesPerPage;
  const indexOfFirstCase = indexOfLastCase - casesPerPage;
  const currentCases = filteredCases.slice(indexOfFirstCase, indexOfLastCase);

  const handleLiftingMemo = async (caseData) => {
    let age = caseData.age || "";
    let address = caseData.address || "";
    try {
      // Try to split the name into first and last name
      const nameParts = caseData.name ? caseData.name.split(" ") : [];
      const firstName = nameParts[0] || caseData.name;
      const familyName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : "";

      let q;
      if (familyName) {
        // Match both firstName and familyName for better accuracy
        q = query(
          collection(db, "incidents"),
          where("itemC.firstName", "==", firstName),
          where("itemC.familyName", "==", familyName)
        );
      } else {
        // Fallback to firstName only
        q = query(
          collection(db, "incidents"),
          where("itemC.firstName", "==", firstName)
        );
      }

      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        const incident = snapshot.docs[0].data();
        age = incident.itemC?.age || age;
        address = incident.itemC?.currentAddress || address;
      }
    } catch (err) {
      // fallback to caseData.age/address
    }
    navigate("/Cases/ArchivedMPAS/liftingform", {
      state: {
        name: caseData.name,
        complainant: caseData.complainant,
        imageUrl: caseData.imageUrl,
        age: age,
        address: address
      }
    });
  };

  // Mobile view detection
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (loading) {
    return (
      <div style={{
        width: "100vw",
        height: "100vh",
        background: "#ffff",
        color: "#00264d",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "18px"
      }}>
        <img src={logo} alt="FindLink Logo" style={{ width: 120, marginBottom: 24 }} />
        <div style={{
          border: "6px solid #f3f3f3",
          borderTop: "6px solid #3498db",
          borderRadius: "50%",
          width: 40,
          height: 40,
          animation: "spin 1s linear infinite",
          marginBottom: 16
        }} />
        <style>
          {`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}
        </style>
      </div>
    );
  }

  return (
    <div className="archived-ui-layout">
      <Sidebar isVisible={true} />
      <div className="archived-ui-content">
        <h1 className="archived-ui-title">ARCHIVED MPAS CASES</h1>
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: 24 }}>
          <input
            type="text"
            className="archived-search"
            style={{ minWidth: 250, maxWidth: 300 }}
            placeholder="Search by name..."
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Mobile card view */}
        {isMobile ? (
          <div className="archived-mpas-card-list-mobile">
            {currentCases.length > 0 ? (
              currentCases.map((c, idx) => (
                <div className="archived-mpas-card-mobile" key={c.alarm_id || idx}>
                  <div className="archived-mpas-card-row-mobile">
                    <span className="archived-mpas-card-label-mobile">ALARM ID:</span>
                    <span className="archived-mpas-card-value-mobile">{c.alarm_id}</span>
                  </div>
                  <div className="archived-mpas-card-row-mobile">
                    <span className="archived-mpas-card-label-mobile">Missing Person:</span>
                    <span className="archived-mpas-card-value-mobile">{c.name}</span>
                  </div>
                  <div className="archived-mpas-card-row-mobile">
                    <span className="archived-mpas-card-label-mobile">Status:</span>
                    <span className={`archived-mpas-card-value-mobile archived-mpas-status-text ${
                      c.status === "Resolved"
                        ? "archived-mpas-resolved"
                        : c.status === "Pending"
                        ? "archived-mpas-pending"
                        : "archived-mpas-unresolved"
                    }`}>{c.status}</span>
                  </div>
                  <div className="archived-mpas-card-row-mobile">
                    <span className="archived-mpas-card-label-mobile">Date & Time:</span>
                    <span className="archived-mpas-card-value-mobile">{c.datetime_reported}</span>
                  </div>
                  <div className="archived-mpas-card-actions-mobile">
                    <button
                      className="archived-mpas-view-btn-mobile"
                      onClick={() => handleView(c)}
                    >
                      View
                    </button>
                    <button
                      className="archived-mpas-lifting-btn-mobile"
                      onClick={() => handleLiftingMemo(c)}
                    >
                      Lifting Memo
                    </button>
                  </div>
                  <div className="archived-mpas-card-row-mobile">
                    <span className="archived-mpas-card-label-mobile">PDF:</span>
                    <span className="archived-mpas-card-value-mobile">
                      {c.pdfUrl ? (
                        <a
                          href={c.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="archived-mpas-pdf-btn-mobile"
                        >
                          View PDF
                        </a>
                      ) : (
                        <span style={{ color: "#888" }}>Not Available</span>
                      )}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="archived-mpas-no-data">No archived cases found.</div>
            )}
          </div>
        ) : (
          <div className="archived-table-container">
            <table className="archived-table">
              <thead>
                <tr>
                  <th className="archived-th">ALARM ID</th>
                  <th className="archived-th">MISSING PERSON</th>
                  <th className="archived-th">STATUS</th>
                  <th className="archived-th">DATE &amp; TIME REPORTED</th>
                  <th className="archived-th">ACTIONS</th>
                  <th className="archived-th">PDF COPY</th> {/* Add this column */}
                </tr>
              </thead>
              <tbody>
                {currentCases.length > 0 ? (
                  currentCases.map((c, idx) => (
                    <tr key={c.alarm_id || idx}>
                      <td>{c.alarm_id}</td>
                      <td>{c.name}</td>
                      <td
                        className={
                          c.status === "Resolved"
                            ? "archived-resolved"
                            : c.status === "Pending"
                            ? "archived-pending"
                            : "archived-unresolved"
                        }
                      >
                        {c.status}
                      </td>
                      <td>{c.datetime_reported}</td>
                      <td style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                        <button
                          className="archived-mpas-view-btn"
                          onClick={() => handleView(c)}
                        >
                          View
                        </button>
                        <button
                          className="archived-mpas-lifting-btn"
                          onClick={() => handleLiftingMemo(c)}
                        >
                          Lifting Memo
                        </button>
                      </td>
                      <td>
                        {c.pdfUrl ? (
                          <a
                            href={c.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="archived-btn archived-reports"
                          >
                            View PDF
                          </a>
                        ) : (
                          <span style={{ color: "#888" }}>Not Available</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="archived-no-data">
                      No archived cases found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls updated to match Cases - use new class name for ArchivedMPAS */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", width: "100%" }}>
          <div className="ArchivedMPAS-pagination">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              style={{
                padding: '8px 16px', // smaller padding
                borderRadius: '100px',
                border: 'none',
                background: '#2c2c78',
                color: 'white',
                fontSize: '13px', // smaller font
                minWidth: '48px', // smaller button width
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
              }}
            >
              Prev
            </button>
            <span style={{ fontWeight: 'bold', fontSize: '13px', margin: '0 8px' }}>
              Page {totalPages === 0 ? 0 : currentPage} of {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages || totalPages === 0}
              style={{
                padding: '8px 16px', // smaller padding
                borderRadius: '100px',
                border: 'none',
                background: '#2c2c78',
                color: 'white',
                fontSize: '13px', // smaller font
                minWidth: '48px', // smaller button width
                cursor: currentPage === totalPages || totalPages === 0 ? 'not-allowed' : 'pointer'
              }}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {selectedCase && (
        <div className="archived-modal-overlay" onClick={handleCloseModal}>
          <div className="archived-modal-content" onClick={e => e.stopPropagation()}>
            <h2>Case Details</h2>
            <table className="archived-report-details-table">
              <tbody>
                <tr>
                  <td><b>Incident ID</b></td>
                  <td>{selectedCase.alarm_id || "Unknown"}</td>
                </tr>
                <tr>
                  <td><b>Missing Person</b></td>
                  <td>{selectedCase.name || "Unknown"}</td>
                </tr>
                <tr>
                  <td><b>Status</b></td>
                  <td>{selectedCase.status}</td>
                </tr>
                <tr>
                  <td><b>Date Reported</b></td>
                  <td>{selectedCase.datetime_reported}</td>
                </tr>
                <tr>
                  <td><b>Description</b></td>
                  <td>{selectedCase.descriptions || "No description available"}</td>
                </tr>
                <tr>
                  <td><b>Additional Info</b></td>
                  <td>{selectedCase.additional_info || "No additional info"}</td>
                </tr>
                <tr>
                  <td><b>Complainant</b></td>
                  <td>{selectedCase.complainant || "No complainant provided"}</td>
                </tr>
                <tr>
                  <td><b>Relationship</b></td>
                  <td>{selectedCase.relationship || "No relationship provided"}</td>
                </tr>
                <tr>
                  <td><b>Contact</b></td>
                  <td>{selectedCase.contact_no || "No contact provided"}</td>
                </tr>
                {selectedCase.imageUrl && (
                  <tr>
                    <td><b>Image</b></td>
                    <td>
                      <img src={selectedCase.imageUrl} alt="Missing Person" className="archived-case-image" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <button className="archived-close-btn" onClick={handleCloseModal}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ArchivedMPAS;