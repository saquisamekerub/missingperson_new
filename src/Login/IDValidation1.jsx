import React, { useEffect, useState } from 'react';
import { db, doc, getDoc } from '../firebase'; // Import Firebase Firestore methods
import { useNavigate } from 'react-router-dom'; // Import useNavigate
import { toast, ToastContainer } from 'react-toastify'; // Import toast and ToastContainer
import 'react-toastify/dist/ReactToastify.css'; // Import toast styles
import './IDValidation1.css';

export default function IDValidation1() {
  const [uploadedImage, setUploadedImage] = useState(null);
  const [selectedIDType, setSelectedIDType] = useState('');
  const [extractedData, setExtractedData] = useState({
    firstName: 'Unknown',
    middleName: 'Unknown',
    lastName: 'Unknown',
    dateOfBirth: '2000-01-01',
    emailAddress: 'Unknown@email.com',
  });

  const navigate = useNavigate(); // Initialize useNavigate

  useEffect(() => {
    const fetchData = async () => {
      const userId = localStorage.getItem('user_id'); // Retrieve user_id from localStorage
      if (!userId) {
        console.warn('No user_id found in localStorage.');
        return;
      }

      try {
        const userRef = doc(db, 'users', userId);
        const userDoc = await getDoc(userRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          console.log('Fetched user data:', userData); // Debug log to verify fetched data

          // Improved birthday parsing to handle both MM/DD/YYYY and YYYY-MM-DD
          let formattedDateOfBirth = '2000-01-01'; // Default value
          if (userData.birthday) {
            let month, day, year;
            if (/^\d{2}\/\d{2}\/\d{4}$/.test(userData.birthday)) {
              // MM/DD/YYYY
              [month, day, year] = userData.birthday.split('/');
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(userData.birthday)) {
              // YYYY-MM-DD
              [year, month, day] = userData.birthday.split('-');
            }
            if (month && day && year) {
              formattedDateOfBirth = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
            }
          }
          console.log('Formatted Date of Birth:', formattedDateOfBirth); // Debug log

          setUploadedImage(userData.uploadedIDImage || null); // Fetch uploaded ID image
          setSelectedIDType(userData.selectedIDType || ''); // Fetch selected ID type

          // Dynamically update extractedData with fetched values
          setExtractedData((prevData) => ({
            ...prevData,
            firstName: userData.firstName || 'Unknown',
            middleName: userData.middleName || 'Unknown',
            lastName: userData.lastName || 'Unknown',
            dateOfBirth: formattedDateOfBirth, // Use manually formatted date
            emailAddress: userData.email || 'Unknown',
          }));

          console.log('Updated extractedData:', {
            firstName: userData.firstName,
            middleName: userData.middleName,
            lastName: userData.lastName,
            dateOfBirth: formattedDateOfBirth,
            emailAddress: userData.email,
          }); // Debug log to verify state update
        } else {
          console.warn('User document does not exist.');
        }
      } catch (error) {
        console.error('Error fetching data from Firebase:', error);
      }
    };

    fetchData();
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault(); // Prevent default form submission
    console.log('Form submitted successfully');
    toast.success('Form submitted successfully!'); // Show success toast
    navigate('/Home'); // Navigate to /Home after submission
  };

  return (
    <div className="id-container">
      <h2 className="title">ID Verification</h2>

      <div className="idval-progress-bar">
        <div className="idval-progress-step">
          <div className="idval-progress-circle completed">
            <span>&#10003;</span>
          </div>
          <div className="idval-progress-label completed">
            Basic Information
          </div>
        </div>
        <div className="idval-progress-line filled" />
        <div className="idval-progress-step">
          <div className="idval-progress-circle completed">
            <span>&#10003;</span>
          </div>
          <div className="idval-progress-label completed">
            ID Verification
          </div>
        </div>
        <div className="idval-progress-line filled" />
        <div className="idval-progress-step">
          <div className="idval-progress-circle active">
            3
          </div>
          <div className="idval-progress-label active">
            Confirmation
          </div>
        </div>
      </div>

      <div className="content-wrapper">
        <div className="id-box">
          <div className="id-box-header">
            <h4>{selectedIDType || 'Uploaded ID'}</h4>
          </div>
          {uploadedImage ? (
            <img
              src={uploadedImage}
              alt="Uploaded ID"
              className="id-image"
              onError={(e) => {
                console.error('Image failed to load:', e.target.src); // Debug log
                e.target.src = '/path/to/placeholder-image.png'; // Fallback image
              }}
            />
          ) : (
            <p className="alert-text">No image uploaded</p>
          )}
          <p className="alert-text">Alert message here if the image matches the ID</p>
        </div>

        <div className="info-form">
          <div className="form-header">
            Confirm Your Information Before Submitting
          </div>

          <form>
            <div className="validation-form-row">
              <div className="validation-forms-group">
                <label>First Name</label>
                <input
                  className="validation-input"
                  name="firstName"
                  placeholder="First Name"
                  value={extractedData.firstName} // Use value instead of defaultValue
                  readOnly
                />
              </div>
              <div className="validation-forms-group">
                <label>Middle Name</label>
                <input
                  className="validation-input"
                  name="middleName"
                  placeholder="Middle Name"
                  value={extractedData.middleName} // Use value instead of defaultValue
                  readOnly
                />
              </div>
            </div>
            <div className="validation-form-row">
              <div className="validation-forms-group">
                <label>Last Name</label>
                <input
                  className="validation-input"
                  name="lastName"
                  placeholder="Last Name"
                  value={extractedData.lastName} // Use value instead of defaultValue
                  readOnly
                />
              </div>
              <div className="validation-forms-group">
                <label>Date of Birth</label>
                <input
                  className="validation-input"
                  name="dateOfBirth"
                  type="date"
                  value={extractedData.dateOfBirth} // Use value instead of defaultValue
                  readOnly
                />
              </div>
            </div>
            <div className="validation-form-row">
              <div className="validation-forms-group">
                <label>Email Address</label>
                <input
                  className="validation-input"
                  name="emailAddress"
                  placeholder="Unknown@email.com"
                  value={extractedData.emailAddress} // Use value instead of defaultValue
                  readOnly
                />
              </div>
            </div>
          </form>

          <div className="button-last-group">
            <button className="submit-btn" onClick={handleSubmit}>Submit</button>
          </div>
        </div>
      </div>
      <ToastContainer /> {/* Add ToastContainer to render toasts */}
    </div>
  );
}

