import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./ViewMissingPerson.css"; // Import the CSS file
import Navbar from "../Navbar/Navbar";
import { db } from "../firebase"; // Import Firestore instance
import { collection, getDocs, onSnapshot } from "firebase/firestore"; // Import Firestore functions

// Helper to format Firestore Timestamp, JS Date, or ISO string
function formatDateTime(value) {
  if (!value) return "";
  // Firestore Timestamp (from Firestore)
  if (typeof value === "object" && value.seconds !== undefined && value.nanoseconds !== undefined) {
    // Use toDate() if available (for Firestore Timestamp)
    if (typeof value.toDate === "function") {
      return value.toDate().toLocaleString();
    }
    // Otherwise, fallback to seconds
    const date = new Date(value.seconds * 1000);
    return date.toLocaleString();
  }
  // Already a JS Date
  if (value instanceof Date) {
    return value.toLocaleString();
  }
  // ISO string or string
  const date = new Date(value);
  if (!isNaN(date.getTime())) {
    return date.toLocaleString();
  }
  return "";
}

// Helper to get JS Date from possible Firestore Timestamp, JS Date, or string
function toJSDate(value) {
  if (!value) return new Date(0);
  if (typeof value === "object" && value.seconds !== undefined) {
    if (typeof value.toDate === "function") return value.toDate();
    return new Date(value.seconds * 1000);
  }
  if (value instanceof Date) return value;
  const d = new Date(value);
  if (!isNaN(d.getTime())) return d;
  return new Date(0);
}

const Popup = ({ person, onClose }) => {
  const [showDetails, setShowDetails] = useState(false);
  const navigate = useNavigate();

  const toggleDetails = () => {
    setShowDetails(!showDetails);
  };

  return (
    <div className="popup-overlay" onClick={onClose}>
      <div className="popup-content" onClick={(e) => e.stopPropagation()}>
        <span className="popup-close-btn" onClick={onClose}>&times;</span>
        <img
          src={person.imageUrl || "defaultImage.jpg"}
          alt={person.name}
          className="popup-img"
        />
        <h3 className="popup-person-name">{person.name}</h3>
        <div className="popup-btn-row">
          <button onClick={toggleDetails} className="toggle-description-btn">
            {showDetails ? "Hide Details" : "Show Details"}
          </button>
          <button
            className="view-submit-tip-btn"
            onClick={() => navigate("/SubmitReport", { state: { person: person } })}
          >
            Report A Sighting
          </button>
        </div>
        {showDetails && (
          <table style={{ width: "100%", marginTop: "15px", borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left", width: "40%" }}>Description:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.descriptions}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Address:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.address}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Place Last Seen:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.place_last_seen}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Date/Time Last Seen:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>
                  {formatDateTime(person.datetime_last_seen)}
                  {/* For debugging: {JSON.stringify(person.datetime_last_seen)} */}
                </td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Date/Time Reported:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>
                  {formatDateTime(person.datetime_reported)}
                  {/* For debugging: {JSON.stringify(person.datetime_reported)} */}
                </td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Complainant:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.complainant}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Relationship:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.relationship}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Contact:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.contact_no}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: "bold", padding: "6px 8px", textAlign: "left" }}>Additional Info:</td>
                <td style={{ padding: "6px 8px", textAlign: "left" }}>{person.additional_info}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default function FindLink() {
  const [nameFilter, setNameFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [missingPersons, setMissingPersons] = useState([]);
  const [currentPage, setCurrentPage] = useState(1); // Current page state
  const itemsPerPage = 12; // Number of items per page
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "missingPersons"), async (snapshot) => {
      const personsData = snapshot.docs
        .map(doc => doc.data())
        .filter(person => person.status !== "Archived"); // Exclude archived records

      setMissingPersons(personsData);
    });

    return () => unsubscribe();
  }, []);

  const filteredPersons = missingPersons
    .filter((person) =>
      nameFilter ? person.name.toLowerCase().includes(nameFilter.toLowerCase()) : true
    )
    .filter((person) => {
      if (!yearFilter) return true;
      const reportedYear = toJSDate(person.datetime_reported).getFullYear();
      return reportedYear.toString() === yearFilter;
    })
    .sort((a, b) => 
      sortBy === "newest"
        ? toJSDate(b.datetime_reported) - toJSDate(a.datetime_reported)
        : toJSDate(a.datetime_reported) - toJSDate(b.datetime_reported)
    ); // Newest first, so newest is at top left

  const totalPages = Math.ceil(filteredPersons.length / itemsPerPage);
  const paginatedPersons = filteredPersons.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handlePreviousPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  return (
    <>
      <div className="view-container"> {/* Ensure the class is applied */}
        <h2 className="view-title">VIEW MISSING PERSON</h2>

        <div className="view-filter-container">
          <input
            type="text"
            placeholder="Filter By Name"
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
          />
          <input
            type="number"
            placeholder="Filter By Year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
          />
          <button className="view-filter-btn">Filter</button>
        </div>

        <div className="view-sort-container">
          <label>Sort By:</label>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </div>

        <div className="view-grid-container">
          {paginatedPersons.map((person) => (
            <div
              key={person.case_id}
              className="view-card"
              onClick={() => setSelectedPerson(person)}
            >
              <img src={person.imageUrl || "defaultImage.jpg"} alt="Missing Person" className="view-person-img" />
              <p className="view-person-name">{person.name}</p>
            </div>
          ))}
        </div>

        {/* Pagination controls - use new class name for ViewMissingPerson */}
        <div className="ViewMissingPerson-pagination">
          <button
            onClick={handlePreviousPage}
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
      </div>

      {selectedPerson && (
        <Popup person={selectedPerson} onClose={() => setSelectedPerson(null)} />
      )}
    </>
  );
}
