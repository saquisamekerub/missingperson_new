import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, onSnapshot, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { storage } from '../firebase'; // Make sure you export storage from your firebase.js
import './Profile.css';
import Navbar from "../Navbar/Navbar";
import { FaEdit, FaCamera } from "react-icons/fa";
import { v4 as uuidv4 } from "uuid";
import logo from "../assets/Logo.jpg"; // Add this import if not present

const Profile = ({ totalNumber }) => {
  const [userInfo, setUserInfo] = useState(null);
  const [avatar, setAvatar] = useState(null);
  const [liftingForms, setLiftingForms] = useState([]); // Keep liftingForms for display
  const [loading, setLoading] = useState(true);
  const [openDropdowns, setOpenDropdowns] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [modalForm, setModalForm] = useState(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false); // Add state for mobile sidebar
  const pageSize = 6; // Number of forms per page

  useEffect(() => {
    const fetchUserData = async () => {
      const userId = localStorage.getItem('user_id'); // Get the logged-in user's ID
      if (userId) {
        try {
          // Fetch user information from Firestore
          const userRef = doc(db, 'users', userId);
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setUserInfo(userData);
            if (userData.photoURL) setAvatar(userData.photoURL);

            // Fetch lifting forms where reporterName matches the user's full name
            const fullName = `${userData.firstName} ${userData.middleName || ''} ${userData.lastName}`.trim();
            const liftingFormsQuery = query(
              collection(db, 'liftingform'),
              where('reporterName', '==', fullName)
            );

            // Use onSnapshot for real-time updates
            const unsubscribe = onSnapshot(liftingFormsQuery, async (querySnapshot) => {
              let forms = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

              // Convert storage paths to download URLs if needed
              forms = await Promise.all(forms.map(async (form) => {
                if (
                  form.imageUrl &&
                  !form.imageUrl.startsWith('http') // it's a storage path, not a URL
                ) {
                  try {
                    const url = await getDownloadURL(storageRef(storage, form.imageUrl));
                    return { ...form, imageUrl: url };
                  } catch (e) {
                    // fallback to local placeholder if download fails
                    return { ...form, imageUrl: "/caseEvidencePhotos/no-image.png" };
                  }
                }
                return form;
              }));

              setLiftingForms(forms);
              setLoading(false);
            });

            // Clean up listener on unmount
            return unsubscribe;
          } else {
            console.error('User does not exist in Firestore');
            setLoading(false);
          }
        } catch (error) {
          console.error('Error fetching user data or lifting forms:', error);
          setLoading(false);
        }
      } else {
        console.error('No user_id found in localStorage');
        setLoading(false);
      }
    };

    const unsubscribePromise = fetchUserData();

    // If fetchUserData returns an unsubscribe function, clean up on unmount
    return () => {
      if (typeof unsubscribePromise === 'function') {
        unsubscribePromise();
      }
    };
  }, []);

  const handleAvatarChange = async (event) => {
    const file = event.target.files[0];
    if (file) {
      try {
        const userId = localStorage.getItem('user_id');
        if (!userId) return;
        // Upload to Firebase Storage
        const imageRef = storageRef(storage, `avatars/${userId}_${uuidv4()}`);
        await uploadBytes(imageRef, file);

        // Get download URL
        const url = await getDownloadURL(imageRef);

        // Update Firestore user document
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, { photoURL: url });

        // Update avatar state
        setAvatar(url);
      } catch (error) {
        console.error("Error uploading avatar:", error);
      }
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = new Date(timestamp.seconds * 1000);
    return date.toLocaleDateString();
  };

  const formatFlashAlarmDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const dateObj = new Date(dateStr);
    if (isNaN(dateObj)) return dateStr;
    return dateObj.toLocaleDateString();
  };

  const toggleDropdown = (id) => {
    setOpenDropdowns((prevState) => ({
      ...prevState,
      [id]: !prevState[id],
    }));
  };

  const handleOpenModal = (form) => setModalForm(form);
  const handleCloseModal = () => setModalForm(null);

  // Pagination logic
  const totalPages = Math.ceil(liftingForms.length / pageSize);
  const paginatedForms = liftingForms.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Example usage when uploading an image to Firebase Storage:
  // const imageRef = ref(storage, `caseEvidencePhotos/${uuidv4()}_${file.name}`);

  useEffect(() => {
    const closeSidebarOnResize = () => {
      if (window.innerWidth > 992) {
        setIsMobileSidebarOpen(false); // Close sidebar on larger screens
      }
    };

    window.addEventListener('resize', closeSidebarOnResize);
    return () => window.removeEventListener('resize', closeSidebarOnResize);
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
        <img src={logo || "/path/to/local/image.jpg"} alt="FindLink Logo" style={{ width: 120, marginBottom: 24 }} />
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
    <>
      <Navbar totalNumber={totalNumber > 0 ? totalNumber : ""} /> {/* Pass totalNumber only if greater than 0 */}
      <div className="ProfileContainer content-container" style={{ marginTop: "70px" }}>
        {/* Profile Header */}
        <div className="profile-header">
          <div className="profile-cover"></div>
          <div className="profile-section">
            <div className="profile-avatar">
              <label htmlFor="avatar-upload">
                {avatar ? (
                  <img src={avatar} alt="Avatar" className="avatar-image" />
                ) : (
                  <FaCamera className="camera-icon" />
                )}
              </label>
              <input
                type="file"
                id="avatar-upload"
                accept="image/*"
                onChange={handleAvatarChange}
              />
            </div>
            <div className="profile-details">
              <div className="profile-name-container">
                <h2 className="profile-name">
                  {`${userInfo.firstName || ''} ${userInfo.middleName || ''} ${userInfo.lastName || ''}`.trim() || 'User Name'}
                </h2>
                <FaEdit className="edit-icon" />
              </div>
              <div className="ProfileInfo">
                <div className="ProfileMobileNumber">
                  <span className="info-label">Mobile:</span> {userInfo.phoneNumber || 'N/A'}
                </div>
                <div className="ProfileEmail">
                  <span className="info-label">Email:</span> {userInfo.email}
                </div>
                <div className="ProfileMemberSince">
                  <span className="info-label">Member Since:</span> {formatDate(userInfo.createdAt)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lifting Forms Section */}
        <div className="lifting-forms-section">
          <h3 style={{ textAlign: 'center', marginBottom: 24 }}>Flash Alarm Lifting Requests Received 🔔</h3>
          {liftingForms.length > 0 ? (
            <>
              <div className="lifting-forms-list" style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '24px',
                marginBottom: '32px',
                maxHeight: '60vh',
                overflowY: 'auto',
                paddingRight: '8px',
              }}>
                {paginatedForms.map((form) => (
                  <div
                    key={form.id}
                    className="lifting-form-card"
                    style={{
                      background: 'linear-gradient(135deg, #f8fafc 0%, #e3e8ff 100%)',
                      borderRadius: '18px',
                      boxShadow: '0 4px 24px rgba(44,44,120,0.12)',
                      padding: '28px 24px 24px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      minHeight: '260px',
                      maxWidth: '600px',
                      margin: '0 auto',
                      cursor: 'pointer',
                      border: openDropdowns[form.id] ? '2px solid #2c2c78' : '1px solid #e3e8ff',
                      transition: 'box-shadow 0.2s, border 0.2s',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                      <img
                        src={form.imageUrl && typeof form.imageUrl === "string" && form.imageUrl.trim() !== "" ? form.imageUrl : "/caseEvidencePhotos/no-image.png"}
                        alt="Missing Person"
                        className="lifting-form-image"
                        style={{ width: 140, height: 140, objectFit: 'cover', borderRadius: '50%', border: '3px solid #2c2c78', background: '#fafafa', marginBottom: 14, boxShadow: '0 2px 12px rgba(44,44,120,0.10)' }}
                        onError={e => {
                          e.target.onerror = null;
                          e.target.src = "/caseEvidencePhotos/no-image.png";
                        }}
                      />
                      <span style={{ color: '#2c2c78', fontWeight: 600, fontSize: '18px', marginBottom: 8, textAlign: 'center', letterSpacing: '0.5px' }}>
                        {form.missingPersonName}
                      </span>
                    </div>
                    <button
                      onClick={() => handleOpenModal(form)}
                      style={{
                        marginTop: 'auto',
                        background: 'linear-gradient(90deg, #2c2c78 0%, #4f8cff 100%)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '8px 24px',
                        fontWeight: 600,
                        fontSize: '15px',
                        cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(44,44,120,0.10)',
                        transition: 'background 0.2s',
                      }}
                      onMouseOver={e => e.currentTarget.style.background = 'linear-gradient(90deg, #4f8cff 0%, #2c2c78 100%)'}
                      onMouseOut={e => e.currentTarget.style.background = 'linear-gradient(90deg, #2c2c78 0%, #4f8cff 100%)'}
                    >
                      View Details
                    </button>
                  </div>
                ))}
              </div>
              
              {/* Pagination Controls */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: 20, gap: 10 }}>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  style={{ padding: '8px 16px', borderRadius: '100px', border: 'none', background: '#2c2c78', color: 'white', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                >
                  Prev
                </button>
                <span style={{ fontWeight: 'bold' }}>
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  style={{ padding: '8px 16px', borderRadius: '100px', border: 'none', background: '#2c2c78', color: 'white', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
                >
                  Next
                </button>
              </div>
            </>
          ) : (
            <p style={{ textAlign: 'center', color: '#888', marginTop: 32 }}>No lifting forms submitted by you.</p>
          )}
        </div>

        {/* Modal for Form Details */}
        {modalForm && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(44,44,120,0.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}>
            <div style={{
              background: '#fff',
              borderRadius: '18px',
              boxShadow: '0 8px 32px rgba(44,44,120,0.18)',
              padding: '32px 32px 24px 32px',
              minWidth: '340px',
              maxWidth: '95vw',
              width: '420px',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}>
              <button onClick={handleCloseModal} style={{ position: 'absolute', top: 18, right: 18, background: 'none', border: 'none', fontSize: 22, color: '#2c2c78', cursor: 'pointer', fontWeight: 700 }}>×</button>
              <img
                src={modalForm.imageUrl && typeof modalForm.imageUrl === "string" && modalForm.imageUrl.trim() !== "" ? modalForm.imageUrl : "/caseEvidencePhotos/no-image.png"}
                alt="Missing Person"
                style={{ width: 110, height: 110, objectFit: 'cover', borderRadius: '50%', border: '2px solid #2c2c78', background: '#fafafa', marginBottom: 16, boxShadow: '0 2px 12px rgba(44,44,120,0.10)' }}
                onError={e => {
                  e.target.onerror = null;
                  e.target.src = "/caseEvidencePhotos/no-image.png";
                }}
              />
              <h2 style={{ color: '#2c2c78', fontWeight: 700, fontSize: '22px', marginBottom: 12, textAlign: 'center', letterSpacing: '0.5px' }}>{modalForm.missingPersonName}</h2>
              <hr style={{ border: 'none', borderTop: '1px solid #e3e8ff', margin: '10px 0', width: '100%' }} />
              <p style={{ color: '#222', fontSize: '16px', marginBottom: 10, fontWeight: 500 }}><strong>Address:</strong> {modalForm.address}</p>
              <p style={{ color: '#222', fontSize: '16px', marginBottom: 10, fontWeight: 500 }}><strong>Date Reported:</strong> {modalForm.datetime_reported?.toDate().toLocaleString()}</p>
              <p style={{ color: '#222', fontSize: '16px', marginBottom: 10, fontWeight: 500 }}><strong>Flash Alarm Date:</strong> {formatFlashAlarmDate(modalForm.flashAlarmDate)}</p>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Profile;