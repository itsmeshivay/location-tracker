import React, { useEffect, useState } from "react";

/*
  App.jsx
  - Fetches user's IP on load (using ipify)
  - On "Get Data" click, fetches ip details from ipapi.co
  - Shows map iframe using lat/lon
  - Shows current time in timezone (updates every second)
  - Fetches post offices by pincode (api.postalpincode.in)
  - Provides search/filter for post offices
*/

export default function App() {
  const [ip, setIp] = useState("");
  const [loadingIp, setLoadingIp] = useState(true);
  const [info, setInfo] = useState(null); // data from ipapi
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [error, setError] = useState("");
  const [postOffices, setPostOffices] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [timeString, setTimeString] = useState("");
  const [mapVisible, setMapVisible] = useState(false);

  // 1) Get user's IP on load
  useEffect(() => {
    async function fetchIp() {
      try {
        setLoadingIp(true);
        const res = await fetch("https://api.ipify.org?format=json");
        if (!res.ok) throw new Error("Failed to fetch IP");
        const data = await res.json();
        setIp(data.ip);
      } catch (err) {
        setError("Could not fetch IP address.");
      } finally {
        setLoadingIp(false);
      }
    }
    fetchIp();
  }, []);

  // 2) When we have timezone in info, start a clock
  useEffect(() => {
    if (!info?.timezone) return;

    // update every second
    const tick = () => {
      try {
        const now = new Date();
        const str = now.toLocaleString("en-GB", {
          timeZone: info.timezone,
          hour12: true,
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
        setTimeString(str);
      } catch (err) {
        setTimeString("Time not available");
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [info]);

  // Handler for "Get Data" button
  const handleGetData = async () => {
    setError("");
    setInfo(null);
    setPostOffices([]);
    setMapVisible(false);

    if (!ip) {
      setError("IP address not available.");
      return;
    }

    try {
      setLoadingInfo(true);
      // fetch ip data
      const res = await fetch(`https://ipapi.co/${ip}/json/`);
      if (!res.ok) throw new Error("Failed to fetch info from ipapi");
      const data = await res.json();

      // ipapi returns latitude, longitude as numbers or strings
      // Normalize them:
      const lat = parseFloat(data.latitude ?? data.lat ?? data.latitude);
      const lon = parseFloat(data.longitude ?? data.lon ?? data.longitude);

      const normalized = {
        ip: data.ip || ip,
        city: data.city || "",
        region: data.region || data.region_code || "",
        country: data.country_name || data.country || "",
        latitude: isNaN(lat) ? null : lat,
        longitude: isNaN(lon) ? null : lon,
        timezone: data.timezone || data.time_zone || "",
        postal: data.postal || data.postal_code || data.postcode || data.postalCode || "",
        org: data.org || data.org_name || "",
      };

      setInfo(normalized);

      // show map if lat/lon present
      if (normalized.latitude && normalized.longitude) setMapVisible(true);

      // fetch post offices if we have a postal code (pincode)
      if (normalized.postal) {
        fetchPostOffices(normalized.postal);
      } else {
        setPostOffices([]);
      }
    } catch (err) {
      console.error(err);
      setError("Failed to fetch user information.");
    } finally {
      setLoadingInfo(false);
    }
  };

  // Fetch post offices by PIN
  const fetchPostOffices = async (pincode) => {
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
      if (!res.ok) throw new Error("Postal API failed");
      const arr = await res.json();
      // API returns an array where first element has PostOffice array or Error
      if (!Array.isArray(arr) || arr.length === 0) {
        setPostOffices([]);
        return;
      }
      const result = arr[0];
      if (result.Status !== "Success" || !Array.isArray(result.PostOffice)) {
        setPostOffices([]);
        return;
      }
      setPostOffices(result.PostOffice);
    } catch (err) {
      console.error(err);
      setPostOffices([]);
      setError("Failed to fetch post offices.");
    }
  };

  // Filtered post offices by search term
  const filteredPostOffices = postOffices.filter((po) => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return true;
    const name = (po.Name || "").toLowerCase();
    const branch = (po.BranchType || "").toLowerCase();
    return name.includes(term) || branch.includes(term);
  });

  return (
    <div className="page">
      <div className="left-card">
        <div className="illustration">
          {/* you can replace with an image or svg */}
          <div className="circle-illu" />
        </div>
        <div className="left-content">
          <h1>Post Office Application</h1>
          <p className="muted">
            This application will detect your IP, show your location on a map, display local time and list nearby post offices.
          </p>

          <div className="ip-row">
            <div className="label">Your Current IP Address is:</div>
            <div className="ip-box">
              {loadingIp ? "Loading..." : ip || "Not available"}
            </div>
          </div>

          <button className="primary-btn" onClick={handleGetData} disabled={loadingInfo}>
            {loadingInfo ? "Fetching..." : "Get Data"}
          </button>
        </div>
      </div>

      <div className="right-panel">
        {/* Top info summary */}
        <div className="summary">
          <div className="summary-row">
            <div><b>IP Address:</b> {info?.ip ?? (loadingInfo ? "Loading..." : "-")}</div>
            <div><b>Org:</b> {info?.org ?? "-"}</div>
          </div>
          <div className="summary-row">
            <div><b>City:</b> {info?.city ?? "-"}</div>
            <div><b>Region:</b> {info?.region ?? "-"}</div>
            <div><b>Country:</b> {info?.country ?? "-"}</div>
          </div>
        </div>

        {/* Map */}
        <div className="map-card">
          <h3>Your Current Location</h3>
          {mapVisible && info?.latitude && info?.longitude ? (
            <iframe
              title="user-map"
              className="map-iframe"
              src={`https://maps.google.com/maps?q=${info.latitude},${info.longitude}&z=14&output=embed`}
              loading="lazy"
            />
          ) : (
            <div className="map-empty">Map will appear here after you click "Get Data" (if coordinates are available)</div>
          )}
        </div>

        {/* More information */}
        <div className="info-card">
          <h4>More Information About You</h4>
          <div className="info-row"><b>Time Zone:</b> {info?.timezone ?? "-"}</div>
          <div className="info-row"><b>Current Time:</b> {timeString || "-"}</div>
          <div className="info-row"><b>Pincode:</b> {info?.postal ?? "-"}</div>
          <div className="info-row"><b>Message:</b> {postOffices.length ? `${postOffices.length} post office(s) found` : "-"}</div>
        </div>

        {/* Post Offices */}
        <div className="post-card">
          <h4>Post Offices Near You</h4>

          <input
            className="search-input"
            placeholder="Search by name or branch type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          {error && <div className="error-text">{error}</div>}

          {loadingInfo && <div className="muted">Loading information...</div>}

          {!loadingInfo && postOffices.length === 0 && (
            <div className="muted">No post office data to show</div>
          )}

          <div className="post-grid">
            {filteredPostOffices.map((po, idx) => (
              <div className="post-item" key={idx}>
                <div className="po-name">{po.Name}</div>
                <div className="po-small"><b>Branch Type:</b> {po.BranchType}</div>
                <div className="po-small"><b>Delivery:</b> {po.DeliveryStatus}</div>
                <div className="po-small"><b>District:</b> {po.District}</div>
                <div className="po-small"><b>Division:</b> {po.Division}</div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
