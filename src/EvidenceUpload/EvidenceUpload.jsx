import React, { useEffect } from "react";
import Navbar from "../Navbar/Navbar";

const EvidenceUpload = ({ totalNumber }) => {
  useEffect(() => {
    console.log("Received totalNumber in EvidenceUpload:", totalNumber); // Debugging log
  }, [totalNumber]);

  return (
    <>
      <Navbar totalNumber={totalNumber} /> {/* Pass totalNumber to Navbar */}
      <div className="EvidenceUploadContainer">
        {/* ...existing EvidenceUpload content... */}
      </div>
    </>
  );
};

export default EvidenceUpload;
