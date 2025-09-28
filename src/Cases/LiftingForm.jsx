import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom'; // <-- add useNavigate
import jsPDF from 'jspdf';
import Sidebar from "../Sidebar/sidebar"; // Add Sidebar import
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { getFirestore, collection, addDoc, doc, setDoc, Timestamp, getDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import Swal from "sweetalert2";
import './LiftingForm.css';
 
const getTodayDateString = () => {
  const today = new Date();
  return today.toISOString().split('T')[0];
};

const formatFlashAlarmDate = (dateStr) => {
  if (!dateStr) return "";
  const dateObj = new Date(dateStr);
  if (isNaN(dateObj)) return dateStr;
  return dateObj.toLocaleDateString();
};

const LiftingForm = () => {
  const location = useLocation();
  const navigate = useNavigate(); // <-- add this
  const [formData, setFormData] = useState({
    for: '',
    from: '',
    date: getTodayDateString(), // Autofill with today's date
    flashAlarmDate: getTodayDateString(), // Autofill with today's date
    name: '',
    address: '',
    missingTime: '',
    missingDate: '',
    reporterName: '',
    whereabouts: '',
    whereaboutsTime: '',
    whereaboutsDate: '',
  });
  const [photo, setPhoto] = useState(null);
  const [photoFile, setPhotoFile] = useState(null); // Add this line
  const [isModalOpen, setIsModalOpen] = useState(false);
 
  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setFormData({ ...formData, [name]: value });
  };
 
  const uploadPhotoToFirebase = async (file) => {
    try {
      const storage = getStorage();
      const firestore = getFirestore();
      const storageRef = ref(storage, `photos/${file.name}`);
      
      // Upload file to Firebase Storage
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      // Save metadata to Firestore
      const photosCollection = collection(firestore, "photos");
      await addDoc(photosCollection, {
        userId: formData.userId,
        name: formData.name,
        photoURL: downloadURL,
        timestamp: new Date(),
      });

      return downloadURL; // Return the download URL
    } catch (error) {
      console.error("Error uploading photo:", error);
      alert("Failed to upload photo.");
      return null;
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files[0];
    if (file) {
      setPhotoFile(file); // Save the file for later use
      const downloadURL = await uploadPhotoToFirebase(file);
      if (downloadURL) {
        setPhoto(downloadURL); // Use the download URL for preview
      }
    }
  };
 
  // Helper function to convert image URL to base64
const getBase64FromUrl = async (url) => {
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// Helper function to format time to 12-hour format with AM/PM
const formatTime12Hour = (timeStr) => {
  if (!timeStr) return '';
  const [hour, minute] = timeStr.split(':');
  let h = parseInt(hour, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${minute} ${ampm}`;
};

const handleGeneratePDF = async () => {
  const doc = new jsPDF();
  doc.setFontSize(10); // Set small font size
  doc.setTextColor(0, 0, 0); // Black text color
  doc.setFontSize(12); // Increase font size for "MEMORANDUM" and meta information
  doc.setFont('Times', 'bold'); // Set font to bold
  doc.text('LIFTING FORM', 105, 20, { align: 'center' });
  doc.setFontSize(10); // Reset font size
  doc.setFont('Times', 'normal'); // Reset font to normal
  doc.text('MEMORANDUM', 10, 50, { align: 'left' });

  // Center alignment for meta information with adjusted spacing
  doc.text(`FOR: ${formData.for}`, 10, 60, { align: 'left' });
  doc.text(`FROM: ${formData.from}`, 10, 65, { align: 'left' });
  doc.text('SUBJECT: Lifting of Flash Alarm re: Missing Person Incident', 10, 70, { align: 'left' });
  doc.text(`DATE: ${formData.date}`, 10, 75, { align: 'left' });

  // Use today's date if flashAlarmDate is empty
  const flashAlarmDateToShow = formData.flashAlarmDate || getTodayDateString();
  const formattedFlashAlarmDate = formatFlashAlarmDate(flashAlarmDateToShow);
  doc.text(`1. Reference a. Flash Alarm Dated: ${formattedFlashAlarmDate} re: Missing Person Incident`, 10, 90, { maxWidth: 190 });
  doc.text('2. ICOW the above reference, please be informed that the Investigation Section of this station, under the direct supervision of the undersigned, conducted follow up inquiry and validation to the relative/family members of the subject missing person:', 10, 105, { maxWidth: 190 });
  doc.text(`NAME: ${formData.name}, and resident of ADDRESS: ${formData.address}, who was reported missing at about TIME: ${formatTime12Hour(formData.missingTime)} of DATE: ${formData.missingDate}`, 10, 115, { maxWidth: 190 });
  doc.text(`3. During the said inquiry and validation, the subject missing person’s REPORTER’S NAME: ${formData.reporterName} indicates that the SHORT DESCRIPTION OF WHEREABOUTS: ${formData.whereabouts} TIME: ${formatTime12Hour(formData.whereaboutsTime)} DATE: ${formData.whereaboutsDate}`, 10, 130, { maxWidth: 190 });
  doc.text('4. Attached herewith is the photo of the subject missing person upon returning home. In view thereof, this station is requesting to lift the said flash alarm.', 10, 145, { maxWidth: 190 });

  if (photo) {
    try {
      const base64Img = await getBase64FromUrl(photo);
      doc.addImage(base64Img, 'JPEG', 55, 150, 100, 100);
    } catch (error) {
      console.error('Error converting image to base64:', error);
    }
  }

  doc.save('LiftingMemo.pdf');
};
 
  const handleConfirmAndNotify = async () => {
    try {
      // Simplified SweetAlert confirmation popup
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
        cancelButtonColor: "#2196f3", // Light blue for Edit
      });

      if (!result.isConfirmed) {
        // User chose to edit, do not proceed
        return;
      }

      // Show loading indicator
      Swal.fire({
        title: "Please wait...",
        text: "Uploading data. This may take a few seconds.",
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      const firestore = getFirestore();
      const auth = getAuth(); // Initialize Firebase Auth
      const currentUser = auth.currentUser; // Get the currently authenticated user

      if (!currentUser) {
        Swal.fire({
          icon: "error",
          title: "Authentication Error",
          text: "User is not authenticated. Please log in.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        return;
      }

      const userId = currentUser.uid; // Get the user's unique ID

      // Generate LiftingId in format LFT-YYYYMMDD-XXXX
      const today = new Date();
      const formattedDate = today.toISOString().split("T")[0].replace(/-/g, "");
      // Query for count of documents created today
      const liftingFormCollection = collection(firestore, "liftingform");
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
      const todayEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
      // Use Firestore Timestamp for comparison
      const { Timestamp, getDocs, query, where } = await import("firebase/firestore");
      const q = query(
        liftingFormCollection,
        where("datetime_reported", ">=", Timestamp.fromDate(todayStart)),
        where("datetime_reported", "<=", Timestamp.fromDate(todayEnd))
      );
      const querySnapshot = await getDocs(q);
      const sequenceNumber = String(querySnapshot.size + 1).padStart(4, "0");
      const LiftingId = `LFT-${formattedDate}-${sequenceNumber}`;

      const docRef = doc(firestore, "liftingform", LiftingId);

      let imageUrl = null;
      if (photoFile) {
        // Upload photo to Firebase Storage and get the URL
        const storage = getStorage();
        const storageRef = ref(storage, `photos/${docId}-${photoFile.name}`);
        await uploadBytes(storageRef, photoFile);
        imageUrl = await getDownloadURL(storageRef);
      } else if (photo && photo.startsWith("http")) {
        // If photo is already a download URL (e.g., from archivedCases), use it
        imageUrl = photo;
      }

      // Define liftingFormData
      const liftingFormData = {
        for: formData.for,
        from: formData.from,
        date: formData.date,
        flashAlarmDate: formData.flashAlarmDate,
        missingPersonName: formData.name,
        address: formData.address,
        missingTime: formData.missingTime,
        missingDate: formData.missingDate,
        reporterName: formData.reporterName,
        whereaboutsDescription: formData.whereabouts,
        whereaboutsTime: formData.whereaboutsTime,
        whereaboutsDate: formData.whereaboutsDate,
        datetime_reported: Timestamp.now(),
        userId: userId, // Use the authenticated user's ID
        imageUrl: imageUrl, // Always a download URL
        LiftingId: LiftingId, // Add LiftingId to the data
      };

      // Save form data to Firestore
      await setDoc(docRef, liftingFormData);

      // Save lifting form data to Firestore under the user's profile
      const userDocRef = doc(firestore, "users", userId);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const userData = userDoc.data();
        const updatedLiftingForms = [...(userData.liftingForms || []), liftingFormData];
        console.log('Updated liftingForms:', updatedLiftingForms); // Add this line for debugging
        await setDoc(userDocRef, { liftingForms: updatedLiftingForms }, { merge: true });
      } else {
        console.error('User document does not exist in Firestore');
      }

      // Show a centered, styled toast like the sample image
      Swal.fire({
        icon: "success",
        title: "Lifting Form Submitted",
        text: "Lifting form submitted successfully!",
        position: "center",
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
        allowOutsideClick: false,
        allowEscapeKey: false,
        customClass: {
          popup: 'swal2-evidence-toast'
        }
      }).then(() => {
        navigate("/Cases/ArchivedMPAS"); // <-- navigate after toast closes
      });

      setFormData({
        for: '',
        from: '',
        date: '',
        flashAlarmDate: '',
        name: '',
        address: '',
        missingTime: '',
        missingDate: '',
        reporterName: '',
        whereabouts: '',
        whereaboutsTime: '',
        whereaboutsDate: '',
      });
      setPhoto(null);
      setPhotoFile(null); // Reset file state
      setIsModalOpen(false);
    } catch (error) {
      console.error("Error sending data to Firestore:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to send data to Firestore. Please try again.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
    }
  };
 
  const handleModalClose = () => {
    setIsModalOpen(false);
  };
 
  const handleModalConfirm = () => {
    setIsModalOpen(false);
    alert('Notification sent successfully!');
  };
 
  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      name: location.state?.name || prev.name,
      reporterName: location.state?.complainant || prev.reporterName,
      address: location.state?.address || prev.address,
    }));
    // Set initial photo to imageUrl from archivedCases if available
    if (location.state?.imageUrl) {
      setPhoto(location.state.imageUrl);
    }
    // Fetch imageUrl from liftingform if LiftingId is provided
    const fetchLiftingFormImage = async () => {
      if (location.state?.LiftingId) {
        try {
          const firestore = getFirestore();
          const docRef = doc(firestore, "liftingform", location.state.LiftingId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.imageUrl) {
              setPhoto(data.imageUrl);
            }
          }
        } catch (error) {
          console.error("Error fetching liftingform imageUrl:", error);
        }
      }
    };
    fetchLiftingFormImage();
  }, [location.state]);
 
  return (
    <div className="memo-container">
      <Sidebar isVisible={true} /> {/* Always visible, no toggle */}

      <div className="memo">
        <header className="memo-header">
          <h1><strong>LIFTING FORM</strong></h1>
        </header>
 
        <br></br>
 
        <section className="memo-meta">
          <p><strong>MEMORANDUM</strong></p>
          <p><strong>FOR: <input type="text" name="for" className="memo-input" onChange={handleInputChange} /></strong></p>
          <p><strong>FROM: <input type="text" name="from" className="memo-input" onChange={handleInputChange} /></strong></p>
          <p><strong>SUBJECT: Lifting of Flash Alarm re: Missing Person Incident</strong></p>
          <p><strong>DATE: <input type="date" name="date" className="memo-input" value={formData.date} onChange={handleInputChange} /></strong></p>
        </section>
 
        <section className="memo-body">
          <ol>
            <li>
              Reference  
              <br />a. Flash Alarm Dated: 
              <input
                type="date"
                name="flashAlarmDate"
                className="memo-input"
                value={formData.flashAlarmDate}
                onChange={handleInputChange}
              /> 
              re: Missing Person Incident
            </li>
            <li>
              ICOW the above reference, please be informed that the Investigation Section of this station, under the direct supervision of the undersigned, conducted follow up inquiry and validation to the relative/family members of the subject missing person,  
              <br />
              NAME: <input type="text" name="name" className="memo-input" value={formData.name} onChange={handleInputChange} />, 
              ADDRESS: <input type="text" name="address" className="memo-input" value={formData.address} onChange={handleInputChange} />, who was reported missing at about  
              TIME: <input type="time" name="missingTime" className="memo-input" onChange={handleInputChange} /> of DATE: <input type="date" name="missingDate" className="memo-input" onChange={handleInputChange} />
            </li>
            <li>
              During the said inquiry and validation, the subject missing person’s  
              <strong>REPORTER’S NAME:</strong> <input type="text" name="reporterName" className="memo-input" value={formData.reporterName} onChange={handleInputChange} />  
              indicates that the <strong>SHORT DESCRIPTION OF WHEREABOUTS:</strong> <input type="text" name="whereabouts" className="memo-input" onChange={handleInputChange} />  
              <strong>TIME:</strong> <input type="time" name="whereaboutsTime" className="memo-input" onChange={handleInputChange} />  
              <strong>DATE:</strong> <input type="date" name="whereaboutsDate" className="memo-input" onChange={handleInputChange} />
            </li>
            <li>
              Attached herewith is the photo of the subject missing person upon returning home.  
              In view thereof, this station is requesting to lift the said flash alarm.
              <div className="photo-upload-container">
                <label htmlFor="photo-upload" className="memo-upload-label">
                  Upload Photo:
                </label>
                <input
                  type="file"
                  id="photo-upload"
                  className="memo-input"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                />
                {/* Show uploaded photo or archived image */}
                {photo && <img src={photo} alt="Uploaded" className="uploaded-photo" />}
              </div>
            </li>
          </ol>
        </section>
      </div>
 
      <div className="button-container">
        <button className="memo-print-button" onClick={handleGeneratePDF}>
          Generate PDF
        </button>
        <button className="memo-confirm-button" onClick={handleConfirmAndNotify}>
          Confirm and Notify
        </button>
      </div>
 
      {isModalOpen && (
        <div className="memo-modal-overlay">
          <div className="memo-modal-content">
            <p>Are you sure you want to confirm and notify?</p>
            <button className="memo-modal-button" onClick={handleModalConfirm}>
              Yes
            </button>
            <button className="memo-modal-button" onClick={handleModalClose}>
              No
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
 
export default LiftingForm;