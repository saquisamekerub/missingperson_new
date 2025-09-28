import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';
import html2canvas from "html2canvas";
import "./IncidentReportForm.css";
import "./IncidentReport2.jsx";
import Navbar from "../Navbar/Navbar";
import Axios from "axios";
import { doc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, setDoc } from 'firebase/firestore';
import Swal from "sweetalert2"; // Add this import for SweetAlert2
import axios from "axios"; // Add this import for Axios
import { auth, db } from "../firebase"; // Import Firebase instance
import logo from "../assets/Logo.jpg"; // Add this import at the top if not present

const VISION_API_KEY = "AIzaSyBpeXXTgrLeT9PuUT-8H-AXPTW6sWlnys0";
const visionAPIURL = `https://vision.googleapis.com/v1/images:annotate?key=${VISION_API_KEY}`;

// Function to resize/compress the image
async function resizeImage(file, maxWidth = 800, maxHeight = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            const reader2 = new FileReader();
            reader2.onload = () => resolve(reader2.result);
            reader2.onerror = reject;
            reader2.readAsDataURL(blob);
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Utility: Compute SHA-256 hash from base64 image data
async function computeImageHash(base64Data) {
  // Use SubtleCrypto for browser SHA-256
  const encoder = new TextEncoder();
  const data = encoder.encode(base64Data);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// Helper to convert Firestore Timestamp or number to YYYY-MM-DD string
function toDateString(val) {
  if (!val) return "";
  let d = null;
  // Firestore Timestamp object with .toDate()
  if (typeof val === "object" && typeof val.toDate === "function") {
    d = val.toDate();
  } else if (typeof val === "object" && val.seconds) {
    d = new Date(val.seconds * 1000);
  } else if (typeof val === "string" && val.match(/^\d{4}-\d{2}-\d{2}$/)) {
    d = new Date(val);
  } else if (typeof val === "number") {
    d = new Date(val);
  } else if (typeof val === "string" && !isNaN(Number(val))) {
    d = new Date(Number(val));
  }
  if (d && !isNaN(d.getTime())) {
    // Format MM/DD/YYYY
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${mm}/${dd}/${yyyy}`;
  }
  return val;
}

const IncidentReportForm = () => {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [formData, setFormData] = useState(() => {
    const savedData = localStorage.getItem("policeFormData");
    const userId = localStorage.getItem("user_id");
    let initialData = savedData ? JSON.parse(savedData) : {
      familyNameA: "",
      firstNameA: "",
      middleNameA: "",
      qualifierA: "",
      nicknameA: "",
      citizenshipA: "",
      sexGenderA: "",
      civilStatusA: "",
      dateOfBirthA: "", // <-- use dateOfBirthA instead of dobA
      ageA: "",
      placeOfBirthA: "",
      homePhoneA: "",
      mobilePhoneA: "",
      currentAddressA: "",
      selectedProvinceA: "Cavite",
      otherAddressA: "",
      educationA: "",
      occupationA: "",
      idCardA: "",
      emailA: "",
  

  //Item C
  familyNameC: "",
  firstNameC: "",
  middleNameC: "",
  qualifierC: "",
  nicknameC: "",
  citizenshipC: "",
  sexGenderC: "",
  civilStatusC: "",
  dateOfBirthC: "", // <-- use dateOfBirthC instead of dobA for C
  ageC: "",
  placeOfBirthC: "",
  homePhoneC: "",
  mobilePhoneC: "",
  currentAddressC: "",
  selectedProvinceC: "Cavite",
  otherAddressC: "",
  educationC: "",
  occupationC: "",
  workaddress: "",
  emailC: "",

  //Item D
  incidenttype: "",
  datetime: "",
  placeOfIncident: "",
  narrative: "",
  };

    // Autofill from Firestore if userId exists
    if (userId) {
      const fetchUserData = async () => {
        try {
          const userRef = query(collection(db, "users"), where("userId", "==", userId)); // Match userId field
          const userSnapshot = await getDocs(userRef);

          if (!userSnapshot.empty) {
            const userData = userSnapshot.docs[0].data(); // Get the first matching document
            initialData = {
              ...initialData,
              familyNameA: userData.lastName || initialData.familyNameA,
              firstNameA: userData.firstName || initialData.firstNameA,
              middleNameA: userData.middleName || initialData.middleNameA,
              dateOfBirthA: userData.birthday || initialData.dateOfBirthA,
              ageA: userData.age || initialData.ageA,
              emailA: userData.email || initialData.emailA,
              mobilePhoneA: userData.phoneNumber || initialData.mobilePhoneA,
              idCardA: userData.selectedIDType || initialData.idCardA,
              sexGenderA: userData.gender || initialData.sexGenderA,
            };
          } else {
            console.error("No user found with the given userId.");
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      };
      fetchUserData();
    }

    return initialData;
  });

// Save form data to localStorage whenever it changes
useEffect(() => {
localStorage.setItem("policeFormData", JSON.stringify(formData));
}, [formData]);

const handleChange = (e) => {
  const { name, value } = e.target;
  setFormData((prevData) => ({
    ...prevData,
    [name]: value,
  }));
};

const handleModalChange = () => {
  setShowModal(false);
};

const handleSaveCopy = async () => {
  if (!formData) {
    alert("No data available for PDF.");
    return;
  }

  // Generate PDF blob
  const blob = await pdf(<IncidentReportpdf data={formData} />).toBlob();

  // Save as file
  saveAs(blob, "incident_report.pdf");
};

const [isExportingPDF, setIsExportingPDF] = useState(false);

// Update handleSavePDF to set exporting state
const handleSavePDF = async () => {
  setIsExportingPDF(true);
  const formElement = document.querySelector(".incident-form-container");
  if (!formElement) {
    alert("Form not found!");
    return;
  }

  try {
    // Format the date of birth before rendering
    const formattedDobA = formatDateMMDDYYYY(formData.dateOfBirthA);
    const formattedDobC = formatDateMMDDYYYY(formData.dateOfBirthC);

    // Temporarily replace the date of birth in the form data
    const originalDobA = formData.dateOfBirthA;
    const originalDobC = formData.dateOfBirthC;
    setFormData((prevData) => ({
      ...prevData,
      dateOfBirthA: formattedDobA,
      dateOfBirthC: formattedDobC,
    }));

    // Replace the textarea with a div for rendering purposes
    const narrativeTextarea = document.querySelector('textarea[name="narrative"]');
    const narrativeDiv = document.createElement("div");
    narrativeDiv.style.whiteSpace = "pre-wrap";
    narrativeDiv.style.wordWrap = "break-word";
    narrativeDiv.style.border = "1px solid #000";
    narrativeDiv.style.padding = "5px";
    narrativeDiv.style.minHeight = "150px";
    narrativeDiv.style.fontSize = "14px";
    narrativeDiv.style.lineHeight = "1.5";
    narrativeDiv.textContent = narrativeTextarea.value;

    // Temporarily replace the textarea with the div
    narrativeTextarea.style.display = "none";
    narrativeTextarea.parentNode.insertBefore(narrativeDiv, narrativeTextarea);

    // Capture the form with html2canvas
    const canvas = await html2canvas(formElement, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const canvasHeight = (canvas.height * pdfWidth) / canvas.width;

    if (canvasHeight > pdfHeight) {
      // Split content into multiple pages
      let position = 0;
      while (position < canvas.height) {
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = Math.min(canvas.height - position, canvas.width * (pdfHeight / pdfWidth));
        const pageContext = pageCanvas.getContext("2d");
        pageContext.drawImage(canvas, 0, -position, canvas.width, canvas.height);

        const pageImgData = pageCanvas.toDataURL("image/png");
        pdf.addImage(pageImgData, "PNG", 0, 0, pdfWidth, pdfHeight);

        position += pageCanvas.height;
        if (position < canvas.height) {
          pdf.addPage();
        }
      }
    } else {
      // Add the single image to the PDF
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, canvasHeight);
    }

    pdf.save("incident_report.pdf");
    setIsExportingPDF(false);

    // Restore the original date of birth
    setFormData((prevData) => ({
      ...prevData,
      dateOfBirthA: originalDobA,
      dateOfBirthC: originalDobC,
    }));

    // Restore the textarea after saving
    narrativeDiv.remove();
    narrativeTextarea.style.display = "block";
  } catch (error) {
    console.error("Error generating PDF:", error);
    alert("Failed to generate PDF. Please try again.");
  }
};

  // PSGC barangay logic
  const [caviteProvinceCode, setCaviteProvinceCode] = useState("");
  const [locations, setLocations] = useState([]); // Combined cities and towns
  const [barangays, setBarangays] = useState({});
  const [selectedTownA, setSelectedTownA] = useState("");
  const [selectedBarangayA, setSelectedBarangayA] = useState("");
  const [selectedVillageA, setSelectedVillageA] = useState("");
  
  const [selectedTownC, setSelectedTownC] = useState("");
  const [selectedBarangayC, setSelectedBarangayC] = useState("");
  const [selectedVillageC, setSelectedVillageC] = useState("");
  
  const [selectedOtherTownA, setSelectedOtherTownA] = useState("");
  const [selectedOtherBarangayA, setSelectedOtherBarangayA] = useState("");
  const [selectedOtherVillageA, setSelectedOtherVillageA] = useState("");

  const [selectedOtherTownC, setSelectedOtherTownC] = useState("");
  const [selectedOtherBarangayC, setSelectedOtherBarangayC] = useState("");
  const [selectedOtherVillageC, setSelectedOtherVillageC] = useState("");
  const [selectedProvince, setSelectedProvince] = useState("Cavite");

  useEffect(() => {
    const fetchCaviteData = async () => {
      try {
        const provincesRes = await Axios.get("https://psgc.gitlab.io/api/provinces/");
        const caviteProvince = provincesRes.data.find(
          (province) => province.name.toLowerCase() === "cavite"
        );
        if (!caviteProvince) return;
        const provinceCode = caviteProvince.code;
        setCaviteProvinceCode(provinceCode);

        const citiesRes = await Axios.get(`https://psgc.gitlab.io/api/cities/`);
        const caviteCities = citiesRes.data
          .filter((city) => city.provinceCode === provinceCode)
          .map((city) => ({ ...city, type: "city" }));

        const municipalitiesRes = await Axios.get(`https://psgc.gitlab.io/api/municipalities/`);
        const caviteMunicipalities = municipalitiesRes.data
          .filter((m) => m.provinceCode === provinceCode)
          .map((town) => ({ ...town, type: "town" }));

        const combinedLocations = [...caviteMunicipalities, ...caviteCities];
        setLocations(combinedLocations);

        const barangaysData = {};
        for (const town of caviteMunicipalities) {
          const townCode = town.code;
          const url = `https://psgc.gitlab.io/api/municipalities/${townCode}/barangays/`;
          try {
            const res = await Axios.get(url);
            barangaysData[town.name.toLowerCase()] = res.data.map((b) => b.name) || [];
          } catch (err) {
            barangaysData[town.name.toLowerCase()] = [];
          }
        }
        for (const city of caviteCities) {
          const cityCode = city.code;
          const url = `https://psgc.gitlab.io/api/cities/${cityCode}/barangays/`;
          try {
            const res = await Axios.get(url);
            barangaysData[city.name.toLowerCase()] = res.data.map((b) => b.name) || [];
          } catch (err) {
            barangaysData[city.name.toLowerCase()] = [];
          }
        }
        setBarangays(barangaysData);
      } catch (error) {
        // handle error
      }
    };
    fetchCaviteData();
  }, []);

  const towns = locations.map((location) => location.name);

  const [dob, setDob] = useState("");
  const [age, setAge] = useState("");

  const handleDobChange = (event) => {
    const birthDate = new Date(event.target.value);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }

    if (isNaN(calculatedAge) || calculatedAge < 0) {
      setFormData((prev) => ({
        ...prev,
        dateOfBirthA: "",
        ageA: "",
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      dateOfBirthA: event.target.value,
      ageA: calculatedAge,
    }));
  };

  const handleSendReport = () => {
    if (validateForm()) {
      alert("Report Sent Successfully!"); // Replace with actual submission logic
    }
  };

  const [showImageUploadModal, setShowImageUploadModal] = useState(false);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [duplicateFileMsg, setDuplicateFileMsg] = useState("");
  const [imageUploadValid, setImageUploadValid] = useState(true); // <-- add this
  const [pendingImageHash, setPendingImageHash] = useState(null); // hash for current image
const [pendingImageDataUrl, setPendingImageDataUrl] = useState(null); // image data for current image

  const handleImageUpload = async (e) => {
    setDuplicateFileMsg("");
    setImageUploadValid(true);
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      Swal.fire({
        icon: "warning",
        title: "Invalid File",
        text: "Please upload an image file.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      e.target.value = "";
      return;
    }

    // Validate file size (max 5MB)
    const maxSizeInBytes = 5 * 1024 * 1024;
    if (file.size > maxSizeInBytes) {
      Swal.fire({
        icon: "warning",
        title: "File Too Large",
        text: "File size exceeds the 5MB limit. Please upload a smaller image.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      e.target.value = "";
      return;
    }

    // Resize/compress the image
    let resizedDataUrl;
    try {
      resizedDataUrl = await resizeImage(file, 800, 800, 0.7);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Image Error",
        text: "Failed to process the image. Please try another file.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      e.target.value = "";
      return;
    }

    // Compute hash
    const base64String = resizedDataUrl.replace(/^data:image\/[a-z]+;base64,/, "");
    const imageHash = await computeImageHash(base64String);

    // Check Firestore for duplicate hash
    const hashQuery = query(collection(db, "imageHashes"), where("hash", "==", imageHash));
    const hashSnapshot = await getDocs(hashQuery);
    if (!hashSnapshot.empty) {
      setDuplicateFileMsg("Duplicate image detected. Please upload a different image.");
      setImageUploadValid(false);
      Swal.fire({
        icon: "warning",
        title: "Duplicate Image",
        text: "This image has already been submitted.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      e.target.value = "";
      setUploadedImage(null);
      setPendingImageHash(null);
      setPendingImageDataUrl(null);
      return;
    }

    // Vision API: Person/Face detection
    try {
      const response = await axios.post(visionAPIURL, {
        requests: [
          {
            image: { content: base64String },
            features: [
              { type: "FACE_DETECTION" },
              { type: "LABEL_DETECTION", maxResults: 10 }
            ]
          }
        ]
      });
      const faces = response.data.responses[0].faceAnnotations || [];
      const labels = response.data.responses[0].labelAnnotations || [];
      const personDetected = labels.some(
        (label) =>
          ["person", "human", "man", "woman", "boy", "girl", "face", "human face"].includes(
            label.description.toLowerCase()
          ) && label.score > 0.5
      );
      const faceDetected = faces.length > 0;

      if (!personDetected && !faceDetected) {
        setUploadedImage(null);
        Swal.fire({
          icon: "warning",
          title: "No Person Detected",
          text: "No person detected in the image. Please upload a valid image.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        e.target.value = "";
        setImageUploadValid(false);
        setPendingImageHash(null);
        setPendingImageDataUrl(null);
        return;
      }

      // Do NOT store hash yet, only after confirmation
      setPendingImageHash(imageHash);
      setPendingImageDataUrl(resizedDataUrl);
      setImageUploadValid(true);
      setUploadedImage(resizedDataUrl);
      localStorage.setItem("uploadedImage", resizedDataUrl);
    } catch (error) {
      setUploadedImage(null);
      Swal.fire({
        icon: "error",
        title: "Image Processing Failed",
        text: "Failed to process the image for face detection. Please try again.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      e.target.value = "";
      setImageUploadValid(false);
      setPendingImageHash(null);
      setPendingImageDataUrl(null);
    }
  };

  const [currentPage, setCurrentPage] = useState(1); // Track the current page
  const totalPages = 3; // Total number of pages

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      if (validateForm()) {
        setCurrentPage(currentPage + 1);
      }
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const handleDobChangeC = (event) => {
    const birthDate = new Date(event.target.value);
    const year = birthDate.getFullYear();
    if (year >= 2013 && year <= 2025) {
      alert("Invalid date. Please enter a date outside the range 2013-2025.");
      setFormData((prevData) => ({
        ...prevData,
        dateOfBirthC: "",
        ageC: "",
      }));
      return;
    }
    setFormData((prevData) => ({
      ...prevData,
      dateOfBirthC: event.target.value,
    }));
    if (!isNaN(birthDate.getTime())) {
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--;
      }
      setFormData((prevData) => ({
        ...prevData,
        ageC: calculatedAge,
      }));
    } else {
      setFormData((prevData) => ({
        ...prevData,
        ageC: "",
      }));
    }
  };

  const progressSteps = ["Reporting Person", "Victim's Data", "Narrative"]; // Step labels

  // Validation for required fields per page
const requiredFieldsPerPage = {
  1: [
    "familyNameA", "firstNameA", "middleNameA", "nicknameA", "citizenshipA", "sexGenderA",
    "civilStatusA", "dateOfBirthA", "ageA", "placeOfBirthA", 
    "mobilePhoneA", "currentAddressA", "educationA", "occupationA", "idCardA",
    "emailA"
  ],
  2: [
    "familyNameC", "firstNameC", "middleNameC", "nicknameC", "citizenshipC", "sexGenderC",
    "civilStatusC", "dateOfBirthC", "ageC", "placeOfBirthC",
    "mobilePhoneC", "currentAddressC", "educationC", "occupationC", "workAddressC",
    "emailC"
  ],
  3: [
    "dateTimeOfIncident", "placeOfIncident", "narrative"
  ]
};

// Function to validate required fields for the current page
const validateForm = () => {
  const requiredFields = requiredFieldsPerPage[currentPage];
  for (const field of requiredFields) {
    if (!formData[field] || String(formData[field]).trim() === "") {
      Swal.fire({
        icon: "warning",
        title: "Missing Field",
        text: `Please fill out the required field: ${field.replace(/([A-Z])/g, " $1").trim()}`,
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      return false;
    }
  }
  return true;
};

  // Combined useEffect for fetching data
  const [loading, setLoading] = useState(true); // Add loading state

  useEffect(() => {
    const fetchData = async () => {
      const savedData = localStorage.getItem("policeFormData");
      const uploadedIDData = localStorage.getItem("uploadedIDData");
      const userId = localStorage.getItem("user_id");

      let newFormData = { ...formData };

      // Load data from localStorage
      if (savedData) {
        const parsedSaved = JSON.parse(savedData);
        newFormData = { ...newFormData, ...parsedSaved };
        // Autofill dateTimeOfIncident from old field if present
        if (parsedSaved.datetime && !parsedSaved.dateTimeOfIncident) {
          newFormData.dateTimeOfIncident = parsedSaved.datetime;
        }
        // Fix dateOfBirthA if needed
        if (parsedSaved.dateOfBirthA) {
          newFormData.dateOfBirthA = toDateString(parsedSaved.dateOfBirthA);
        }
        if (parsedSaved.dateOfBirthC) {
          newFormData.dateOfBirthC = toDateString(parsedSaved.dateOfBirthC);
        }
      }

      // Load uploaded ID data
      if (uploadedIDData) {
        const parsedData = JSON.parse(uploadedIDData);
        newFormData = {
          ...newFormData,
          familyNameA: parsedData.familyName || newFormData.familyNameA,
          firstNameA: parsedData.firstName || newFormData.firstNameA,
          dateOfBirthA: toDateString(parsedData.dateOfBirth) || newFormData.dateOfBirthA,
          placeOfBirthA: parsedData.placeOfBirth || newFormData.placeOfBirthA,
          idCardA: parsedData.idNumber || newFormData.idCardA,
        };
      }

      // Load user data from Firestore
      if (userId) {
        try {
          const userRef = doc(db, "users", userId);
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            newFormData = {
              ...newFormData,
              familyNameA: userData.lastName || newFormData.familyNameA,
              firstNameA: userData.firstName || newFormData.firstNameA,
              middleNameA: userData.middleName || newFormData.middleNameA,
              dateOfBirthA: toDateString(userData.birthday) || newFormData.dateOfBirthA,
              ageA: userData.age || newFormData.ageA,
              emailA: userData.email || newFormData.emailA,
              mobilePhoneA: userData.phoneNumber || newFormData.mobilePhoneA,
              idCardA: userData.selectedIDType || newFormData.idCardA,
              sexGenderA: userData.gender || newFormData.sexGenderA,
            };
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      }

      setFormData(newFormData);
      setLoading(false); // Set loading to false after data is loaded
    };

    fetchData();
  }, []);

  // Delay saving to localStorage to avoid overwriting autofilled data
  useEffect(() => {
    const timeout = setTimeout(() => {
      localStorage.setItem("policeFormData", JSON.stringify(formData));
    }, 500); // Save after 500ms delay
    return () => clearTimeout(timeout);
  }, [formData]);

  // Sync selectedOther address fields for A to formData
useEffect(() => {
  setFormData((prev) => ({
    ...prev,
    selectedOtherTownA,
    selectedOtherBarangayA,
    selectedOtherVillageA,
  }));
}, [selectedOtherTownA, selectedOtherBarangayA, selectedOtherVillageA]);

// Sync selectedOther address fields for C to formData
useEffect(() => {
  setFormData((prev) => ({
    ...prev,
    selectedOtherTownC,
    selectedOtherBarangayC,
    selectedOtherVillageC,
  }));
}, [selectedOtherTownC, selectedOtherBarangayC, selectedOtherVillageC]);

// Sync selectedTownA, selectedBarangayA, selectedVillageA to formData
useEffect(() => {
  setFormData((prev) => ({
    ...prev,
    selectedTownA,
    selectedBarangayA,
    selectedVillageA,
  }));
}, [selectedTownA, selectedBarangayA, selectedVillageA]);

// Sync selectedTownC, selectedBarangayC, selectedVillageC to formData
useEffect(() => {
  setFormData((prev) => ({
    ...prev,
    selectedTownC,
    selectedBarangayC,
    selectedVillageC,
  }));
}, [selectedTownC, selectedBarangayC, selectedVillageC]);

  const handleSubmit = async () => {
    // ...existing code...

    // Map selectedOther... fields to Firestore keys for itemA
    const itemA = {
      ...formData,
      otherAddress: formData.otherAddressA,
      otherBarangay: selectedOtherBarangayA || "",
      otherTownCity: selectedOtherTownA || "",
      otherVillage: selectedOtherVillageA || "",
    };

    // Map selectedOther... fields to Firestore keys for itemC
    const itemC = {
      ...formData,
      otherAddress: formData.otherAddressC,
      otherBarangay: selectedOtherBarangayC || "",
      otherTownCity: selectedOtherTownC || "",
      otherVillage: selectedOtherVillageC || "",
    };

    // ...build your incidentDetails...

    // Save to Firestore
    await addDoc(collection(db, "incidents"), {
      // ...incidentDetails,
      itemA,
      itemC,
      // ...other fields...
    });

    // ...existing code...
  };

  // Save dateOfBirthA to localStorage for access in IncidentReport2
useEffect(() => {
  if (formData.dateOfBirthA) {
    localStorage.setItem("dateOfBirthA", formData.dateOfBirthA);
  }
}, [formData.dateOfBirthA]);

  useEffect(() => {
    const checkPrivacyAgreement = async () => {
      const userId = localStorage.getItem("user_id"); // Get the logged-in user's ID
      if (!userId) {
        setShowModal(true); // Show modal if user is not logged in
        setLoading(false);
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, "users", userId));
        if (userDoc.exists() && userDoc.data().hasAcceptedPrivacy) {
          setShowModal(false); // User has already accepted
        } else {
          setShowModal(true); // Show modal if not accepted
        }
      } catch (error) {
        console.error("Error checking privacy agreement:", error);
        setShowModal(true); // Default to showing modal on error
      } finally {
        setLoading(false);
      }
    };

    checkPrivacyAgreement();
  }, []);

  const handlePrivacyAgreement = async () => {
    const userId = localStorage.getItem("user_id");
    if (!userId) {
      navigate("/"); // Redirect if user is not logged in
      return;
    }

    try {
      await updateDoc(doc(db, "users", userId), { hasAcceptedPrivacy: true });
      setShowPrivacyModal(false);
      setShowModal(false);
    } catch (error) {
      console.error("Error updating privacy agreement:", error);
    }
  };

  const handleDisagree = () => {
    setShowPrivacyModal(false);
    setShowModal(false);
    navigate("/");
  };

  // Fetch saved itemA data from Firestore and autofill the form
  useEffect(() => {
    const fetchSavedReportingPersonData = async () => {
      const userId = localStorage.getItem("user_id");
      if (!userId) return;

      try {
        const docRef = doc(db, "savedReportingPersonData", userId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const savedData = docSnap.data();
          setFormData((prevData) => ({
            ...prevData,
            familyNameA: savedData.familyName || "",
            firstNameA: savedData.firstName || "",
            middleNameA: savedData.middleName || "",
            qualifierA: savedData.qualifier || "",
            nicknameA: savedData.nickname || "",
            citizenshipA: savedData.citizenship || "",
            sexGenderA: savedData.sexGender || "",
            civilStatusA: savedData.civilStatus || "",
            dateOfBirthA: savedData.dateOfBirth || "",
            ageA: savedData.age || "",
            placeOfBirthA: savedData.placeOfBirth || "",
            homePhoneA: savedData.homePhone || "",
            mobilePhoneA: savedData.mobilePhone || "",
            currentAddressA: savedData.currentAddress || "",
            selectedTownA: savedData.town || "", // Map saved town to selectedTownA
            selectedBarangayA: savedData.barangay || "", // Map saved barangay to selectedBarangayA
            selectedVillageA: savedData.villageSitio || "", // Map saved villageSitio to selectedVillageA
            selectedProvinceA: savedData.province || "",
            otherAddressA: savedData.otherAddress || "",
            selectedOtherTownA: savedData.otherTownCity || "", // Map saved otherTownCity to selectedOtherTownA
            selectedOtherBarangayA: savedData.otherBarangay || "", // Map saved otherBarangay to selectedOtherBarangayA
            selectedOtherVillageA: savedData.otherVillage || "", // Map saved otherVillage to selectedOtherVillageA
            educationA: savedData.education || "",
            occupationA: savedData.occupation || "",
            idCardA: savedData.idCard || "",
            emailA: savedData.email || "",
          }));
        }
      } catch (error) {
        console.error("Error fetching saved reporting person data:", error);
      }
    };

    fetchSavedReportingPersonData();
  }, []);

  const handleSaveReportingPerson = async () => {
    const currentUserId = auth.currentUser?.uid;

    if (!currentUserId) {
      console.error("User is not authenticated.");
      return;
    }

    const userDocId = `user_${currentUserId}`; // Construct userDocId

    try {
      console.log("Saving data for userDocId:", userDocId);

      const itemA = {
        userId: currentUserId,
        documentId: userDocId, // Add the documentId field
        familyName: formData.familyNameA,
        firstName: formData.firstNameA,
        middleName: formData.middleNameA,
        qualifier: formData.qualifierA,
        nickname: formData.nicknameA,
        citizenship: formData.citizenshipA,
        sexGender: formData.sexGenderA,
        civilStatus: formData.civilStatusA,
        dateOfBirth: formData.dateOfBirthA,
        age: formData.ageA,
        placeOfBirth: formData.placeOfBirthA,
        homePhone: formData.homePhoneA,
        mobilePhone: formData.mobilePhoneA,
        currentAddress: formData.currentAddressA,
        town: selectedTownA,
        barangay: selectedBarangayA,
        villageSitio: selectedVillageA,
        province: selectedProvince,
        otherAddress: formData.otherAddressA,
        otherTownCity: selectedOtherTownA,
        otherBarangay: selectedOtherBarangayA,
        otherVillage: selectedOtherVillageA,
        education: formData.educationA,
        occupation: formData.occupationA,
        idCard: formData.idCardA,
        email: formData.emailA,
      };

      console.log("Data being saved:", itemA);

      await setDoc(doc(db, "savedReportingPersonData", userDocId), itemA);
      console.log("Reporting person data saved successfully.");
    } catch (error) {
      console.error("Error saving reporting person data:", error);
    }
  };

  // Call handleSaveReportingPerson whenever formData is updated
  useEffect(() => {
    handleSaveReportingPerson();
  }, [
    formData.familyNameA,
    formData.firstNameA,
    formData.middleNameA,
    formData.qualifierA,
    formData.nicknameA,
    formData.citizenshipA,
    formData.sexGenderA,
    formData.civilStatusA,
    formData.dateOfBirthA,
    formData.ageA,
    formData.placeOfBirthA,
    formData.homePhoneA,
    formData.mobilePhoneA,
    formData.currentAddressA,
    formData.selectedProvinceA,
    formData.otherAddressA,
    formData.educationA,
    formData.occupationA,
    formData.idCardA,
    formData.emailA,
  ]);

  const handleSubmitReportForm = async () => {
    const userId = localStorage.getItem("user_id");
    if (!userId) {
      Swal.fire({
        icon: "error",
        title: "Authentication Required",
        text: "You must be logged in to submit the report.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      return;
    }

    try {
      // Prepare the data to save
      const reportData = {
        familyNameA: formData.familyNameA,
        firstNameA: formData.firstNameA,
        middleNameA: formData.middleNameA,
        qualifierA: formData.qualifierA,
        nicknameA: formData.nicknameA,
        citizenshipA: formData.citizenshipA,
        sexGenderA: formData.sexGenderA,
        civilStatusA: formData.civilStatusA,
        dateOfBirthA: formData.dateOfBirthA,
        ageA: formData.ageA,
        placeOfBirthA: formData.placeOfBirthA,
        homePhoneA: formData.homePhoneA,
        mobilePhoneA: formData.mobilePhoneA,
        currentAddressA: formData.currentAddressA,
        selectedProvinceA: formData.selectedProvinceA,
        otherAddressA: formData.otherAddressA,
        educationA: formData.educationA,
        occupationA: formData.occupationA,
        idCardA: formData.idCardA,
        emailA: formData.emailA,
        // Add other fields as needed
      };

      // Save the data to Firestore
      await setDoc(doc(db, "savedReportingPersonData", userId), reportData);

      Swal.fire({
        icon: "success",
        title: "Report Submitted",
        text: "Your report has been successfully saved.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
    } catch (error) {
      console.error("Error saving report data:", error);
      Swal.fire({
        icon: "error",
        title: "Submission Failed",
        text: "An error occurred while saving your report. Please try again.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
    }
  };

  // Fetch saved data from Firestore and populate the form fields
useEffect(() => {
  const fetchSavedData = async () => {
    const userId = localStorage.getItem("user_id");
    if (!userId) return;

    try {
      const docRef = doc(db, "savedReportingPersonData", userId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const savedData = docSnap.data();
        setFormData((prevData) => ({
          ...prevData,
          familyNameA: savedData.familyName || "",
          firstNameA: savedData.firstName || "",
          middleNameA: savedData.middleName || "",
          qualifierA: savedData.qualifier || "",
          nicknameA: savedData.nickname || "",
          citizenshipA: savedData.citizenship || "",
          sexGenderA: savedData.sexGender || "",
          civilStatusA: savedData.civilStatus || "",
          dateOfBirthA: savedData.dateOfBirth || "",
          ageA: savedData.age || "",
          placeOfBirthA: savedData.placeOfBirth || "",
          homePhoneA: savedData.homePhone || "",
          mobilePhoneA: savedData.mobilePhone || "",
          currentAddressA: savedData.currentAddress || "",
          selectedTownA: savedData.town || "", // Map saved town to selectedTownA
          selectedBarangayA: savedData.barangay || "", // Map saved barangay to selectedBarangayA
          selectedVillageA: savedData.villageSitio || "", // Map saved villageSitio to selectedVillageA
          selectedProvince: savedData.province || "",
          otherAddressA: savedData.otherAddress || "",
          selectedOtherTownA: savedData.otherTownCity || "", // Map saved otherTownCity to selectedOtherTownA
          selectedOtherBarangayA: savedData.otherBarangay || "", // Map saved otherBarangay to selectedOtherBarangayA
          selectedOtherVillageA: savedData.otherVillage || "", // Map saved otherVillage to selectedOtherVillageA
          educationA: savedData.education || "",
          occupationA: savedData.occupation || "",
          idCardA: savedData.idCard || "",
          emailA: savedData.email || "",
        }));
      }
    } catch (error) {
      console.error("Error fetching saved data:", error);
    }
  };

  fetchSavedData();
}, []);

  if (loading) return <p>Loading...</p>;

  return (
    <>

      {/* Progress Bar */}
      <div className="irf-progress-bar">
        {progressSteps.map((label, idx, arr) => (
          <>
            <div key={`step-${idx}`} className="irf-progress-step">
              <div
                className={
                  "irf-progress-circle" +
                  (currentPage > idx + 1 ? " completed" : "") +
                  (currentPage === idx + 1 ? " active" : "")
                }
              >
                {currentPage > idx + 1 ? (
                  <span>&#10003;</span>
                ) : (
                  idx + 1
                )}
              </div>
              <div
                className={
                  "irf-progress-label" +
                  (currentPage > idx + 1 ? " completed" : "") +
                  (currentPage === idx + 1 ? " active" : "")
                }
                style={{ minWidth: 70, marginLeft: 2, marginRight: 2 }}
              >
                {label}
              </div>
            </div>
            {idx < arr.length - 1 && (
              <div
                key={`line-${idx}`}
                className={
                  "irf-progress-line" +
                  (currentPage > idx + 1 ? " filled" : "")
                }
                style={{
                  flex: 1,
                  height: 3,
                  background: currentPage > idx + 1 ? "#8bc34a" : "#e0e0e0",
                  margin: "0 6px",
                  borderRadius: 2,
                  minWidth: 30,
                  maxWidth: 60,
                }}
              />
            )}
          </>
        ))}
      </div>

 {/* First Modal - Warning about False Information */}
 {showModal && (
    <div className="irf-modal-overlay">
      <div className="irf-modal-content">
        <h2>⚠️ Important Notice</h2>
        <p>
          Submitting false information in this <strong>Incident Record Form</strong> is a <strong>criminal offense</strong>.
          Misuse of this form can lead to <strong>legal consequences, including imprisonment</strong>.
          Ensure all details provided are accurate and truthful.
        </p>
        <p>By proceeding, you acknowledge and agree to these terms.</p>
        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
          <button
            onClick={() => {
              setShowModal(false);  // Close first modal
              setTimeout(() => setShowPrivacyModal(true), 100); // Open second modal with a tiny delay
            }}
            className="irf-modal-button"
          >
            ✅ I Understand
          </button>
        </div>
      </div>
    </div>
  )}

  {/* Second Modal - Data Privacy Act of the Philippines */}
  {showPrivacyModal && (
    <div className="irf-modal-overlay">
      <div className="irf-modal-content">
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
            onClick={handlePrivacyAgreement} // Save acceptance and close modal
            className="irf-modal-button"
          >
            ✅ Agree & Proceed
          </button>
          <button
            onClick={handleDisagree} // Navigate away if user disagrees
            className="irf-modal-button"
            style={{ background: "#e74c3c", color: "#fff" }}
          >
            ❌ Disagree
          </button>
        </div>
      </div>
    </div>
  )}

 {/* Image Upload Modal */}
{showImageUploadModal && (
  <div className="irf-modal-overlay">
    <div className="irf-modal-content" style={{ position: "relative", minWidth: 320 }}>
      <button
        className="irf-close-button"
        onClick={() => setShowImageUploadModal(false)}
        aria-label="Close"
        title="Close"
        type="button"
      >
        &times;
      </button>
      <h2 style={{ marginTop: 0, marginBottom: 10, color: "#4A90E2" }}>Upload Image</h2>
      <p style={{ fontSize: 13, color: "#555", marginBottom: 12 }}>
        Please upload a clear image of the missing person. Only image files up to 5MB are accepted.
      </p>
      <input
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        style={{ marginBottom: 0 }}
      />
      {duplicateFileMsg && (
        <div style={{ color: "#e74c3c", fontWeight: 600, marginTop: 8 }}>{duplicateFileMsg}</div>
      )}
      {uploadedImage && (
        <div className="irf-image-preview">
          <h4>Preview:</h4>
          <img
            src={uploadedImage}
            alt="Uploaded Preview"
          />
        </div>
      )}
      <button
        className="irf-modal-button"
        onClick={() => {
          setShowImageUploadModal(false);
          // Save hash to localStorage for IncidentReport2
          if (pendingImageHash) {
            localStorage.setItem("pendingImageHash", pendingImageHash);
          }
          // Do NOT store hash in Firestore here!
          // Just keep pendingImageHash and pendingImageDataUrl in state for later use.
          // You may also want to set a flag that the image is confirmed.
        }}
        style={{ marginTop: 10 }}
      >
        Okay
      </button>
    </div>
  </div>
)}



    <div className={`irf-form-container ${showModal ? "blurred" : ""}`} style={{ fontSize: "12px" }}>
        {currentPage === 1 && (
          <div className="irf-police-section gray-bg">
            <h3>ITEM "A" - REPORTING PERSON</h3>
            
            {/* Names Section */}
            <div className="irf-police-box">
              <h4>Name</h4>
              <div className="irf-police-grid">
                      <label>FAMILY NAME:
        <input type="text" name="familyNameA" value={formData.familyNameA} readOnly />
      </label>
      <label>FIRST NAME:
        <input type="text" name="firstNameA" value={formData.firstNameA} readOnly />
      </label>
      <label>MIDDLE NAME:
        <input type="text" name="middleNameA" value={formData.middleNameA} readOnly />
      </label>
      <label>QUALIFIER:
      <select
        name="qualifierA"
        className="irf-police-dropdown"
        value={formData.qualifierA}
        onChange={(e) => {
          setFormData((prev) => ({ ...prev, qualifierA: e.target.value }));
        }}
      >
        <option value="">Select</option>
        <option value="Jr.">Jr.</option>
        <option value="Sr.">Sr.</option>
        <option value="II">II</option>
        <option value="III">III</option>
        <option value="IV">IV</option>
        <option value="V">V</option>
        <option value="VI">VI</option>
        <option value="VII">VII</option>
        <option value="VIII">VIII</option>
        <option value="IX">IX</option>
        <option value="X">X</option>
        <option value="XI">XI</option>
        <option value="XII">XII</option>
        <option value="XIII">XIII</option>
        <option value="XIV">XIV</option>
        <option value="XV">XV</option>
        <option value="XVI">XVI</option>
        <option value="XVII">XVII</option>
        <option value="XVIII">XVIII</option>
        <option value="XIX">XIX</option>
        <option value="XX">XX</option>
      </select>
    </label>
                <label>NICKNAME: <input type="text" name="nicknameA" value={formData.nicknameA} onChange={handleChange} /></label>
              </div>
            </div>

             {/* Names Section */}
             <div className="irf-police-box">
              <h4>Personal Information</h4>
              <div className="irf-police-grid">
                <label>CITIZENSHIP:
      <select
        name="citizenshipA"
        className="irf-police-dropdown"
        value={formData.citizenshipA}
        onChange={(e) => {
          setFormData((prev) => ({ ...prev, citizenshipA: e.target.value }));
        }}
      >
        <option value="">Select</option>
        <option value="Filipino">Filipino</option>
        <option value="American">American</option>
        <option value="Canadian">Canadian</option>
        <option value="Mexican">Mexican</option>
        <option value="British">British</option>
        <option value="German">German</option>
        <option value="French">French</option>
        <option value="Italian">Italian</option>
        <option value="Spanish">Spanish</option>
        <option value="Dutch">Dutch</option>
        <option value="Chinese">Chinese</option>
        <option value="Japanese">Japanese</option>
        <option value="Korean">Korean</option>
        <option value="Indian">Indian</option>
        <option value="Indonesian">Indonesian</option>
        <option value="Malaysian">Malaysian</option>
        <option value="Thai">Thai</option>
        <option value="Vietnamese">Vietnamese</option>
        <option value="Singaporean">Singaporean</option>
        <option value="Bangladeshi">Bangladeshi</option>
        <option value="Pakistani">Pakistani</option>
        <option value="Sri Lankan">Sri Lankan</option>
        <option value="Australian">Australian</option>
        <option value="New Zealander">New Zealander</option>
        <option value="Saudi Arabian">Saudi Arabian</option>
        <option value="Emirati">Emirati</option>
        <option value="Kuwaiti">Kuwaiti</option>
        <option value="Qatari">Qatari</option>
        <option value="Bahraini">Bahraini</option>
        <option value="Omani">Omani</option>
        <option value="Nigerian">Nigerian</option>
        <option value="Egyptian">Egyptian</option>
        <option value="South African">South African</option>
        <option value="Kenyan">Kenyan</option>
        <option value="Moroccan">Moroccan</option>
      </select>
    </label>
            <label>SEX/GENDER:
              <select
                name="sexGenderA"
                className="irf-police-dropdown"
                value={formData.sexGenderA}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, sexGenderA: e.target.value }));
                }}
              >
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </label>
            <label>CIVIL STATUS:
              <select
                name="civilStatusA"
                className="irf-police-dropdown"
                value={formData.civilStatusA}
                onChange={handleChange}
              >
                <option value="">Select</option>
                <option value="Single">Single</option>
                <option value="Married">Married</option>
                <option value="Divorced">Divorced</option>
                <option value="Separated">Separated</option>
                <option value="Widowed">Widowed</option>
              </select>
            </label>
            <label>DATE OF BIRTH: 
              <input
                type="text"
                name="dateOfBirthA"
                value={formData.dateOfBirthA || ""}
                readOnly
              />
            </label>
            <label>AGE:
  <input
    type="number"
    name="ageA"
    value={formData.ageA || ""}
    readOnly // Make it read-only since it's auto-calculated
  />
</label>
            <label>PLACE OF BIRTH: <input type="text" name="placeOfBirthA" value={formData.placeOfBirthA} onChange={handleChange} /></label>
              </div>
            </div>

             {/* Names Section */}
             <div className="irf-police-box">
              <h4>Contact Information</h4>
              <div className="irf-police-grid">
              <label>HOME PHONE (If any): 
  <input type="text" name="homePhoneA" value={formData.homePhoneA} onChange={handleChange} />
</label>
              <label>MOBILE PHONE: <input type="text" name="mobilePhoneA" value={formData.mobilePhoneA} onChange={handleChange} /></label>
              </div>
            </div>

            {/* Address Section */}
            <div className="irf-police-box">
              <h4>Address</h4>
              <div className="irf-police-grid">
                <label>CURRENT ADDRESS: <input type="text" name="currentAddressA" value={formData.currentAddressA} onChange={handleChange} /></label>
                <label>VILLAGE/SITIO:
                  <input
                    type="text"
                    className="irf-police-input"
                    value={selectedVillageA}
                    onChange={(e) => {
                      setSelectedVillageA(e.target.value);
                      setFormData((prev) => ({ ...prev, selectedVillageA: e.target.value }));
                    }}
                    disabled={!selectedBarangayA}
                  />
                </label>
                <label>BARANGAY:
                  <select
                    className="irf-police-dropdown"
                    value={selectedBarangayA}
                    onChange={(e) => {
                      setSelectedBarangayA(e.target.value);
                      setSelectedVillageA("");
                      setFormData((prev) => ({ ...prev, selectedBarangayA: e.target.value }));
                    }}
                    disabled={!selectedTownA}
                  >
                    <option value="">Select Barangay</option>
                    {selectedTownA &&
                      barangays[selectedTownA.toLowerCase()]?.map((barangay, index) => (
                        <option key={index} value={barangay}>{barangay}</option>
                      ))}
                  </select>
                </label>
                <label>TOWN/CITY:
                  <select
                    className="irf-police-dropdown"
                    value={selectedTownA}
                    onChange={(e) => {
                      setSelectedTownA(e.target.value);
                      setSelectedBarangayA("");
                      setSelectedVillageA("");
                      setFormData((prev) => ({ ...prev, selectedTownA: e.target.value }));
                    }}
                  >
                    <option value="">Select Town/City</option>
                    {towns.map((town, index) => (
                      <option key={index} value={town}>{town}</option>
                    ))}
                  </select>
                </label>
                <label>PROVINCE:
                  <select
                    className="irf-police-dropdown"
                    value={selectedProvince}
                    onChange={(e) => setSelectedProvince(e.target.value)}
                  >
                    <option value="Cavite">Cavite</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Other Address Section */}
            <div className="irf-police-box">
              <h4>Other Address</h4>
              <div className="irf-police-grid">
                <label>OTHER ADDRESS: <input type="text" name="otherAddressA" value={formData.otherAddressA} onChange={handleChange} /></label>
                <label>OTHER VILLAGE/SITIO:
                  <input
                    type="text"
                    className="irf-police-input"
                    value={selectedOtherVillageA}
                    onChange={(e) => {
                      setSelectedOtherVillageA(e.target.value);
                      setFormData((prev) => ({ ...prev, selectedOtherVillageA: e.target.value }));
                    }}
                    disabled={!selectedOtherBarangayA}
                  />
                </label>
                <label>BARANGAY:
                  <select
                    className="irf-police-dropdown"
                    value={selectedOtherBarangayA}
                    onChange={(e) => {
                      setSelectedOtherBarangayA(e.target.value);
                      setSelectedOtherVillageA("");
                      setFormData((prev) => ({
                        ...prev,
                        selectedOtherBarangayA: e.target.value,
                      }));
                    }}
                    disabled={!selectedOtherTownA}
                  >
                    <option value="">Select Barangay</option>
                    {selectedOtherTownA &&
                      barangays[selectedOtherTownA.toLowerCase()]?.map((barangay, index) => (
                        <option key={index} value={barangay}>{barangay}</option>
                      ))}
                  </select>
                </label>
                <label>TOWN/CITY:
                  <select
                    className="irf-police-dropdown"
                    value={selectedOtherTownA}
                    onChange={(e) => {
                      setSelectedOtherTownA(e.target.value);
                      setSelectedOtherBarangayA("");
                      setSelectedOtherVillageA("");
                      setFormData((prev) => ({
                        ...prev,
                        selectedOtherTownA: e.target.value,
                      }));
                    }}
                  >
                    <option value="">Select Town/City</option>
                    {towns.map((town, index) => (
                      <option key={index} value={town}>{town}</option>
                    ))}
                  </select>
                </label>
                <label>PROVINCE:
                  <select
                    className="irf-police-dropdown"
                    value={selectedProvince}
                    onChange={(e) => setSelectedProvince(e.target.value)}
                  >
                    <option value="Cavite">Cavite</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Additional Information Section */}
            <div className="irf-police-box">
              <h4>Additional Information</h4>
              <div className="irf-police-grid">
                <label>HIGHEST EDUCATIONAL ATTAINMENT:
  <select
    name="educationA"
    className="irf-police-dropdown"
    value={formData.educationA}
    onChange={handleChange}
  >
    <option value="">Select</option>
    <option value="Elementary School">Elementary School</option>
    <option value="Junior High School">Junior High School</option>
    <option value="Senior High School">Senior High School</option>
    <option value="Vocational/Technical Course">Vocational/Technical Course</option>
    <option value="College Undergraduate">College Undergraduate</option>
    <option value="College Graduate">College Graduate</option>
    <option value="Bachelor's Degree">Bachelor's Degree</option>
    <option value="Master's Degree">Master's Degree</option>
    <option value="Doctorate">Doctorate</option>
    <option value="Post-Doctorate">Post-Doctorate</option>
    <option value="No Formal Education">No Formal Education</option>
  </select>
</label>
                <label>OCCUPATION:
      <select
        name="occupationA"
        className="irf-police-dropdown"
        value={formData.occupationA}
        onChange={handleChange}
      >
        <option value="">Select</option>
        <option value="Student">Student</option>
        <option value="Self-employed">Self-employed</option>
        <option value="Government Employee">Government Employee</option>
        <option value="Private Sector Employee">Private Sector Employee</option>
        <option value="OFW (Overseas Filipino Worker)">OFW (Overseas Filipino Worker)</option>
        <option value="Unemployed">Unemployed</option>
        <option value="Retired">Retired</option>
        <option value="Business Owner">Business Owner</option>
        <option value="Freelancer">Freelancer</option>
        <option value="Professional">Professional</option>
        <option value="Skilled Worker">Skilled Worker</option>
        <option value="Housewife/Househusband">Housewife/Househusband</option>
        <option value="Farmer/Fisher">Farmer/Fisher</option>
        <option value="Driver">Driver</option>
        <option value="Military/Police">Military/Police</option>
        <option value="Healthcare Worker">Healthcare Worker</option>
        <option value="Teacher/Educator">Teacher/Educator</option>
        <option value="IT Professional">IT Professional</option>
        <option value="Engineer">Engineer</option>
      </select>
    </label>
                <label>ID CARD PRESENTED: <input type="text" name="idCardA" value={formData.idCardA} onChange={handleChange} /></label>
                <label>EMAIL ADDRESS: <input type="email" name="emailA" value={formData.emailA} onChange={handleChange} /></label>
              </div>
            </div>
          </div>
        )}

          {currentPage === 2 && (
    <div className="irf-police-section gray-bg">
      <h3>ITEM "C" - VICTIM'S DATA</h3>
      
      {/* Names Section */}
      <div className="irf-police-box">
        <h4>Names</h4>
        <div className="irf-police-grid">
          <label>FAMILY NAME: <input type="text" name="familyNameC" value={formData.familyNameC} onChange={handleChange} /></label>
          <label>FIRST NAME: <input type="text" name="firstNameC" value={formData.firstNameC} onChange={handleChange} /></label>
          <label>MIDDLE NAME: <input type="text" name="middleNameC" value={formData.middleNameC} onChange={handleChange} /></label>
          <label>QUALIFIER:
          <select
            name="qualifierC"
            className="irf-police-dropdown"
            value={formData.qualifierC}
            onChange={(e) => {
              setFormData((prev) => ({ ...prev, qualifierC: e.target.value }));
            }}
          >
            <option value="">Select</option>
            <option value="Jr.">Jr.</option>
            <option value="Sr.">Sr.</option>
            <option value="II">II</option>
            <option value="III">III</option>
            <option value="IV">IV</option>
            <option value="V">V</option>
            <option value="VI">VI</option>
            <option value="VII">VII</option>
            <option value="VIII">VIII</option>
            <option value="IX">IX</option>
            <option value="X">X</option>
            <option value="XI">XI</option>
            <option value="XII">XII</option>
            <option value="XIII">XIII</option>
            <option value="XIV">XIV</option>
            <option value="XV">XV</option>
            <option value="XVI">XVI</option>
            <option value="XVII">XVII</option>
            <option value="XVIII">XVIII</option>
            <option value="XIX">XIX</option>
            <option value="XX">XX</option>
          </select>
        </label>
          <label>NICKNAME: <input type="text" name="nicknameC" value={formData.nicknameC} onChange={handleChange} /></label>
        </div>
      </div>

        {/* Names Section */}
        <div className="irf-police-box">
              <h4>Personal Information</h4>
              <div className="irf-police-grid">
              <label>CITIZENSHIP:
          <select
            name="citizenshipC"
            className="irf-police-dropdown"
            value={formData.citizenshipC}
            onChange={(e) => {
              setFormData((prev) => ({ ...prev, citizenshipC: e.target.value }));
            }}
          >
            <option value="">Select</option>
            <option value="Filipino">Filipino</option>
            <option value="American">American</option>
            <option value="Canadian">Canadian</option>
            <option value="Mexican">Mexican</option>
            <option value="British">British</option>
            <option value="German">German</option>
            <option value="French">French</option>
            <option value="Italian">Italian</option>
            <option value="Spanish">Spanish</option>
            <option value="Dutch">Dutch</option>
            <option value="Chinese">Chinese</option>
            <option value="Japanese">Japanese</option>
            <option value="Korean">Korean</option>
            <option value="Indian">Indian</option>
            <option value="Indonesian">Indonesian</option>
            <option value="Malaysian">Malaysian</option>
            <option value="Thai">Thai</option>
            <option value="Vietnamese">Vietnamese</option>
            <option value="Singaporean">Singaporean</option>
            <option value="Bangladeshi">Bangladeshi</option>
            <option value="Pakistani">Pakistani</option>
            <option value="Sri Lankan">Sri Lankan</option>
            <option value="Australian">Australian</option>
            <option value="New Zealander">New Zealander</option>
            <option value="Saudi Arabian">Saudi Arabian</option>
            <option value="Emirati">Emirati</option>
            <option value="Kuwaiti">Kuwaiti</option>
            <option value="Qatari">Qatari</option>
            <option value="Bahraini">Bahraini</option>
            <option value="Omani">Omani</option>
            <option value="Nigerian">Nigerian</option>
            <option value="Egyptian">Egyptian</option>
            <option value="South African">South African</option>
            <option value="Kenyan">Kenyan</option>
            <option value="Moroccan">Moroccan</option>
          </select>
        </label>
            <label>SEX/GENDER:
              <select
                name="sexGenderC"
                className="irf-police-dropdown"
                value={formData.sexGenderC}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, sexGenderC: e.target.value }));
                }}
              >
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </label>
            <label>CIVIL STATUS:
                <select
                  name="civilStatusC"
                  className="irf-police-dropdown"
                  value={formData.civilStatusC}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Divorced">Divorced</option>
                  <option value="Separated">Separated</option>
                  <option value="Widowed">Widowed</option>
                </select>
            </label>
            <label>DATE OF BIRTH: 
              <input
                type="date"
                name="dateOfBirthC"
                value={formData.dateOfBirthC || ""}
                onChange={handleDobChangeC}
              />
            </label>
            <label>AGE: <input type="number" value={formData.ageC || ""} readOnly /></label>
            <label>PLACE OF BIRTH: <input type="text" name="placeOfBirthC" value={formData.placeOfBirthC} onChange={handleChange} /></label>
              </div>
            </div>

             {/* Names Section */}
             <div className="irf-police-box">
              <h4>Contact Information</h4>
              <div className="irf-police-grid">
              <label>HOME PHONE (If any): 
  <input type="text" name="homePhoneC" value={formData.homePhoneC} onChange={handleChange} />
</label>
              <label>MOBILE PHONE: <input type="text" name="mobilePhoneC" value={formData.mobilePhoneC} onChange={handleChange} /></label>
              </div>
            </div>

      {/* Address Section */}
      <div className="irf-police-box">
        <h4>Address</h4>
        <div className="irf-police-grid">
          <label>CURRENT ADDRESS: <input type="text" name="currentAddressC" value={formData.currentAddressC} onChange={handleChange} /></label>
          <label>VILLAGE/SITIO:
            <input
              type="text"
              className="irf-police-input"
              value={selectedVillageC}
              onChange={(e) => {
                setSelectedVillageC(e.target.value);
                setFormData((prev) => ({ ...prev, selectedVillageC: e.target.value }));
              }}
              disabled={!selectedBarangayC}
            />
          </label>
          <label>BARANGAY:
            <select
              className="irf-police-dropdown"
              value={selectedBarangayC}
              onChange={(e) => {
                setSelectedBarangayC(e.target.value);
                setSelectedVillageC("");
                setFormData((prev) => ({ ...prev, selectedBarangayC: e.target.value }));
              }}
              disabled={!selectedTownC}
            >
              <option value="">Select Barangay</option>
              {selectedTownC &&
                barangays[selectedTownC.toLowerCase()]?.map((barangay, index) => (
                  <option key={index} value={barangay}>{barangay}</option>
                ))}
            </select>
          </label>
          <label>TOWN/CITY:
            <select
              className="irf-police-dropdown"
              value={selectedTownC}
              onChange={(e) => {
                setSelectedTownC(e.target.value);
                setSelectedBarangayC("");
                setSelectedVillageC("");
                setFormData((prev) => ({ ...prev, selectedTownC: e.target.value }));
              }}
            >
              <option value="">Select Town/City</option>
              {towns.map((town, index) => (
                <option key={index} value={town}>{town}</option>
              ))}
            </select>
          </label>
          <label>PROVINCE:
            <select
              className="irf-police-dropdown"
              value={selectedProvince}
              onChange={(e) => setSelectedProvince(e.target.value)}
            >
              <option value="Cavite">Cavite</option>
            </select>
          </label>
        </div>
      </div>

      {/* Other Address Section for ITEM C */}
      <div className="irf-police-box">
        <h4>Other Address</h4>
        <div className="irf-police-grid">
          <label>OTHER ADDRESS: <input type="text" name="otherAddressC" value={formData.otherAddressC} onChange={handleChange} /></label>
          <label>OTHER VILLAGE/SITIO:
            <input
              type="text"
              className="irf-police-input"
              value={selectedOtherVillageC}
              onChange={(e) => {
                setSelectedOtherVillageC(e.target.value);
                setFormData((prev) => ({ ...prev, selectedOtherVillageC: e.target.value }));
              }}
              disabled={!selectedOtherBarangayC}
            />
          </label>
          <label>BARANGAY:
            <select
              className="irf-police-dropdown"
              value={selectedOtherBarangayC}

              onChange={(e) => {
                setSelectedOtherBarangayC(e.target.value);
                setSelectedOtherVillageC("");
                setFormData((prev) => ({
                  ...prev,
                  selectedOtherBarangayC: e.target.value, // <-- save to formData for localStorage
                }));
              }}
              disabled={!selectedOtherTownC}
            >
              <option value="">Select Barangay</option>
              {selectedOtherTownC &&
                barangays[selectedOtherTownC.toLowerCase()]?.map((barangay, index) => (
                  <option key={index} value={barangay}>{barangay}</option>
                ))}
            </select>
          </label>
          <label>TOWN/CITY:
            <select
              className="irf-police-dropdown"
              value={selectedOtherTownC}
              onChange={(e) => {
                setSelectedOtherTownC(e.target.value);
                setSelectedOtherBarangayC("");
                setSelectedOtherVillageC("");
                setFormData((prev) => ({
                  ...prev,
                  selectedOtherTownC: e.target.value, // <-- save to formData for localStorage
                }));
              }}
            >
              <option value="">Select Town/City</option>
              {towns.map((town, index) => (
                <option key={index} value={town}>{town}</option>
              ))}
            </select>
          </label>
          <label>PROVINCE:
            <select
              className="irf-police-dropdown"
              value={selectedProvince}
              onChange={(e) => setSelectedProvince(e.target.value)}
            >
              <option value="Cavite">Cavite</option>
            </select>
          </label>
        </div>
      </div>

      {/* Additional Information Section */}
      <div className="irf-police-box">
        <h4>Additional Information</h4>
        <div className="irf-police-grid">
          <label>HIGHEST EDUCATIONAL ATTAINMENT:
  <select
    name="educationC"
    className="irf-police-dropdown"
    value={formData.educationC}
    onChange={handleChange}
  >
    <option value="">Select</option>
    <option value="Elementary School">Elementary School</option>
    <option value="Junior High School">Junior High School</option>
    <option value="Senior High School">Senior High School</option>
    <option value="Vocational/Technical Course">Vocational/Technical Course</option>
    <option value="College Undergraduate">College Undergraduate</option>
    <option value="College Graduate">College Graduate</option>
    <option value="Bachelor's Degree">Bachelor's Degree</option>
    <option value="Master's Degree">Master's Degree</option>
    <option value="Doctorate">Doctorate</option>
    <option value="Post-Doctorate">Post-Doctorate</option>
    <option value="No Formal Education">No Formal Education</option>
  </select>
</label>
          <label>OCCUPATION:
      <select
        name="occupationC"
        className="irf-police-dropdown"
        value={formData.occupationC}
        onChange={handleChange}
      >
        <option value="">Select</option>
        <option value="Student">Student</option>
        <option value="Self-employed">Self-employed</option>
        <option value="Government Employee">Government Employee</option>
        <option value="Private Sector Employee">Private Sector Employee</option>
        <option value="OFW (Overseas Filipino Worker)">OFW (Overseas Filipino Worker)</option>
        <option value="Unemployed">Unemployed</option>
        <option value="Retired">Retired</option>
        <option value="Business Owner">Business Owner</option>
        <option value="Freelancer">Freelancer</option>
        <option value="Professional">Professional</option>
        <option value="Skilled Worker">Skilled Worker</option>
        <option value="Housewife/Househusband">Housewife/Househusband</option>
        <option value="Farmer/Fisher">Farmer/Fisher</option>
        <option value="Driver">Driver</option>
        <option value="Military/Police">Military/Police</option>
        <option value="Healthcare Worker">Healthcare Worker</option>
        <option value="Teacher/Educator">Teacher/Educator</option>
        <option value="IT Professional">IT Professional</option>
        <option value="Engineer">Engineer</option>
      </select>
    </label>
          <label>WORK ADDRESS: <input type="text" name="workAddressC" value={formData.workAddressC} onChange={handleChange} /></label>
          <label>EMAIL ADDRESS: <input type="email" name="emailC" value={formData.emailC} onChange={handleChange} /></label>
        </div>
      </div>
    </div>
  )}

        {currentPage === 3 && (
          <div className="irf-police-section gray-bg">
            <h3>ITEM "D" - NARRATIVE OF INCIDENT</h3>
            <div className="irf-police-grid">
              <label>TYPE OF INCIDENT: 
        <input 
          type="text" 
          name="incidenttype" 
          value="Missing Person" 
          readOnly 
        />
      </label>
              <label>DATE/TIME OF INCIDENT: 
        <input 
          type="datetime-local" 
          name="dateTimeOfIncident" 
          value={formData.dateTimeOfIncident} 
          onChange={handleChange} 
        />
      </label>
              <label>PLACE OF INCIDENT: <input type="text" name="placeOfIncident" value={formData.placeOfIncident} onChange={handleChange} /></label>
            </div>

            <div className="irf-police-grid"></div>
            <label>ENTER IN DETAIL THE NARRATIVE OF THE INCIDENT OR EVENT, ANSWERING THE WHO, WHAT, WHEN, WHERE, WHY AND HOW OF REPORTING: <textarea rows="4" name="narrative" value={formData.narrative} onChange={handleChange} /></label>

    
          </div>
        )}

      </div> {/* Closing the main container box */}

      <div className="irf-police-button-wrapper">
        <div className="irf-police-button" style={{ gap: 0, justifyContent: "center", alignItems: "center" }}>
          {currentPage > 1 && (
            <button
              className="irf-police-nav-btn"
              style={{
                width: 56,
                height: 32,
                borderRadius: 16,
                background: "#2c297e",
                color: "#fff",
                fontWeight: 600,
                fontSize: 14,
                border: "none",
                marginRight: 5,
                boxShadow: "0 1px 4px rgba(44,41,126,0.08)",
                transition: "background 0.2s"
              }}
              onClick={handlePreviousPage}
            >
              Prev
            </button>
          )}

          <span style={{
            fontSize: 14,
            fontWeight: 600,
            color: "#222",
            margin: "0 6px",
            minWidth: 70,
            textAlign: "center"
          }}>
            Page {currentPage} of {totalPages}
          </span>

          {currentPage < totalPages && (
            <button
              className="irf-police-nav-btn"
              style={{
                width: 56,
                height: 32,
                borderRadius: 16,
                background: "#2c297e",
                color: "#fff",
                fontWeight: 600,
                fontSize: 14,
                border: "none",
                marginLeft: 10,
                boxShadow: "0 1px 4px rgba(44,41,126,0.08)",
                transition: "background 0.2s"
              }}
              onClick={handleNextPage}
            >
              Next
            </button>
          )}

          {currentPage === totalPages && (
            <>
              <button
                className="irf-police-nav-btn"
                style={{
                  width: 56,
                  height: 32,
                  borderRadius: 16,
                  background: "#2c297e",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  border: "none",
                  marginRight: 8,
                  boxShadow: "0 1px 4px rgba(44,41,126,0.08)",
                  transition: "background 0.2s"
                }}
                onClick={() => {
                  if (!uploadedImage || !imageUploadValid) {
                    Swal.fire({
                      icon: "warning",
                      title: "Image Required",
                      text: "Please upload a valid, non-duplicate image before proceeding.",
                      confirmButtonText: "OK",
                      confirmButtonColor: "#00264d",
                    });
                    return;
                  }
                  navigate('/IncidentReport2');
                }}
                disabled={!uploadedImage || !imageUploadValid}
              >
                Next
              </button>
              <button
                className="irf-police-buttonupload btn btn-secondary"
                onClick={() => setShowImageUploadModal(true)}
                style={{
                  minWidth: 40,
                  height: 32,
                  borderRadius: 16,
                  fontSize: 14,
                  padding: "0 12px",
                  marginRight: 3
                }}
              >
                📷 Upload Image
              </button>
            </>
          )}
        </div >     </div>

      
    </>
  
  );
};

export default IncidentReportForm;