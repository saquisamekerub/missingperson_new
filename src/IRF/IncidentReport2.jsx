import { useState, useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, Link, useNavigate } from "react-router-dom"; // Add useNavigate import
import Axios from "axios";
import "./IncidentReport2.css";
import Navbar from "../Navbar/Navbar";
import { collection, query, where, getDocs, setDoc, doc, Timestamp, getDoc, addDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import Swal from "sweetalert2"; // Add this import for SweetAlert2
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage"; // Import Firebase Storage
import axios from "axios"; // <-- Add this if not present
import jsPDF from "jspdf";
import html2canvas from "html2canvas";


const storage = getStorage(); // Initialize Firebase Storage

const VISION_API_KEY = "AIzaSyBpeXXTgrLeT9PuUT-8H-AXPTW6sWlnys0";
const visionAPIURL = `https://vision.googleapis.com/v1/images:annotate?key=${VISION_API_KEY}`;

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
  const encoder = new TextEncoder();
  const data = encoder.encode(base64Data);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

const IncidentReport2 = () => {
  const navigate = useNavigate(); // Add useNavigate initialization
  const [showImageUploadModal, setShowImageUploadModal] = useState(false); // State for image upload modal
  const [uploadedImage, setUploadedImage] = useState(null); // State to store the uploaded image
  const [fetchedImageUrl, setFetchedImageUrl] = useState(null); // State to store the fetched image URL
  const [formData, setFormData] = useState(() => {
    const savedData = localStorage.getItem("policeFormData");
    return savedData
      ? JSON.parse(savedData)
      : {
          familyNameA: "",
          firstNameA: "",
          middleNameA: "",
          qualifierA: "",
          nicknameA: "",
          citizenshipA: "",
          sexGenderA: "",
          civilStatusA: "",
          dateOfBirth: "",
          ageA: "",
          placeOfBirthA: "",
          homePhoneA: "",
          mobilePhoneA: "",
          currentAddressA: "",
          selectedProvinceA: "Cavite",
          otherAddressA: "", // <-- changed from otherAddress
          otherBarangay: "",
          otherTownCity: "",
          otherVillage: "",
          educationA: "",
          occupationA: "",
          idCardA: "",
          emailA: "",
          otherAddressC: "", // <-- for ITEM C
          narrative: "",
        };
  });

  const [caviteProvinceCode, setCaviteProvinceCode] = useState(""); // Add this line
  const [locations, setLocations] = useState([]); // Combined cities and towns
  const [barangays, setBarangays] = useState({});
  const [selectedLocation, setSelectedLocation] = useState(""); // Selected city or town
  const [selectedBarangayA, setSelectedBarangayA] = useState("");
  const [villages, setVillages] = useState({});
  const [selectedVillageA, setSelectedVillageA] = useState(""); // Main address village/sitio for ITEM A
  const [selectedOtherVillageA, setSelectedOtherVillageA] = useState(""); // <-- Add this line
  const [selectedVillage, setSelectedVillage] = useState(""); // Selected village/sitio
  const [selectedProvince, setSelectedProvince] = useState("Cavite"); // Add this line
  const [selectedTownA, setSelectedTownA] = useState("");
  const [selectedBarangayC, setSelectedBarangayC] = useState("");
  const [selectedOtherTownA, setSelectedOtherTownA] = useState(""); // Add this line
  const [selectedVillageC, setSelectedVillageC] = useState("");
  const [selectedOtherBarangayA, setSelectedOtherBarangayA] = useState(""); // Add this line
  const [selectedTownC, setSelectedTownC] = useState(""); // Add this line
  const [selectedOtherTownC, setSelectedOtherTownC] = useState("");
  const [selectedOtherBarangayC, setSelectedOtherBarangayC] = useState("");
  const [selectedOtherVillageC, setSelectedOtherVillageC] = useState("");
  const [selectedOtherAddressC, setSelectedOtherAddressC] = useState(""); // Add this line for ITEM C

  const [dob, setDob] = useState("");
  const [age, setAge] = useState("");
  const [showOtherAddress, setShowOtherAddress] = useState(false);
  const [showOtherAddressC, setShowOtherAddressC] = useState(false); // Add this state for ITEM C
  const [isExportingPDF, setIsExportingPDF] = useState(false); // Add this state

  // Move this line AFTER the locations state is initialized
  const towns = locations.map((location) => location.name);

  const formRef = useRef(null); // Ref for the form container

  useEffect(() => {
    const fetchCaviteData = async () => {
      try {
        const provincesRes = await Axios.get("https://psgc.gitlab.io/api/provinces/");
        const caviteProvince = provincesRes.data.find(
          (province) => province.name.toLowerCase() === "Cavite".toLowerCase()
        );

        if (!caviteProvince) {
          console.error("Cavite not found in provinces data.");
          return;
        }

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
            console.error(`Failed to fetch barangays for ${town.name}`, err);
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
            console.error(`Failed to fetch barangays for ${city.name}`, err);
            barangaysData[city.name.toLowerCase()] = [];
          }
        }

        setBarangays(barangaysData);
      } catch (error) {
        console.error("Error fetching Cavite data:", error);
      }
    };

    fetchCaviteData();
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      const savedData = localStorage.getItem("policeFormData");
      const uploadedIDData = localStorage.getItem("uploadedIDData");
      const userId = localStorage.getItem("user_id");

      let newFormData = { ...formData };

      // Load data from localStorage
      if (savedData) {
        newFormData = { ...newFormData, ...JSON.parse(savedData) };
      }

      // Load uploaded ID data
      if (uploadedIDData) {
        const parsedData = JSON.parse(uploadedIDData);
        newFormData = {
          ...newFormData,
          familyNameA: parsedData.familyName || newFormData.familyNameA,
          firstNameA: parsedData.firstName || newFormData.firstNameA,
          dateOfBirthA: parsedData.dateOfBirth || newFormData.dateOfBirthA,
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
            // Format birthday as MM-DD-YYYY if it's a valid string
            let formattedBirthday = "";
            if (userData.birthday) {
              const dt = new Date(userData.birthday);
              formattedBirthday = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("en-US");
            }

            newFormData = {
              ...newFormData,
              familyNameA: userData.lastName || newFormData.familyNameA,
              firstNameA: userData.firstName || newFormData.firstNameA,
              middleNameA: userData.middleName || newFormData.middleNameA,
              dateOfBirth: formattedBirthday || newFormData.dateOfBirth, // Use formatted date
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

  useEffect(() => {
    const uploadedIDData = localStorage.getItem('uploadedIDData');
    if (uploadedIDData) {
      const parsedData = JSON.parse(uploadedIDData);
      setFormData((prevData) => ({
        ...prevData,
        familyNameA: parsedData.familyName || prevData.familyNameA,
        firstNameA: parsedData.firstName || prevData.firstNameA,
        dateOfBirth: parsedData.dateOfBirth || prevData.dateOfBirth,
        placeOfBirthA: parsedData.placeOfBirth || prevData.placeOfBirthA,
        idCardA: parsedData.idNumber || prevData.idCardA,
      }));
    }
  }, []);

  useEffect(() => {
    const fetchUserData = async () => {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        console.warn("User is not authenticated.");
        return;
      }

      const currentUserId = currentUser.uid;

      try {
        const userRef = doc(db, "users", currentUserId); // Use plain uid as doc ID
        const userDoc = await getDoc(userRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          setFormData((prevData) => ({
            ...prevData,
            familyNameA: userData.familyName || prevData.familyNameA,
            firstNameA: userData.firstName || prevData.firstNameA,
            middleNameA: userData.middleName || prevData.middleNameA,
            dateOfBirthA: userData.dateOfBirth || prevData.dateOfBirthA,
            ageA: userData.age || prevData.ageA,
            emailA: userData.email || prevData.emailA,
            mobilePhoneA: userData.mobilePhone || prevData.mobilePhoneA,
            idCardA: userData.idCard || prevData.idCardA,
            sexGenderA: userData.sexGender || prevData.sexGenderA,
            civilStatusA: userData.civilStatus || prevData.civilStatusA,
            citizenshipA: userData.citizenship || prevData.citizenshipA,
            currentAddressA: userData.currentAddress || prevData.currentAddressA,
            placeOfBirthA: userData.placeOfBirth || prevData.placeOfBirthA,
            selectedProvinceA: userData.province || prevData.selectedProvinceA,
            selectedTownA: userData.town || prevData.selectedTownA,
            selectedBarangayA: userData.barangay || prevData.selectedBarangayA,
            selectedVillageA: userData.villageSitio || prevData.selectedVillageA,
            otherAddressA: userData.otherAddress || prevData.otherAddressA,
            selectedOtherTownA: userData.otherTownCity || prevData.selectedOtherTownA,
            selectedOtherBarangayA: userData.otherBarangay || prevData.selectedOtherBarangayA,
            selectedOtherVillageA: userData.otherVillage || prevData.selectedOtherVillageA,
            educationA: userData.education || prevData.educationA,
            occupationA: userData.occupation || prevData.occupationA,
          }));
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };

    fetchUserData();
  }, []);

  useEffect(() => {
    // Save formData to localStorage whenever it changes
    localStorage.setItem("policeFormData", JSON.stringify(formData));
  }, [formData]);

  useEffect(() => {
    const fetchImage = async () => {
      try {
        const imageRef = ref(storage, "incident_images/example.jpg"); // Replace with the actual file path
        const url = await getDownloadURL(imageRef);
        setFetchedImageUrl(url); // Store the fetched URL in state
      } catch (error) {
        if (error.code === "storage/object-not-found") {
          console.warn("Image not found in Firebase Storage.");
          setFetchedImageUrl(null); // Set to null if the image does not exist
        } else {
          console.error("Error fetching image:", error);
        }
      }
    };

    fetchImage();
  }, []);

  useEffect(() => {
    // Autofill dropdown states from localStorage (IncidentReportForm submission)
    const savedData = localStorage.getItem("policeFormData");
    if (savedData) {
      const data = JSON.parse(savedData);

      // Autofill for ITEM A
      if (data.selectedTownA) setSelectedTownA(data.selectedTownA);
      if (data.selectedBarangayA) setSelectedBarangayA(data.selectedBarangayA);
      if (data.selectedVillageA) setSelectedVillageA(data.selectedVillageA);
      if (data.currentAddressA) setFormData((prev) => ({ ...prev, currentAddressA: data.currentAddressA }));
      if (data.selectedProvinceA) setSelectedProvince(data.selectedProvinceA);

      // Autofill for ITEM C
      if (data.selectedTownC) setSelectedTownC(data.selectedTownC);
      if (data.selectedBarangayC) setSelectedBarangayC(data.selectedBarangayC);
      if (data.selectedVillageC) {
        setSelectedVillageC(data.selectedVillageC); // <-- autofill for ITEM C Village/Sitio
        setFormData((prev) => ({ ...prev, selectedVillageC: data.selectedVillageC }));
      }
      if (data.currentAddressC) setFormData((prev) => ({ ...prev, currentAddressC: data.currentAddressC }));
      if (data.selectedProvinceC) setSelectedProvince(data.selectedProvinceC);

      // Autofill other address fields if present
      if (data.selectedOtherTownA) setSelectedOtherTownA(data.selectedOtherTownA);
      if (data.selectedOtherBarangayA) setSelectedOtherBarangayA(data.selectedOtherBarangayA);
      if (data.selectedOtherVillageA) {
        setSelectedOtherVillageA(data.selectedOtherVillageA); // <-- autofill for ITEM A
        setFormData((prev) => ({ ...prev, otherVillage: data.selectedOtherVillageA })); // optional: sync with formData
      }

      if (data.selectedOtherTownC) setSelectedOtherTownC(data.selectedOtherTownC);
      if (data.selectedOtherBarangayC) setSelectedOtherBarangayC(data.selectedOtherBarangayC);
      if (data.selectedOtherVillageC) {
        setSelectedOtherVillageC(data.selectedOtherVillageC); // <-- autofill for ITEM C
        setFormData((prev) => ({ ...prev, otherVillageC: data.selectedOtherVillageC })); // optional: sync with formData
      }

      // Sync dateOfBirthA and dateOfBirthC from IncidentReportForm
      if (data.dateOfBirthA) {
        setFormData((prev) => ({ ...prev, dateOfBirthA: data.dateOfBirthA }));
      }
      if (data.dateOfBirthC) {
        setFormData((prev) => ({ ...prev, dateOfBirthC: data.dateOfBirthC }));
      }

      // --- Add this for autofilling placeOfIncident from placeOfAccident ---
      if (data.placeofAccident) {
        setFormData((prev) => ({ ...prev, placeOfIncident: data.placeofAccident }));
      }

      // Autofill for ITEM D (Narrative)
      if (data.datetime) {
        setFormData((prev) => ({ ...prev, dateTimeOfIncident: data.datetime })); // <-- autofill date/time of incident
      }
      if (data.placeofAccident) {
        setFormData((prev) => ({ ...prev, placeOfIncident: data.placeofAccident }));
      }
      if (data.narrative) {
        setFormData((prev) => ({ ...prev, narrative: data.narrative }));
      }
      // ...add more if needed, e.g. name, age, etc.
    }
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
    // Sync new fields to state
    if (name === "otherBarangay") setOtherBarangay(value);
    if (name === "otherTownCity") setOtherTownCity(value);
    if (name === "otherVillage") setOtherVillage(value);
    // Sync new fields to state for ITEM C
    if (name === "otherTownCityC") setSelectedOtherTownC(value);
    if (name === "otherBarangayC") setSelectedOtherBarangayC(value);
    if (name === "otherVillageC") setSelectedOtherVillageC(value);
    // No need to sync otherAddressA or otherAddressC to other state
  };

  const handleDobChange = (event, item) => {
    const birthDate = new Date(event.target.value);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }

    if (isNaN(calculatedAge) || calculatedAge < 0) {
      Swal.fire({
        icon: "error",
        title: "Invalid Date of Birth",
        text: "Please enter a valid date.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      return;
    }

    if (item === 'A') {
      setFormData((prevData) => ({
        ...prevData,
        dateOfBirthA: event.target.value,
        ageA: calculatedAge,
      }));
    } else if (item === 'C') {
      setFormData((prevData) => ({
        ...prevData,
        dateOfBirthC: event.target.value,
        ageC: calculatedAge,
      }));
    }
  };

  const handleImageUpload = async (e) => {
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

    // --- NEW: Resize/compress the image before processing ---
    let resizedDataUrl;
    try {
      resizedDataUrl = await resizeImage(file, 800, 800, 0.7); // 800x800px, JPEG quality 0.7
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

    const base64String = resizedDataUrl.replace(/^data:image\/[a-z]+;base64,/, "");
    try {
      // Call Google Vision API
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
        setUploadedImage(null);
        Swal.fire({
          icon: "warning",
          title: "No Person Detected",
          text: "No person detected in the image. Please upload a valid image.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        e.target.value = "";
        return;
      }

      setUploadedImage(resizedDataUrl); // Store the resized image as a base64 string

      // --- NEW: Compute hash and update localStorage ---
      const imageHash = await computeImageHash(base64String);
      localStorage.setItem("pendingImageHash", imageHash);
      // --- END NEW ---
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
    }
  };

  const handleSendReport = async () => {
    // --- NEW: Check for duplicate hash in Firestore before proceeding ---
    const uploadedImageHash = localStorage.getItem("pendingImageHash");
    if (uploadedImageHash) {
      const hashQuery = query(collection(db, "imageHashes"), where("hash", "==", uploadedImageHash));
      const hashSnapshot = await getDocs(hashQuery);
      if (!hashSnapshot.empty) {
        Swal.fire({
          icon: "warning",
          title: "Duplicate Image",
          text: "This image has already been submitted. Please upload a different image.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        return; // Prevent submission immediately
      }
    }
    // --- END NEW ---

    const user = auth.currentUser;
    if (!user) {
      Swal.fire({
        icon: "error",
        title: "Authentication Required",
        text: "You must be logged in to submit the report.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      return;
    }

    // Validation for required fields
    const requiredFields = [
      "familyNameA", "firstNameA", "middleNameA", "nicknameA", "citizenshipA", "sexGenderA",
      "civilStatusA", "dateOfBirthA", "ageA", "placeOfBirthA", // Updated from "dateOfBirth" to "dateOfBirthA"
      "mobilePhoneA", "currentAddressA", "educationA", "occupationA", "idCardA",
      "emailA", "familyNameC", "firstNameC", "middleNameC", "nicknameC", "citizenshipC",
      "sexGenderC", "civilStatusC", "dateOfBirthC", "ageC", "placeOfBirthC", // Updated from "dateOfBirth" to "dateOfBirthC"
      "mobilePhoneC", "currentAddressC", "educationC", "occupationC", "workAddressC", "emailC",
      "dateTimeOfIncident", "placeOfIncident", "narrative"
    ];

    for (const field of requiredFields) {
      if (!formData[field]) {
        // Determine section and label
        let section = "";
        let label = field.replace(/([A-Z])/g, " $1").trim();
        if (field.endsWith("A")) {
          section = 'ITEM "A" - REPORTING PERSON';
          label = label.replace(/ A$/, "");
        } else if (field.endsWith("C")) {
          section = 'ITEM "C" - VICTIM\'S DATA';
          label = label.replace(/ C$/, "");
        } else if (
          [
            "dateTimeOfIncident",
            "placeOfIncident",
            "narrative"
          ].includes(field)
        ) {
          section = "NARRATIVE OF INCIDENT";
        }
        Swal.fire({
          icon: "warning",
          title: "Missing Field",
          html: `<b>Please fill out the required field:</b><br/><b>${label}</b><br/><b>(${section})</b>`,
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        return;
      }
    }

    // Check if an image is uploaded
    if (!uploadedImage) {
      Swal.fire({
        icon: "warning",
        title: "Missing Image",
        text: "Please upload an image before submitting the report.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
      return;
    }

    if (!selectedTownA || !selectedBarangayA || !selectedTownC || !selectedBarangayC) {
      Swal.fire({
        icon: "warning",
        title: "Missing Field",
        text: "Please fill out all required location fields.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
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
      cancelButtonColor: "#2196f3" // light blue for Edit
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

    try {
      // Upload the image to Firebase Storage
      const imageRef = ref(storage, `incident_images/${Date.now()}_${user.uid}.jpg`);
      const response = await uploadBytes(imageRef, await fetch(uploadedImage).then(res => res.blob()));
      const imageUrl = await getDownloadURL(response.ref);

      // Check for duplicate victim data within the current user's reports
      const victimQuery = query(
        collection(db, "incidents"),
        where("itemC.firstName", "==", formData.firstNameC.trim()),
        where("itemC.middleName", "==", formData.middleNameC.trim()),
        where("itemC.familyName", "==", formData.familyNameC.trim()),
        where("itemC.dateOfBirth", "==", formData.dateOfBirthC.trim()),
        where("userId", "==", auth.currentUser.uid) // Restrict to current user's reports
      );

      const victimSnapshot = await getDocs(victimQuery);

      if (!victimSnapshot.empty) {
        Swal.fire({
          icon: "error",
          title: "Duplicate Entry",
          text: "A report with the same victim's details already exists. Please verify the information.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        return;
      }

      const uid = user.uid;

      try {
        const currentDate = new Date();
        const formattedDate = currentDate.toLocaleDateString("en-CA").replace(/-/g, ""); // Use local timezone (YYYYMMDD format)

        // Fetch the last sequence number from the database
        const sequenceDocRef = doc(db, "sequences", formattedDate);
        const sequenceDoc = await getDoc(sequenceDocRef);

        let sequenceNumber = 1; // Default to 1 if no sequence exists for the date
        if (sequenceDoc.exists()) {
          sequenceNumber = sequenceDoc.data().lastSequence + 1; // Increment the last sequence
        }

        // Update the sequence number in the database
        await setDoc(sequenceDocRef, { lastSequence: sequenceNumber });

        // Pad the sequence number to 4 digits
        const paddedSequence = sequenceNumber.toString().padStart(4, "0");

        const incidentId = `IRF-${formattedDate}-${paddedSequence}`;

        // Group fields into itemA, itemC objects
        const itemA = {
          familyName: formData.familyNameA || "",
          firstName: formData.firstNameA || "",
          middleName: formData.middleNameA || "",
          qualifier: formData.qualifierA || "",
          nickname: formData.nicknameA || "",
          citizenship: formData.citizenshipA || "",
          sexGender: formData.sexGenderA || "",
          civilStatus: formData.civilStatusA || "",
          dateOfBirth: formData.dateOfBirthA || "", // Ensure this is in YYYY-MM-DD format
          age: formData.ageA || "", // Ensure age is saved under the name "age"
          placeOfBirth: formData.placeOfBirthA || "",
          homePhone: formData.homePhoneA || "",
          mobilePhone: formData.mobilePhoneA || "",
          currentAddress: formData.currentAddressA || "",
          town: selectedTownA || "",
          barangay: selectedBarangayA || "",
          villageSitio: selectedVillageA || "",
          province: selectedProvince || "",
          otherAddress: formData.otherAddressA || "",
          otherTownCity: selectedOtherTownA || "",
          otherBarangay: selectedOtherBarangayA || "",
          otherVillage: selectedOtherVillageA || "",
          education: formData.educationA || "",
          occupation: formData.occupationA || "",
          idCard: formData.idCardA || "",
          email: formData.emailA || "",
        };

        const itemC = {
          familyName: formData.familyNameC || "",
          firstName: formData.firstNameC || "",
          middleName: formData.middleNameC || "",
          qualifier: formData.qualifierC || "",
          nickname: formData.nicknameC || "",
          citizenship: formData.citizenshipC || "",
          sexGender: formData.sexGenderC || "",
          civilStatus: formData.civilStatusC || "",
          dateOfBirth: formData.dateOfBirthC || "",
          age: formData.ageC || "",
          placeOfBirth: formData.placeOfBirthC || "",
          homePhone: formData.homePhoneC || "",
          mobilePhone: formData.mobilePhoneC || "",
          currentAddress: formData.currentAddressC || "",
          town: selectedTownC || "",
          barangay: selectedBarangayC || "",
          villageSitio: selectedVillageC || "",
          province: selectedProvince || "",
          otherAddress: formData.otherAddressC || "", // <-- use otherAddressC for ITEM C
          education: formData.educationC || "",
          occupation: formData.occupationC || "",
          idCard: formData.idCardC || "",
          email: formData.emailC || "",
          // --- FIX: use state variables for "Other" fields ---
          otherTownCity: selectedOtherTownC || "",
          otherBarangay: selectedOtherBarangayC || "",
          otherVillage: selectedOtherVillageC || "",
          workAddressC: formData.workAddressC || "", // Add this line
        };

        // Format dateTimeOfIncident before saving
        const formattedDateTimeOfIncident = formData.dateTimeOfIncident
          ? Timestamp.fromDate(new Date(formData.dateTimeOfIncident)) // Convert ISO string to Firestore Timestamp
          : null;

        // Save `reportedAt` as a Firestore Timestamp
        const reportedAt = Timestamp.fromDate(currentDate);

        // Include date/time of incident, place of incident, type of incident, and createdAt
        const incidentDetails = {
          incidentId, // Add incidentId field
          dateTimeOfIncident: formattedDateTimeOfIncident,
          placeOfIncident: formData.placeOfIncident || "",
          narrative: formData.narrative || "", // Add narrative field
          createdAt: Timestamp.now(),
          reportedAt, // Save the reportedAt value as a Firestore Timestamp
          typeOfIncident: "Missing Person", // Added type of incident
          imageUrl, // Add the image URL to the incidentDetails map
        };

        await setDoc(doc(db, "incidents", incidentId), {
          itemA,
          itemC,
          incidentDetails,
          userId: uid,
          status: "Reported",
        });

        // --- NEW: Generate PDF, upload to Firebase Storage, and update Firestore with PDF URL ---
        // 1. Generate PDF from the form (html2canvas, scale 1 for speed)
        if (formRef.current) {
          setIsExportingPDF(true);
          setShowImageUploadModal(false);

          // Wait for UI to update
          await new Promise((resolve) => setTimeout(resolve, 100));
          const input = formRef.current;
          const canvas = await html2canvas(input, { scale: 1, useCORS: true }); // scale: 1 for speed
          const imgData = canvas.toDataURL("image/png");
          const pdf = new jsPDF({
            orientation: "portrait",
            unit: "pt",
            format: "a4"
          });
          const pageWidth = pdf.internal.pageSize.getWidth();
          const pageHeight = pdf.internal.pageSize.getHeight();
          const imgWidth = pageWidth;
          const imgHeight = (canvas.height * imgWidth) / canvas.width;
          let position = 0;
          let heightLeft = imgHeight;
          pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
          while (heightLeft > 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
          }
          // 2. Convert PDF to Blob and upload to Firebase Storage
          const pdfBlob = pdf.output("blob");
          const pdfRef = ref(storage, `incident_pdfs/${incidentId}.pdf`);
          await uploadBytes(pdfRef, pdfBlob);
          const pdfUrl = await getDownloadURL(pdfRef);

          // 3. Update the incident document with the PDF URL
          await setDoc(
            doc(db, "incidents", incidentId),
            { pdfUrl },
            { merge: true }
          );

          setIsExportingPDF(false);
        }
        // --- END NEW ---

        // After successful save, close loading and show success
        Swal.close();
        Swal.fire({
          icon: "success",
          title: "Report Saved",
          text: "Your report has been saved successfully!",
          timer: 2000,
          showConfirmButton: false,
          timerProgressBar: true,
        }).then(() => {
          navigate("/CaseTracker"); // Navigate only after the timer
        });

      } catch (error) {
        // Close loading before showing error
        Swal.close();
        Swal.fire({
          icon: "error",
          title: "Error",
          text: error.message || "Failed to save the report. Please try again.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to upload the image. Please try again.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
    }

    // Store hash in Firestore now (after successful upload and confirmation)
    if (uploadedImageHash) {
      await addDoc(collection(db, "imageHashes"), {
        hash: uploadedImageHash,
        uploadedAt: new Date(),
      });
      localStorage.removeItem("pendingImageHash"); // clear after storing
    }
  };

  // Save as PDF handler
  const handleSaveAsPDF = async () => {
    if (!formRef.current) return;
    setIsExportingPDF(true); // Set exporting state
    setShowImageUploadModal(false);

    setTimeout(async () => {
      const input = formRef.current;

      // Format the date of birth before rendering
      const formattedDob = formatDateMMDDYYYY(formData.dateOfBirth);

      // Replace the date of birth in the form data temporarily
      const originalDob = formData.dateOfBirth;
      setFormData((prevData) => ({
        ...prevData,
        dateOfBirth: formattedDob,
      }));

      const canvas = await html2canvas(input, { scale: 1, useCORS: true });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4"
      });

      // Calculate width/height to fit A4
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let position = 0;
      let heightLeft = imgHeight;

      // Add first page
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);

      // Add more pages if needed
      heightLeft -= pageHeight;
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save("IncidentReportForm.pdf");
      setIsExportingPDF(false); // Reset exporting state after export

      // Restore the original date of birth
      setFormData((prevData) => ({
        ...prevData,
        dateOfBirth: originalDob,
      }));
    }, 200);
  };

  // Add this helper function near the top of the component
  function formatDateMMDDYYYY(dateStr) {
    if (!dateStr) return "";
    const dt = new Date(dateStr);
    if (isNaN(dt.getTime())) return dateStr;
    const pad = (n) => n.toString().padStart(2, "0");
    return `${pad(dt.getMonth() + 1)}/${pad(dt.getDate())}/${dt.getFullYear()}`;
  }

  useEffect(() => {
    const savedImage = localStorage.getItem("uploadedImage");
    if (savedImage) {
      setUploadedImage(savedImage); // Load the image into state
    }
  }, []);

  useEffect(() => {
    const dobA = localStorage.getItem("dateOfBirthA");
    if (dobA) {
      setFormData((prev) => ({ ...prev, dateOfBirthA: dobA }));
    }
  }, []);

  return (
    <>
      {/* Image Upload Modal */}
      {showImageUploadModal && (
        <div className="incident-modal-overlay">
          <div className="incident-modal-content-large">
            <button
              className="incident-close-button"
              onClick={() => setShowImageUploadModal(false)}
            >
              &times;
            </button>
            <h2>Upload Image</h2>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
            />
            {uploadedImage && (
              <div className="incident-image-preview">
                <h4>Preview:</h4>
                <img
                  src={uploadedImage}
                  alt="Uploaded Preview"
                  style={{ maxWidth: "100%", maxHeight: "200px" }}
                />
              </div>
            )}
            <button
              className="incident-modal-button"
              onClick={() => setShowImageUploadModal(false)}
            >
              Okay
            </button>
          </div>
        </div>
      )}

      <div
        ref={formRef}
        className="incident-form-container"
        style={{ fontSize: "12px" }}
      >
        <div className="incident-header">
          <div className="police-title">
            <h2>INCIDENT RECORD FORM</h2>
          </div>
        </div>

        {/* ITEM "A" - REPORTING PERSON */}
        <div className="police-section gray-bg">
          <h3>ITEM "A" - REPORTING PERSON</h3>
          <div className="police-grid-5col">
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
                className="police-dropdown" 
                value={formData.qualifierA} 
                onChange={handleChange}
              >
                <option value="">Select</option>
                <option value="Jr.">JR.</option>
                <option value="Sr.">SR.</option>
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
            <label>NICKNAME:
              <input type="text" name="nicknameA" value={formData.nicknameA} onChange={handleChange} />
            </label>
          </div>
          <div className="police-grid-5col">
            <label>CITIZENSHIP:
              <select
                name="citizenshipA"
                className="police-dropdown"
                value={formData.citizenshipA}
                onChange={handleChange}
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
              <select name="sexGenderA" className="police-dropdown" value={formData.sexGenderA} onChange={handleChange} style={{ minWidth: "120px" }}>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>
            </label>
            <label>CIVIL STATUS:
              <select name="civilStatusA" className="civilStatusA police-dropdown" value={formData.civilStatusA} onChange={handleChange} style={{ minWidth: "160px" }}>
                <option value="">Select</option>
                <option value="Single">Single</option>
                <option value="Married">Married</option>
                <option value="Divorced">Divorced</option>
                <option value="Separated">Separated</option>
                <option value="Widowed">Widowed</option>
              </select>
            </label>
            <label>DATE OF BIRTH:
              <input type="text" name="dateOfBirthA" value={formData.dateOfBirthA || ""} readOnly />
            </label>
            <label>AGE:
              <input type="number" name="ageA" value={formData.ageA || ""} readOnly />
            </label>
          </div>
          <div className="police-grid-5col">
            <label>PLACE OF BIRTH:
              <input type="text" name="placeOfBirthA" value={formData.placeOfBirthA} onChange={handleChange} />
            </label>
            <label>HOME PHONE (If any):
              <input type="text" name="homePhoneA" value={formData.homePhoneA} onChange={handleChange} />
            </label>
            <label>MOBILE PHONE:
              <input 
                type="text" 
                name="mobilePhoneA" 
                value={formData.mobilePhoneA} 
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, ''); // Remove non-numeric characters
                  setFormData((prevData) => ({ ...prevData, mobilePhoneA: value }));
                }} 
              />
            </label>
            <label>CURRENT ADDRESS:
              <input type="text" name="currentAddressA" value={formData.currentAddressA} onChange={handleChange} />
            </label>
            <label>TOWN/CITY (ITEM A):
              <select
                  className="police-dropdown"
                  value={selectedTownA}
                  onChange={(e) => {
                    setSelectedTownA(e.target.value);
                    setSelectedBarangayA("");
                    setSelectedVillageA("");
                  }}
                  style={{ minWidth: "180px" }}
                >
                <option value="">Select Town/City</option>
                {towns.map((town, index) => (
                  <option key={index} value={town}>{town}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="police-grid-5col">
            <label>BARANGAY (ITEM A):
              <select
                className="police-dropdown"
                value={selectedBarangayA}
                onChange={(e) => {
                  setSelectedBarangayA(e.target.value);
                  setSelectedVillageA(""); // Reset village when barangay changes
                }}
                disabled={!selectedTownA} // Ensure it's only enabled if a town is selected
              >
                <option value="">Select Barangay</option>
                {selectedTownA &&
                  barangays[selectedTownA.toLowerCase()]?.map((barangay, index) => (
                    <option key={index} value={barangay}>{barangay}</option>
                  ))}
              </select>
            </label>
            <label>VILLAGE/SITIO (ITEM A):
              <input
                type="text"
                className="police-input"
                value={selectedVillageA}
                onChange={(e) => setSelectedVillageA(e.target.value)}
                disabled={!selectedBarangayA}
              />
            </label>
            <label>PROVINCE:
              <select
                className="police-dropdown"
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                style={{ minWidth: "160px" }}
              >
                <option value="Cavite">Cavite</option>
              </select>
            </label>
            <label>OTHER ADDRESS:
              <input type="text" name="otherAddressA" value={formData.otherAddressA} onChange={handleChange} />
            </label>
            <label>OTHER TOWN/CITY:
              <select
                className="police-dropdown"
                name="otherTownCity"
                value={selectedOtherTownA} // <-- use selectedOtherTownA for display
                onChange={(e) => {
                  setSelectedOtherTownA(e.target.value);
                  setSelectedOtherBarangayA("");
                  setSelectedOtherVillageA("");
                  setFormData((prev) => ({
                    ...prev,
                    selectedOtherTownA: e.target.value, // <-- update formData for consistency
                    otherTownCity: e.target.value      // <-- also update otherTownCity for backward compatibility
                  }));
                }}
                style={{ minWidth: "180px" }}
              >
                <option value="">Select Town/City</option>
                {towns.map((town, index) => (
                  <option key={index} value={town}>{town}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="police-grid-5col">
            <label>BARANGAY (ITEM A):
              <select
                className="otherBarangay"
                name="otherBarangay"
                value={selectedOtherBarangayA} // <-- use selectedOtherBarangayA for display
                onChange={(e) => {
                  setSelectedOtherBarangayA(e.target.value);
                  setSelectedOtherVillageA("");
                  setFormData((prev) => ({
                    ...prev,
                    selectedOtherBarangayA: e.target.value, // <-- update formData for consistency
                    otherBarangay: e.target.value           // <-- also update otherBarangay for backward compatibility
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
            <label>OTHER VILLAGE/SITIO:
              <input
                type="text"
                className="police-input"
                name="otherVillage"
                value={selectedOtherVillageA}
                onChange={(e) => {
                  const value = e.target.value;
                  setSelectedOtherVillageA(value);
                  setFormData((prev) => ({ ...prev, otherVillage: value }));
                }}
                disabled={!selectedOtherBarangayA && !selectedOtherVillageA}
              />
            </label>
            <label>PROVINCE:
              <select
                className="police-dropdown"
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                style={{ minWidth: "160px" }}
              >
                <option value="Cavite">Cavite</option>
              </select>
            </label>
            <label>HIGHEST EDUCATIONAL ATTAINMENT:
              <select
                name="educationA"
                className="police-dropdown"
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
                className="police-dropdown"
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
                {/* ...you may keep any previous options if needed... */}
              </select>
            </label>
            <label>ID CARD PRESENTED:
              <input type="text" name="idCardA" value={formData.idCardA} onChange={handleChange} />
            </label>
            <label>EMAIL ADDRESS:
              <input type="email" name="emailA" value={formData.emailA} onChange={handleChange} />
            </label>
          </div>
        </div>

        {/* ITEM "C" - VICTIM'S DATA */}
        <div className="police-section gray-bg">
          <h3>ITEM "C" - VICTIM'S DATA</h3>
          <div className="police-grid-5col">
            <label>FAMILY NAME:
              <input type="text" name="familyNameC" value={formData.familyNameC} onChange={handleChange} />
            </label>
            <label>FIRST NAME:
              <input type="text" name="firstNameC" value={formData.firstNameC} onChange={handleChange} />
            </label>
            <label>MIDDLE NAME:
              <input type="text" name="middleNameC" value={formData.middleNameC} onChange={handleChange} />
            </label>
            <label>QUALIFIER:
              <select 
    name="qualifierC" 
    className="police-dropdown" 
    value={formData.qualifierC} 
    onChange={handleChange}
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
    <label>NICKNAME:
      <input type="text" name="nicknameC" value={formData.nicknameC} onChange={handleChange} />
    </label>
  </div>
  <div className="police-grid-5col">
    <label>CITIZENSHIP:
      <select
        name="citizenshipC"
        className="police-dropdown"
        value={formData.citizenshipC}
        onChange={handleChange}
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
      <select name="sexGenderC" className="police-dropdown" value={formData.sexGenderC || ""} onChange={handleChange} style={{ minWidth: "120px" }}>
        <option value="">Select</option>
        <option value="Male">Male</option>
        <option value="Female">Female</option>
        <option value="Prefer not to say">Prefer not to say</option>
      </select>
    </label>
    <label>CIVIL STATUS:
      <select name="civilStatusC" className="civilStatusC police-dropdown" value={formData.civilStatusC || ""} onChange={handleChange} style={{ minWidth: "160px" }}>
        <option value="">Select</option>
        <option value="Single">Single</option>
        <option value="Married">Married</option>
        <option value="Divorced">Divorced</option>
        <option value="Separated">Separated</option>
        <option value="Widowed">Widowed</option>
      </select>
    </label>
    <label>DATE OF BIRTH:
      {!isExportingPDF ? (
        <input type="date" name="dateOfBirthC" value={formData.dateOfBirthC || ""} onChange={(e) => handleDobChange(e, 'C')} />
      ) : (
        <div
          className="police-input"
          style={{
            minHeight: "38px",
            border: "1px solid #000",
            padding: "5px",
            fontSize: "14px",
            lineHeight: "1.5",
            background: "#fff",
            fontFamily: "Arial, sans-serif",
            display: "flex",
            alignItems: "center",
            fontWeight: "normal"
          }}
        >
          {formatDateMMDDYYYY(formData.dateOfBirthC)}
        </div>
      )}
    </label>
    <label>AGE:
      <input type="number" name="ageC" value={formData.ageC || ""} readOnly />
    </label>
  </div>
  <div className="police-grid-5col">
    <label>PLACE OF BIRTH:
      <input type="text" name="placeOfBirthC" value={formData.placeOfBirthC} onChange={handleChange} />
    </label>
    <label>HOME PHONE (If any):
      <input type="text" name="homePhoneC" value={formData.homePhoneC || ""} onChange={handleChange} />
    </label>
    <label>MOBILE PHONE:
      <input 
        type="text" 
        name="mobilePhoneC" 
        value={formData.mobilePhoneC} 
        onChange={(e) => {
          const value = e.target.value.replace(/\D/g, ''); // Remove non-numeric characters
          setFormData((prevData) => ({ ...prevData, mobilePhoneC: value }));
        }} 
      />
    </label>
    <label>CURRENT ADDRESS:
      <input type="text" name="currentAddressC" value={formData.currentAddressC || ""} onChange={handleChange} />
    </label>
    <label>TOWN/CITY (ITEM C):
      <select
        className="police-dropdown"
        value={selectedTownC}
        onChange={(e) => {
          const town = e.target.value;
          setSelectedTownC(town);
          setSelectedBarangayC(""); // Reset barangay when town changes
          setSelectedVillageC(""); // Reset village when town changes
          setFormData((prev) => ({ ...prev, selectedTownC: town })); // Sync with formData
        }}
        style={{ minWidth: "180px" }}
      >
        <option value="">Select Town/City</option>
        {towns.map((town, index) => (
          <option key={index} value={town}>{town}</option>
        ))}
      </select>
    </label>
  </div>
  <div className="police-grid-5col">
    <label>BARANGAY (ITEM C):
      <select
        className="police-dropdown" 
        value={selectedBarangayC}
        onChange={(e) => {
          const barangay = e.target.value;
          setSelectedBarangayC(barangay);
          setSelectedVillageC(""); // Reset village when barangay changes
          setFormData((prev) => ({ ...prev, selectedBarangayC: barangay })); // Sync with formData
        }}
        disabled={!selectedTownC} // Disable if no town is selected
      >
        <option value="">Select Barangay</option>
        {selectedTownC &&
          barangays[selectedTownC.toLowerCase()]?.map((barangay, index) => (
            <option key={index} value={barangay}>{barangay}</option>
          ))}
      </select>
    </label>
    <label>VILLAGE/SITIO:
      <input
        type="text"
        className="police-input"
        value={selectedVillageC}
        onChange={(e) => {
          setSelectedVillageC(e.target.value);
          setFormData((prev) => ({ ...prev, selectedVillageC: e.target.value }));
        }}
        disabled={!selectedBarangayC} // Keep this if you want to disable the input when no barangay is selected
      />
    </label>
    <label>PROVINCE:
      <select
        className="police-dropdown"
        value={selectedProvince}
        onChange={(e) => setSelectedProvince(e.target.value)}
        style={{ minWidth: "160px" }}
      >
        <option value="Cavite">Cavite</option>
      </select>
    </label>
    <label>OTHER ADDRESS:
      <input type="text" name="otherAddressC" value={formData.otherAddressC || ""} onChange={handleChange} />
    </label>
    <label>OTHER TOWN/CITY:
      <select
        className="police-dropdown"
        name="otherTownCityC"
        value={selectedOtherTownC} // <-- use selectedOtherTownC for display
        onChange={(e) => {
          setSelectedOtherTownC(e.target.value);
          setSelectedOtherBarangayC("");
          setSelectedOtherVillageC("");
          setFormData((prev) => ({
            ...prev,
            selectedOtherTownC: e.target.value, // <-- update formData for consistency
            otherTownCityC: e.target.value      // <-- also update otherTownCityC for backward compatibility
          }));
        }}
        style={{ minWidth: "180px" }}
      >
        <option value="">Select Town/City</option>
        {towns.map((town, index) => (
          <option key={index} value={town}>{town}</option>
        ))}
      </select>
    </label>
  </div>
  <div className="police-grid-5col">
    <label>OTHER BARANGAY:
      <select
        className="police-dropdown"
        value={selectedOtherBarangayC} // <-- use selectedOtherBarangayC for display
        onChange={(e) => {
          setSelectedOtherBarangayC(e.target.value);
          setSelectedOtherVillageC("");
          setFormData((prev) => ({
            ...prev,
            selectedOtherBarangayC: e.target.value, // <-- update formData for consistency
            otherBarangayC: e.target.value          // <-- also update otherBarangayC for backward compatibility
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
    <label>OTHER VILLAGE/SITIO:
      <input
        type="text"
        className="police-input"
        value={selectedOtherVillageC}
        onChange={(e) => {
          setSelectedOtherVillageC(e.target.value);
          setFormData((prev) => ({
            ...prev,
            otherVillageC: e.target.value
          }));
        }}
        disabled={!selectedOtherBarangayC}
      />
    </label>
    <label>PROVINCE:
      <select
        className="police-dropdown"
        value={selectedProvince}
        onChange={(e) => setSelectedProvince(e.target.value)}
        style={{ minWidth: "160px" }}
      >
        <option value="Cavite">Cavite</option>
      </select>
    </label>
    <label>HIGHEST EDUCATIONAL ATTAINMENT:
      <select
        name="educationC"
        className="police-dropdown"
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
        className="police-dropdown"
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
        {/* ...you may keep any previous options if needed... */}
      </select>
    </label>
    <label>WORK ADDRESS:
      <input type="text" name="workAddressC" value={formData.workAddressC} onChange={handleChange} />
    </label>
    <label>EMAIL ADDRESS:
      <input type="email" name="emailC" value={formData.emailC} onChange={handleChange} />
    </label>
  </div>
</div>

          <div className="police-section gray-bg">
            <h3>NARRATIVE OF INCIDENT</h3>
            <div className="police-grid">
            <label>TYPE OF INCIDENT: <input type="text" value="Missing Person" readOnly /></label>
              <label>DATE/TIME OF INCIDENT: 
                {/* Render as input when not exporting, as div when exporting */}
                {!isExportingPDF ? (
                  <input 
                    type="datetime-local" 
                    name="dateTimeOfIncident" 
                    value={formData.dateTimeOfIncident || ""} // Ensure ISO string format
                    onChange={(e) => {
                      setFormData((prevData) => ({
                        ...prevData,
                        dateTimeOfIncident: e.target.value, // Store as ISO string
                      }));
                    }} 
                  />
                ) : (
                  <div
                    className="police-input"
                    style={{
                      minHeight: "38px",
                      border: "1px solid #000",
                      padding: "5px",
                      fontSize: "14px",
                      lineHeight: "1.5",
                      background: "#fff",
                      fontFamily: "Arial, sans-serif",
                      display: "flex",
                      alignItems: "center",
                      fontWeight: "normal"
                    }}
                  >
                    {formData.dateTimeOfIncident
                      ? (() => {
                          // Format as MM/DD/YYYY hh:mm am/pm
                          const dt = new Date(formData.dateTimeOfIncident);
                          if (isNaN(dt.getTime())) return "";
                          const pad = (n) => n.toString().padStart(2, "0");
                          let hours = dt.getHours();
                          const minutes = pad(dt.getMinutes());
                          const ampm = hours >= 12 ? "pm" : "am";
                          hours = hours % 12;
                          hours = hours ? hours : 12; // the hour '0' should be '12'
                          return (
                            pad(dt.getMonth() + 1) +
                            "/" +
                            pad(dt.getDate()) +
                            "/" +
                            dt.getFullYear() +
                            " " +
                            pad(hours) +
                            ":" +
                            minutes +
                            " " +
                            ampm
                          );
                        })()
                      : ""}
                  </div>
                )}
              </label>
              <label>PLACE OF INCIDENT: <input type="text" name="placeOfIncident" value={formData.placeOfIncident || ""} onChange={handleChange} /></label>
            
            </div>

            <div className="police-grid"></div>
            <label>Narrative: 
              {/* Show textarea when not exporting PDF, show div when exporting */}
              {!isExportingPDF ? (
                <textarea 
                  rows="4" 
                  name="narrative" 
                  value={formData.narrative || ""} 
                  onChange={handleChange} 
                />
              ) : (
                <div
                  className="narrative-render-div"
                  style={{
                    minHeight: "150px",
                    border: "1px solid #000",
                    padding: "5px",
                    fontSize: "14px",
                    lineHeight: "1.5",
                    whiteSpace: "pre-wrap",
                    fontWeight: "normal" // Ensure not bold
                  }}
                >
                  {formData.narrative}
                </div>
              )}
            </label>
          </div>
      

        </div>

          <div className="police-button">
              <button className="police-buttonsend" onClick={handleSendReport}>
                    SUBMIT REPORT FORM
                  </button>
              <button
                className="police-buttonuploads"
                onClick={() => setShowImageUploadModal(true)} // Trigger the modal
              >
                📷 Upload Image
              </button>
              <button
                className="police-buttonsave btn btn-secondary"
                onClick={handleSaveAsPDF}
             
              >
                🖨️ Save as PDF
              </button>
            </div>

    </>
  );
};


export default IncidentReport2