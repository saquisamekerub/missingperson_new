import React, { useState, useEffect, useRef } from "react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import "jspdf-autotable";
import "./MissingPersonForm.css";
import { storage } from "../firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { v4 as uuidv4 } from "uuid";
import { db, auth } from "../firebase";
import { collection, addDoc, doc, getDoc, setDoc, onSnapshot, updateDoc, Timestamp } from "firebase/firestore";
import Sidebar from "../Sidebar/sidebar";
import { useNavigate, useLocation } from "react-router-dom";
import Swal from "sweetalert2";

// Add viewport meta for mobile responsiveness
// Place this in your public/index.html file if not already present:
// <meta name="viewport" content="width=device-width, initial-scale=1">

const MissingPersonForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const [formData, setFormData] = useState({
    name: `${location.state?.firstNameC || ""} ${location.state?.middleNameC || ""} ${location.state?.familyNameC || ""}`.trim(),
    place_last_seen: location.state?.placeOfIncident || "",
    datetime_last_seen: location.state?.dateTimeOfIncident || "", // Autofill datetime_last_seen
    complainant: `${location.state?.firstNameA || ""} ${location.state?.middleNameA || ""} ${location.state?.familyNameA || ""}`.trim(),
    complainant_address: location.state?.currentAddressA || "",
    relationship: location.state?.occupationA || "",
    address: location.state?.currentAddressC || "",
    contact_no: location.state?.homePhoneA || "",
    alias: location.state?.nicknameC || "",
    descriptions: location.state?.narrative || "", // Auto-fill descriptions with narrative
    additional_info: "",
    reported: "",
    datetime_reported: "",
  });
  const [imagePreview, setImagePreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [records, setRecords] = useState([]);
  const [isExportingPDF, setIsExportingPDF] = useState(false);

    // Utility to format date for datetime-local input
    const toDatetimeLocal = (dateOrString) => {
      if (!dateOrString) return "";
      let d = typeof dateOrString === "string" ? new Date(dateOrString) : dateOrString;
      if (d instanceof Timestamp) d = d.toDate();
      if (!(d instanceof Date) || isNaN(d.getTime())) return "";
      const pad = (n) => n.toString().padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

  useEffect(() => {
    const fetchData = async () => {
      try {
        let documentId = location.state?.incidentId;
        console.log("Original Document ID:", documentId);

        if (!documentId) {
          console.warn("No DocumentId provided.");
          return;
        }

        if (documentId.startsWith("ALARM-")) {
          documentId = documentId.replace("ALARM-", "IRF-");
          console.log("Transformed Document ID:", documentId);
        }

        const docRef = doc(db, "incidents", documentId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          console.log("Fetched data:", data);

          setFormData({
            name: `${data.itemC.firstName || ""} ${data.itemC.middleName || ""} ${data.itemC.familyName || ""}`.trim(),
            place_last_seen: data.incidentDetails.placeOfIncident || "",
            datetime_last_seen: data.incidentDetails.dateTimeOfIncident
              ? toDatetimeLocal(data.incidentDetails.dateTimeOfIncident.toDate())
              : "",
            complainant: `${data.itemA.firstName || ""} ${data.itemA.middleName || ""} ${data.itemA.familyName || ""}`.trim(),
            complainant_address: data.itemA.currentAddress || "",
            relationship: data.itemA.occupation || "",
            address: data.itemC.currentAddress || "",
            contact_no: data.itemA.homePhone || "",
            alias: data.itemC.nickname || "",
            descriptions: data.incidentDetails.narrative || "",
            additional_info: data.itemC.otherAddress || "",
            reported: "",
            datetime_reported: data.incidentDetails.reportedAt
              ? toDatetimeLocal(data.incidentDetails.reportedAt.toDate())
              : "",
            imageUrl: data.incidentDetails.imageUrl || null,
          });

          if (data.incidentDetails.imageUrl) {
            console.log("Image URL from Firestore:", data.incidentDetails.imageUrl);
            setImagePreview(data.incidentDetails.imageUrl);
          } else {
            console.warn("No image URL found in the document.");
            setImagePreview(null);
          }
        } else {
          console.warn("No document found for the given ID.");
          setImagePreview(null);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };

    fetchData();
  }, [location.state?.incidentId]);

  useEffect(() => {
    setFormData((prevData) => ({
      ...prevData,
      descriptions: location.state?.narrative || prevData.descriptions, // Autofill descriptions with narrative
    }));
  }, [location.state?.narrative]);

  useEffect(() => {
    const reportedAt = location.state?.reportedAt; // Get reportedAt from navigation state
    setFormData((prevData) => ({
      ...prevData,
      datetime_reported: reportedAt ? toDatetimeLocal(reportedAt) : prevData.datetime_reported, // Use reportedAt if available
    }));
  }, [location.state?.reportedAt]);

  const handleImageChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setErrorMessage("File size must be less than 2MB");
        return;
      }
      setErrorMessage("");
      setSelectedFile(file);

      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    if (type === "radio") {
      setFormData({ ...formData, [name]: value });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("MISSING PERSON ALARM SHEET", 70, 10);

    const tableColumn = ["Field", "Details"];
    const tableRows = [
      ["Alarm No.", ""],
      ["Nature of Alarm", "Missing"],
      ["Place Last Seen", formData.place_last_seen || ""],
      ["Date/Time Last Seen", formatDateTime12hr(formData.datetime_last_seen) || ""],
      ["Name of Subject", formData.name || ""],
      ["Alias", formData.alias || ""],
      ["Address", formData.address || ""],
      ["Description", formData.descriptions || ""],
      ["Additional Info", formData.additional_info || ""],
      ["Complainant", formData.complainant || ""],
      ["Complainant Address", formData.complainant_address || ""],
      ["Contact No.", formData.contact_no || ""],
      ["Relationship", formData.relationship || ""],
      ["Reported to Agency", formData.reported || ""],
      ["Date/Time Reported", formatDateTime12hr(formData.datetime_reported) || ""],
    ];

    doc.autoTable({
      startY: 20,
      head: [tableColumn],
      body: tableRows,
    });

    if (imagePreview) {
      doc.addImage(imagePreview, "JPEG", 70, doc.lastAutoTable.finalY + 10, 50, 50);
    }

    doc.save("Missing_Person_Alarm_Sheet.pdf");
  };

  const uploadImage = async (file) => {
    if (!file) return null;

    // Use the correct folder name as per Firebase Storage rules
    const imageRef = ref(storage, `missing_persons/${uuidv4()}_${file.name}`);
    await uploadBytes(imageRef, file);
    return await getDownloadURL(imageRef);
  };

  const uploadPDF = async (pdfBlob, alarmId) => {
    if (!pdfBlob) return null;
    const pdfRef = ref(storage, `missing_persons_pdfs/${alarmId}.pdf`);
    await uploadBytes(pdfRef, pdfBlob);
    return await getDownloadURL(pdfRef);
  };

  const generatePDFBlob = async () => {
    if (!formRef.current) return null;
    // Set exporting flag to true to render static text for date/time fields
    setIsExportingPDF(true);
    // Wait for the DOM to update
    await new Promise((resolve) => setTimeout(resolve, 100));
    const input = formRef.current;
    const canvas = await html2canvas(input, { scale: 1, useCORS: true });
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
    // Reset exporting flag after PDF generation
    setIsExportingPDF(false);
    return pdf.output("blob");
  };

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "missingPersons"), (snapshot) => {
      const fetchedRecords = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      const sortedRecords = fetchedRecords.sort((a, b) =>
        new Date(b.datetime_reported) - new Date(a.datetime_reported)
      );

      setRecords(sortedRecords);
    });

    return () => unsubscribe();
  }, []);

  const handlePublish = async () => {
    const requiredFields = [
      "place_last_seen",
      "datetime_last_seen",
      "name",
      "alias",
      "address",
      "descriptions",
      "additional_info",
      "complainant",
      "complainant_address",
      "contact_no",
      "relationship",
      "reported",
      "datetime_reported",
    ];

    for (const field of requiredFields) {
      if (!formData[field] || (typeof formData[field] === "string" && formData[field].trim() === "")) {
        Swal.fire({
          icon: "warning",
          title: "Missing Field",
          text: "Please fill out all required fields.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        return;
      }
    }

    if (!selectedFile && !imagePreview) {
      Swal.fire({
        icon: "warning",
        title: "Missing Photo",
        text: "Please upload or provide a missing person photo.",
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
      text: "Uploading MPAS. This may take a few seconds.",
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    try {
      const incidentId = location.state?.incidentId.replace("ALARM-", "IRF-");
      if (!incidentId) {
        Swal.fire({
          icon: "error",
          title: "Missing Incident ID",
          text: "Incident ID is missing. Cannot proceed.",
          confirmButtonText: "OK",
          confirmButtonColor: "#00264d",
        });
        return;
      }

      const alarmId = incidentId.replace("IRF-", "ALARM-");

      let imageUrl = null;
      if (selectedFile) {
        imageUrl = await uploadImage(selectedFile);
      } else if (imagePreview) {
        imageUrl = imagePreview;
      }

      setIsExportingPDF(true);
      await new Promise((resolve) => setTimeout(resolve, 100));
      const pdfBlob = await generatePDFBlob();
      setIsExportingPDF(false);
      let pdfUrl = null;
      if (pdfBlob) {
        pdfUrl = await uploadPDF(pdfBlob, alarmId);
      }

      const datetimeLastSeen = formData.datetime_last_seen
        ? new Date(formData.datetime_last_seen)
        : null;
      const datetimeReported = formData.datetime_reported
        ? new Date(formData.datetime_reported)
        : null;

      // Create or update the missingPersons document
      await setDoc(doc(db, "missingPersons", alarmId), {
        ...formData,
        datetime_last_seen: datetimeLastSeen ? Timestamp.fromDate(datetimeLastSeen) : null,
        datetime_reported: datetimeReported ? Timestamp.fromDate(datetimeReported) : null,
        alarm_id: alarmId,
        imageUrl: imageUrl,
        pdfUrl: pdfUrl,
        status: "In Progress", // Ensure the status is set to "In Progress"
        userId: auth.currentUser?.uid,
      });

      const incidentRef = doc(db, "incidents", incidentId);
      const incidentSnapshot = await getDoc(incidentRef);

      if (incidentSnapshot.exists()) {
        await updateDoc(incidentRef, { status: "In Progress" });
        console.log(`Incident ${incidentId} updated to "In Progress"`);
      } else {
        console.warn(`Incident with ID ${incidentId} does not exist in the incidents collection.`);
      }

      Swal.fire({
        icon: "success",
        title: "Post Published",
        text: "The Missing Person Alarm Sheet has been published successfully!",
        showConfirmButton: false,
        allowOutsideClick: false,
        allowEscapeKey: false,
        timer: 2000 // <-- Add this line to auto-close after 2 seconds
      }).then(() => {
        setFormData({});
        setImagePreview(null);
        setSelectedFile(null);
        setErrorMessage("");
        document.querySelector(".alarm-form").reset();
        navigate("/Cases");
      });
    } catch (error) {
      console.error("Error publishing post:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Error publishing post. Please try again.",
        confirmButtonText: "OK",
        confirmButtonColor: "#00264d",
      });
    }
  };

  // Save as PDF handler
  const handleSaveAsPDF = async () => {
    if (!formRef.current) return;
    setIsExportingPDF(true);
    setTimeout(async () => {
      const input = formRef.current;
      const canvas = await html2canvas(input, { scale: 1, useCORS: true });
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
      pdf.save("Missing_Person_Alarm_Sheet.pdf");
      setIsExportingPDF(false);
    }, 200);
  };

  const formatDateTime12hr = (isoStringOrDateOrTimestamp) => {
    if (!isoStringOrDateOrTimestamp) return "";
    let dt;
    // Handle Firestore Timestamp
    if (typeof isoStringOrDateOrTimestamp === "object" && isoStringOrDateOrTimestamp.seconds) {
      dt = new Date(isoStringOrDateOrTimestamp.seconds * 1000);
    } else if (typeof isoStringOrDateOrTimestamp === "string" || isoStringOrDateOrTimestamp instanceof Date) {
      dt = new Date(isoStringOrDateOrTimestamp);
    } else {
      return "";
    }
    if (isNaN(dt.getTime())) return "";
    const month = dt.getMonth() + 1;
    const day = dt.getDate();
    const year = dt.getFullYear();
    let hours = dt.getHours();
    const minutes = dt.getMinutes().toString().padStart(2, "0");
    const seconds = dt.getSeconds().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${month}/${day}/${year}, ${hours}:${minutes}:${seconds} ${ampm}`;
  };

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={true} />
        <div className={`admin-page`}>
          <div className="container">
            <div ref={formRef}>
              <h2 className="title">MISSING PERSON ALARM SHEET</h2>
              <form className="alarm-form">
                <table className="alarm-table">
                  <tbody>
                    <tr>
                      <td colSpan="2"><strong>1. ALARM NO.</strong></td>
                    </tr>
                    <tr>
                      <td><strong>2. NATURE OF ALARM</strong><br/> <input type="checkbox" checked readOnly /> MISSING</td>
                      <td>
                        <strong>3. PLACE WHERE LAST SEEN</strong>
                        <br />
                        <input
                          type="text"
                          name="place_last_seen"
                          value={formData.place_last_seen}
                          onChange={handleChange}
                          required
                        />
                      </td>
                      <td><strong>4. DATE/TIME LAST SEEN</strong><br/> 
                        {!isExportingPDF ? (
                          <input
                            type="datetime-local"
                            name="datetime_last_seen"
                            value={toDatetimeLocal(formData.datetime_last_seen)}
                            onChange={handleChange}
                            required
                            className="alarm-input"
                          />
                        ) : (
                          <div
                            className="alarm-input-static"
                            style={{
                              minHeight: "38px",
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
                            {formatDateTime12hr(formData.datetime_last_seen)}
                          </div>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>5. NAME OF SUBJECT</strong>
                        <br />
                        <input
                          type="text"
                          name="name"
                          value={formData.name}
                          onChange={handleChange}
                          required
                        />
                      </td>
                      <td><strong>6. ALIAS (ES)</strong><br/> 
                        <input 
                          type="text" 
                          name="alias" 
                          value={formData.alias}
                          onChange={handleChange} 
                          required 
                        />
                      </td>
                      <td>
                        <strong>7. ADDRESS</strong>
                        <br />
                        <input
                          type="text"
                          name="address"
                          value={formData.address}
                          onChange={handleChange}
                          required
                        />
                      </td>
                    </tr>
                    <tr>
                      <td colSpan="2">
                        <strong>8. DESCRIPTIONS:</strong>
                        <br />
                        {!isExportingPDF ? (
                          <textarea
                            name="descriptions"
                            rows="5"
                            value={formData.descriptions}
                            onChange={handleChange}
                            required
                            style={{
                              minHeight: "90px",
                              border: "1px solid #ccc", // Match other input borders
                              padding: "5px",
                              fontSize: "14px",
                              lineHeight: "1.5",
                              background: "#fff",
                              fontFamily: "Arial, sans-serif",
                              whiteSpace: "pre-wrap",
                              fontWeight: "normal"
                            }}
                          ></textarea>
                        ) : (
                          <div
                            style={{
                              minHeight: "90px",
                              border: "1px solid #ccc", // Match other input borders
                              padding: "5px",
                              fontSize: "14px",
                              lineHeight: "1.5",
                              background: "#fff",
                              fontFamily: "Arial, sans-serif",
                              whiteSpace: "pre-wrap",
                              fontWeight: "normal"
                            }}
                          >
                            {formData.descriptions}
                          </div>
                        )}
                      </td>
                      <td>
                        <strong>MISSING PERSON PHOTO</strong><br/>
                        {imagePreview ? (
                          <img src={imagePreview} alt="Preview" className="image-preview" />
                        ) : (
                          <p>No image selected</p>
                        )}
                        <input type="file" name="photo" accept="image/*" onChange={handleImageChange} required />
                        {errorMessage && <p className="error-message">{errorMessage}</p>}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan="3">
                        <strong>10. ADDITIONAL INFO ON SUBJECT:</strong>
                        <br />
                        {!isExportingPDF ? (
                          <textarea
                            name="additional_info"
                            rows="3"
                            value={formData.additional_info}
                            onChange={handleChange}
                            required
                            style={{
                              minHeight: "60px",
                              border: "1px solid #ccc", // Match other input borders
                              padding: "5px",
                              fontSize: "14px",
                              lineHeight: "1.5",
                              background: "#fff",
                              fontFamily: "Arial, sans-serif",
                              whiteSpace: "pre-wrap",
                              fontWeight: "normal"
                            }}
                          ></textarea>
                        ) : (
                          <div
                            style={{
                              minHeight: "60px",
                              border: "1px solid #ccc", // Match other input borders
                              padding: "5px",
                              fontSize: "14px",
                              lineHeight: "1.5",
                              background: "#fff",
                              fontFamily: "Arial, sans-serif",
                              whiteSpace: "pre-wrap",
                              fontWeight: "normal"
                            }}
                          >
                            {formData.additional_info}
                          </div>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>11. COMPLAINANT / INFORMANT/S</strong>
                        <br />
                        <input
                          type="text"
                          name="complainant"
                          value={formData.complainant}
                          onChange={handleChange}
                          required
                        />
                      </td>
                      <td>
                        <strong>12. ADDRESS</strong>
                        <br />
                        <input
                          type="text"
                          name="complainant_address"
                          value={formData.complainant_address}
                          onChange={handleChange}
                          required
                        />
                      </td>
                      <td>
                        <strong>13. CONTACT NO/S</strong>
                        <br />
                        <input
                          type="text"
                          name="contact_no"
                          value={formData.contact_no}
                          onChange={handleChange}
                          required
                        />
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>14. RELATIONSHIP TO SUBJECT</strong>
                        <br />
                        <input
                          type="text"
                          name="relationship"
                          value={formData.relationship}
                          onChange={handleChange}
                          required
                        />
                      </td>
                      <td><strong>15. REPORTED TO OTHER AGENCY:</strong><br/> <input type="radio" name="reported" value="yes" onChange={handleChange} required /> YES <input type="radio" name="reported" value="no" onChange={handleChange} required /> NO</td>
                      <td><strong>16. DATE/TIME REPORTED</strong><br/> 
                        {!isExportingPDF ? (
                          <input
                            type="datetime-local"
                            name="datetime_reported"
                            value={toDatetimeLocal(formData.datetime_reported)}
                            readOnly
                            className="alarm-input"
                          />
                        ) : (
                          <div
                            className="alarm-input-static"
                            style={{
                              minHeight: "38px",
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
                            {formatDateTime12hr(formData.datetime_reported)}
                          </div>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </form>
            </div>
            <button className="submit-btn" onClick={handlePublish}>Publish</button>
            <button
              className="submit-btn"
              style={{ marginLeft: "1px", background: "#ff0000" }}
              onClick={handleSaveAsPDF}
              type="button"
            >
              🖨️ Save as PDF
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default MissingPersonForm;
