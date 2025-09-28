import React, { useState, useEffect, useRef, Suspense, lazy } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useLocation,
  Outlet,
} from "react-router-dom";
import { auth, db } from "./firebase.js";
import { collection, query, where, getDocs, onSnapshot, doc } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import Swal from "sweetalert2";
import Navbar from "./Navbar/Navbar";
import { setPersistence, browserLocalPersistence } from "firebase/auth";

// Lazy-loaded pages
const Maps = lazy(() => import("./maps/maps.jsx"));
const Login = lazy(() => import("./Login/Login.jsx"));
const Signup = lazy(() => import("./Login/Signup.jsx"));
const Home = lazy(() => import("./Home/Home.jsx"));
const AdminHome = lazy(() => import("./AdminHome/AdminHome.jsx"));
const VideoConference = lazy(() => import("./Video Conference/VideoConference.jsx"));
const MissingPersonForm = lazy(() => import("./MPAS/MissingPersonForm.jsx"));
const CaseTracker = lazy(() => import("./TrackerUser/CaseTracker.jsx"));
const ViewMissingPerson = lazy(() => import("./ViewMissingPerson/ViewMissingPerson.jsx"));
const IncidentReportForm = lazy(() => import("./IRF/IncidentReportForm.jsx"));
const Profile = lazy(() => import("./Profile/Profile.jsx"));
const IncidentReportManagement = lazy(() => import("./IncidentReportManagement/IncidentReportManagement.jsx"));
const Verifyemail = lazy(() => import("./Login/verifyemail.jsx"));
const Cases = lazy(() => import("./Cases/Cases.jsx"));
const Reports = lazy(() => import("./Reports/Reports.jsx"));
const Analytics = lazy(() => import("./Analytics/Analytics.jsx"));
const ViewReport = lazy(() => import("./ViewReport/ViewReport.jsx"));
const SubmitReport = lazy(() => import("./SubmitAReport/SubmitReport.jsx"));
const IDValidation = lazy(() => import("./Login/Idvalidation.jsx"));
const Faqs = lazy(() => import("./Faqs/Faqs.jsx"));
const IDValidation1 = lazy(() => import("./Login/IDValidation1.jsx"));
const ArchivedMPAS = lazy(() => import("./Cases/ArchivedMPAS.jsx"));
const ForgotPassword = lazy(() => import("./Login/ForgotPassword.jsx"));
const Notifications = lazy(() => import("./Notifications/Notifications.jsx"));
const LiftingForm = lazy(() => import("./Cases/LiftingForm.jsx"));
const IncidentReport2 = lazy(() => import("./IRF/IncidentReport2.jsx"));
const EvidenceUpload = lazy(() => import("./TrackerUser/EvidenceUpload.jsx"));
const CaseEvidence = lazy(() => import("./CaseEvidence/CaseEvidence.jsx"));

/* ---------- Protected Routes ---------- */
const ProtectedRoute = ({ requiredRole, children }) => {
  const [user, loading] = useAuthState(auth);
  const [userRole, setUserRole] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate("/");
      return;
    }

    const fetchUserRole = async () => {
      try {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("userId", "==", user.uid));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const docData = snap.docs[0];
          setUserRole(docData.data().role);
          localStorage.setItem("user_id", docData.id);
        } else {
          navigate("/");
        }
      } catch (err) {
        console.error("Error fetching role:", err);
      }
    };
    fetchUserRole();
  }, [user, loading, navigate]);

  if (loading || userRole === null) return <div>Loading, please wait…</div>;
  if (userRole !== requiredRole) return <div>Unauthorized access.</div>;
  return children;
};

const UserProtectedRoute = ({ children }) => (
  <ProtectedRoute requiredRole="user">{children}</ProtectedRoute>
);

const AdminProtectedRoute = ({ children }) => (
  <ProtectedRoute requiredRole="admin">{children}</ProtectedRoute>
);

/* ---------- Auto Logout ---------- */
function AutoLogout({ user }) {
  const showWarningRef = useRef(false);
  const warningTimeoutId = useRef(null);
  const logoutTimeoutId = useRef(null);
  const navigate = useNavigate();

  const clearTimers = () => {
    clearTimeout(warningTimeoutId.current);
    clearTimeout(logoutTimeoutId.current);
  };

  const startTimers = () => {
    clearTimers();
    warningTimeoutId.current = setTimeout(() => {
      if (user) {
        showWarningRef.current = true;
        Swal.fire({
          icon: "warning",
          title: "Session about to expire.",
          text: "For your security, you’ll be signed out soon.\nStay signed in?",
          showCancelButton: true,
          confirmButtonText: "Yes",
          cancelButtonText: "No",
          confirmButtonColor: "#001F54",
          cancelButtonColor: "#d33",
          allowOutsideClick: false,
          allowEscapeKey: false,
          timer: 60000,
          timerProgressBar: true,
        }).then((result) => {
          showWarningRef.current = false;
          if (result.isConfirmed) {
            startTimers();
          } else {
            auth.signOut();
            navigate("/Login");
          }
        });
        logoutTimeoutId.current = setTimeout(() => {
          if (showWarningRef.current && user) {
            Swal.close();
            auth.signOut();
            navigate("/Login");
          }
        }, 60000);
      }
    }, 540000); // 9 min
  };

  useEffect(() => {
    const events = ["mousemove", "keydown", "scroll", "touchstart"];
    const resetTimers = () => {
      if (!showWarningRef.current && user) startTimers();
    };
    events.forEach((e) => window.addEventListener(e, resetTimers));
    startTimers();
    return () => {
      clearTimers();
      events.forEach((e) => window.removeEventListener(e, resetTimers));
    };
  }, [user]);

  return null;
}

/* ---------- Layout Component WITH useLocation ---------- */
function Layout({ userRole, loading, totalNumber }) {
  const location = useLocation();
  const hideNavbarRoutes = ["/login", "/signup", "/idvalidation", "/idvalidation1"]; // Exclude /IncidentReportForm

  // Hide Navbar for admin users
  const hideNavbarForAdmin = userRole === "admin";

  return (
    <>
      {/* Ensure Navbar is rendered with totalNumber */}
      {!hideNavbarRoutes.includes(location.pathname.toLowerCase()) && !loading && !hideNavbarForAdmin && (
        <Navbar totalNumber={totalNumber} />
      )}
      <Outlet />
    </>
  );
}

function App() {
  const [user, loading] = useAuthState(auth);
  const [userRole, setUserRole] = useState(null);
  const [totalNumber, setTotalNumber] = useState(0);

  useEffect(() => {
    const configurePersistence = async () => {
      try {
        await setPersistence(auth, browserLocalPersistence);
        console.log("Session persistence set to browserLocalPersistence");
      } catch (error) {
        console.error("Error setting session persistence:", error.message);
      }
    };
    configurePersistence();
  }, []);

  useEffect(() => {
    // Retrieve totalNumber from localStorage on initialization
    const storedTotalNumber = localStorage.getItem("totalNumber");
    if (storedTotalNumber) {
      setTotalNumber(parseInt(storedTotalNumber, 10));
    }

    const fetchUserRoleAndCount = async () => {
      if (!user) return; // Ensure user is not null
      try {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("userId", "==", user.uid));
        const snap = await getDocs(q);

        if (!snap.empty) {
          const docData = snap.docs[0];
          setUserRole(docData.data().role);

          // Real-time listener for totalNumber
          const userDocRef = doc(db, "users", docData.id);
          const unsubTotalNumber = onSnapshot(userDocRef, (docSnapshot) => {
            if (docSnapshot.exists()) {
              const fetchedTotal = docSnapshot.data().totalNumber || 0;
              console.log("Fetched totalNumber from Firestore:", fetchedTotal); // Debugging log
              if (fetchedTotal > 0) { // Only update if greater than 0
                setTotalNumber(fetchedTotal);
                localStorage.setItem("totalNumber", fetchedTotal); // Store in localStorage
              }
            } else {
              console.log("No totalNumber field found in Firestore document."); // Debugging log
            }
          });

          // Fetch lifting forms count
          const fullName = `${docData.data().firstName} ${docData.data().middleName || ''} ${docData.data().lastName}`.trim();
          const liftingFormsQuery = query(
            collection(db, "liftingform"),
            where("reporterName", "==", fullName)
          );

          const unsubLiftingForms = onSnapshot(liftingFormsQuery, (querySnapshot) => {
            const count = querySnapshot.size;
            console.log("Fetched liftingFormCount from Firestore:", count); // Debugging log
            if (count > 0) { // Only update if greater than 0
              setTotalNumber(count);
              localStorage.setItem("totalNumber", count); // Store in localStorage
            }
          });

          // Cleanup listeners
          return () => {
            unsubTotalNumber();
            unsubLiftingForms();
          };
        } else {
          setUserRole(null);
        }
      } catch (error) {
        console.error("Error fetching user role and count:", error);
      }
    };

    fetchUserRoleAndCount();
  }, [user]); // Ensure this runs only when the user changes

  return (
    <Router>
      {user && userRole !== "admin" && <AutoLogout user={user} />}
      <Suspense fallback={<div>Loading…</div>}>
        <Routes>
          <Route
            element={
              <Layout
                userRole={userRole}
                loading={loading}
                totalNumber={totalNumber}
              />
            }
          >
            {/* Public */}
            <Route path="/" element={<Home />} />
            <Route path="/Home" element={<Home />} />
            <Route path="/Login" element={<Login />} />
            <Route path="/Signup" element={<Signup />} />
            <Route path="/Verifyemail" element={<Verifyemail />} />
            <Route path="/Idvalidation" element={<IDValidation />} />
            <Route path="/Idvalidation1" element={<IDValidation1 />} />
            <Route path="/ForgotPassword" element={<ForgotPassword />} />
            <Route path="/Faqs" element={<Faqs totalNumber={totalNumber} />} />
            <Route path="/ViewMissingPerson" element={<ViewMissingPerson />} />

            {/* User */}
            <Route path="/CaseTracker" element={<UserProtectedRoute><CaseTracker /></UserProtectedRoute>} />
            <Route path="/IncidentReportForm" element={<UserProtectedRoute><IncidentReportForm /></UserProtectedRoute>} />
            <Route path="/SubmitReport" element={<UserProtectedRoute><SubmitReport totalNumber={totalNumber} /></UserProtectedRoute>} />
            <Route path="/Profile" element={<UserProtectedRoute><Profile totalNumber={totalNumber} /></UserProtectedRoute>} />
            <Route path="/IncidentReport2" element={<UserProtectedRoute><IncidentReport2 /></UserProtectedRoute>} />
            <Route path="/EvidenceUpload" element={<UserProtectedRoute><EvidenceUpload totalNumber={totalNumber} /></UserProtectedRoute>} />

            {/* Admin */}
            <Route path="/AdminHome" element={<AdminProtectedRoute><AdminHome /></AdminProtectedRoute>} />
            <Route path="/MissingPersonForm" element={<AdminProtectedRoute><MissingPersonForm /></AdminProtectedRoute>} />
            <Route path="/Maps" element={<AdminProtectedRoute><Maps /></AdminProtectedRoute>} />
            <Route path="/VideoConference" element={<AdminProtectedRoute><VideoConference /></AdminProtectedRoute>} />
            <Route path="/ViewReport" element={<AdminProtectedRoute><ViewReport /></AdminProtectedRoute>} />
            <Route path="/IncidentReportManagement" element={<AdminProtectedRoute><IncidentReportManagement /></AdminProtectedRoute>} />
            <Route path="/Cases" element={<AdminProtectedRoute><Cases /></AdminProtectedRoute>} />
            <Route path="/CaseEvidence" element={<AdminProtectedRoute><CaseEvidence /></AdminProtectedRoute>} />
            <Route path="/Cases/ArchivedMPAS" element={<AdminProtectedRoute><ArchivedMPAS /></AdminProtectedRoute>} />
            <Route path="/Reports" element={<AdminProtectedRoute><Reports /></AdminProtectedRoute>} />
            <Route path="/Analytics" element={<AdminProtectedRoute><Analytics /></AdminProtectedRoute>} />
            <Route path="/Notifications" element={<AdminProtectedRoute><Notifications /></AdminProtectedRoute>} />
            <Route path="/Cases/ArchivedMPAS/liftingform" element={<AdminProtectedRoute><LiftingForm /></AdminProtectedRoute>} />
          </Route>
        </Routes>
      </Suspense>
    </Router>
  );
}




export default App;

