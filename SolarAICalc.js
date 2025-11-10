
    
      import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

      const SUPABASE_URL = "https://cxvsitlnnkbrzupudqvn.supabase.co";
      const SUPABASE_KEY =
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN4dnNpdGxubmticnp1cHVkcXZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA1MjI2NjYsImV4cCI6MjA3NjA5ODY2Nn0.6asM4CUMgRWaYRbLq0wmDpmnp9-2wlZEuA8vMvK4C9s";
      const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          persistSession: true,
          storage: window.localStorage,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });

      // localStorage fallback for persistence
      const localStorageFallback = {
        get(key) {
          try {
            const value = localStorage.getItem(key);
            if (value !== null) {
              return Promise.resolve({ key, value, shared: false });
            }
            return Promise.reject(new Error("Key not found"));
          } catch (error) {
            return Promise.reject(error);
          }
        },
        set(key, value) {
          try {
            localStorage.setItem(key, value);
            return Promise.resolve({ key, value, shared: false });
          } catch (error) {
            return Promise.reject(error);
          }
        },
        delete(key) {
          try {
            localStorage.removeItem(key);
            return Promise.resolve({ key, deleted: true, shared: false });
          } catch (error) {
            return Promise.reject(error);
          }
        },
        list(prefix) {
          try {
            const keys = [];
            for (let i = 0; i < localStorage.length; i++) {
              const key = localStorage.key(i);
              if (!prefix || key.startsWith(prefix)) {
                keys.push(key);
              }
            }
            return Promise.resolve({ keys, prefix, shared: false });
          } catch (error) {
            return Promise.reject(error);
          }
        },
      };

      // In-memory storage fallback (last resort)
      const memoryStorage = {
        data: {},
        get(key) {
          if (this.data.hasOwnProperty(key)) {
            return Promise.resolve({
              key,
              value: this.data[key],
              shared: false,
            });
          }
          return Promise.reject(new Error("Key not found"));
        },
        set(key, value) {
          this.data[key] = value;
          return Promise.resolve({ key, value, shared: false });
        },
        delete(key) {
          if (this.data.hasOwnProperty(key)) {
            delete this.data[key];
            return Promise.resolve({ key, deleted: true, shared: false });
          }
          return Promise.resolve(null);
        },
        list(prefix) {
          const keys = Object.keys(this.data).filter(
            (k) => !prefix || k.startsWith(prefix)
          );
          return Promise.resolve({ keys, prefix, shared: false });
        },
      };

      // Check available storage options
      const isWindowStorageAvailable = typeof window.storage !== "undefined";
      const isLocalStorageAvailable = (() => {
        try {
          const test = "__storage_test__";
          localStorage.setItem(test, test);
          localStorage.removeItem(test);
          return true;
        } catch (e) {
          return false;
        }
      })();

      // Determine which storage to use
      let storageType = "memory";
      if (isWindowStorageAvailable) {
        storageType = "persistent";
      } else if (isLocalStorageAvailable) {
        storageType = "localStorage";
      }

      console.log(`Using ${storageType} storage`);

      // Persistent Storage Backend with multiple fallbacks
      const storage = {
        async get(key) {
          if (isWindowStorageAvailable) {
            try {
              return await window.storage.get(key, false);
            } catch (error) {
              throw new Error("Key not found");
            }
          } else if (isLocalStorageAvailable) {
            return localStorageFallback.get(key);
          } else {
            return memoryStorage.get(key);
          }
        },
        async set(key, value) {
          if (isWindowStorageAvailable) {
            try {
              return await window.storage.set(key, value, false);
            } catch (error) {
              console.error("Storage set error:", error);
              throw error;
            }
          } else if (isLocalStorageAvailable) {
            return localStorageFallback.set(key, value);
          } else {
            return memoryStorage.set(key, value);
          }
        },
        async delete(key) {
          if (isWindowStorageAvailable) {
            try {
              return await window.storage.delete(key, false);
            } catch (error) {
              console.error("Storage delete error:", error);
              return null;
            }
          } else if (isLocalStorageAvailable) {
            return localStorageFallback.delete(key);
          } else {
            return memoryStorage.delete(key);
          }
        },
        async list(prefix) {
          if (isWindowStorageAvailable) {
            try {
              return await window.storage.list(prefix, false);
            } catch (error) {
              console.error("Storage list error:", error);
              return { keys: [], prefix, shared: false };
            }
          } else if (isLocalStorageAvailable) {
            return localStorageFallback.list(prefix);
          } else {
            return memoryStorage.list(prefix);
          }
        },
      };

      // Authentication and User Management
      let currentUser = null;

      // Check for existing session on page load
      async function checkExistingSession() {
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session.user) {
            currentUser = session.user;
            document.getElementById("current-username").textContent =
              session.user.email;
            document.getElementById("login-screen").classList.add("hidden");
            await loadSavedLocations();
            await loadUserPreferences();
            return true;
          }
          //const sessionResult = await storage.get('current-session');
          // if (sessionResult && sessionResult.value) {
          //     const sessionData = JSON.parse(sessionResult.value);
          //     const sessionAge = Date.now() - new Date(sessionData.loginTime).getTime();

          //     // Session valid for 30 days
          //     if (sessionAge < 30 * 24 * 60 * 60 * 1000) {
          //         currentUser = sessionData.username;
          //         document.getElementById('current-username').textContent = currentUser;
          //         document.getElementById('login-screen').classList.add('hidden');
          //         await loadSavedLocations();
          //         await loadUserPreferences();
          //         return true;
          //     } else {
          //         await storage.delete('current-session');
          //     }
          // }
        } catch (error) {
          console.log("No existing session found");
        }
        return false;
      }

      // Save current session
      async function saveSession(username) {
        try {
          const sessionData = {
            username: username,
            loginTime: new Date().toISOString(),
          };
          await storage.set("current-session", JSON.stringify(sessionData));
        } catch (error) {
          console.error("Error saving session:", error);
        }
      }

      // Clear session
      async function clearSession() {
        try {
          await storage.delete("current-session");
        } catch (error) {
          console.error("Error clearing session:", error);
        }
      }

      // Save user preferences (theme, etc.)
      async function saveUserPreferences() {
        if (!currentUser) return;
        try {
          const preferences = {
            darkMode: document.body.classList.contains("dark-mode"),
          };
          await storage.set(
            `prefs:${currentUser}`,
            JSON.stringify(preferences)
          );
        } catch (error) {
          console.error("Error saving preferences:", error);
        }
      }

      // Load user preferences
      async function loadUserPreferences() {
        if (!currentUser) return;
        try {
          const result = await storage.get(`prefs:${currentUser}`);
          if (result && result.value) {
            const preferences = JSON.parse(result.value);
            if (
              preferences.darkMode &&
              !document.body.classList.contains("dark-mode")
            ) {
              themeToggle.click();
            }
          }
        } catch (error) {
          console.log("No preferences found");
        }
      }

      // Login/Register Tab Switching
      document.querySelectorAll(".login-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          document
            .querySelectorAll(".login-tab")
            .forEach((t) => t.classList.remove("active"));
          document
            .querySelectorAll(".login-form")
            .forEach((f) => f.classList.remove("active"));
          tab.classList.add("active");
          const formId =
            tab.dataset.tab === "login" ? "login-form" : "register-form";
          document.getElementById(formId).classList.add("active");
          hideError();
        });
      });

      function showError(message) {
        const errorDiv = document.getElementById("error-message");
        errorDiv.textContent = message;
        errorDiv.classList.add("show");
      }

      function hideError() {
        const errorDiv = document.getElementById("error-message");
        errorDiv.classList.remove("show");
      }

      // Register Form Handler
      document
        .getElementById("register-form")
        .addEventListener("submit", async (e) => {
          e.preventDefault();
          hideError();

          const email = document
            .getElementById("register-username")
            .value.trim();
          const password = document.getElementById("register-password").value;
          const confirmPassword = document.getElementById(
            "register-password-confirm"
          ).value;

          if (email.length < 3) {
            showError("Username must be at least 3 characters");
            return;
          }

          if (password.length < 6) {
            showError("Password must be at least 6 characters");
            return;
          }

          if (password !== confirmPassword) {
            showError("Passwords do not match");
            return;
          }
          //Supabase register code
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
          });
          if (error) {
            showError(error.message);
            console.error(error);
          }
        });

      // Login Form Handler
      document
        .getElementById("login-form")
        .addEventListener("submit", async (e) => {
          e.preventDefault();
          hideError();

          const email = document.getElementById("login-username").value.trim();
          const password = document.getElementById("login-password").value;

          //supabase login code
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (error) {
            showError(error.message);
            console.error(error);
          } else {
            document.getElementById("current-username").textContent = email;
            document.getElementById("login-screen").classList.add("hidden");
            await saveSession(email);
            await loadSavedLocations();
            await loadUserPreferences();
          }
        });

      // Logout Handler
      document
        .getElementById("logout-btn")
        .addEventListener("click", async () => {
          //supabase logout code
          const { error } = await supabase.auth.signOut();

          await clearSession();
          currentUser = null;
          document.getElementById("login-screen").classList.remove("hidden");
          document.getElementById("login-username").value = "";
          document.getElementById("login-password").value = "";
          document.getElementById("saved-locations-list").innerHTML = "";
          document.getElementById("estimate").innerHTML = "";
          if (currentMarker) map.removeLayer(currentMarker);
          if (radiusCircle) map.removeLayer(radiusCircle);
          buildingsLayer.clearLayers();
        });

      // Save Location Handler
      document
        .getElementById("save-location-btn")
        .addEventListener("click", async () => {
          if (!currentUser) {
            alert("Please login first");
            return;
          }

          if (!selectedLocation) {
            alert("Please select a location first");
            return;
          }

          const locationName = prompt("Enter a name for this location:");
          if (!locationName) return;

          try {
            // const locationId = `location:${currentUser}:${Date.now()}`;
            const locationData = {
              user_id: currentUser.id,
              name: locationName,
              lat: selectedLocation.lat,
              lng: selectedLocation.lng,
              radius: parseInt(document.getElementById("radius").value),
              // areaType: document.getElementById('area-type').value,
              address: document.getElementById("location-search").value,
              // savedAt: new Date().toISOString()
            };
            //supabase location saver code
            const { data, error } = await supabase
              .from("locations")
              .insert([
                locationData,
              ])
              .select();

            if(error){
                console.log(error)
            }
            // await storage.set(locationId, JSON.stringify(locationData));
            alert("Location saved successfully!");
            // await loadSavedLocations();
          } catch (error) {
            alert("Failed to save location. Please try again.");
            console.error("Save location error:", error);
          }
        });

      // Load Saved Locations
      async function loadSavedLocations() {
        if (!currentUser) return;

        try {
          //supabase db fetch code
          let { data, error } = await supabase
          .from('locations')
          .select('*')
          .eq('user_id', currentUser.id)

          console.log(data)
          
          const result = await storage.list(`location:${currentUser}:`);

          if (!result || !result.keys || result.keys.length === 0) {
            document.getElementById("saved-locations-list").innerHTML =
              '<p style="color: #666; font-size: 13px;">No saved locations yet</p>';
            return;
          }

          const locations = [];
          for (const key of result.keys) {
            try {
              const locationResult = await storage.get(key);
              if (locationResult && locationResult.value) {
                const locationData = JSON.parse(locationResult.value);
                locations.push({ key, ...locationData });
              }
            } catch (error) {
              console.error("Error loading location:", error);
            }
          }

          locations.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));

          const html = locations
            .map(
              (loc) => `
                    <div class="saved-location-item" data-key="${
                      loc.key
                    }" data-lat="${loc.lat}" data-lng="${
                loc.lng
              }" data-radius="${loc.radius}" data-type="${
                loc.areaType
              }" data-address="${loc.address || ""}">
                        <button class="delete-location" data-key="${
                          loc.key
                        }">×</button>
                        <div class="saved-location-name">${loc.name}</div>
                        <div class="saved-location-details">${
                          loc.address || "Unknown address"
                        }</div>
                        <div class="saved-location-details" style="margin-top: 4px;">Radius: ${
                          loc.radius
                        }m • ${
                loc.areaType === "building" ? "Buildings" : "Grassland"
              }</div>
                    </div>
                `
            )
            .join("");

          document.getElementById("saved-locations-list").innerHTML = html;

          document.querySelectorAll(".saved-location-item").forEach((item) => {
            item.addEventListener("click", (e) => {
              if (e.target.classList.contains("delete-location")) return;

              const lat = parseFloat(item.dataset.lat);
              const lng = parseFloat(item.dataset.lng);
              const radius = parseInt(item.dataset.radius);
              const areaType = item.dataset.type;
              const address = item.dataset.address;

              selectedLocation = { lat, lng };
              document.getElementById("location-search").value = address;
              document.getElementById("radius").value = radius;
              document.getElementById("area-type").value = areaType;

              map.setView([lat, lng], 16);
              updateMarkerAndRadius(lat, lng, radius);
            });
          });

          document.querySelectorAll(".delete-location").forEach((btn) => {
            btn.addEventListener("click", async (e) => {
              e.stopPropagation();
              if (!confirm("Delete this saved location?")) return;

              try {
                await storage.delete(btn.dataset.key);
                await loadSavedLocations();
              } catch (error) {
                alert("Failed to delete location");
                console.error("Delete error:", error);
              }
            });
          });
        } catch (error) {
          console.error("Error loading saved locations:", error);
          document.getElementById("saved-locations-list").innerHTML =
            '<p style="color: #c00; font-size: 13px;">Error loading locations</p>';
        }
      }

      // Initialize the map
      const map = L.map("map").setView([51.505, -0.09], 13);

      const lightTileLayer = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }
      );

      const darkTileLayer = L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        }
      );

      const themeToggle = document.getElementById("theme-toggle");
      const moonIcon = document.getElementById("moon-icon");
      const sunIcon = document.getElementById("sun-icon");
      const body = document.body;

      themeToggle.addEventListener("click", async () => {
        body.classList.toggle("dark-mode");
        if (body.classList.contains("dark-mode")) {
          moonIcon.style.display = "none";
          sunIcon.style.display = "block";
          map.removeLayer(lightTileLayer);
          darkTileLayer.addTo(map);
        } else {
          moonIcon.style.display = "block";
          sunIcon.style.display = "none";
          map.removeLayer(darkTileLayer);
          lightTileLayer.addTo(map);
        }
        await saveUserPreferences();
      });

      lightTileLayer.addTo(map);

      let buildingsLayer = L.layerGroup().addTo(map);
      let currentMarker = null;
      let radiusCircle = null;
      let loadingCircle = null;
      let mapClickEnabled = false;
      let selectedLocation = null;

      const costPerSqM = 415;
      const wattsPerSqM = 150;
      const avgSunHoursPerDay = 5;
      const avgHouseholdConsumptionKWhPerDay = 15;

      function createMarkerIcon() {
        return L.divIcon({
          className: "custom-marker",
          html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="36" height="36">
                    <path fill="#10b981" stroke="white" stroke-width="1.5" d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3" fill="white"/>
                </svg>`,
          iconSize: [36, 36],
          iconAnchor: [18, 36],
        });
      }

      function updateMarkerAndRadius(lat, lng, radius) {
        if (currentMarker) map.removeLayer(currentMarker);
        if (radiusCircle) map.removeLayer(radiusCircle);
        if (loadingCircle) map.removeLayer(loadingCircle);

        currentMarker = L.marker([lat, lng], {
          icon: createMarkerIcon(),
        }).addTo(map);
        radiusCircle = L.circle([lat, lng], {
          color: "#ff6347",
          fillColor: "#ff6347",
          fillOpacity: 0.1,
          radius: radius,
          weight: 2,
        }).addTo(map);
      }

      function showLoadingAnimation(lat, lng, targetRadius) {
        if (loadingCircle) map.removeLayer(loadingCircle);

        let currentRadius = 0;
        const steps = 60;
        const radiusIncrement = targetRadius / steps;

        loadingCircle = L.circle([lat, lng], {
          color: "#ff4d64",
          fillColor: "#ff4d64",
          fillOpacity: 0.3,
          radius: 0,
          weight: 3,
        }).addTo(map);

        const animate = () => {
          currentRadius += radiusIncrement;
          if (currentRadius >= targetRadius) {
            currentRadius = targetRadius;
            loadingCircle.setRadius(currentRadius);
            setTimeout(() => {
              if (loadingCircle) {
                map.removeLayer(loadingCircle);
                loadingCircle = null;
              }
            }, 300);
          } else {
            loadingCircle.setRadius(currentRadius);
            requestAnimationFrame(animate);
          }
        };

        requestAnimationFrame(animate);
      }

      document.getElementById("get-location").addEventListener("click", () => {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition((position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const radius = parseInt(document.getElementById("radius").value);

            selectedLocation = { lat, lng };
            map.setView([lat, lng], 16);
            updateMarkerAndRadius(lat, lng, radius);

            fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
            )
              .then((response) => response.json())
              .then((data) => {
                document.getElementById("location-search").value =
                  data.display_name;
              });
          });
        } else {
          alert("Geolocation is not supported by this browser.");
        }
      });

      const locationSearch = document.getElementById("location-search");
      const suggestionsDiv = document.getElementById("suggestions");
      let searchTimeout;

      locationSearch.addEventListener("input", (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();

        if (query.length < 3) {
          suggestionsDiv.style.display = "none";
          return;
        }

        searchTimeout = setTimeout(() => {
          fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
              query
            )}&limit=5`
          )
            .then((response) => response.json())
            .then((data) => {
              if (data.length === 0) {
                suggestionsDiv.style.display = "none";
                return;
              }

              suggestionsDiv.innerHTML = data
                .map(
                  (item) => `
                            <div class="suggestion-item" data-lat="${
                              item.lat
                            }" data-lon="${item.lon}" data-name="${
                    item.display_name
                  }">
                                <div class="suggestion-name">${
                                  item.name || "Unknown"
                                }</div>
                                <div class="suggestion-address">${
                                  item.display_name
                                }</div>
                            </div>
                        `
                )
                .join("");

              suggestionsDiv.style.display = "block";

              document.querySelectorAll(".suggestion-item").forEach((item) => {
                item.addEventListener("click", () => {
                  const lat = parseFloat(item.dataset.lat);
                  const lon = parseFloat(item.dataset.lon);
                  const name = item.dataset.name;
                  const radius = parseInt(
                    document.getElementById("radius").value
                  );

                  selectedLocation = { lat, lng: lon };
                  locationSearch.value = name;
                  suggestionsDiv.style.display = "none";

                  map.setView([lat, lon], 16);
                  updateMarkerAndRadius(lat, lon, radius);
                });
              });
            })
            .catch((error) => {
              console.error("Error fetching suggestions:", error);
              suggestionsDiv.style.display = "none";
            });
        }, 300);
      });

      document.addEventListener("click", (e) => {
        if (!e.target.closest("#location-input")) {
          suggestionsDiv.style.display = "none";
        }
      });

      const mapClickCheckbox = document.getElementById("map-click-mode");
      mapClickCheckbox.addEventListener("change", (e) => {
        mapClickEnabled = e.target.checked;
        map.getContainer().style.cursor = mapClickEnabled ? "crosshair" : "";
      });

      map.on("click", (e) => {
        if (mapClickEnabled) {
          const lat = e.latlng.lat;
          const lng = e.latlng.lng;
          const radius = parseInt(document.getElementById("radius").value);

          selectedLocation = { lat, lng };
          updateMarkerAndRadius(lat, lng, radius);

          fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
          )
            .then((response) => response.json())
            .then((data) => {
              document.getElementById("location-search").value =
                data.display_name;
            })
            .catch((error) => console.error("Error reverse geocoding:", error));
        }
      });

      document.getElementById("calculate-btn").addEventListener("click", () => {
        if (selectedLocation) {
          const radius = parseInt(document.getElementById("radius").value);
          const areaType = document.getElementById("area-type").value;
          showLoadingAnimation(
            selectedLocation.lat,
            selectedLocation.lng,
            radius
          );
          loadData(
            selectedLocation.lat,
            selectedLocation.lng,
            radius,
            areaType
          );
        } else {
          alert(
            'Please select a location first (use "Get My Location", search, or click on the map).'
          );
        }
      });

      document.getElementById("radius").addEventListener("change", () => {
        if (selectedLocation) {
          const radius = parseInt(document.getElementById("radius").value);
          if (radiusCircle) map.removeLayer(radiusCircle);
          radiusCircle = L.circle(
            [selectedLocation.lat, selectedLocation.lng],
            {
              color: "#ff6347",
              fillColor: "#ff6347",
              fillOpacity: 0.1,
              radius: radius,
              weight: 2,
            }
          ).addTo(map);
        }
      });

      function loadBuildings(lat, lng, radius) {
        buildingsLayer.clearLayers();

        const query = `[out:json];way(around:${radius},${lat},${lng})[building];out geom;`;
        const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(
          query
        )}`;

        fetch(url)
          .then((response) => response.json())
          .then((data) => {
            let totalArea = 0;
            let totalShadedArea = 0;
            const now = new Date();
            const sunPos = SunCalc.getPosition(now, lat, lng);
            const sunAzimuth = sunPos.azimuth;
            const sunAltitude = sunPos.altitude;

            data.elements.forEach((element) => {
              if (element.geometry) {
                const coords = element.geometry.map((point) => [
                  point.lon,
                  point.lat,
                ]);
                const polygon = turf.polygon([coords]);
                const area = turf.area(polygon);
                totalArea += area;

                const centroid = turf.centroid(polygon);
                const bearing = turf.bearing(turf.point([lng, lat]), centroid);
                const sunBearing = sunAzimuth * (180 / Math.PI);
                const angleDiff = Math.abs(bearing - sunBearing);
                let shadedFraction = 0;
                if (sunAltitude < Math.PI / 6) {
                  shadedFraction = 0.5;
                } else if (angleDiff > 90) {
                  shadedFraction = 0.3;
                }
                totalShadedArea += area * shadedFraction;

                const leafletCoords = coords.map((coord) => [
                  coord[1],
                  coord[0],
                ]);
                L.polygon(leafletCoords, {
                  color: "red",
                  fillColor: "red",
                  fillOpacity: 0.2,
                }).addTo(buildingsLayer);
              }
            });

            displayEstimates(totalArea, totalShadedArea, radius, "Roof");
          })
          .catch((error) => console.error("Error fetching data:", error));
      }

      function loadGrassland(lat, lng, radius) {
        buildingsLayer.clearLayers();

        const query = `[out:json];(
                way(around:${radius},${lat},${lng})[landuse=grass];
                way(around:${radius},${lat},${lng})[landuse=meadow];
                way(around:${radius},${lat},${lng})[leisure=park];
                way(around:${radius},${lat},${lng})[natural=grassland];
            );out geom;`;
        const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(
          query
        )}`;

        fetch(url)
          .then((response) => response.json())
          .then((data) => {
            let totalArea = 0;
            let totalShadedArea = 0;
            const now = new Date();
            const sunPos = SunCalc.getPosition(now, lat, lng);
            const sunAltitude = sunPos.altitude;

            data.elements.forEach((element) => {
              if (element.geometry) {
                const coords = element.geometry.map((point) => [
                  point.lon,
                  point.lat,
                ]);
                const polygon = turf.polygon([coords]);
                const area = turf.area(polygon);
                totalArea += area;

                let shadedFraction = 0;
                if (sunAltitude < Math.PI / 6) {
                  shadedFraction = 0.2;
                }
                totalShadedArea += area * shadedFraction;

                const leafletCoords = coords.map((coord) => [
                  coord[1],
                  coord[0],
                ]);
                L.polygon(leafletCoords, {
                  color: "green",
                  fillColor: "green",
                  fillOpacity: 0.2,
                }).addTo(buildingsLayer);
              }
            });

            displayEstimates(totalArea, totalShadedArea, radius, "Grassland");
          })
          .catch((error) => console.error("Error fetching data:", error));
      }

      function loadData(lat, lng, radius, areaType) {
        if (areaType === "building") {
          loadBuildings(lat, lng, radius);
        } else {
          loadGrassland(lat, lng, radius);
        }
      }

      function displayEstimates(totalArea, totalShadedArea, radius, areaLabel) {
        const unshadedArea = totalArea - totalShadedArea;
        const estimatedCost = totalShadedArea * costPerSqM;
        const totalPowerWatts = unshadedArea * wattsPerSqM;
        const dailyPowerKWh = (totalPowerWatts / 1000) * avgSunHoursPerDay;
        const daysLast = dailyPowerKWh / avgHouseholdConsumptionKWhPerDay;

        document.getElementById("estimate").innerHTML = `
                <div class="estimate-header">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                        <line x1="18" y1="20" x2="18" y2="10" stroke="currentColor" stroke-width="2"/>
                        <line x1="12" y1="20" x2="12" y2="4" stroke="currentColor" stroke-width="2"/>
                        <line x1="6" y1="20" x2="6" y2="14" stroke="currentColor" stroke-width="2"/>
                    </svg>
                    Solar Installation Estimates
                </div>
                <div class="estimate-content">
                    <div class="estimate-item">
                        <div class="estimate-label">Total ${areaLabel} Area</div>
                        <div class="estimate-value">${totalArea.toFixed(
                          2
                        )} <span class="estimate-unit">m²</span></div>
                    </div>
                    <div class="estimate-item">
                        <div class="estimate-label">Shaded Area</div>
                        <div class="estimate-value">${totalShadedArea.toFixed(
                          2
                        )} <span class="estimate-unit">m²</span></div>
                    </div>
                    <div class="estimate-item">
                        <div class="estimate-label">Installation Cost</div>
                        <div class="estimate-value">₹${estimatedCost.toFixed(
                          2
                        )}</div>
                        <div class="estimate-note">Based on ₹415/m² for shaded areas</div>
                    </div>
                    <div class="estimate-item">
                        <div class="estimate-label">Daily Power Generation</div>
                        <div class="estimate-value">${dailyPowerKWh.toFixed(
                          2
                        )} <span class="estimate-unit">kWh</span></div>
                    </div>
                    <div class="estimate-item">
                        <div class="estimate-label">Power Duration per Household</div>
                        <div class="estimate-value">${daysLast.toFixed(
                          2
                        )} <span class="estimate-unit">days</span></div>
                        <div class="estimate-note">Assuming 15 kWh/day consumption</div>
                    </div>
                    <div class="estimate-item">
                        <div class="estimate-label">Analysis Radius</div>
                        <div class="estimate-value">${radius} <span class="estimate-unit">meters</span></div>
                    </div>
                </div>
            `;
      }

      // Initialize app on page load
      (async function initApp() {
        const hasSession = await checkExistingSession();
        if (!hasSession) {
          document.getElementById("login-screen").classList.remove("hidden");
        }
      })();