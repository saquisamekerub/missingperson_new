import React, { useState } from "react";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import "./FillUpForm.css";

    const FillUpForm = () => {
         const [formData, setFormData] = useState({
        irfEntryNumber: "",
        titleOfIncident: "",
        copyFor: "",
        instructions: "Refer to PNP SOP on 'Recording ...'",
        dateTimeReported: "",
        dateTimeIncident: "",
        placeOfIncident: ""
    });

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleDownloadPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(14);
        doc.text("Philippine National Police - Incident Record Form", 20, 20);
        doc.setFontSize(12);

        // Create one table to include all rows
        doc.autoTable({
            startY: 30,
            head: [[
                "IRF Entry Number", "Title of Incident", "Copy For", 
                "Instructions", "Date & Time Reported", "Date & Time of Incident", "Place of Incident"
            ]],
            body: [[
                formData.irfEntryNumber, 
                formData.titleOfIncident, 
                formData.copyFor, 
                formData.instructions, 
                formData.dateTimeReported, 
                formData.dateTimeIncident, 
                formData.placeOfIncident
            ]],
            styles: { cellPadding: 5, fontSize: 10, valign: "middle" },
            headStyles: { fillColor: [41, 128, 185], textColor: [255, 255, 255] },
            columnStyles: {
                0: { cellWidth: 30 },
                1: { cellWidth: 30 },
                2: { cellWidth: 30 },
                3: { cellWidth: 50 },
                4: { cellWidth: 40 },
                5: { cellWidth: 40 },
                6: { cellWidth: 50 }
            }
        });

        doc.save("Incident_Record_Form.pdf");
    };

    return (
        <div className="form-container">
            <h1 className="form-header">Philippine National Police - Incident Record Form</h1>
            <form className="incident-form">
                <table className="incident-table">
                    <tbody>
                        <tr>
                            <td><label>IRF Entry Number:</label></td>
                            <td><input type="text" name="irfEntryNumber" value={formData.irfEntryNumber} onChange={handleChange} /></td>
                            <td><label>Title of Incident:</label></td>
                            <td><input type="text" name="titleOfIncident" value={formData.titleOfIncident} onChange={handleChange} /></td>
                            <td><label>Copy For:</label></td>
                            <td><input type="text" name="copyFor" value={formData.copyFor} onChange={handleChange} /></td>
                        </tr>
                        <tr>
                            <td colSpan="6" className="full-width">{formData.instructions}</td>
                        </tr>
                        <tr>
                            <td><label>Date & Time Reported:</label></td>
                            <td><input type="datetime-local" name="dateTimeReported" value={formData.dateTimeReported} onChange={handleChange} /></td>
                            <td><label>Date & Time of Incident:</label></td>
                            <td><input type="datetime-local" name="dateTimeIncident" value={formData.dateTimeIncident} onChange={handleChange} /></td>
                            <td><label>Place of Incident:</label></td>
                            <td><input type="text" name="placeOfIncident" value={formData.placeOfIncident} onChange={handleChange} /></td>
                        </tr>
                    </tbody>
                </table>
                <button type="button" className="download-btn" onClick={handleDownloadPDF}>Download as PDF</button>
            </form>
        </div>
    );
};

export default FillUpForm;