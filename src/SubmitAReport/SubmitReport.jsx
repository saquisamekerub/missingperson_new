import React, { useState, useEffect, useRef } from "react";
import {
  GoogleMap,
  Marker,
  useLoadScript,
  StandaloneSearchBox,
} from "@react-google-maps/api";
import "./SubmitReport.css";
import Navbar from "../Navbar/Navbar";
import { auth, db, storage } from "../firebase"; // Firebase imports
import { collection, query, where, getDocs, doc, getDoc, setDoc, Timestamp, GeoPoint } from "firebase/firestore"; // Update imports for modular API
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import axios from "axios";
import { Link, useLocation, useNavigate } from "react-router-dom"; // Add useNavigate
import Swal from "sweetalert2"; // Add this import for SweetAlert2

const API_KEY = "AIzaSyBpeXXTgrLeT9PuUT-8H-AXPTW6sWlnys0"; // Add API key here
const visionAPIURL = `https://vision.googleapis.com/v1/images:annotate?key=${API_KEY}`;

const mapContainerStyle = {
  width: "100%",
  height: "400px",
  borderRadius: "10px",
  boxShadow: "0 4px 8px rgba(0, 0, 0, 0.2)",
};

const defaultCenter = {
  lat: 14.4791,
  lng: 120.8963,
};

const formatDateTime = (dateTime) => {
  const options = {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    timeZoneName: "short",
  };
  return new Date(dateTime).toLocaleString("en-US", options);
};

const EARTH_RADIUS = 6371; // Earth's radius in kilometers

// Haversine formula to calculate the distance between two points
const calculateDistance = (lat1, lng1, lat2, lng2) => {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS * c * 1000; // Convert to meters
};

const calculateBoundingBox = (lat, lng, distanceInMeters) => {
  const latDelta = distanceInMeters / 111320; // Approx. meters per degree latitude
  const lngDelta = distanceInMeters / (111320 * Math.cos((lat * Math.PI) / 180)); // Adjust for longitude
  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLng: lng - lngDelta,
    maxLng: lng + lngDelta,
  };
};

const SubmitReport = ({ totalNumber }) => {
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: API_KEY, // Replace with your actual API key
    libraries: ["places"],
  });

  const location = useLocation(); // Retrieve location object
  const navigate = useNavigate(); // Initialize navigate
  const personDetails = location.state?.person || {}; // Extract person details from state

  const [locationState, setLocationState] = useState(defaultCenter); // Initialize with defaultCenter
  const [markers, setMarkers] = useState([]);
  const [address, setAddress] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [reportData, setReportData] = useState({
    name: personDetails.name || "", // Pre-fill name if available
    dateTimeLastSeen: "", // Ensure this is always empty
    gender: personDetails.gender || "",
    clothing: personDetails.clothing || "",
    features: personDetails.features || "",
    age: personDetails.age || "",
    hairColor: personDetails.hairColor || "",
    description: personDetails.description || "",
    image: "",
    height: "",
  });
  const [imageBase64, setImageBase64] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false); // Updated default state
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const searchBoxRef = useRef(null); // Use StandaloneSearchBox

  useEffect(() => {
    // Check if the user has already accepted the privacy agreement
    const hasAcceptedPrivacy = localStorage.getItem("hasAcceptedSubmitPrivacy");
    if (!hasAcceptedPrivacy) {
      setShowModal(true); // Show the modal if not accepted
    }
  }, []);

  useEffect(() => {
    if (navigator.geolocation) {
      const geoOptions = {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0,
      };

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const userLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          console.log("Accurate GPS Coordinates:", userLocation);
          setLocationState(userLocation);
          setMarkers([userLocation]);
        },
        (error) => {
          console.error("Geolocation Error:", error.message);
          setLocationState(defaultCenter);
          setMarkers([defaultCenter]);
        },
        geoOptions
      );

      return () => navigator.geolocation.clearWatch(watchId);
    } else {
      console.error("Geolocation not supported by this browser.");
      setLocationState(defaultCenter);
      setMarkers([defaultCenter]);
    }
  }, []);

  const handleInputChange = (e) => {
    setReportData({ ...reportData, [e.target.name]: e.target.value });
  };

  const geocodeCoordinates = async (lat, lng) => {
    try {
      const geocoder = new window.google.maps.Geocoder();
      const results = await geocoder.geocode({ location: { lat, lng } });
      if (results.results.length > 0) {
        setAddress(results.results[0].formatted_address); // Update address state
      } else {
        setAddress("Unknown location");
      }
    } catch (error) {
      console.error("Error reverse geocoding coordinates:", error);
      setAddress("Failed to fetch address");
    }
  };

  const handleMapClick = (event) => {
    const newLocation = {
      lat: event.latLng.lat(),
      lng: event.latLng.lng(),
    };
    setLocationState(newLocation);
    setMarkers([newLocation]); // Replace previous markers with the new one
    geocodeCoordinates(newLocation.lat, newLocation.lng); // Fetch address for the clicked location
    console.log("Marker added:", newLocation); // Debugging log
  };

  const handlePlaceSelect = () => {
    const places = searchBoxRef.current.getPlaces();
    if (places && places.length > 0) {
      const place = places[0];
      const newLocation = {
        lat: place.geometry.location.lat(),
        lng: place.geometry.location.lng(),
      };
      setLocationState(newLocation);
      setMarkers([newLocation]); // Add marker for the selected place
      setAddress(place.formatted_address); // Update address state
    }
  };

  const handleImageUpload = (event) => {
    const file = event.target.files[0];
    if (!file) {
      alert("No file selected. Please upload an image.");
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      alert("Invalid file type. Please upload an image file.");
          const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = ""; // Clear file input text
      return;
    }

    // Validate file size (e.g., max 5MB)
    const maxSizeInBytes = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSizeInBytes) {
      alert("File size exceeds the 5MB limit. Please upload a smaller image.");
      const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = ""; // Clear file input text
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      setImagePreview(reader.result);
      setReportData({ ...reportData, image: reader.result });

      // Convert image to Base64 for Vision API
      const base64String = reader.result.replace(/^data:image\/[a-z]+;base64,/, "");
      setImageBase64(base64String);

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
          Swal.fire({
            icon: 'error',
            title: 'No person detected',
            text: 'No person detected in the image. Please upload a valid image.',
            confirmButtonColor: '#00264d',
            customClass: { popup: 'evidence-error-swal' }
          });
          setImagePreview(null); // Clear image preview
          setReportData({ ...reportData, image: '' }); // Clear image data
          const fileInput = document.querySelector('input[type="file"]');
          if (fileInput) fileInput.value = ''; // Clear file input text
          return;
        }

        // Clear error if a valid image is detected
        setError(""); // Add this line
        console.log("Face detection successful:", faces);
      } catch (error) {
        console.error("Error with face detection:", error);
        alert("Failed to process the image for face detection. Please try again.");
        const fileInput = document.querySelector('input[type="file"]');
        if (fileInput) fileInput.value = ""; // Clear file input text
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImagePreview(null); // Clear image preview
    setReportData({ ...reportData, image: "" }); // Clear only the 'image' field

    // Reset file input
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput) {
      fileInput.value = ""; // Explicitly set to an empty string to clear the text
    }
  };

  const validateForm = () => {
    // Ensure all fields are filled
    for (const key in reportData) {
      if (reportData[key] === "" || !reportData[key]) {
        setError(`Please fill the ${key.replace(/([A-Z])/g, " $1").toLowerCase()} field before submitting.`);
        return false;
      }
    }

    // Ensure a location is selected
    if (!locationState || !locationState.lat || !locationState.lng) {
      setError("Please select a location before submitting.");
      return false;
    }

    // Ensure the address field is not empty
    if (!address || address.trim() === "") {
      setError("Please provide a valid address before submitting.");
      return false;
    }

    // Ensure an image is uploaded
    if (!imageBase64) {
      setError("Please upload an image before submitting.");
      return false;
    }

    setError("");
    return true;
  };

  const uploadImage = async (base64Image) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        setError("You must be signed in to upload an image.");
        return null;
      }

      const storageRef = ref(storage, `reports/${Date.now()}-${user.uid}.jpg`);
      const response = await fetch(base64Image);
      const blob = await response.blob();
      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);
      return downloadURL;
    } catch (error) {
      console.error("Error uploading image:", error);
      setError("Failed to upload image. Please try again.");
      return null;
    }
  };

  const handleSubmit = async () => {
    // Check for missing required fields
    const missingField = Object.values(reportData).some((val) => val === '' || val === null || val === undefined);
    if (missingField || !locationState || !locationState.lat || !locationState.lng || !address || address.trim() === '' || !imageBase64) {
      Swal.fire({
        icon: 'error',
        title: 'Submission Failed',
        text: 'All fields are required',
        confirmButtonColor: '#00264d',
        customClass: { popup: 'evidence-error-swal' }
      });
      return;
    }

    // Confirmation SweetAlert before proceeding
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
      text: "Submitting your report. This may take a few seconds.",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    setLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        setError("You must be signed in to submit a report.");
        setLoading(false);
        return;
      }

      const lat = locationState.lat;
      const lng = locationState.lng;

      // Calculate bounding box for 100 meters
      const { minLat, maxLat, minLng, maxLng } = calculateBoundingBox(lat, lng, 100);

      // Query Firestore for nearby reports within the bounding box
      const reportsCollection = collection(db, "reports");
      const reportsQuery = query(
        reportsCollection,
        where("coordinates", ">=", new GeoPoint(minLat, minLng)),
        where("coordinates", "<=", new GeoPoint(maxLat, maxLng))
      );
      const querySnapshot = await getDocs(reportsQuery);

      // Check if any report is within 100 meters and has the same name
      const duplicateReport = querySnapshot.docs.find((doc) => {
        const data = doc.data();
        const distance = calculateDistance(
          lat,
          lng,
          data.coordinates.latitude,
          data.coordinates.longitude
        );

        // Check for proximity and same name
        const isDuplicate = distance <= 100 && data.name.toLowerCase() === reportData.name.toLowerCase();

        console.log(`Distance to report ${doc.id}: ${distance} meters, Duplicate: ${isDuplicate}`); // Debugging log
        return isDuplicate;
      });

      if (duplicateReport) {
        Swal.fire({
          icon: "warning",
          title: "Duplicate Report Found",
          text: "A similar report has already been submitted within 100 meters of this location.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        setLoading(false);
        return;
      }

      // Proceed with report submission
      const currentDate = new Date();
      const formattedDate = currentDate.toLocaleDateString("en-CA").replace(/-/g, ""); // Use local timezone (YYYYMMDD format)
      const tableName = "reports"; // Table name for reports
      const sequenceDocId = `${tableName}_${formattedDate}`; // Use tableName_date as the document ID

      // Fetch the last sequence number from the database
      const sequenceDocRef = doc(db, "sequences", sequenceDocId);
      const sequenceDoc = await getDoc(sequenceDocRef);

      let sequenceNumber = 1; // Default to 1 if no sequence exists for the date
      if (sequenceDoc.exists()) {
        sequenceNumber = sequenceDoc.data().lastSequence + 1; // Increment the last sequence
      }

      // Update the sequence number in the database
      await setDoc(sequenceDocRef, { lastSequence: sequenceNumber });

      // Pad the sequence number to 3 digits
      const paddedSequence = sequenceNumber.toString().padStart(3, "0");

      const reportId = `REPORTS_${formattedDate}-${paddedSequence}`; // Generate the unique report ID

      const dateTimeLastSeenDate = reportData.dateTimeLastSeen
        ? new Date(reportData.dateTimeLastSeen)
        : null;

      const imageUrl = await uploadImage(`data:image/jpeg;base64,${imageBase64}`);
      if (!imageUrl) {
        setLoading(false);
        return;
      }

      const newReport = {
        reportId,
        name: personDetails.name || "Anonymous",
        age: reportData.age,
        clothing: reportData.clothing,
        coordinates: new GeoPoint(lat, lng),
        dateTimeLastSeen: dateTimeLastSeenDate,
        description: reportData.description,
        features: reportData.features,
        gender: reportData.gender,
        hairColor: reportData.hairColor,
        height: reportData.height,
        imageUrl,
        timestamp: Timestamp.now(),
        uid: user.uid,
        createdAt: Timestamp.now(),
      };

      await setDoc(doc(db, "reports", reportId), newReport);

      Swal.fire({
        icon: "success",
        title: "Report Submitted",
        text: "Your report has been submitted successfully!",
        timer: 2000,
        showConfirmButton: false,
        timerProgressBar: true,
        // confirmButtonText: "OK",
        // confirmButtonColor: "#00264d",
      }).then(() => {
        navigate("/Home");
      });

      setReportData({
        name: "",
        dateTimeLastSeen: "",
        gender: "",
        clothing: "",
        features: "",
        age: "",
        hairColor: "",
        description: "",
        image: "",
        height: "",
      });
      setImagePreview(null);
      setAddress("");
      setMarkers([]);
      const fileInput = document.querySelector('input[type="file"]');
      if (fileInput) fileInput.value = null;
    } catch (error) {
      console.error("Error submitting report:", error);
      setError("There was an error submitting the report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDiscard = () => {
    setReportData({
      name: "",
      dateTimeLastSeen: "",
      gender: "",
      clothing: "",
      features: "",
      age: "",
      hairColor: "",
      description: "",
      image: "",
      height: "",
    });
    setImagePreview(null); // Clear image preview
    setAddress(""); // Clear address field
    setMarkers([]); // Clear markers on the map

    // Reset file input
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput) {
      fileInput.value = ""; // Explicitly set to an empty string to clear the text
    }
  };

  const handlePrivacyAgreement = () => {
    localStorage.setItem("hasAcceptedSubmitPrivacy", "true"); // Save acceptance in localStorage
    setShowPrivacyModal(false);
    setShowModal(false);
  };

  const handleDisagree = () => {
    setShowPrivacyModal(false);
    setShowModal(false);
    navigate("/Home");
  };

  if (loadError) return <p>Error loading maps</p>;
  if (!isLoaded) return <p>Loading maps...</p>; // Remove dependency on `locationState`

  return (
    <>
      <Navbar totalNumber={totalNumber} /> {/* Pass totalNumber to Navbar */}

      {/* First Modal - Warning about False Information */}
      {showModal && (
        <div className="submit-modal-overlay">
          <div className="submit-modal-content">
            <h2>⚠️ Important Notice</h2>
            <p>
              Submitting false information in this <strong>Report Form</strong> is a <strong>criminal offense</strong>.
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
                className="submit-modal-button"
              >
                ✅ I Understand
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Second Modal - Data Privacy Act Compliance */}
      {showPrivacyModal && (
        <div className="submit-modal-overlay">
          <div className="submit-modal-content">
            <h2>Data Privacy Act Compliance</h2>
            <p>
              In accordance with <strong>Republic Act No. 10173</strong>, the <strong>Data Privacy Act of 2012</strong>, we ensure that your personal data will be
              processed securely and used solely for law enforcement purposes.
            </p>
            <p>
              By submitting this form, you <strong>voluntarily provide your personal data</strong> for official police use.
              Your information will not be disclosed to unauthorized entities.
            </p>
            <p>For more details, visit the <strong>National Privacy Commission</strong> website.</p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                onClick={handlePrivacyAgreement} // Save acceptance and close modal
                className="submit-modal-button"
              >
                ✅ Agree & Proceed
              </button>
              <Link to="/Home" className="submit-modal-button decline">
                ❌ Disagree
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Blur the main content when a modal is open */}
      <div className={showModal || showPrivacyModal ? "blur-background" : ""}>
        <div className="submittip-page">
          <div className="submittip-header">REPORT A SIGHTING</div>
          <div className="submittip-wrapper">
            {/* LEFT COLUMN */}
            <div className="submittip-left">
              <h2 style={{ marginBottom: "20px", fontWeight: "bold" }}>Reporting sighting Details</h2>

              <div className="submittip-form-group-row">
                {/* Removed the "Name" field from the UI */}
              </div>

              <div className="submittip-form-group-row">
                <div className="submittip-form-group">
                  <label>Date & Time Last Seen</label>
                  <input
                    type="datetime-local"
                    name="dateTimeLastSeen"
                    value={reportData.dateTimeLastSeen} // Bind to state
                    onChange={handleInputChange}
                    required // Mark as required
                  />
                </div>
                <div className="submittip-form-group">
                  <label>Gender</label>
                  <select
                    name="gender"
                    value={reportData.gender || ""} // Bind to state
                    onChange={handleInputChange}
                    required // Mark as required
                  >
                    <option value="" disabled>Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>

              <div className="submittip-form-group-row">
                <div className="submittip-form-group">
                  <label>Age Range</label>
                  <select
                    name="age"
                    value={reportData.age || ""} // Bind to state
                    onChange={handleInputChange}
                    required // Mark as required
                  >
                    <option value="" disabled>Select Age Range</option>
                    <option value="0-5">0-5</option>
                    <option value="6-12">6-12</option>
                    <option value="13-17">13-17</option>
                    <option value="18-25">18-25</option>
                    <option value="26-35">26-35</option>
                    <option value="36-50">36-50</option>
                    <option value="51+">51+</option>
                  </select>
                </div>
                <div className="submittip-form-group">
                  <label>Height Range</label>
                  <select
                    name="height"
                    value={reportData.height || ""} // Bind to state
                    onChange={handleInputChange}
                  >
                    <option value="" disabled>Select Height range</option>
                    <option value="Under 4'(&lt; 122cm)">Under 4'(&lt; 122cm)</option>
                    <option value="4' -4'6'(122-137cm)">4' -4'6'(122-137cm)</option>
                    <option value="4'7 -5'(140-152cm)">4'7 -5'(140-152cm)</option>
                    <option value="5'1 -5'6(155-168cm)">5'1 -5'6(155-168cm)</option>
                    <option value="5'7 -6'(170-183cm)">5'7 -6'(170-183cm)</option>
                    <option value="6'1 -6'6(185-198cm)">6'1 -6'6(185-198cm)</option>
                    <option value="Over 6'6'(&gt; 198cm)">Over 6'6'(&gt; 198cm)</option>
                  </select>
                </div>
              </div>

              <div className="submittip-form-group-row">
                <div className="submittip-form-group">
                  <label>Hair Color</label>
                  <input
                    type="text"
                    name="hairColor"
                    value={reportData.hairColor} // Bind to state
                    onChange={handleInputChange}
                    required // Mark as required
                  />
                </div>
              </div>

              <div className="submittip-form-group-row">
                <div className="submittip-form-group">
                  <label>Clothing Description</label>
                  <input
                    type="text"
                    name="clothing"
                    value={reportData.clothing} // Bind to state
                    onChange={handleInputChange}
                    required // Mark as required
                  />
                </div>
                <div className="submittip-form-group">
                  <label>Distinguishing Features</label>
                  <input
                    type="text"
                    name="features"
                    value={reportData.features} // Bind to state
                    onChange={handleInputChange}
                    required // Mark as required
                  />
                </div>
              </div>

              <div className="submittip-form-group full-width">
                <label>Additional Description</label>
                <textarea
                  name="description"
                  rows="3"
                  value={reportData.description} // Bind to state
                  onChange={handleInputChange}
                  required // Mark as required
                />
              </div>

              <div className="submittip-form-group full-width">
                <label>Upload Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  required // Mark as required
                />
                {imagePreview && (
                  <div className="submittip-image-preview">
                    <img src={imagePreview} alt="Preview" />
                    <button onClick={handleRemoveImage} className="submittip-remove-btn">Remove</button>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div className="submittip-right">
              <h2 style={{ marginBottom: "20px", fontWeight: "bold" }}>Location Details</h2>
              <div className="submittip-form-group full-width">
                <StandaloneSearchBox
                  onLoad={(ref) => (searchBoxRef.current = ref)}
                  onPlacesChanged={handlePlaceSelect}
                >
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Search for a location..."
                  />
                </StandaloneSearchBox>
              </div>
              <GoogleMap
                mapContainerStyle={mapContainerStyle}
                zoom={16} // Adjusted zoom level for testing
                center={locationState} // Use detected location or defaultCenter
                onClick={handleMapClick}
              >
                {markers.map((marker, index) => (
                  <Marker key={index} position={marker} />
                ))}
              </GoogleMap>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "20px", marginTop: "20px" }}>
                <button
                  className="submittip-remove-btn"
                  style={{ flex: 1 }}
                  onClick={handleDiscard} // Bind the discard button to handleDiscard
                  disabled={loading}
                >
                  Discard
                </button>
                <button className="submittip-submit-btn" style={{ flex: 1 }} onClick={handleSubmit} disabled={loading}>
                  {loading ? "Submitting..." : "Submit"}
                </button>
              </div>
              {error && <p className="error-message">{error}</p>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default SubmitReport;