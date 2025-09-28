import React, { useState, useEffect } from "react";
import "./CaseEvidence.css";
import Sidebar from "../Sidebar/sidebar";
import { db } from "../firebase";
import { collection, query, orderBy, doc, updateDoc, onSnapshot, where, getDocs, addDoc, serverTimestamp, setDoc } from "firebase/firestore";

const CaseEvidence = () => {
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedEvidence, setSelectedEvidence] = useState(null);
    const [evidenceRecords, setEvidenceRecords] = useState([]);
    const [loading, setLoading] = useState(true);

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Replace the fetchEvidence useEffect with a real-time listener
    useEffect(() => {
        const unsubscribe = onSnapshot(
            query(collection(db, "CaseEvidence"), orderBy("createdAt", "desc")),
            (snapshot) => {
                const records = snapshot.docs.map((doc, idx) => {
                    const data = doc.data();
                    try {
                        // Generate evidenceId in the format EVD-YYYYMMDD-XXXX
                        let evidenceId = data.evidence_id;
                        if (!evidenceId && data.createdAt) {
                            const date = data.createdAt.toDate();
                            const formattedDate = date.toISOString().split("T")[0].replace(/-/g, "");
                            const uniqueNumber = String(idx + 1).padStart(4, "0");
                            evidenceId = `EVD-${formattedDate}-${uniqueNumber}`;
                        }
                        return {
                            id: doc.id,
                            caseId: data.alarm_id || "",
                            evidenceId: evidenceId || "",
                            missingPerson: data.MissingPersonName || "Unknown",
                            dateSubmitted: data.createdAt?.toDate
                                ? data.createdAt.toDate().toLocaleDateString()
                                : "Unknown",
                            status: data.status || "Unknown",
                            fileUrl: data.EvidenceimageUrl || "",
                            statement: data.Statement || "",
                            signatureUrl: data.eSignature || "",
                        };
                    } catch (error) {
                        console.error("Error processing document:", doc.id, error);
                        return null; // Skip invalid documents
                    }
                }).filter((record) => record !== null); // Remove invalid records
                setEvidenceRecords(records);
                setLoading(false);
            },
            (error) => {
                console.error("Error fetching evidence records:", error);
                setEvidenceRecords([]);
                setLoading(false);
            }
        );

        return () => unsubscribe(); // Cleanup listener on unmount
    }, []);

    // Filtering logic
    const filteredRecords = evidenceRecords.filter((record) => {
        const matchesSearch = record.missingPerson
            .toLowerCase()
            .includes(searchTerm.toLowerCase());
        return matchesSearch;
    });

    // Pagination logic
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentRecords = filteredRecords.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);

    const handleNextPage = () => {
        if (currentPage < totalPages) setCurrentPage(currentPage + 1);
    };

    const handlePrevPage = () => {
        if (currentPage > 1) setCurrentPage(currentPage - 1);
    };

    // Reset to first page when filters/search change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    const updateEvidenceId = async () => {
        const docId = "JJkiuVClbYBmP0kb7mxA"; // Document ID
        const newEvidenceId = "EVD-20250821-0001"; // New evidence ID
        try {
            const docRef = doc(db, "CaseEvidence", docId);
            await updateDoc(docRef, { evidence_id: newEvidenceId });
            console.log(`Document ${docId} updated successfully with evidence_id: ${newEvidenceId}`);
        } catch (error) {
            console.error("Error updating document:", error);
        }
    };

    const updateSpecificEvidenceId = async (evidenceIdToUpdate, newEvidenceId) => {
        try {
            const q = query(
                collection(db, "CaseEvidence"),
                where("evidence_id", "==", evidenceIdToUpdate) // Query by evidence_id
            );
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                const docRef = querySnapshot.docs[0].ref; // Get the first matching document
                await updateDoc(docRef, { evidence_id: newEvidenceId });
                console.log(`Document with evidence_id ${evidenceIdToUpdate} updated to ${newEvidenceId}`);
            } else {
                console.error(`No document found with evidence_id: ${evidenceIdToUpdate}`);
            }
        } catch (error) {
            console.error("Error updating document:", error);
        }
    };

    const createCaseEvidence = async () => {
        const documentId = "EVD-20250822-0002"; // Specify the document ID
        const evidenceData = {
            evidence_id: documentId, // Use the same ID in the document data
            EvidenceimageUrl: "https://firebasestorage.googleapis.com/v0/b/missing-person-cap.firebasestorage.app/o/caseEvidencePhotos%2FALARM-20250822-0010_9xgk2iZVEUZbuuvOnFEyrDTG5Tv2_1755798460881_Person5.jpg?alt=media&token=baa43a64-3339-4748-8c7a-db9518729724",
            MissingPersonName: "adsdas fasfas adssad",
            Statement: "sdadsad",
            alarm_id: "ALARM-20250822-0010",
            caseId: "ALARM-20250822-0010",
            createdAt: serverTimestamp(), // Automatically set the timestamp
            eSignature: "https://firebasestorage.googleapis.com/v0/b/missing-person-cap.firebasestorage.app/o/caseEvidenceSignatures%2FALARM-20250822-0010_9xgk2iZVEUZbuuvOnFEyrDTG5Tv2_1755798461764.png?alt=media&token=3d47ec5f-ef9e-42f3-b4c0-1a66cb3ef8f3",
            status: "Evidence Submitted",
            userId: "9xgk2iZVEUZbuuvOnFEyrDTG5Tv2",
        };

        try {
            await setDoc(doc(db, "CaseEvidence", documentId), evidenceData);
            console.log(`Document created with ID: ${documentId}`);
        } catch (error) {
            console.error("Error creating document:", error);
        }
    };

    // Call this function where needed
    // updateEvidenceId();
    // updateSpecificEvidenceId();
    // createCaseEvidence();

    // Mobile view detection
    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 768);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    return (
        <>  
        <Sidebar isVisible={!isMobile} />
        <div className="case-evidence-container">
        <h2>Case Evidence Record Management</h2>

        {/* Filters */}
        <div className="case-evidence-filters" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {/* Spacer to retain input position after removing status filter */}
            <div style={{ width: '220px' }}></div>
            <input
            type="text"
            placeholder="Search by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            />
        </div>

        {/* Mobile card view */}
        {isMobile ? (
            <div className="case-evidence-card-list">
                {currentRecords.length > 0 ? (
                    currentRecords.map((record) => (
                        <div className="case-evidence-card organized" key={record.id}>
                            <div className="case-evidence-card-row">
                                <span className="case-evidence-card-label">Evidence ID:</span>
                                <span className="case-evidence-card-value">{record.evidenceId}</span>
                            </div>
                            <div className="case-evidence-card-row">
                                <span className="case-evidence-card-label">Missing Person:</span>
                                <span className="case-evidence-card-value">{record.missingPerson}</span>
                            </div>
                            <div className="case-evidence-card-row">
                                <span className="case-evidence-card-label">Status:</span>
                                <span className={`case-evidence-card-value case-evidence-status-text ${
                                    record.status.toLowerCase().replace(/\s/g, "-")
                                }`}>{record.status}</span>
                            </div>
                            <div className="case-evidence-card-row">
                                <span className="case-evidence-card-label">Date & Time:</span>
                                <span className="case-evidence-card-value">{record.dateSubmitted}</span>
                            </div>
                            <div className="case-evidence-card-actions organized">
                                <button
                                    className="case-evidence-view-btn organized"
                                    onClick={() => setSelectedEvidence(record)}
                                >
                                    View
                                </button>
                                {/* Add more buttons here if needed, e.g. View Reports, Mark Resolved, etc. */}
                            </div>
                            {/* PDF Section Example */}
                            <div className="case-evidence-card-row">
                                <span className="case-evidence-card-label">PDF:</span>
                                <span className="case-evidence-card-value">
                                    {record.pdfUrl ? (
                                        <a
                                            href={record.pdfUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="case-evidence-pdf-btn organized"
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
                    <div className="case-evidence-no-data">No records found.</div>
                )}
            </div>
        ) : (
            <table className="case-evidence-table">
                <thead>
                <tr>
                    <th>Evidence ID</th>
                    {/* <th>Case ID</th> */} {/* Remove Case ID column */}
                    <th>Missing Person</th>
                    <th>Date Submitted</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>
                </thead>
                <tbody>
                {loading ? (
                    <tr>
                        <td colSpan="7" style={{ textAlign: "center" }}>
                            Loading...
                        </td>
                    </tr>
                ) : filteredRecords.length > 0 ? (
                    currentRecords.map((record, idx) => (
                    <tr key={record.id}>
                        <td>{record.evidenceId}</td>
                        {/* <td>{record.caseId}</td> */} {/* Remove Case ID cell */}
                        <td>{record.missingPerson}</td>
                        <td>{record.dateSubmitted}</td>
                        <td>
                        <span
                            className={`case-evidence-status-badge ${
                                record.status.toLowerCase().replace(/\s/g, "-")
                            }`}
                        >
                            {record.status}
                        </span>
                        </td>
                        <td>
                        <button
                            className="case-evidence-view-btn"
                            onClick={() => setSelectedEvidence(record)}
                        >
                            View
                        </button>
                        </td>
                    </tr>
                    ))
                ) : (
                    <tr>
                    <td colSpan="7" style={{ textAlign: "center" }}>
                        No records found.
                    </td>
                    </tr>
                )}
                </tbody>
            </table>
        )}

        {/* Pagination controls - use new class name for CaseEvidence */}
        <div className="CaseEvidence-pagination">
            <button
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                style={{
                    padding: '8px 16px',
                    borderRadius: '100px',
                    border: 'none',
                    background: '#2c2c78',
                    color: 'white',
                    cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
                }}
            >
                Prev
            </button>
            <span style={{ fontWeight: 'bold' }}>
                Page {currentPage} of {totalPages}
            </span>
            <button
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                style={{
                    padding: '8px 16px',
                    borderRadius: '100px',
                    border: 'none',
                    background: '#2c2c78',
                    color: 'white',
                    cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
                }}
            >
                Next
            </button>
        </div>

        {/* Modal */}
        {selectedEvidence && (
            <div className="case-evidence-modal-overlay">
                <div className="case-evidence-modal-content">
                    <h2 className="case-details-title" style={{ textAlign: "center", fontSize: "2.2rem", fontWeight: 700, marginBottom: "1.5rem" }}>
                        Evidence Details
                    </h2>
                    <table className="report-details-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                        <tbody>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", width: "30%", border: "1px solid #ccc", padding: "12px" }}>Evidence ID</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedEvidence.evidenceId}</td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>ALARM ID</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedEvidence.caseId}</td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Missing Person</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedEvidence.missingPerson}</td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Date Submitted</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedEvidence.dateSubmitted}</td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Status</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>
                                    {selectedEvidence.status}
                                </td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Statement</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>{selectedEvidence.statement}</td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>Photo Evidence</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>
                                    {selectedEvidence.fileUrl ? (
                                        <img
                                            src={selectedEvidence.fileUrl}
                                            alt="Uploaded Evidence"
                                            className="case-image"
                                            style={{ maxWidth: "180px", borderRadius: "10px" }}
                                        />
                                    ) : (
                                        <span>No photo evidence.</span>
                                    )}
                                </td>
                            </tr>
                            <tr>
                                <td className="case-details-label" style={{ fontWeight: "bold", textAlign: "right", border: "1px solid #ccc", padding: "12px" }}>E-Signature</td>
                                <td className="case-details-value" style={{ textAlign: "left", border: "1px solid #ccc", padding: "12px" }}>
                                    {selectedEvidence.signatureUrl ? (
                                        <img
                                            src={selectedEvidence.signatureUrl}
                                            alt="E-Signature"
                                            className="case-image"
                                            style={{ maxWidth: "180px", borderRadius: "10px" }}
                                        />
                                    ) : (
                                        <span>No signature provided.</span>
                                    )}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <button className="case-evidence-modal-close" onClick={() => setSelectedEvidence(null)} style={{ marginTop: "1.5rem" }}>Close</button>
                </div>
            </div>
        )}
        </div>
        </>
    );
};



export default CaseEvidence;

