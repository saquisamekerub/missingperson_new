import React, { useEffect, useState } from "react";
import "./VideoConference.css";
import { FaVideo, FaMicrophone, FaMicrophoneSlash, FaPhoneSlash } from "react-icons/fa";
import Sidebar from "../Sidebar/sidebar";

const VideoConference = () => {
  const [roomName, setRoomName] = useState("");
  const [muted, setMuted] = useState(false);
  const userName = "your_user_name_here";

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://meet.jit.si/external_api.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const startMeeting = () => {
    if (!roomName.trim()) {
      alert("Please enter a room code to join the meeting.");
      return;
    }
    if (window.JitsiMeetExternalAPI) {
      const options = {
        roomName: roomName.trim(),
        width: "100%",
        height: "100%",
        parentNode: document.getElementById("video-container"),
        userInfo: { displayName: userName },
      };
      new window.JitsiMeetExternalAPI("meet.jit.si", options);
    }
  };

  const createInstantMeet = () => {
    const randomRoomName = `InstantMeet_${Math.random().toString(36).substr(2, 8)}`;
    setRoomName(randomRoomName);
    startMeeting();
  };

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={true} />

        <div className="admin-page">
          <div className="video-conference-page">
            <main className="video-content">
              <div className="video-right">
                <h1 className="video-title">Video Conference</h1>
                <p className="video-subtext">Enter a room code to join the meeting</p>
                <div className="video-input-button-container">
                  <input
                    className="video-room-input"
                    type="text"
                    placeholder="Enter Room Code"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                  />
                  <button className="video-join-button" onClick={startMeeting}>
                    <FaVideo /> Join Meet
                  </button>
                </div>
                <button className="video-instant-meet-button" onClick={createInstantMeet}>
                  <FaVideo /> Create Instant Meet
                </button>

                <div id="video-container" className="video-container"></div>

                <div className="video-controls">
                  <button className={`video-control-btn ${muted ? "video-muted" : ""}`} onClick={() => setMuted(!muted)}>
                    {muted ? <FaMicrophoneSlash /> : <FaMicrophone />}
                  </button>
                  <button className="video-control-btn video-end-call">
                    <FaPhoneSlash />
                  </button>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </>
  );
};

export default VideoConference;