import React, { useState, useRef } from 'react';
  import axios from 'axios';
  import { useLocation, useNavigate } from 'react-router-dom';
  import { db, doc, getDoc, setDoc } from '../firebase';
  import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage'; // Import Firebase Storage methods
  import './IDValidation.css'; // Make sure this path matches your project structure
  import loading2 from '../assets/loading2.svg';
  
  // Modular function for uploading ID image and updating Firestore (service-style)
  async function uploadIDImageAndUpdateUser({ userId, file, selectedIDType, userData, extraFields = {} }) {
    const storage = getStorage();
    const sanitizedFileName = file.name.replace(/\s+/g, '_');
    const storageRef = ref(storage, `user_ids/${userId}_${sanitizedFileName}`);
    await uploadBytes(storageRef, file);
    const imageUrl = await getDownloadURL(storageRef);

    // Merge extraFields for flexibility (e.g., for PhilID number/address)
    await setDoc(doc(db, 'users', userId), {
      uploadedIDImage: imageUrl,
      uploadedIDImageURL: imageUrl, // Add this field for consistency
      selectedIDType: selectedIDType || '',
      firstName: userData.firstName || 'Unknown',
      middleName: userData.middleName || 'Unknown',
      lastName: userData.lastName || 'Unknown',
      birthday: userData.birthday || '2000-01-01',
      phoneNumber: userData.phoneNumber || '+63 | 0000000000',
      email: userData.email || 'Unknown',
      isValidated: true,
      idSubmitted: true,            // Mark ID as submitted
      idSubmittedAt: new Date(),    // Timestamp for submission
      ...extraFields,
    }, { merge: true });

    return imageUrl;
  }

  const IDValidation = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const loginName = location.state?.loginName || 'defaultName';
  
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [result, setResult] = useState('');
    const [loading, setLoading] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [selectedID, setSelectedID] = useState(''); // Add state for selected ID type
    const fileInputRef = useRef(null); // Add ref for file input
  
    const handleImageChange = (e) => {
      const selectedFile = e.target.files[0];
      if (selectedFile && selectedFile.type.startsWith('image/')) {
        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
      }
    };
  
    const handleValidation = async () => {
      if (!file) return;

      setShowModal(true); // Show loading modal
      const userId = localStorage.getItem('user_id'); // Retrieve user_id from localStorage
      if (!userId) {
        setResult('❌ Validation failed. User is not registered.');
        setShowModal(false);
        return;
      }

      setLoading(true);

      try {
        // Fetch registration data from Firestore using UID
        const userRef = doc(db, 'users', userId);
        const userDoc = await getDoc(userRef);

        if (!userDoc.exists()) {
          setResult('❌ Validation failed. User not found in the database.');
          setLoading(false);
          setShowModal(false);
          return;
        }

        const userData = userDoc.data();
        const { firstName, middleName, lastName } = userData;
  
        const reader = new FileReader();
  
        reader.onloadend = async () => {
          const base64Image = reader.result.replace(/^data:image\/[a-z]+;base64,/, '');
  
          const visionResponse = await axios.post(
            'https://vision.googleapis.com/v1/images:annotate?key=AIzaSyBpeXXTgrLeT9PuUT-8H-AXPTW6sWlnys0',
            {
              requests: [
                {
                  image: { content: base64Image },
                  features: [{ type: 'TEXT_DETECTION' }, { type: 'LABEL_DETECTION' }],
                },
              ],
            }
          );
  
          const annotations = visionResponse.data.responses[0];
          const text = annotations.fullTextAnnotation?.text || '';
          const labels = annotations.labelAnnotations || [];

          // Ensure all code uses this single 'lines' variable for splitting text into lines
          const lines = text.split('\n');

          // Log the extracted text from the ID
          console.log('Extracted Text from ID:', text); // <-- already present
          // Add this for explicit extracted text logging
          console.log('[DEBUG] Extracted Text:', text);
  
          // Normalize and match detected ID type
          const idTypeMap = {
            "driver's license": ['driver license', 'driver\'s license', 'license'],
            "philippine identification card": ['philippine identification card', 'national id', 'id card'],
          };
  
          let detectedIDType = null;
  
          // Check labelAnnotations for ID type
          for (const label of labels) {
            const normalizedLabel = label.description.toLowerCase();
            for (const [key, synonyms] of Object.entries(idTypeMap)) {
              if (synonyms.some((synonym) => normalizedLabel.includes(synonym))) {
                detectedIDType = key;
                break;
              }
            }
            if (detectedIDType) break;
          }
  
          // Log the detected ID type
          console.log('Detected ID Type:', detectedIDType);
          // Add explicit log for Detected ID Type (stringified)
          console.log('[DEBUG] Detected ID Type:', JSON.stringify(detectedIDType));

          // Fallback: Check fullTextAnnotation for ID type
          if (!detectedIDType) {
            const normalizedText = text.toLowerCase();
            for (const [key, synonyms] of Object.entries(idTypeMap)) {
              if (synonyms.some((synonym) => normalizedText.includes(synonym))) {
                detectedIDType = key;
                break;
              }
            }
          }
  
          if (!detectedIDType || selectedID.toLowerCase() !== detectedIDType) {
            setResult(`❌ Validation failed. Selected ID type (${selectedID}) does not match detected ID type (${detectedIDType || 'undefined'}).`);
            setLoading(false);
            setShowModal(false);
            return;
          }
  
          if (selectedID.toLowerCase() === 'philippine identification card') {
            // Validation for Philippine Identification Card
            const philippineIDRegexes = {
              lastName: /(?:Apelyido|Last Name)[^\n:]*[:\-]?\s*([A-Z\s,]{2,})/i,
              givenNames: /(?:Mga Pangalan|Given Names)[^\n:]*[:\-]?\s*([A-Z\s,]{2,})/i,
              middleName: /(?:Gitnang Apelyido|Middle Name)[^\n:]*[:\-]?\s*([A-Z\s,]{2,})/i,
              birthday: /(?:Petsa ng Kapanganakan|Date of Birth)[^\n:]*[:\-]?\s*([A-Z]+\s*\d{1,2}[, ]?\d{4})/i,
              // address regex removed, use line-based extraction below
            };
  
            // Regex for extracting 16-digit number (with or without dashes)
            const idNumberRegex = /(\d{4}-\d{4}-\d{4}-\d{4}|\d{16})/;
  
            const normalizeText = (text) => {
              if (!text) return '';
              return text
                .replace(/(?:apelyido|last name|mga pangalan|given names|gitnang apelyido|middle name|petsa ng kapanganakan|date of birth)/gi, '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
            };
  
            const normalizeDate = (date) => {
              if (!date) return '';

              const monthMap = {
                january: '01', february: '02', march: '03', april: '04',
                may: '05', june: '06', july: '07', august: '08',
                september: '09', october: '10', november: '11', december: '12',
              };

              // Handle "AUGUST 022004" or "AUGUST 02,2004" or "AUGUST 02 2004"
              const compactMonthMatch = date.match(/([a-zA-Z]+)\s*(\d{2})[ ,]?(\d{4})/);
              if (compactMonthMatch) {
                const month = monthMap[compactMonthMatch[1].toLowerCase()];
                const day = compactMonthMatch[2].padStart(2, '0');
                const year = compactMonthMatch[3];
                return `${month}/${day}/${year}`;
              }

              // Handle formats like "2003/01/19" or "2003-01-19"
              const isoMatch = date.match(/(\d{4})[-\/](\d{2})[-\/](\d{2})/);
              if (isoMatch) {
                const [, year, month, day] = isoMatch;
                return `${month}/${day}/${year}`; // Always return MM/DD/YYYY
              }

              // Handle formats like "JANUARY 19, 2003"
              const monthNameMatch = date.match(/([a-zA-Z]+)\s+(\d{1,2}),\s+(\d{4})/);
              if (monthNameMatch) {
                const month = monthMap[monthNameMatch[1].toLowerCase()];
                const day = monthNameMatch[2].padStart(2, '0');
                const year = monthNameMatch[3];
                return `${month}/${day}/${year}`; // Always return MM/DD/YYYY
              }

              // Handle MM/DD/YYYY
              const usFormat = date.match(/(\d{2})\/(\d{2})\/(\d{4})/);
              if (usFormat) {
                return `${usFormat[1]}/${usFormat[2]}/${usFormat[3]}`;
              }

              // Handle DD/MM/YYYY (rare, but just in case)
              const euroFormat = date.match(/(\d{2})\/(\d{2})\/(\d{4})/);
              if (euroFormat) {
                // If the day is > 12, it's likely DD/MM/YYYY
                if (parseInt(euroFormat[2], 10) > 12) {
                  return `${euroFormat[2]}/${euroFormat[1]}/${euroFormat[3]}`;
                }
              }

              return date; // Return as-is if no match
            };
  
            // Extract and validate 16-digit number
            const extractedIDNumberRaw = text.match(idNumberRegex)?.[0];
            const extractedIDNumber = extractedIDNumberRaw?.replace(/-/g, '');
  
            if (!extractedIDNumber || extractedIDNumber.length !== 16) {
              setResult('❌ Validation failed. Philippine Identification Card number is missing or not 16 digits.');
              setLoading(false);
              setShowModal(false);
              return;
            }
  
            // Extract and validate address
            const linesArr = text.split('\n');
            let addrIdx = linesArr.findIndex(line =>
              /tirahan|address/i.test(line)
            );
            let extractedAddress = '';
            if (addrIdx !== -1 && linesArr[addrIdx + 1]) {
              // Only use the next line if it does not look like a label
              const nextLine = linesArr[addrIdx + 1].trim();
              if (!/apelyido|pangalan|middle name|kapanganakan|birth/i.test(nextLine)) {
                extractedAddress = nextLine;
              } else if (linesArr[addrIdx + 2]) {
                // Sometimes the address is two lines after
                extractedAddress = linesArr[addrIdx + 2].trim();
              }
            }
  
            if (!extractedAddress) {
              setResult('❌ Validation failed. Address (Tirahan) not found on the Philippine Identification Card.');
              setLoading(false);
              setShowModal(false);
              return;
            }
  
            // --- Birthday extraction fallback ---
            let extractedBirthday = '';
            const birthdayMatch = text.match(philippineIDRegexes.birthday);
            if (birthdayMatch && birthdayMatch[1]) {
              extractedBirthday = normalizeDate(birthdayMatch[1]);
            } else {
              // Fallback: find the line after "Date of Birth" or "Petsa ng Kapanganakan"
              const linesArr = text.split('\n');
              let idx = linesArr.findIndex(line =>
                /petsa ng kapanganakan|date of birth/i.test(line)
              );
              if (idx !== -1 && linesArr[idx + 1]) {
                // Accept both "JANUARY 19, 2003" and "JANUARY 19 2003"
                const fallback = linesArr[idx + 1].match(/([a-zA-Z]+)\s+(\d{1,2}),?\s+(\d{4})/);
                if (fallback) {
                  extractedBirthday = normalizeDate(fallback[0]);
                  console.log('[DEBUG] Fallback birthday extraction:', fallback[0], '->', extractedBirthday);
                }
              }
            }
  
            const extractedData = {
              lastName: normalizeText(text.match(philippineIDRegexes.lastName)?.[1]),
              givenNames: normalizeText(text.match(philippineIDRegexes.givenNames)?.[1]),
              middleName: normalizeText(text.match(philippineIDRegexes.middleName)?.[1]),
              birthday: extractedBirthday,
              address: extractedAddress,
            };

            const firestoreData = {
              lastName: normalizeText(lastName),
              givenNames: normalizeText(firstName),
              middleName: normalizeText(middleName),
              birthday: normalizeDate(userData.birthday),
            };

            // Add explicit logs for extracted and firestore data (stringified)
            console.log('Extracted Data:', extractedData);
            console.log('[DEBUG] Extracted Data:', JSON.stringify(extractedData));
            console.log('Firestore Data:', firestoreData);
            console.log('[DEBUG] Firestore Data:', JSON.stringify(firestoreData));

            const isLastNameMatch = extractedData.lastName === firestoreData.lastName;
            const isGivenNamesMatch = extractedData.givenNames === firestoreData.givenNames;
            const isMiddleNameMatch = extractedData.middleName === firestoreData.middleName;
            // const isBirthdayMatch = extractedData.birthday === firestoreData.birthday; // <-- REMOVE DOB strict check

            // Add explicit log for validation results (stringified)
            console.log('Validation Results:', { isLastNameMatch, isGivenNamesMatch, isMiddleNameMatch });
            console.log('[DEBUG] Validation Results:', JSON.stringify({ isLastNameMatch, isGivenNamesMatch, isMiddleNameMatch }));

            // Only check names, not birthday
            if (isLastNameMatch && isGivenNamesMatch && isMiddleNameMatch) {
              // Upload the image to Firebase Storage
              await uploadIDImageAndUpdateUser({
                userId,
                file,
                selectedIDType: selectedID,
                userData,
                extraFields: {
                  philIDNumber: extractedIDNumber,
                  philIDAddress: extractedAddress,
                }
              });
  
              setResult(`✅ ID is valid. Name matches: ${extractedData.lastName}, ${extractedData.givenNames}, ${extractedData.middleName}`);
              console.log('✅ Validation successful. Redirecting...');
              setTimeout(() => navigate('/IDValidation1'), 3000);
              return;
            }
  
            setResult('❌ Validation failed. Name does not match.');
            console.log('❌ Validation failed. Name mismatch.');
            setLoading(false);
            setShowModal(false);
            return;
          }
  
          // --- Driver's License: Extract and validate date of birth and name ---
          let extractedFirstName = '';
          let extractedMiddleName = '';
          let extractedLastName = '';
  
          if (selectedID.toLowerCase() === "driver's license") {
            // Dynamically extract DOB from the line containing "Date of Birth"
            let extractedDOB = null;
            const dobLine = lines.find(line =>
              /date\s*of\s*birth/i.test(line)
            );
            if (dobLine) {
              // Try to extract date from this line or the next line
              const dobPattern = /(\d{4})[\/\-](\d{2})[\/\-](\d{2})|(\d{2})[\/\-](\d{2})[\/\-](\d{4})/;
              let match = dobLine.match(dobPattern);
              if (!match) {
                // Sometimes the date is on the next line
                const idx = lines.indexOf(dobLine);
                if (lines[idx + 1]) {
                  match = lines[idx + 1].match(dobPattern);
                }
              }
              if (match) {
                if (match[1] && match[2] && match[3]) {
                  // YYYY/MM/DD or YYYY-MM-DD
                  extractedDOB = `${match[2]}/${match[3]}/${match[1]}`;
                } else if (match[4] && match[5] && match[6]) {
                  // MM/DD/YYYY or MM-DD-YYYY
                  extractedDOB = `${match[4]}/${match[5]}/${match[6]}`;
                }
              }
            }
            // Fallback: previous logic if not found
            if (!extractedDOB) {
              const dobPatterns = [
                /\b(\d{2})\/(\d{2})\/(\d{4})\b/, // MM/DD/YYYY
                /\b(\d{4})-(\d{2})-(\d{2})\b/,   // YYYY-MM-DD
                /\b(\d{4})\/(\d{2})\/(\d{2})\b/, // YYYY/MM/DD
                /\b([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\b/, // Month DD, YYYY
              ];
              for (const pattern of dobPatterns) {
                const match = text.match(pattern);
                if (match) {
                  if (pattern === dobPatterns[3]) {
                    const monthMap = {
                      january: '01', february: '02', march: '03', april: '04',
                      may: '05', june: '06', july: '07', august: '08',
                      september: '09', october: '10', november: '11', december: '12',
                    };
                    const month = monthMap[match[1].toLowerCase()];
                    const day = match[2].padStart(2, '0');
                    const year = match[3];
                    extractedDOB = `${month}/${day}/${year}`;
                  } else if (pattern === dobPatterns[0]) {
                    extractedDOB = `${match[1]}/${match[2]}/${match[3]}`;
                  } else if (pattern === dobPatterns[1] || pattern === dobPatterns[2]) {
                    extractedDOB = `${match[2]}/${match[3]}/${match[1]}`;
                  }
                  break;
                }
              }
            }
            // Improved Normalize Firestore DOB and extracted DOB to MM/DD/YYYY
            const normalizeDate = (date) => {
              if (!date) return '';
              // If already MM/DD/YYYY
              if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) return date;
              // If YYYY-MM-DD or YYYY/MM/DD
              const iso = date.match(/(\d{4})[-\/](\d{2})[-\/](\d{2})/);
              if (iso) return `${iso[2]}/${iso[3]}/${iso[1]}`;
              // If Month DD, YYYY
              const monthName = date.match(/([a-zA-Z]+)\s+(\d{1,2}),\s*(\d{4})/);
              if (monthName) {
                const monthMap = {
                  january: '01', february: '02', march: '03', april: '04',
                  may: '05', june: '06', july: '07', august: '08',
                  september: '09', october: '10', november: '11', december: '12',
                };
                const month = monthMap[monthName[1].toLowerCase()];
                const day = monthName[2].padStart(2, '0');
                const year = monthName[3];
                return `${month}/${day}/${year}`;
              }
              return date;
            };
            const firestoreDOB = normalizeDate(userData.birthday);
            const extractedDOBNorm = normalizeDate(extractedDOB);
            // Debug log for DOB comparison
            console.log('Extracted DOB:', extractedDOB, 'Normalized:', extractedDOBNorm);
            console.log('Firestore DOB:', userData.birthday, 'Normalized:', firestoreDOB);
  
            // Dynamically extract names (look for LASTNAME, FIRSTNAME MIDDLENAME)
            // If not found, try to extract from lines with uppercase words
            let nameLine = '';
            for (const line of lines) {
              if (/,/.test(line) && /[A-Z]{2,}/.test(line)) {
                nameLine = line.trim();
                break;
              }
            }
            if (nameLine) {
              // Updated regex: last, first (with spaces), middle (last word)
              const match = nameLine.match(/^([A-ZÑ\-]+),\s*([A-ZÑ\- ]+)\s+([A-ZÑ\-]+)$/i);
              if (match) {
                extractedLastName = match[1].toLowerCase();
                const firstAndMiddle = match[2].trim().split(/\s+/);
                if (firstAndMiddle.length > 1) {
                  extractedMiddleName = match[3].toLowerCase();
                  extractedFirstName = firstAndMiddle.slice(0, -1).join(' ').toLowerCase();
                } else {
                  extractedFirstName = match[2].toLowerCase();
                  extractedMiddleName = match[3].toLowerCase();
                }
              }
            }
            // Always log extracted names, even if extraction failed
            console.log('[DEBUG] Extracted Names:', {
              extractedFirstName,
              extractedMiddleName,
              extractedLastName
            });
          }
          // --- End Driver's License DOB and name validation ---
  
          const normalize = (name) => name?.split(/\s+/).filter(Boolean).join(' ').toLowerCase();
          const normalizedExtractedFirstName = normalize(extractedFirstName);
          const normalizedExtractedMiddleName = normalize(extractedMiddleName);
          const normalizedExtractedLastName = normalize(extractedLastName);
          const normalizedFirstName = normalize(firstName);
          const normalizedMiddleName = normalize(middleName);
          const normalizedLastName = normalize(lastName);
  
          let isFirstNameMatch = true, isMiddleNameMatch = true, isLastNameMatch = true;
          if (selectedID.toLowerCase() === "driver's license") {
            // Allow partial match if OCR misses some letters (at least 80% match)
            const similarity = (a, b) => {
              if (!a || !b) return false;
              let matches = 0;
              for (let i = 0; i < Math.min(a.length, b.length); i++) {
                if (a[i] === b[i]) matches++;
              }
              return matches / Math.max(a.length, b.length) >= 0.8;
            };
            isFirstNameMatch = similarity(normalizedExtractedFirstName, normalizedFirstName);
            isMiddleNameMatch = similarity(normalizedExtractedMiddleName, normalizedMiddleName);
            isLastNameMatch = similarity(normalizedExtractedLastName, normalizedLastName);
          } else {
            // ...existing code for other IDs...
            const normalizedExtracted = normalize(extractedName || '');
            const extractedParts = normalizedExtracted.split(' ');
            isFirstNameMatch = extractedParts.includes(normalizedFirstName);
            isMiddleNameMatch = extractedParts.includes(normalizedMiddleName);
            isLastNameMatch = extractedParts.includes(normalizedLastName);
          }
  
          // Remove DOB validation for Driver's License
          if (isFirstNameMatch && isMiddleNameMatch && isLastNameMatch) {
            // Upload the image to Firebase Storage
            await uploadIDImageAndUpdateUser({
              userId,
              file,
              selectedIDType: selectedID,
              userData
            });
  
            // Set success result
            setResult(`✅ ID is valid. Name matches: ${firstName} ${middleName} ${lastName}`);
            console.log('✅ Validation successful. Redirecting...');
            setTimeout(() => navigate('/IDValidation1'), 1000);
          } else {
            setResult('❌ Validation failed. Name does not match.');
            console.log('❌ Validation failed. Name mismatch.');
          }
        };
  
        reader.readAsDataURL(file);
      } catch (error) {
        console.error('Validation error:', error);
        setResult('❌ Error validating image.');
      } finally {
        setLoading(false);
        setShowModal(false); // Hide loading modal
      }
    };
  
    return (
      <div className="id-container">
        {/* Add heading above progress bar */}
        <h2 style={{ textAlign: 'center', marginBottom: '2rem' }}>ID VERIFICATION</h2>
        {/* Progress Bar (centered, custom CSS) */}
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
            <div className="idval-progress-circle active">
              2
            </div>
            <div className="idval-progress-label active">
              ID Verification
            </div>
          </div>
          <div className="idval-progress-line" />
          <div className="idval-progress-step">
            <div className="idval-progress-circle">
              3
            </div>
            <div className="idval-progress-label">
              Confirmation
            </div>
          </div>
        </div>
  
        {/* Upload Section */}
        <div className="upload-section">
          <div className="upload-box">
            <div className="header-bar">Upload ID</div>
  
            <div className="upload-content">
              {/* Dropdown for selecting ID type */}
              <div className="dropdown-wrapper">
                <label htmlFor="idTypeLS" className="dropdown-label">Select ID Type</label>
                <div className="dropdown-select-wrapper" style={{ position: 'relative' }}>
                  <select
                    id="idTypeLS"
                    className="dropdown-select"
                    value={selectedID}
                    onChange={(e) => {
                      setSelectedID(e.target.value);
                      localStorage.setItem('selectedIDType', e.target.value); // Save to localStorage
                    }}
                    style={{ paddingRight: '32px' }} // Add space for icon
                  >
                    <option value="">Select...</option>
                    <option value="Philippine Identification Card">Philippine Identification Card</option>
                    <option value="Driver's License">Driver's License</option>
                  </select>
                  {/* Inline SVG dropdown icon */}
                  <span style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none'
                  }}>
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M6 8L10 12L14 8" stroke="#1976d2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </span>
                </div>
              </div>
  
              {/* Drag-and-drop upload area */}
              <div
                className={`upload-drop ${dragOver ? 'dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const droppedFile = e.dataTransfer.files[0];
                  if (droppedFile && droppedFile.type.startsWith('image/')) {
                    setFile(droppedFile);
                    setPreview(URL.createObjectURL(droppedFile));
                  }
                }}
                onClick={() => {
                  if (!preview && fileInputRef.current) {
                    fileInputRef.current.click();
                  }
                }}
                style={{ cursor: !preview ? 'pointer' : 'default' }}
              >
                {preview ? (
                  <img
                    src={preview}
                    alt="Uploaded ID"
                    className="uploaded-image"
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 0' }}>
                    {/* Upload icon SVG */}
                    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                      <path d="M24 34V14M24 14L16 22M24 14L32 22" stroke="#1976d2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <rect x="8" y="34" width="32" height="6" rx="3" fill="#1976d2" opacity="0.1"/>
                    </svg>
                    <div style={{ fontWeight: 600, fontSize: '1.1rem', marginTop: '12px', textAlign: 'center' }}>
                      Upload ID here.
                    </div>
                    <div style={{ fontSize: '0.95rem', color: '#888', marginTop: '4px', textAlign: 'center' }}>
                      File should be jpg or png
                    </div>
                  </div>
                )}
              </div>
  
              <input
                type="file"
                className="file-input"
                accept="image/jpeg, image/png"
                onChange={handleImageChange}
                ref={fileInputRef}
                style={{ display: 'none' }} // Hide the input
              />
  
              {/* Display the result message */}
              <p className="alert-text">{result}</p>
            </div>
          </div>
        </div>
  
        {/* Buttons */}
        <div className="button-group">
          <button className="cancel-verification" onClick={() => navigate('/Login')}>Cancel</button>
          <button className="validate-btn" onClick={handleValidation} disabled={loading}>
            {loading ? 'Validating...' : 'Validate'}
          </button>
        </div>
                
        {/* Loading Modal */}
        {showModal && (
          <div className="modal-overlay">
            <div className="modal-content">
              <img src={loading2} alt="Loading..." className="loading-spinner" />
              <p>Processing verification.<br />Please wait for a moment</p>
            </div>
          </div>
        )}
      </div>
    );
  };
  
  export default IDValidation;