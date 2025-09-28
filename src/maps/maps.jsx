import React, { useState, useEffect, useRef } from "react";
import { GoogleMap, Marker, useLoadScript, StreetViewPanorama, StandaloneSearchBox } from "@react-google-maps/api";
import Navbar from '../NavbarAdmin/Navbaradmin';
import Sidebar from "../Sidebar/sidebar";

const mapContainerStyle = {
  width: "100%",
  height: "500px",
};

// Default to Manila if GPS fails
const defaultCenter = {
  lat: 14.4791,
  lng: 120.8963,
};

const Maps = () => {
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: "AIzaSyBpeXXTgrLeT9PuUT-8H-AXPTW6sWlnys0", // Replace with your actual API key
    libraries: ["places"], // Required for the search box
  });

  const [location, setLocation] = useState(null);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [markers, setMarkers] = useState([]);
  const [isStreetView, setIsStreetView] = useState(false);
  const searchBoxRef = useRef(null); // Ref for the search box

  // Get user's current location with high accuracy
  useEffect(() => {
    if (navigator.geolocation) {
      const geoOptions = {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0,
      };

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const userLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          console.log("Accurate GPS Coordinates:", userLocation);
          setLocation(userLocation);
          setMarkers([userLocation]);
        },
        (error) => {
          console.error("Geolocation Error:", error.message);
          setLocation(defaultCenter);
          setMarkers([defaultCenter]);
        },
        geoOptions
      );

      return () => navigator.geolocation.clearWatch(watchId);
    } else {
      console.error("Geolocation not supported by this browser.");
      setLocation(defaultCenter);
      setMarkers([defaultCenter]);
    }
  }, []);

  // Function to fetch address from Geocoding API
  const getAddressFromCoordinates = (lat, lng) => {
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status === "OK" && results[0]) {
        console.log("Address:", results[0].formatted_address);
        alert(`Address: ${results[0].formatted_address}`); // Display the address
      } else {
        console.error("Geocode failed:", status);
      }
    });
  };

  // Handle map clicks to add new markers and fetch addresses
  const handleMapClick = (event) => {
    const newMarker = {
      lat: event.latLng.lat(),
      lng: event.latLng.lng(),
    };
    setMarkers((prevMarkers) => [...prevMarkers, newMarker]);

    // Fetch address for the clicked location
    getAddressFromCoordinates(newMarker.lat, newMarker.lng);
  };

  // Handle place selection from the search bar
  const handlePlaceSelect = () => {
    const places = searchBoxRef.current.getPlaces();
    if (places && places.length > 0) {
      const place = places[0];
      const newLocation = {
        lat: place.geometry.location.lat(),
        lng: place.geometry.location.lng(),
      };
      setLocation(newLocation);
      setMarkers([...markers, newLocation]); // Add marker for searched place
    }
  };

  // Handle manual input of latitude and longitude
  const handleManualInput = () => {
    if (!latitude || !longitude) {
      alert("Please enter valid latitude and longitude.");
      return;
    }
    const newLocation = {
      lat: parseFloat(latitude),
      lng: parseFloat(longitude),
    };
    setLocation(newLocation);
    setMarkers([...markers, newLocation]);
  };

  if (loadError) return <p>Error loading maps</p>;
  if (!isLoaded) return <p>Loading maps...</p>;

  return (
    <>
      <div className="admin-layout">
        <Sidebar isVisible={true} /> {/* Always visible */}

        <div className="admin-page">
          {/* Existing map container */}
          <div className="map-container">
            {/* Search Bar */}
            <StandaloneSearchBox
              onLoad={(ref) => (searchBoxRef.current = ref)}
              onPlacesChanged={handlePlaceSelect}
            >
              <input
                type="text"
                placeholder="Search for a location..."
                style={{
                  width: "100%",
                  padding: "10px",
                  marginBottom: "10px",
                  border: "1px solid #ccc",
                  borderRadius: "5px",
                  fontSize: "16px",
                }}
              />
            </StandaloneSearchBox>

            {/* Manual Latitude and Longitude Input */}
            <div style={{ marginBottom: "10px" }}>
              <input
                type="text"
                placeholder="Enter latitude..."
                onChange={(e) => setLatitude(e.target.value)}
                style={{ marginRight: "10px", padding: "5px", fontSize: "16px" }}
              />
              <input
                type="text"
                placeholder="Enter longitude..."
                onChange={(e) => setLongitude(e.target.value)}
                style={{ marginRight: "10px", padding: "5px", fontSize: "16px" }}
              />
              <button onClick={handleManualInput} style={{ padding: "5px 10px", fontSize: "16px" }}>
                Set Location
              </button>
            </div>

            <button className="toggle-btn" onClick={() => setIsStreetView(!isStreetView)}>
              {isStreetView ? "Switch to Map View" : "Switch to Street View"}
            </button>

            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              zoom={13}
              center={location || defaultCenter}
              onClick={handleMapClick} // Handle click event
            >
              {!isStreetView ? (
                markers.map((marker, index) => <Marker key={index} position={marker} />)
              ) : (
                <StreetViewPanorama position={location || defaultCenter} visible={true} />
              )}
            </GoogleMap>
          </div>
        </div>
      </div>
    </>
  );
};


export default Maps;
