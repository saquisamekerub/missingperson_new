import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './Signup.css';
import { auth, db, createUserWithEmailAndPassword, setDoc, doc } from '../firebase';
import { sendEmailVerification } from 'firebase/auth';
import Swal from 'sweetalert2'; // Import SweetAlert2
import icon1 from '../assets/icon1.png';
import { collection, query, where, getDocs } from 'firebase/firestore';

const Signup = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [showModal, setShowModal] = useState(false);
  // Use a single formData object for step fields
  const [formData, setFormData] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    birthday: '',
    age: '',
    gender: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
    termsAccepted: false,
  });

  // Helper to generate custom document ID
  const generateCustomDocId = async (email) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const emailPrefixRaw = email.split('@')[0];
    const emailPrefix = emailPrefixRaw.substring(0, Math.min(3, emailPrefixRaw.length)).toUpperCase();
    const idPrefix = `USER_${year}${month}${day}_${emailPrefix}_`;

    // Query Firestore for all docs with this prefix
    const usersRef = collection(db, 'users');
    const q = query(
      usersRef,
      where('documentId', '>=', idPrefix),
      where('documentId', '<', idPrefix + '999')
    );
    const querySnapshot = await getDocs(q);

    let highestNumber = 0;
    querySnapshot.forEach((docSnap) => {
      const docId = docSnap.id;
      if (docId.startsWith(idPrefix)) {
        const seqPart = docId.substring(idPrefix.length);
        const seqNum = parseInt(seqPart, 10);
        if (!isNaN(seqNum) && seqNum > highestNumber) {
          highestNumber = seqNum;
        }
      }
    });

    const nextNumber = highestNumber + 1;
    const paddedNumber = String(nextNumber).padStart(3, '0');
    return `${idPrefix}${paddedNumber}`;
  };

  const handleSignup = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      Swal.fire({
        icon: 'error',
        title: 'Password Mismatch',
        text: 'Passwords do not match!',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
        // confirmButtonColor: "#001F54"
      });
      return;
    }

    const strongPasswordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{12,}$/;
    if (!strongPasswordPattern.test(formData.password)) {
      Swal.fire({
        icon: 'error',
        title: 'Weak Password',
        text: 'Password must be at least 12 characters long and include uppercase, lowercase, numbers, and symbols.',
        confirmButtonColor: "#001F54"
      });
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(formData.email)) {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Email',
        text: 'Please enter a valid email address.',
        confirmButtonColor: '#00264d',
      });
      return;
    }

    const tempEmailDomains = ['tempmail.com', 'mailinator.com', 'guerrillamail.com'];
    const emailDomain = formData.email.split('@')[1];
    if (tempEmailDomains.includes(emailDomain)) {
      Swal.fire({
        icon: 'error',
        title: 'Invalid Email Domain',
        text: 'Please use a valid email address, not a temporary email.',
        confirmButtonColor: '#00264d',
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
      text: "Submitting your signup. This may take a few seconds.",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const user = userCredential.user;

      await sendEmailVerification(user);

      // Generate custom document ID
      const customDocId = await generateCustomDocId(formData.email);

      // Use customDocId as the Firestore document ID
      await setDoc(doc(db, 'users', customDocId), {
        userId: user.uid,
        firstName: formData.firstName,
        middleName: formData.middleName,
        lastName: formData.lastName,
        birthday: formData.birthday,
        age: formData.age,
        gender: formData.gender,
        email: user.email,
        phoneNumber: '+63' + formData.phoneNumber,
        role: "user",
        createdAt: new Date(),
        lastSignIn: new Date(), // Add lastSignIn field
        emailVerified: false,
        documentId: customDocId,
        isValidated: false,     // Add isValidated field
        idSubmitted: false,     // Add idSubmitted field
        uploadedIDImageURL: '', // Add uploadedIDImageURL field
        selectedIDType: '',     // Add selectedIDType field
      });

      // Store customDocId in localStorage for ID validation
      localStorage.setItem('user_id', customDocId);

      Swal.fire({
        icon: 'success',
        title: 'Account Created',
        text: 'Your account has been created successfully!',
        timer: 2000,
        showConfirmButton: false,
        timerProgressBar: true,
      }).then(() => {
        navigate('/IDValidation');
      });
    } catch (error) {
      console.error('Error creating user:', error);
      Swal.fire({
        icon: 'error',
        title: 'Signup Failed',
        text: `Signup failed: ${error.message}`,
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true,
      });
    }
  };

  // Validation for each step
  const validateStep = (step) => {
    if (step === 1) {
      return (
        formData.firstName.trim() &&
        formData.lastName.trim() &&
        formData.birthday &&
        formData.age &&
        formData.gender
      );
    }
    if (step === 2) {
      return (
        formData.email.trim() &&
        formData.phoneNumber.trim() &&
        formData.password &&
        formData.confirmPassword &&
        formData.password === formData.confirmPassword // <-- Add this line
      );
    }
    if (step === 3) {
      return formData.termsAccepted;
    }
    return true;
  };

  // UI-only handlers for multi-step
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleDobChange = (e) => {
    const inputValue = e.target.value; // Input value in YYYY-MM-DD format
    const birthDate = new Date(inputValue);

    // Check if the input is a valid date
    if (!isNaN(birthDate.getTime())) {
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();

      // Adjust age if the current date is before the birth date in the current year
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--;
      }

      setFormData({
        ...formData,
        birthday: inputValue, // Keep the raw input value in YYYY-MM-DD format
        age: calculatedAge,   // Update the age field
      });
    } else {
      // If the input is invalid, only update the birthday field
      setFormData({
        ...formData,
        birthday: inputValue,
        age: '', // Clear the age field if the date is invalid
      });
    }
  };

  const handleNextStep = () => {
    if (!validateStep(currentStep)) {
      let errorMsg = 'Please fill out all required fields before proceeding.';
      if (currentStep === 2 && formData.password !== formData.confirmPassword) {
        errorMsg = 'Passwords do not match!';
      }
      Swal.fire({
        icon: 'error',
        title: 'Missing Required Fields',
        text: errorMsg,
        showConfirmButton: true,
        confirmButtonColor: "#001F54"
      });
      return;
    }
    setCurrentStep((prev) => prev + 1);
  };
  const handlePreviousStep = () => setCurrentStep((prev) => prev - 1);
  const handleModalToggle = () => setShowModal(!showModal);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateStep(currentStep)) {
      Swal.fire({
        icon: 'error',
        title: 'Missing Required Fields',
        text: 'Please fill out all required fields before submitting.',
        showConfirmButton: true,
        confirmButtonColor: "#001F54"
      });
      return;
    }
    // ...call your backend signup logic here, passing formData fields...
    // For demo, just navigate
    handleSignup(e);
  };

  return (
    <div className="signup-page-container d-flex justify-content-center align-items-center">
      <div className="signup-form-card p-4">
        <div className="text-center mb-3">
          <img src={icon1} alt="Signup Icon" className="icon1" style={{ width: '80px', height: '80px' }} />
        </div>
        <h2 className="text-center signup-title mb-4">CREATE ACCOUNT</h2>

        {/* Progress Bar */}
        <div className="signup-progress-bar">
          {['Basic Information', "Contact Information", 'Terms & Condition'].map((label, idx, arr) => (
            <React.Fragment key={idx}>
              <div className="signup-progress-step">
                <div
                  className={
                    "signup-progress-circle" +
                    (currentStep > idx ? " completed" : "") +
                    (currentStep === idx + 1 ? " active" : "")
                  }
                >
                  {currentStep > idx ? (
                    <span>&#10003;</span>
                  ) : (
                    idx + 1
                  )}
                </div>
                <div
                  className={
                    "signup-progress-label" +
                    (currentStep > idx ? " completed" : "") +
                    (currentStep === idx + 1 ? " active" : "")
                  }
                >
                  {label}
                </div>
              </div>
              {idx < arr.length - 1 && (
                <div
                  className={
                    "signup-progress-line" +
                    (currentStep > idx + 1 ? " filled" : "")
                  }
                />
              )}
            </React.Fragment>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          {currentStep === 1 && (
            <>
              {/* Step 1: Name, Birthdate, Age, Gender */}
              <div className="signup-row mb-3">
                <label>
                  <b>First Name</b>
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Outlined user icon */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4"/>
                        <path d="M4 20v-1a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v1"/>
                      </svg>
                    </span>
                    <input
                      type="text"
                      className="signup-input form-control"
                      placeholder="Enter your first name"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleInputChange}
                      required
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </label>
              </div>
              <div className="signup-row mb-3">
                <label>
                  <b>Middle Name</b>
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Outlined user icon */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4"/>
                        <path d="M4 20v-1a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v1"/>
                      </svg>
                    </span>
                    <input
                      type="text"
                      className="signup-input form-control"
                      placeholder="Enter your middle name"
                      name="middleName"
                      value={formData.middleName}
                      onChange={handleInputChange}
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </label>
              </div>
              <div className="signup-row mb-3">
                <label>
                  <b>Last Name</b>
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Outlined user icon */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4"/>
                        <path d="M4 20v-1a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v1"/>
                      </svg>
                    </span>
                    <input
                      type="text"
                      className="signup-input form-control"
                      placeholder="Enter your last name"
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleInputChange}
                      required
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </label>
              </div>
              <div className="signup-row mb-3">
                <label>
                  <b>Date Of Birth</b>
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Outlined calendar icon */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="4" ry="4"/>
                        <line x1="16" y1="2" x2="16" y2="6"/>
                        <line x1="8" y1="2" x2="8" y2="6"/>
                        <line x1="3" y1="10" x2="21" y2="10"/>
                      </svg>
                    </span>
                    <input
                      type="date"
                      className="signup-input form-control"
                      name="birthday"
                      value={formData.birthday}
                      onChange={handleDobChange}
                      required
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </label>
              </div>
              <div className="signup-row mb-3">
                <label>
                  <b>Age</b>
                  <input
                    type="number"
                    className="signup-input form-control"
                    name="age"
                    value={formData.age}
                    readOnly
                  />
                </label>
              </div>
              <div className="signup-row mb-3">
                <label>
                  <b>Gender</b>
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Outlined group icon */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="9" cy="7" r="4"/>
                        <circle cx="17" cy="7" r="4"/>
                        <path d="M2 21v-2a4 4 0 0 1 4-4h4"/>
                        <path d="M22 21v-2a4 4 0 0 0-4-4h-4"/>
                      </svg>
                    </span>
                    <select
                      className="signup-select form-control"
                      name="gender"
                      value={formData.gender}
                      onChange={handleInputChange}
                      required
                      style={{ paddingLeft: '40px' }}
                    >
                      <option value="" disabled hidden>Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                </label>
              </div>
              <button type="button" className="signup-btn btn btn-primary w-100" onClick={handleNextStep}>
                Next
              </button>
            </>
          )}

          {currentStep === 2 && (
            <>
              {/* Step 2: Email, Phone, Passwords */}
              <div className="signup-email-row mb-3">
                <label>Email Address
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Envelope SVG */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="#4A90E2" xmlns="http://www.w3.org/2000/svg">
                        <path d="M2 6.5A2.5 2.5 0 0 1 4.5 4h15A2.5 2.5 0 0 1 22 6.5v11A2.5 2.5 0 0 1 19.5 20h-15A2.5 2.5 0 0 1 2 17.5v-11zm2.5-.5a.5.5 0 0 0-.5.5v.217l8 5.333 8-5.333V6.5a.5.5 0 0 0-.5-.5h-15zm15 2.383-7.5 5-7.5-5V17.5a.5.5 0 0 0 .5.5h15a.5.5 0 0 0 .5-.5V8.383z"/>
                      </svg>
                    </span>
                    <input
                      type="email"
                      className="signup-input form-control"
                      placeholder="Email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      required
                      style={{
                        paddingLeft: '40px',
                        paddingTop: '6px',    // move text a little top
                        paddingBottom: '2px'  // optional, for balance
                      }}
                    />
                  </div>
                </label>
              </div>
              <div className="signup-phone-row mb-3">
                <label>Phone Number
                  <div className="signup-phone-input-group" style={{ display: 'flex', alignItems: 'center', height: '45px' }}>
                    <span className="signup-phone-prefix" style={{
                      background: '#f8f9fa',
                      border: '1px solid #d1d5db',
                      borderRight: 'none',
                      borderRadius: '8px 0 0 8px',
                      padding: '0 16px',
                      fontSize: '1em',
                      color: '#222',
                      height: '45px',
                      display: 'flex',
                      alignItems: 'center',
                      boxSizing: 'border-box'
                    }}>+63</span>
                    <div style={{ position: 'relative', flex: 1, height: '45px' }}>
                      <span style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#4A90E2',
                        pointerEvents: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        height: '45px'
                      }}>
                        {/* Phone SVG icon */}
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4A90E2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M22 16.92V19a2 2 0 0 1-2.18 2A19.86 19.86 0 0 1 3 5.18 2 2 0 0 1 5 3h2.09a2 2 0 0 1 2 1.72c.13.81.28 1.61.46 2.39a2 2 0 0 1-.45 2L8.09 10.91a16 16 0 0 0 6.09 6.09l1.8-1.8a2 2 0 0 1 2-.45c.78.18 1.58.33 2.39.46A2 2 0 0 1 22 16.92z"/>
                        </svg>
                      </span>
                      <input
                        type="tel"
                        className="signup-input form-control"
                        placeholder="Enter 10 digits phone number"
                        name="phoneNumber"
                        value={formData.phoneNumber}
                        onChange={e => {
                          // Only allow numbers, max 10 digits
                          const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setFormData({
                            ...formData,
                            phoneNumber: val
                          });
                        }}
                        required
                        style={{
                          paddingLeft: '44px',
                          borderRadius: '0 8px 8px 0',
                          borderLeft: 'none',
                          height: '45px',
                          boxSizing: 'border-box',
                          paddingTop: '6px', // <--- add this line to move text a little top
                          paddingBottom: '2px' // <--- optional, for balance
                        }}
                      />
                    </div>
                  </div>
                </label>
              </div>
              <div className="signup-passwords-row mb-3">
                <label>Password
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Lock SVG */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="#4A90E2" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm6-7V8a6 6 0 1 0-12 0v2a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-2a4 4 0 1 1 8 0v2H6V8zm10 12H6v-8h12v8z"/>
                      </svg>
                    </span>
                    <input
                      type="password"
                      className="signup-input form-control"
                      placeholder="Enter your password"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      required
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </label>
                <label>Confirm Password
                  <div className="signup-input-icon-group">
                    <span className="signup-input-icon">
                      {/* Lock SVG */}
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="#4A90E2" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm6-7V8a6 6 0 1 0-12 0v2a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-2a4 4 0 1 1 8 0v2H6V8zm10 12H6v-8h12v8z"/>
                      </svg>
                    </span>
                    <input
                      type="password"
                      className="signup-input form-control"
                      placeholder="Confirm your password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      required
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </label>
              </div>
              <button type="button" className="signup-btn btn btn-primary w-100 mb-2" onClick={handleNextStep}>
                Next
              </button>
              <button type="button" className="signup-btn btn btn-secondary w-100" onClick={handlePreviousStep}>
                Back
              </button>
            </>
          )}

          {currentStep === 3 && (
            <>
              {/* Step 3: Terms and Submit */}
              <div className="signup-check-group form-check mb-4 d-flex align-items-center justify-content-center">
                <input
                  type="checkbox"
                  className="signup-check-input form-check-input"
                  id="termsCheck"
                  name="termsAccepted"
                  checked={formData.termsAccepted}
                  onChange={handleInputChange}
                  required
                />
                <label className="signup-check-label form-check-label" htmlFor="termsCheck">
                  I agree to all statements in{' '}
                  <span onClick={handleModalToggle} className="terms-link">
                    Terms of Service
                  </span>
                </label>
              </div>
              <button type="submit" className="signup-btn btn btn-primary w-100 mb-2">
                SIGN UP
              </button>
              <button type="button" className="signup-btn btn btn-secondary w-100" onClick={handlePreviousStep}>
                Back
              </button>
            </>
          )}
        </form>

        <p className="text-center signup-footer-text mt-3">
          Have already an account? <Link to="/login">Login here</Link>
        </p>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="sign-newterms-modal">
          <div className="sign-newterms-modal-content">
            <h4>Terms and Conditions</h4>
            <p>
              Welcome to Findlink. By creating an account, you agree to the following terms:
            </p>
            <ul>
              <li>You will provide accurate and truthful information when submitting or updating any case or report.</li>
              <li>All tips, sightings, or leads submitted are subject to verification by authorized personnel.</li>
              <li>You will not misuse or falsify information that may hinder active investigations or cause unnecessary panic.</li>
              <li>Your personal data will be kept confidential and used solely for case coordination and communication purposes.</li>
              <li>Authorities have the right to deactivate accounts found misusing the platform.</li>
              <li>This platform is for community help and should not be treated as a substitute for direct police reporting.</li>
            </ul>
            <p>
              For more information, please contact our support team. Your cooperation helps save lives.
            </p>
            <button onClick={handleModalToggle} className="btn btn-secondary mt-3">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


export default Signup;


