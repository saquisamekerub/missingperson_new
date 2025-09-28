import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './Login.css';
import icon1 from '../assets/icon1.png';
import police from '../assets/police.jpg';
import {
  auth,
  signInWithEmailAndPassword,
  db,
  doc,
  setDoc,
  getDoc
} from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import Swal from 'sweetalert2';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false); // Add loading state
  const navigate = useNavigate();

  const checkUserRoleAndValidation = async (user) => {
    // Query for the user document where userId == user.uid
    const usersRef = collection(db, "users");
    const q = query(usersRef, where("userId", "==", user.uid));
    const querySnapshot = await getDocs(q);

    let userDoc;
    if (!querySnapshot.empty) {
      userDoc = querySnapshot.docs[0];
    }

    if (!userDoc) {
      const defaultFirstName = user.displayName?.split(' ')[0] || '';
      await setDoc(doc(db, "users", user.uid), {
        userId: user.uid,
        email: user.email,
        displayName: user.displayName || '',
        firstName: defaultFirstName,
        photoURL: user.photoURL || '',
        role: 'user',
        isValidated: false,
        gender: '',
        createdAt: new Date()
      });
      return { role: 'user', isValidated: false, firstName: defaultFirstName, gender: '', greeting: `Welcome, ${defaultFirstName}!` };
    }

    const data = userDoc.data();
    return {
      role: data.role || 'user',
      isValidated: data.isValidated || false,
      firstName: data.firstName || data.displayName || 'User',
      gender: data.gender || '',
      greeting: data.role === 'admin' ? 'Welcome, Admin!' : `Welcome, ${data.firstName || 'User'}!`
    };
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setLoading(true); // Set loading to true when login starts
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      localStorage.setItem("user_id", user.uid);
      localStorage.setItem("user_email", email);
      localStorage.setItem("userLoggedIn", "true");

      const { role, isValidated, firstName, greeting } = await checkUserRoleAndValidation(user);

      Swal.fire({
        icon: 'success',
        title: 'Login Successful!',
        text: greeting,
        timer: 800,
        showConfirmButton: false,
        timerProgressBar: true,
      }).then(() => {
        if (role === 'admin') {
          navigate('/AdminHome');
        } else if (isValidated) {
          navigate('/Home');
        } else {
          navigate('/IDValidation');
        }
      });

    } catch (error) {
      console.error('Email Login Error:', error);
      let errorMsg = error.message;
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        errorMsg = 'Incorrect password, please try again.';
      }
      Swal.fire({
        icon: 'error',
        title: 'Login Failed',
        text: errorMsg,
        confirmButtonColor: "#00264d"
      });
    } finally {
      setLoading(false); // Set loading to false after login attempt
    }
  };

  return (
    <div className="login-container">
      {loading && ( // Show spinner and logo when loading
        <div className="login-loading-overlay">
          <img src={icon1} alt="Loading Logo" className="login-loading-logo" />
          <div className="login-spinner"></div>
        </div>
      )}
      <div className="carousel-section">
        <div className="carousel">
          <img src={police} alt="Police" className="carousel-image" />
        </div>
      </div>

      <div className="form-section d-flex flex-column justify-content-center align-items-center">
        <div className="text-center mb-4">
          <img src={icon1} alt="app-icon" style={{ width: "120px", height: "120px", marginBottom: "10px" }} />
          <h2 className="fw-bold">SIGN IN</h2>
        </div>

        <form className="w-100 px-4" onSubmit={handleEmailLogin}>
          <div className="mb-3 email-input-wrapper">
            <label htmlFor="email" className="form-label">Email Address</label>
            <div className="input-icon-container">
              <span className="email-icon">
                {/* Envelope SVG icon */}
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                  <path d="M4 6.5C4 5.94772 4.44772 5.5 5 5.5H17C17.5523 5.5 18 5.94772 18 6.5V15.5C18 16.0523 17.5523 16.5 17 16.5H5C4.44772 16.5 4 16.0523 4 15.5V6.5Z" stroke="#4FC3F7" strokeWidth="1.4"/>
                  <path d="M4.5 7L11 12.5L17.5 7" stroke="#4FC3F7" strokeWidth="1.4"/>
                </svg>
              </span>
              <input 
                type="email" 
                className="form-control email-input" 
                id="email" 
                placeholder="Enter your email"
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                required 
              />
            </div>
          </div>
          <div className="mb-3 password-input-wrapper">
            <label htmlFor="password" className="form-label">Password</label>
            <div className="input-icon-container">
              <span className="password-icon">
                {/* Lock SVG icon styled like the image */}
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                  <rect x="4" y="9" width="14" height="9" rx="2" stroke="#4FC3F7" strokeWidth="1.5"/>
                  <path d="M7 9V7a4 4 0 1 1 8 0v2" stroke="#4FC3F7" strokeWidth="1.5"/>
                  <circle cx="11" cy="14" r="1.2" fill="#4FC3F7"/>
                </svg>
              </span>
              <input 
                type="password" 
                className="form-control password-input" 
                id="password" 
                placeholder="Enter your password"
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                required 
              />
            </div>
          </div>
          <button type="submit" className="button-signin">Sign In</button>
        </form>

        <div style={{ marginTop: '15px' }}>
          <div className="d-flex justify-content-evenly w-100 mt-3">
            <Link to="/ForgotPassword" className="forgot-signup">Forgot Password?</Link>
            <span style={{ margin: '0 8px' }}></span>
            <a href="/Signup" className="forgot-signup">Sign Up</a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
