// PASSPORT DASHBOARD 

//Global variables
// Initialize itinerary manager
const itineraryManager = new ItineraryManager();
let userItineraries = []; // Store user's itineraries from database
let trips = [];
let currentPage = 0;
let currentStep = 1;
let newTripData = {};
let currentTripId = null;
let editingDayIndex = null;
let editingActivityIndex = null;
let currentPlaces = [];
let selectedPlace = null;
let currentFilters = [];
let allAttractions = [];
let currentTripCoordinates = null;
let discoverMap = null;
let discoverMarkers = [];
const proxyBaseUrl = '/api';

let nominatimEndpoint = 'https://nominatim.openstreetmap.org/search';

// Helper function to safely generate onclick handlers
function safeOnClick(functionName, ...args) {
  const safeArgs = args.map(arg => {
    if (arg === null || arg === undefined) {
      return 'null';
    }
    return JSON.stringify(arg);
  }).join(',');
  
  return `${functionName}(${safeArgs})`;
}

// INITIALIZATION

document.addEventListener('DOMContentLoaded', () => {
  console.log('Dashboard loaded');
  initializeEventListeners();
  setMinDate();
  loadSampleTrips();
});

async function loadSampleTrips() {
  try {
    // Load user's actual itineraries from database
    userItineraries = await itineraryManager.getAllItineraries();
    
    console.log('Raw itineraries from database:', userItineraries);
    
    if (userItineraries.length > 0) {
      // Convert database itineraries to app format with validation
      trips = userItineraries
        .filter(itin => itin && itin._id) // Filter out invalid entries
        .map(itin => {
          try {
            const startDate = new Date(itin.startDate);
            const endDate = new Date(itin.endDate);
            const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
            
            // Process itinerary days properly
            let itinerary = [];
            if (itin.days && Array.isArray(itin.days)) {
              itinerary = itin.days.map((day, index) => {
                const currentDate = new Date(startDate);
                currentDate.setDate(startDate.getDate() + index);
  
                return {
                 dayNumber: day.dayNumber || (index + 1),
                 day: day.dayNumber || (index + 1),
                 date: day.date || currentDate.toISOString(),
                 activities: (day.activities || []).map(act => ({
                 id: act.id || act._id || Date.now(),
                 time: act.time || '10:00',
                 name: act.title || act.name || 'Untitled Activity', 
                 notes: act.description || act.notes || '',
                 duration: act.duration || '1-2 hours',
                 category: act.category,
                 isFromDiscover: act.isFromDiscover,
                 placeId: act.placeId,
                coordinates: act.coordinates
    }))
  };
              });
            } else {
              // Create empty days if none exist
              for (let i = 0; i < days; i++) {
                const currentDate = new Date(startDate);
                currentDate.setDate(startDate.getDate() + i);
                
                itinerary.push({
                  dayNumber: i + 1,
                  day: i + 1,
                  date: currentDate.toISOString(),
                  activities: []
                });
              }
            }
            
            return {
              id: String(itin._id), // Ensure ID is a string
              destination: itin.destination || 'Unknown Destination',
              country: itin.destination?.split(',')[1]?.trim() || itin.destination || 'Unknown',
              emoji: getDestinationEmoji(itin.destination || ''),
              startDate: itin.startDate,
              endDate: itin.endDate,
              days: days > 0 ? days : 1,
              themes: itin.tripName?.toLowerCase().includes('culture') ? ['culture'] : ['adventure'],
              color: 'culture',
              itinerary: itinerary
            };
          } catch (error) {
            console.error('Error processing itinerary:', itin, error);
            return null;
          }
        })
        .filter(trip => trip !== null); // Remove failed conversions
      
      console.log('Processed trips:', trips);
    } else {
      trips = [];
      console.log('No itineraries found for user');
    }
  } catch (error) {
    console.error('Error loading itineraries:', error);
    trips = [];
  }
}

// DISCOVER PLACES FUNCTIONS

function openDiscoverPlaces(tripId) {
  event.stopPropagation();
  console.log('Opening Discover Places for trip:', tripId);
  
  currentTripId = tripId;
  
  // Handle both string and number IDs
  const trip = trips.find(t => String(t.id) === String(tripId));
  
  if (!trip) {
    return;
  }
  
  document.getElementById('placesModalTitle').textContent = `Discover ${trip.destination}`;
  document.getElementById('placesModalSubtitle').textContent = `Top attractions in ${trip.destination}, ${trip.country}`;
  
  loadSamplePlaces(trip);
  renderPlaceFilters();
  openModal('discoverPlacesModal');
  
  // Initialize map after modal is open
  setTimeout(() => {
    initializeDiscoverMap(trip);
  }, 300);
}

async function loadSamplePlaces(trip) {
  console.log('Loading places for:', trip.destination);
  
  // Show loading state
  const grid = document.getElementById('placesGrid');
  if (grid) {
    grid.innerHTML = `
      <div class="places-loading">
        <div class="loading-spinner"></div>
        <p>Finding attractions in ${trip.destination}...</p>
      </div>
    `;
  }
  
  try {
    console.log('Fetching places via backend proxy...');
    
    // Get coordinates for the destination
    currentTripCoordinates = await getCityCoordinates(trip.destination);
    console.log('Coordinates:', currentTripCoordinates);
    
    // Fetch attractions using backend proxy
    const attractions = await fetchAttractionsFromSERPAPI(trip.destination);
    console.log('Fetched attractions:', attractions.length);
    
    // Store and render the places
    currentPlaces = attractions;
    
    if (attractions.length > 0) {
      // Render with smart suggestions
      renderPlacesWithSuggestions(trip, currentTripCoordinates);
      renderPlaceFilters();
    } else {
      // Fallback to sample data if no results
      console.log('No attractions found from API, using sample data');
      const samplePlaces = getSamplePlaces(trip.destination);
      currentPlaces = samplePlaces;
      renderPlacesGrid(samplePlaces);
      renderPlaceFilters();
    }
    
  } catch (error) {
    console.error('Error loading places:', error);
    
    // Fallback to sample data
    const samplePlaces = getSamplePlaces(trip.destination);
    currentPlaces = samplePlaces;
    
    renderPlacesGrid(samplePlaces);
    renderPlaceFilters();
  }
}

// Get coordinates from city name
async function getCityCoordinates(cityName) {
  console.log('Getting coordinates for:', cityName);
  
  // Try API first
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityName)}&limit=1`,
      {
        headers: {
          'User-Agent': 'TravelMateApp/1.0',
          'Accept': 'application/json'
        }
      }
    );
    
    if (response.ok) {
      const data = await response.json();
      if (data && data.length > 0) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          display_name: data[0].display_name
        };
      }
    }
  } catch (error) {
    console.log('Geocoding API failed:', error);
  }
  
  //fallback
  const fallbackCoords = {
    'paris': { lat: 48.8566, lng: 2.3522 },
    'london': { lat: 51.5074, lng: -0.1278 },
    'new york': { lat: 40.7128, lng: -74.0060 },
    'tokyo': { lat: 35.6762, lng: 139.6503 },
    'dubai': { lat: 25.2048, lng: 55.2708 }
  };
  
  const key = cityName.toLowerCase().trim();
  for (const [city, coords] of Object.entries(fallbackCoords)) {
    if (key.includes(city) || city.includes(key)) {
      return coords;
    }
  }
  
  // Default to a valid location
  return { lat: 48.8566, lng: 2.3522 }; 
}

// Fallback coordinates for major cities
function getFallbackCoordinates(cityName) {
  const fallbackMap = {
    'paris': { lat: 48.8566, lng: 2.3522, display_name: 'Paris, France' },
    'tokyo': { lat: 35.6762, lng: 139.6503, display_name: 'Tokyo, Japan' },
    'new york': { lat: 40.7128, lng: -74.0060, display_name: 'New York, USA' },
    'london': { lat: 51.5074, lng: -0.1278, display_name: 'London, UK' },
    'dubai': { lat: 25.2048, lng: 55.2708, display_name: 'Dubai, UAE' },
    'rome': { lat: 41.9028, lng: 12.4964, display_name: 'Rome, Italy' },
    'barcelona': { lat: 41.3851, lng: 2.1734, display_name: 'Barcelona, Spain' },
    'sydney': { lat: -33.8688, lng: 151.2093, display_name: 'Sydney, Australia' },
    'bangkok': { lat: 13.7563, lng: 100.5018, display_name: 'Bangkok, Thailand' },
    'istanbul': { lat: 41.0082, lng: 28.9784, display_name: 'Istanbul, Turkey' }
  };
  
  const key = cityName.toLowerCase().trim();
  return fallbackMap[key] || { lat: 0, lng: 0, display_name: cityName };
}

function getSamplePlaces(destination) {
  const placeTemplates = {
    'Paris': [
      {
        id: 1,
        name: 'Eiffel Tower',
        category: 'landmark',
        description: 'Iconic iron lattice tower on the Champ de Mars.',
        rating: 4.8,
        distance: 0.5,
        emoji: '🗼'
      },
      {
        id: 2,
        name: 'Louvre Museum',
        category: 'museum',
        description: "World's largest art museum and a historic monument.",
        rating: 4.7,
        distance: 1.2,
        emoji: '🏛️'
      },
      {
        id: 3,
        name: 'Notre-Dame Cathedral',
        category: 'landmark',
        description: 'Medieval Catholic cathedral on the Île de la Cité.',
        rating: 4.6,
        distance: 2.1,
        emoji: '⛪'
      },
      {
        id: 4,
        name: 'Montmartre',
        category: 'viewpoint',
        description: 'Large hill in Paris and a historic artistic neighborhood.',
        rating: 4.5,
        distance: 3.5,
        emoji: '🎨'
      },
      {
        id: 5,
        name: 'Seine River Cruise',
        category: 'park',
        description: 'Boat tour along the Seine River with views of major landmarks.',
        rating: 4.4,
        distance: 0.8,
        emoji: '🚤'
      },
      {
        id: 6,
        name: 'Arc de Triomphe',
        category: 'landmark',
        description: 'Iconic triumphal arch honoring those who fought for France.',
        rating: 4.5,
        distance: 2.8,
        emoji: '🏛️'
      },
      {
        id: 7,
        name: 'Champs-Élysées',
        category: 'shopping',
        description: 'Famous avenue known for its theaters, cafés, and luxury shops.',
        rating: 4.3,
        distance: 2.5,
        emoji: '🛍️'
      },
      {
        id: 8,
        name: 'Musée d\'Orsay',
        category: 'museum',
        description: 'Museum housed in a former railway station, known for its impressionist art.',
        rating: 4.6,
        distance: 1.5,
        emoji: '🎨'
      }
    ],
    'default': [
      {
        id: 101,
        name: 'City Center',
        category: 'landmark',
        description: 'Main downtown area with shops, restaurants, and attractions.',
        rating: 4.3,
        distance: 1.0,
        emoji: '🏙️'
      },
      {
        id: 102,
        name: 'Local Museum',
        category: 'museum',
        description: 'Museum showcasing local history and culture.',
        rating: 4.2,
        distance: 2.5,
        emoji: '🏛️'
      },
      {
        id: 103,
        name: 'Central Park',
        category: 'park',
        description: 'Large public park perfect for walking and relaxation.',
        rating: 4.4,
        distance: 1.8,
        emoji: '🌳'
      },
      {
        id: 104,
        name: 'Historic District',
        category: 'landmark',
        description: 'Preserved historical area with old architecture.',
        rating: 4.3,
        distance: 3.2,
        emoji: '🏘️'
      },
      {
        id: 105,
        name: 'Main Square',
        category: 'landmark',
        description: 'Central plaza with fountains and outdoor cafes.',
        rating: 4.2,
        distance: 0.8,
        emoji: '⛲'
      },
      {
        id: 106,
        name: 'Local Market',
        category: 'shopping',
        description: 'Traditional market with local crafts and food.',
        rating: 4.1,
        distance: 1.5,
        emoji: '🛒'
      }
    ]
  };
  
  return placeTemplates[destination] || placeTemplates.default;
}

async function fetchAttractionsFromSERPAPI(destination) {
  console.log('Fetching attractions via proxy for:', destination);
  
  try {
    // Build proxy URL
    const params = new URLSearchParams({
      destination: destination
    });
    
    if (currentTripCoordinates) {
      params.append('lat', currentTripCoordinates.lat);
      params.append('lng', currentTripCoordinates.lng);
    }
    
    const proxyUrl = '/api/search-places'; 
    const url = `${proxyUrl}?${params.toString()}`;
    console.log('Proxy URL:', url);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Proxy error: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Proxy data received:', data);
    
    if (!data.local_results || data.local_results.length === 0) {
      console.log('No results from proxy');
      return getSamplePlaces(destination);
    }
    
    // Process results
    const attractions = [];
    
    for (const place of data.local_results.slice(0, 15)) {
      try {
        const attraction = await processSERPPlace(place, destination);
        if (attraction) {
          attractions.push(attraction);
        }
      } catch (error) {
        console.log('Error processing place:', error);
      }
    }
    
    console.log(`Processed ${attractions.length} places via proxy`);
    
    if (attractions.length < 5) {
      console.log('Few results, adding sample data');
      const samplePlaces = getSamplePlaces(destination);
      return [...attractions, ...samplePlaces.slice(0, 8 - attractions.length)];
    }
    
    return attractions;
    
  } catch (error) {
    console.error('Proxy API error:', error);
    // Fallback to sample data
    return getSamplePlaces(destination);
  }
}

async function processSERPPlace(place, destination) {
  if (!place.title) return null;
  
  // Calculate approximate distance
  let distance = 0;
  if (currentTripCoordinates && place.gps_coordinates) {
    distance = calculateDistance(currentTripCoordinates, {
      lat: place.gps_coordinates.latitude,
      lng: place.gps_coordinates.longitude
    });
  } else {
    distance = 0.5 + Math.random() * 9.5;
  }
  
  // Determine category from Google Maps types
  const category = mapSERPCategory(place.type);
  
  // Ensure description is a string
  let description = '';
  if (typeof place.reviews === 'string') {
    description = place.reviews;
  } else if (typeof place.description === 'string') {
    description = place.description;
  } else if (place.reviews && typeof place.reviews === 'object') {
    // If reviews is an object, convert it
    description = JSON.stringify(place.reviews);
  } else {
    description = `Popular ${category} in ${destination}`;
  }
  
  // Calculate rating - ensure it's a number
  let rating = 3.5 + Math.random() * 1.5;
  if (place.rating && !isNaN(parseFloat(place.rating))) {
    rating = parseFloat(place.rating);
  }
  
  let photoUrl = await getPexelsImage(place.title, destination);
  if (place.thumbnail && typeof place.thumbnail === 'string') {
    photoUrl = place.thumbnail;
  }
  
  // Ensure reviews is a number
  let reviewCount = 0;
  if (place.reviews && typeof place.reviews === 'number') {
    reviewCount = place.reviews;
  } else if (place.reviews && typeof place.reviews === 'string') {
    const match = place.reviews.match(/\d+/);
    reviewCount = match ? parseInt(match[0]) : 0;
  }
  
  return {
    id: place.place_id || place.position || `serp_${Date.now()}_${Math.random()}`,
    name: String(place.title || `Attraction in ${destination}`),
    category: category,
    description: truncateDescription(description, 120),
    fullDescription: String(description),
    rating: parseFloat(rating.toFixed(1)),
    distance: parseFloat(distance.toFixed(1)),
    emoji: getCategoryEmoji(category),
    coordinates: place.gps_coordinates ? {
      lat: place.gps_coordinates.latitude || currentTripCoordinates?.lat || 0,
      lng: place.gps_coordinates.longitude || currentTripCoordinates?.lng || 0
    } : (currentTripCoordinates || getFallbackCoordinates(destination)),
    isFromAPI: true,
    address: String(place.address || ''),
    website: String(place.website || ''),
    phone: String(place.phone || ''),
    price: place.price ? `$${place.price}` : null,
    photoUrl: photoUrl,
    reviews: reviewCount
  };
}

async function getPexelsImage(placeName, destination) {
  try {
    //Pexels API key
    const apiKey = 'gYZxlGZOFCtKqI2Fi50TnPaA99xt7B7DAe9i6W9xGRRhPUoMjfQ55FxG';
    
    // Build search query
    const query = `${placeName} ${destination}`.substring(0, 50); // Limit length
    
    // Pexels API endpoint
    const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
    
    const response = await fetch(url, {
      headers: { 
        'Authorization': apiKey,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      console.log('Pexels API error:', response.status);
      return getFallbackImage(placeName); // Fallback if API fails
    }
    
    const data = await response.json();
    
    if (data.photos && data.photos.length > 0) {
      return data.photos[0].src.medium;
    }
    
    return getFallbackImage(placeName);
    
  } catch (error) {
    console.log('Pexels fetch error:', error);
    return getFallbackImage(placeName);
  }
}

function getFallbackImage(placeName) {
  const categories = ['travel', 'landmark', 'city', 'architecture', 'nature', 'tourism'];
  const randomCategory = categories[Math.floor(Math.random() * categories.length)];
  
  return `https://source.unsplash.com/featured/300x200/?${randomCategory}`;
}

function mapSERPCategory(placeType) {
  // Convert to string first
  const type = String(placeType || '').toLowerCase();
  
  if (type.includes('museum') || type.includes('gallery')) return 'museum';
  if (type.includes('park') || type.includes('garden')) return 'park';
  if (type.includes('restaurant') || type.includes('cafe') || type.includes('food')) return 'restaurant';
  if (type.includes('shop') || type.includes('store') || type.includes('mall')) return 'shopping';
  if (type.includes('beach') || type.includes('sea')) return 'beach';
  if (type.includes('temple') || type.includes('church') || type.includes('mosque')) return 'temple';
  if (type.includes('attraction') || type.includes('landmark')) return 'landmark';
  if (type.includes('viewpoint') || type.includes('lookout')) return 'viewpoint';
  if (type.includes('zoo') || type.includes('aquarium')) return 'nature';
  if (type.includes('hotel') || type.includes('accommodation')) return 'hotel';
  
  return 'landmark';
}

function truncateDescription(text, maxLength) {
  // Convert to string if it's not already
  const textStr = String(text || '');
  
  if (textStr.length <= maxLength) {
    return textStr || 'No description available';
  }
  
  return textStr.substring(0, maxLength).trim() + '...';
}

function renderPlacesWithSuggestions(trip, coords) {
  const grid = document.getElementById('placesGrid');
  if (!grid) return;
  
  if (!currentPlaces || currentPlaces.length === 0) {
    grid.innerHTML = '<div class="places-empty"><p>No attractions found.</p></div>';
    return;
  }
  
  const placesWithSuggestions = currentPlaces.map(place => {
    const suggestedDay = suggestOptimalDay(trip, place);
    return {
      ...place,
      suggestedDay,
      isCloseToCenter: place.distance < 3
    };
  });
  
  placesWithSuggestions.sort((a, b) => {
    if (a.isCloseToCenter !== b.isCloseToCenter) {
      return a.isCloseToCenter ? -1 : 1;
    }
    return b.rating - a.rating;
  });
  
  grid.innerHTML = placesWithSuggestions.map(place => {
    const placeIdStr = String(place.id).replace(/"/g, '&quot;');
    const distanceText = place.distance < 1 ? 
      (place.distance * 1000).toFixed(0) + ' m' : 
      place.distance.toFixed(1) + ' km';
    
    return `
    <div class="place-card" onclick="selectPlace('${placeIdStr}')" data-category="${place.category}">
      <div class="distance-badge">${distanceText}</div>
      
      <div class="place-header-info">
       <div class="place-rating">⭐ ${(place.rating || 4.0).toFixed(1)}</div>
      </div>
      
      <div class="place-content">
        <h4 class="place-name">${place.name}</h4>
        <span class="place-category">${place.category}</span>
        <p class="place-description">${place.description}</p>
        
        ${place.isFromAPI ? `
          <div class="api-badge">
            <small>🌐 Live Data</small>
          </div>
        ` : ''}
        
        <div class="place-actions">
          <button class="place-action-btn" onclick="event.stopPropagation(); openAddToDayModal('${placeIdStr}')">
            Add to Day
          </button>
        </div>
      </div>
    </div>
  `;
  }).join('');
}

function suggestOptimalDay(trip, place) {
  if (!trip.itinerary || trip.itinerary.length === 0) return null;
  
  // If trip has themes, check if place category matches
  if (trip.themes && trip.themes.length > 0) {
    const themeMatch = trip.themes.some(theme => 
      place.category.toLowerCase().includes(theme.toLowerCase()) ||
      theme.toLowerCase().includes(place.category.toLowerCase())
    );
    
    if (themeMatch) {
      // For theme matches, suggest less busy days
      const leastBusyDay = findLeastBusyDay(trip);
      return leastBusyDay;
    }
  }
  
  // For non-theme places, suggest based on distance to existing activities
  return suggestByProximity(trip, place);
}

function findLeastBusyDay(trip) {
  let leastBusyIndex = 0;
  let minActivities = Infinity;
  
  trip.itinerary.forEach((day, index) => {
    const activityCount = day.activities?.length || 0;
    if (activityCount < minActivities) {
      minActivities = activityCount;
      leastBusyIndex = index;
    }
  });
  
  return leastBusyIndex + 1; // Convert to 1-based day number
}

function suggestByProximity(trip, place) {
  let bestDay = 1;
  let bestScore = -Infinity;
  
  trip.itinerary.forEach((day, dayIndex) => {
    if (!day.activities || day.activities.length === 0) {
      // Empty day gets base score
      const score = 50 - (dayIndex * 5); // Slightly prefer earlier days
      if (score > bestScore) {
        bestScore = score;
        bestDay = dayIndex + 1;
      }
      return;
    }
    
    // Calculate average distance to activities in this day
    let totalDistance = 0;
    let count = 0;
    
    day.activities.forEach(activity => {
      if (activity.coordinates) {
        const distance = calculateDistance(place.coordinates, activity.coordinates);
        totalDistance += distance;
        count++;
      }
    });
    
    if (count > 0) {
      const avgDistance = totalDistance / count;
      const score = 100 - (avgDistance * 10) - (day.activities.length * 5);
      
      if (score > bestScore) {
        bestScore = score;
        bestDay = dayIndex + 1;
      }
    }
  });
  
  return bestScore > 30 ? bestDay : null;
}

function renderPlacesGrid(places) {
  const grid = document.getElementById('placesGrid');
  if (!grid) {
    console.log('Places grid not found');
    return;
  }
  
  if (!places || places.length === 0) {
    grid.innerHTML = `
      <div class="places-empty">
        <p>No places found. Try searching for popular destinations.</p>
        <button class="btn btn-secondary" onclick="filterByCategory('all')">
          Show All Categories
        </button>
      </div>
    `;
    return;
  }
  
  // Filter out invalid places
  const validPlaces = places.filter(place => 
    place && place.name && place.distance !== undefined
  );
  
  if (validPlaces.length === 0) {
    grid.innerHTML = '<div class="places-empty"><p>No valid places to display</p></div>';
    return;
  }
  
  grid.innerHTML = validPlaces.map(place => {
    const safePlaceId = JSON.stringify(place.id);
    
    return `
    <div class="place-card" onclick="selectPlace(${safePlaceId})" data-category="${place.category || 'landmark'}">
      <div class="distance-badge">
        ${place.distance < 1 ? 
          `${(place.distance * 1000).toFixed(0)} m` : 
          `${place.distance.toFixed(1)} km`}
      </div>
      
      <div class="place-image">
        ${place.photoUrl ? `
          <img src="${place.photoUrl}" 
               alt="${place.name}" 
               class="place-photo"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
        ` : ''}
        <div class="place-emoji-fallback" style="${place.photoUrl ? 'display: none;' : ''}">
          <span class="place-emoji">${place.emoji || '📍'}</span>
        </div>
        <div class="place-rating">⭐ ${(place.rating || 4.0).toFixed(1)}</div>
      </div>
      
      <div class="place-content">
        <h4 class="place-name">${place.name}</h4>
        <span class="place-category">${place.category || 'landmark'}</span>
        <p class="place-description">${place.description || 'No description available'}</p>
        
        ${place.isFromAPI ? `
          <div class="api-badge">
            <small>🌐 Live Data</small>
          </div>
        ` : ''}
        
        <div class="place-actions">
          <button class="place-action-btn" onclick="event.stopPropagation(); openAddToDayModal(${safePlaceId})">
            Add to Day
          </button>
          <button class="place-action-btn" onclick="event.stopPropagation(); viewPlaceDetails(${safePlaceId})">
            Details
          </button>
        </div>
      </div>
    </div>
  `}).join('');
}

function renderPlaceFilters() {
  const filterContainer = document.getElementById('placesFilter');
  if (!filterContainer) return;
  
  // Get unique categories from current places
  const categories = ['all', ...new Set(currentPlaces.map(p => p.category).filter(Boolean))];
  
  filterContainer.innerHTML = categories.map(category => `
    <div class="filter-chip ${category === 'all' ? 'active' : ''}" 
         onclick="filterByCategory('${category}')">
      ${category === 'all' ? '🌍 All' : `${getCategoryEmoji(category)} ${category}`}
    </div>
  `).join('');
}


function getCategoryEmoji(category) {
  const emojiMap = {
    'all': '🌍',
    'museum': '🏛️',
    'park': '🌳',
    'landmark': '🗽',
    'restaurant': '🍽️',
    'shopping': '🛍️',
    'beach': '🏖️',
    'viewpoint': '🌄',
    'temple': '🛕',
    'garden': '🏞️',
    'nature': '🌲',    
    'hotel': '🏨',    
    'culture': '🎭',     
    'adventure': '🏔️'   
  };
  
  return emojiMap[category] || '📍';
}
  

function filterByCategory(category) {
  const filterChips = document.querySelectorAll('.filter-chip');
  filterChips.forEach(chip => chip.classList.remove('active'));
  event.target.classList.add('active');
  
  if (category === 'all') {
    const trip = trips.find(t => t.id === currentTripId);
    if (trip && currentTripCoordinates) {
      renderPlacesWithSuggestions(trip, currentTripCoordinates);
      updateDiscoverMapMarkers(currentPlaces);
    } else {
      renderPlacesGrid(currentPlaces);
      updateDiscoverMapMarkers(currentPlaces);
    }
  } else {
    const filtered = currentPlaces.filter(place => place.category === category);
    renderPlacesGrid(filtered);
    updateDiscoverMapMarkers(filtered);
  }
}

function filterPlaces() {
  const searchTerm = document.getElementById('placesSearch').value.toLowerCase();
  
  if (!searchTerm) {
    renderPlacesGrid(currentPlaces);
    return;
  }
  
  const filtered = currentPlaces.filter(place => 
    place.name.toLowerCase().includes(searchTerm) ||
    place.description.toLowerCase().includes(searchTerm) ||
    place.category.toLowerCase().includes(searchTerm)
  );
  
  renderPlacesGrid(filtered);
}

async function searchPlaces() {
  const searchTerm = document.getElementById('placesSearch').value.trim();
  if (!searchTerm) return;
  
  
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip) return;
  
  // Show loading
  const grid = document.getElementById('placesGrid');
  grid.innerHTML = '<div class="places-loading"><div class="loading-spinner"></div><p>Searching...</p></div>';
  
  try {
    // Build proxy URL
    const params = new URLSearchParams({
      destination: trip.destination,
      search: searchTerm
    });
    
    // Add coordinates 
    if (currentTripCoordinates) {
      params.append('lat', currentTripCoordinates.lat);
      params.append('lng', currentTripCoordinates.lng);
    }
    
    const proxyUrl = '/api/search-places';
    const url = `${proxyUrl}?${params.toString()}`;
    console.log('Search Proxy URL:', url);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Search failed: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Search results from proxy:', data);
    
    if (!data.local_results || data.local_results.length === 0) {
      renderPlacesGrid(currentPlaces);
      return;
    }
    
    const searchResults = [];
    
    for (const place of data.local_results.slice(0, 10)) {
      try {
        const attraction = await processSERPPlace(place, trip.destination);
        if (attraction) {
          searchResults.push(attraction);
        }
      } catch (error) {
        console.log('Error processing place:', error);
      }
    }
    
    currentPlaces = searchResults;
    renderPlacesGrid(searchResults);
    renderPlaceFilters();
    
  } catch (error) {
    console.error('Search error:', error);
    renderPlacesGrid(currentPlaces);
  }
}

function filterByCategory(category) {
  const filterChips = document.querySelectorAll('.filter-chip');
  filterChips.forEach(chip => chip.classList.remove('active'));
  event.target.classList.add('active');
  
  if (category === 'all') {
    const trip = trips.find(t => t.id === currentTripId);
    if (trip && currentTripCoordinates) {
      renderPlacesWithSuggestions(trip, currentTripCoordinates);
      updateDiscoverMapMarkers(currentPlaces);
    } else {
      renderPlacesGrid(currentPlaces);
      updateDiscoverMapMarkers(currentPlaces);
    }
  } else {
    const filtered = currentPlaces.filter(place => place.category === category);
    renderPlacesGrid(filtered);
    updateDiscoverMapMarkers(filtered);
  }
}

async function openAddToDayModal(placeId) {
  event.stopPropagation();
  
  const place = currentPlaces.find(p => p.id === placeId);
  if (!place) {
    showToast('Place not found', 'error');
    return;
  }
  
  selectedPlace = place;
  document.getElementById('selectedPlaceName').textContent = place.name;
  
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip) return;
  
  // Show loading state
  const daySelection = document.getElementById('daySelection');
  daySelection.innerHTML = '<div class="loading-day">Calculating best day...</div>';
  
  // Calculate optimal day suggestions
  const dayAnalysis = await analyzeDaysForPlace(trip, place);
  
  // Render day options
  daySelection.innerHTML = '';
  
  dayAnalysis.forEach((analysis, index) => {
  const dayNumber = index + 1;
  
  // Format date properly
  let formattedDate;
  if (trip.itinerary[index]?.date) {
    const dateObj = new Date(trip.itinerary[index].date);
    formattedDate = dateObj.toLocaleDateString('en-US', { 
      weekday: 'short',
      month: 'short', 
      day: 'numeric'
    });
  } else {
    const tripStartDate = new Date(trip.startDate);
    const currentDayDate = new Date(tripStartDate);
    currentDayDate.setDate(tripStartDate.getDate() + index);
    formattedDate = currentDayDate.toLocaleDateString('en-US', { 
      weekday: 'short',
      month: 'short', 
      day: 'numeric'
    });
  }
  
  const dayOption = document.createElement('div');
  dayOption.className = `day-option ${analysis.recommended ? 'recommended' : ''}`;
  dayOption.innerHTML = `
    <div class="day-header">
      <div class="day-info">
        <div class="day-number">${dayNumber}</div>
        <div class="day-date">${formattedDate}</div>
      </div>
      ${analysis.recommended ? '<span class="recommended-badge">★ Best</span>' : ''}
    </div>
    <div class="day-analysis">
      <div class="analysis-item">
        <span class="icon">📍</span>
        <span>${analysis.distanceText}</span>
      </div>
      <div class="analysis-item">
        <span class="icon">⏱️</span>
        <span>${analysis.timeText}</span>
      </div>
      ${analysis.themeMatch ? `
        <div class="analysis-item theme-match">
          <span class="icon">🎯</span>
          <span>Matches trip theme</span>
        </div>
      ` : ''}
    </div>
    <div class="day-stats">
      <span class="stats-item">${analysis.activityCount} activities</span>
    </div>
  `;
  
  dayOption.onclick = () => {
    document.querySelectorAll('.day-option').forEach(opt => {
      opt.classList.remove('selected');
    });
    dayOption.classList.add('selected');
    editingDayIndex = index;
    suggestOptimalTimeForDay(trip, index, place);
  };
  
  daySelection.appendChild(dayOption);
});
  
  // Auto-select recommended day
  const recommendedIndex = dayAnalysis.findIndex(d => d.recommended);
  if (recommendedIndex !== -1 && daySelection.children[recommendedIndex]) {
    daySelection.children[recommendedIndex].click();
  } else if (daySelection.firstChild) {
    daySelection.firstChild.click();
  }
  
  openModal('addToDayModal');
}

async function analyzeDaysForPlace(trip, place) {
  const analysis = [];
  
  for (let i = 0; i < trip.days; i++) {
    const day = trip.itinerary[i];
    const activityCount = day?.activities?.length || 0;
    
    // Calculate proximity to existing activities
    let minDistance = Infinity;
    let totalDistance = 0;
    let distanceCount = 0;
    
    if (day?.activities) {
      day.activities.forEach(activity => {
        if (activity.coordinates) {
          const distance = calculateDistance(place.coordinates, activity.coordinates);
          minDistance = Math.min(minDistance, distance);
          totalDistance += distance;
          distanceCount++;
        }
      });
    }
    
    const avgDistance = distanceCount > 0 ? totalDistance / distanceCount : 999;
    
    // Generate analysis text
    let distanceText = 'New area';
    if (minDistance < 0.5) distanceText = 'Very close (＜500m)';
    else if (minDistance < 2) distanceText = 'Walking distance';
    else if (minDistance < 5) distanceText = 'Short drive';
    else if (minDistance < 999) distanceText = `${minDistance.toFixed(1)} km away`;
    
    let timeText = 'Flexible';
    if (activityCount === 0) timeText = 'Open day';
    else if (activityCount < 3) timeText = 'Has space';
    else if (activityCount < 5) timeText = 'Moderate';
    else timeText = 'Busy day';
    
    // Check theme match
    const themeMatch = trip.themes?.some(theme => 
      place.category.toLowerCase().includes(theme.toLowerCase())
    ) || false;
    
    // Calculate score
    let score = 50;
    score += themeMatch ? 20 : 0;
    score += minDistance < 2 ? 15 : (minDistance < 5 ? 5 : 0);
    score += activityCount < 3 ? 10 : (activityCount < 5 ? 0 : -10);
    score -= i * 2;
    
    // Cap score
    score = Math.max(10, Math.min(100, score));
    
    // Determine if recommended
    const recommended = themeMatch && minDistance < 2 && activityCount < 4;
    
    analysis.push({
      dayNumber: i + 1,
      activityCount,
      minDistance,
      avgDistance,
      distanceText,
      timeText,
      themeMatch,
      score: Math.round(score),
      recommended
    });
  }
  
  return analysis;
}

function suggestOptimalTimeForDay(trip, dayIndex, place) {
  const day = trip.itinerary[dayIndex];
  
  if (!day || !day.activities || day.activities.length === 0) {
    const timeByCategory = {
      'museum': '10:00',
      'park': '09:00',
      'restaurant': '12:00',
      'landmark': '11:00',
      'beach': '14:00',
      'shopping': '15:00'
    };
    
    const suggestedTime = timeByCategory[place.category] || '10:00';
    document.getElementById('suggestedTime').value = suggestedTime;
    return;
  }
  
  // Find closest activity
  let closestActivity = null;
  let closestDistance = Infinity;
  let closestIndex = -1;
  
  day.activities.forEach((activity, index) => {
    if (activity.coordinates) {
      const distance = calculateDistance(place.coordinates, activity.coordinates);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestActivity = activity;
        closestIndex = index;
      }
    }
  });
  
  if (closestActivity && closestDistance < 3) {
    // Place is close to an existing activity
    const [hours, minutes] = closestActivity.time.split(':').map(Number);
    
    // Suggest time based on position in itinerary
    let suggestedHours, suggestedMinutes;
    
    if (closestIndex === day.activities.length - 1) {
      // Last activity of the day, suggest 1 hour after
      suggestedHours = hours + 1;
      suggestedMinutes = minutes;
    } else {
      // Middle activity, suggest 30 minutes before next activity
      const nextActivity = day.activities[closestIndex + 1];
      const [nextHours, nextMinutes] = nextActivity.time.split(':').map(Number);
      
      // Calculate midpoint time
      const totalMinutes = (hours * 60 + minutes + nextHours * 60 + nextMinutes) / 2;
      suggestedHours = Math.floor(totalMinutes / 60);
      suggestedMinutes = Math.floor(totalMinutes % 60);
    }
    
    // Adjust if time is too late
    if (suggestedHours > 20) {
      suggestedHours = 10;
      suggestedMinutes = 0;
    }
    
    const suggestedTime = 
      `${suggestedHours.toString().padStart(2, '0')}:${suggestedMinutes.toString().padStart(2, '0')}`;
    document.getElementById('suggestedTime').value = suggestedTime;
  } else {
    // Not close to any activity, suggest afternoon
    document.getElementById('suggestedTime').value = '14:00';
  }
}

function suggestOptimalTime() {
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip || editingDayIndex === null || !trip.itinerary[editingDayIndex]) {
    document.getElementById('suggestedTime').value = '10:00';
    return;
  }
  
  const dayActivities = trip.itinerary[editingDayIndex].activities;
  
  if (dayActivities.length === 0) {
    document.getElementById('suggestedTime').value = '10:00';
  } else {
    const lastActivity = dayActivities[dayActivities.length - 1];
    const [hours, minutes] = lastActivity.time.split(':').map(Number);
    
    let newHours = hours + 2;
    if (newHours > 18) newHours = 10;
    
    const suggestedTime = `${newHours.toString().padStart(2, '0')}:00`;
    document.getElementById('suggestedTime').value = suggestedTime;
  }
}

async function addSelectedPlaceToItinerary() {
  if (!selectedPlace || editingDayIndex === null) {
    showToast('Please select a day', 'error');
    return;
  }
  
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip) return;
  
  if (!trip.itinerary) trip.itinerary = [];
  if (!trip.itinerary[editingDayIndex]) {
    trip.itinerary[editingDayIndex] = {
      day: editingDayIndex + 1,
      dayNumber: editingDayIndex + 1,
      date: new Date(new Date(trip.startDate).setDate(new Date(trip.startDate).getDate() + editingDayIndex)).toISOString(),
      activities: []
    };
  }
  
  const time = document.getElementById('suggestedTime').value;
  
  const newActivity = {
    id: Date.now(),
    time: time,
    name: selectedPlace.name,
    notes: selectedPlace.description,
    duration: '1-2 hours',
    category: selectedPlace.category,
    isFromDiscover: true,
    placeId: selectedPlace.id,
    coordinates: selectedPlace.coordinates 
  };
  
  trip.itinerary[editingDayIndex].activities.push(newActivity);
  trip.itinerary[editingDayIndex].activities.sort((a, b) => a.time.localeCompare(b.time));
  
  // SAVE TO DATABASE
  try {
    await itineraryManager.updateItinerary(trip.id, {
      days: trip.itinerary.map((day, idx) => ({
        dayNumber: day.dayNumber || (idx + 1),
        date: day.date || new Date(new Date(trip.startDate).setDate(new Date(trip.startDate).getDate() + idx)).toISOString(),
        activities: day.activities.map(act => ({
          id: act.id,
          time: act.time,
          title: act.name, 
          description: act.notes,
          duration: act.duration,
          category: act.category,
          isFromDiscover: act.isFromDiscover,
          placeId: act.placeId,
          coordinates: act.coordinates
        }))
      }))
    });
    
    console.log('Activity from Discover Places saved to database');
  } catch (error) {
    console.error('Error saving to database:', error);
  }
  
  closeModal('addToDayModal');
  closeModal('discoverPlacesModal');
  
  
  if (document.getElementById('tripDetailModal').classList.contains('active')) {
    renderItinerary(trip);
  }
}


function showDetailedToast(content, className) {
  const toast = document.createElement('div');
  toast.className = `detailed-toast ${className}`;
  toast.innerHTML = content;
  
  // Close button
  const closeBtn = document.createElement('button');
  closeBtn.className = 'close-details';
  closeBtn.innerHTML = '×';
  closeBtn.onclick = () => toast.remove();
  toast.appendChild(closeBtn);
  
  document.body.appendChild(toast);
  
  // Auto-close on outside click
  setTimeout(() => {
    toast.addEventListener('click', (e) => {
      if (e.target === toast) {
        toast.remove();
      }
    });
  }, 100);
}

function closeDetailsModal() {
  const toast = document.querySelector('.detailed-toast');
  if (toast) toast.remove();
}

// DISCOVER PLACES MAP FUNCTIONS

function initializeDiscoverMap(trip) {
  const mapContainer = document.getElementById('placesMap');
  if (!mapContainer) return;
  
  // Clear existing map
  if (discoverMap) {
    discoverMap.remove();
    discoverMarkers = [];
  }
  
  // Show map container
  mapContainer.innerHTML = '<div id="discoverMapView" style="width: 100%; height: 400px; border-radius: 8px;"></div>';
  
  // Wait for container to be ready
  setTimeout(() => {
    const mapDiv = document.getElementById('discoverMapView');
    if (!mapDiv) return;
    
    getCityCoordinates(trip.destination).then(coords => {
      // Create map
      discoverMap = L.map('discoverMapView').setView([coords.lat, coords.lng], 13);
      
      // Add tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(discoverMap);
      
      // Add city center marker
      L.marker([coords.lat, coords.lng], {
        icon: L.divIcon({
          className: 'city-center-marker',
          html: '<div style="background: #4ECDC4; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 20px; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);">📍</div>',
          iconSize: [40, 40],
          iconAnchor: [20, 20]
        })
      }).addTo(discoverMap).bindPopup(`<b>${trip.destination}</b><br>City Center`);
      
      // Add attraction markers
      renderDiscoverMapMarkers();
    });
  }, 100);
}

function renderDiscoverMapMarkers() {
  if (!discoverMap || !currentPlaces || currentPlaces.length === 0) return;
  
  // Clear existing markers
  discoverMarkers.forEach(marker => marker.remove());
  discoverMarkers = [];
  
  // Category colors
  const categoryColors = {
    'museum': '#FF6B6B',
    'park': '#06D6A0',
    'landmark': '#FFD166',
    'restaurant': '#EF476F',
    'shopping': '#118AB2',
    'beach': '#4ECDC4',
    'viewpoint': '#9B59B6',
    'temple': '#F39C12'
  };
  
  currentPlaces.forEach((place, index) => {
    if (!place.coordinates) return;
    
    const color = categoryColors[place.category] || '#777777';
    
    // Create marker
    const marker = L.marker([place.coordinates.lat, place.coordinates.lng], {
      icon: L.divIcon({
        className: 'place-marker',
        html: `
          <div style="
            background: ${color}; 
            width: 32px; 
            height: 32px; 
            border-radius: 50%; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            color: white; 
            font-size: 16px; 
            border: 2px solid white; 
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
            cursor: pointer;
          ">
            ${place.emoji}
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      })
    }).addTo(discoverMap);
    
    // Create popup content
    const popupContent = `
      <div style="padding: 10px; min-width: 200px;">
        <h4 style="margin: 0 0 8px 0; color: ${color};">
          ${place.emoji} ${place.name}
        </h4>
        <p style="margin: 0 0 8px 0; font-size: 12px; color: #666;">
          <strong>${place.category}</strong> • ${place.distance < 1 ? 
            (place.distance * 1000).toFixed(0) + ' m away' : 
            place.distance.toFixed(1) + ' km away'}
        </p>
        <p style="margin: 0 0 8px 0; font-size: 12px;">
          ${place.description}
        </p>
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
          <span style="color: #FFD700;">⭐ ${place.rating}</span>
          ${place.isFromAPI ? '<span style="font-size: 10px; color: #06D6A0;">🌐 Live Data</span>' : ''}
        </div>
        <button 
          onclick="openAddToDayModalFromMap('${String(place.id).replace(/"/g, '&quot;')}')" 
          style="
            width: 100%; 
            padding: 8px; 
            background: ${color}; 
            color: white; 
            border: none; 
            border-radius: 6px; 
            cursor: pointer;
            font-weight: 500;
          ">
          Add to Day
        </button>
      </div>
    `;
    
    marker.bindPopup(popupContent, {
      maxWidth: 250,
      className: 'custom-popup'
    });
    
    // Highlight card on marker hover
    marker.on('mouseover', function() {
      const placeCard = document.querySelector(`.place-card[onclick*="${place.id}"]`);
      if (placeCard) {
        placeCard.style.boxShadow = '0 8px 24px rgba(0,0,0,0.2)';
        placeCard.style.transform = 'translateY(-4px)';
      }
    });
    
    marker.on('mouseout', function() {
      const placeCard = document.querySelector(`.place-card[onclick*="${place.id}"]`);
      if (placeCard) {
        placeCard.style.boxShadow = '';
        placeCard.style.transform = '';
      }
    });
    
    discoverMarkers.push(marker);
  });
  
  // Fit map to show all markers
  if (discoverMarkers.length > 0) {
    const markerGroup = L.featureGroup(discoverMarkers);
    discoverMap.fitBounds(markerGroup.getBounds().pad(0.1));
  }
}

// Open add to day modal from map popup
function openAddToDayModalFromMap(placeId) {
  openAddToDayModal(placeId);
}

// Update markers when filtering
function updateDiscoverMapMarkers(filteredPlaces) {
  if (!discoverMap) return;
  
  // Clear existing markers
  discoverMarkers.forEach(marker => marker.remove());
  discoverMarkers = [];
  
  // Store original places
  const originalPlaces = currentPlaces;
  currentPlaces = filteredPlaces;
  
  // Render new markers
  renderDiscoverMapMarkers();
  
  // Restore original places
  currentPlaces = originalPlaces;
}

function resetMapView() {
  if (!map) return;
  
  const trip = trips.find(t => t.id === currentTripId);
  if (trip) {
    getCityCoordinates(trip.destination).then(coords => {
      map.setView([coords.lat, coords.lng], 12);
      showAllMarkers();
    });
  }
}

// Add activity coordinates when adding from Discover Places
function addCoordinatesToActivity(activity, place) {
  if (place && place.coordinates) {
    activity.coordinates = place.coordinates;
  }
  return activity;
}

// PASSPORT COVER FUNCTIONS

function openPassport() {
  console.log('Opening passport...');
  const cover = document.getElementById('passportCover');
  const book = document.getElementById('passportBook');
  const empty = document.getElementById('passportEmpty');
  const pages = document.getElementById('passportPages');
  
  cover.classList.add('opening');
  
  setTimeout(() => {
    cover.classList.remove('active');
    book.classList.add('active');
    
    if (trips.length === 0) {
      empty.classList.add('active');
      pages.classList.remove('active');
    } else {
      empty.classList.remove('active');
      pages.classList.add('active');
      renderCurrentPage();
      updateBookmarks();
    }
  }, 800);
}

function closePassport() {
  console.log('Closing passport...');
  const cover = document.getElementById('passportCover');
  const book = document.getElementById('passportBook');
  const empty = document.getElementById('passportEmpty');
  const pages = document.getElementById('passportPages');
  
  book.classList.remove('active');
  empty.classList.remove('active');
  pages.classList.remove('active');
  
  setTimeout(() => {
    cover.classList.remove('opening');
    cover.classList.add('active');
  }, 300);
}

// PAGE RENDERING

function renderCurrentPage() {
  console.log('Rendering page:', currentPage);
  console.log('Total trips:', trips.length);
  console.log('Current trip:', trips[currentPage]);
  
  const leftPage = document.getElementById('pageLeft').querySelector('.page-content');
  const rightPage = document.getElementById('pageRight').querySelector('.page-content');
  const currentPageNum = document.getElementById('currentPageNum');
  const totalPagesSpan = document.getElementById('totalPages');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  
  if (!leftPage || !rightPage) {
    console.error('Page elements not found');
    return;
  }
  
  const total = trips.length;
  totalPagesSpan.textContent = total;
  currentPageNum.textContent = currentPage + 1;
  
  const trip = trips[currentPage];
  
  if (trip && trip.id) {
    console.log('Rendering trip with ID:', trip.id);
    leftPage.innerHTML = renderStamp(trip);
    rightPage.innerHTML = renderBoardingPass(trip);
  } else {
    console.error('Invalid trip data at index:', currentPage, trip);
    leftPage.innerHTML = '<p>Error loading trip data</p>';
    rightPage.innerHTML = '<p>Error loading trip data</p>';
  }
  
  prevBtn.disabled = currentPage === 0;
  nextBtn.disabled = currentPage >= trips.length - 1;
  
  const pageNumbers = document.querySelectorAll('.page-number');
  pageNumbers[0].textContent = (currentPage * 2) + 1;
  pageNumbers[1].textContent = (currentPage * 2) + 2;
}

function renderStamp(trip) {
  // Validate trip data
  if (!trip || !trip.id) {
    console.error('Invalid trip data:', trip);
    return '<div class="error-message">Error loading trip data</div>';
  }
  
  const date = new Date(trip.startDate);
  const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  const day = date.getDate();
  const year = date.getFullYear();
  
  const tripIdStr = String(trip.id);
  
  return `
    <div class="passport-stamp" data-trip-id="${tripIdStr}">
      <div class="stamp-container stamp-${trip.color}">
        <span class="stamp-emoji">${trip.emoji}</span>
        <div class="stamp-destination">${trip.destination}</div>
        <div class="stamp-country">${trip.country}</div>
        <div class="stamp-type">ENTRY STAMP</div>
        <div class="stamp-date">${day} ${month}</div>
        <div class="stamp-year">${year}</div>
        <div class="stamp-circular">
          <div>APPROVED</div>
        </div>
      </div>
    </div>
  `;
}

function renderBoardingPass(trip) {
  // Validate trip data
  if (!trip || !trip.id) {
    console.error('Invalid trip data:', trip);
    return '<div class="error-message">Error loading trip data</div>';
  }
  
  const startDate = new Date(trip.startDate);
  const endDate = new Date(trip.endDate);
  const year = startDate.getFullYear();
  
  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };
  
  // Convert trip ID to string and escape it properly
  const tripIdStr = String(trip.id);
  
  return `
    <div class="boarding-pass" data-trip-id="${tripIdStr}">
      <div class="pass-container">
        <div class="pass-header">
          <div class="pass-title">BOARDING PASS</div>
          <div class="pass-destination-large">
            ${trip.destination}
            <span class="pass-destination-emoji">${trip.emoji}</span>
          </div>
          <div class="pass-perforation"></div>
        </div>
        
        <div class="pass-body">
          <div class="pass-route">
            <div class="pass-route-point">
              <div class="pass-label">FROM</div>
              <div class="pass-value">Home</div>
            </div>
            <div class="pass-route-arrow">✈️</div>
            <div class="pass-route-point">
              <div class="pass-label">TO</div>
              <div class="pass-value">${trip.destination}</div>
            </div>
          </div>
          
          <div class="pass-dates-grid">
            <div class="pass-section">
              <div class="pass-label">DEPARTURE</div>
              <div class="pass-value">${formatDate(startDate)}</div>
            </div>
            <div class="pass-section">
              <div class="pass-label">RETURN</div>
              <div class="pass-value">${formatDate(endDate)}</div>
            </div>
          </div>
          
          <div class="pass-section">
            <div class="pass-label">DURATION</div>
            <div class="pass-value">${trip.days} Days</div>
          </div>
          
          <div class="pass-footer">
            <button class="pass-btn" data-action="view-details">
              View Details
            </button>
            <button class="pass-btn secondary" data-action="discover-places">
              Discover Places
            </button>
          </div>
          
          <div class="pass-barcode">
            <div class="barcode-lines">
              ${Array(15).fill(0).map(() => '<div class="barcode-line"></div>').join('')}
            </div>
            <div class="barcode-number">TM-${tripIdStr.substring(0, 8)}-${year}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// PAGE NAVIGATION

function nextPage() {
  console.log('Next page clicked');
  if (currentPage < trips.length - 1) {
    currentPage++;
    renderCurrentPage();
  }
}

function prevPage() {
  console.log('Previous page clicked');
  if (currentPage > 0) {
    currentPage--;
    renderCurrentPage();
  }
}

// BOOKMARKS

function updateBookmarks() {
  const bookmarksContainer = document.getElementById('bookmarks');
  if (!bookmarksContainer) return;
  
  bookmarksContainer.innerHTML = '';
  
  trips.slice(0, 3).forEach((trip, index) => {
    const bookmark = document.createElement('div');
    bookmark.className = 'bookmark';
    bookmark.onclick = () => {
      currentPage = index;
      renderCurrentPage();
    };
    
    bookmark.innerHTML = `<div class="bookmark-label">${trip.destination.charAt(0)}</div>`;
    bookmarksContainer.appendChild(bookmark);
  });
}

// MODAL FUNCTIONS

function openCreateTripModal() {
  openModal('createTripModal');
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = 'auto';
    
    if (modalId === 'createTripModal') {
      resetCreateForm();
    }
    if (modalId === 'editActivityModal') {
      resetActivityForm();
    }
  }
}

// CREATE TRIP WIZARD

function nextStep(step) {
  if (!validateStep(currentStep)) {
    return;
  }

  document.querySelector(`.modal-step[data-step="${currentStep}"]`).classList.remove('active');
  document.querySelector(`.step[data-step="${currentStep}"]`).classList.remove('active');
  document.querySelector(`.step[data-step="${currentStep}"]`).classList.add('completed');

  currentStep = step;
  document.querySelector(`.modal-step[data-step="${step}"]`).classList.add('active');
  document.querySelector(`.step[data-step="${step}"]`).classList.add('active');
}

function prevStep(step) {
  document.querySelector(`.modal-step[data-step="${currentStep}"]`).classList.remove('active');
  document.querySelector(`.step[data-step="${currentStep}"]`).classList.remove('active');

  currentStep = step;
  document.querySelector(`.modal-step[data-step="${step}"]`).classList.add('active');
  document.querySelector(`.step[data-step="${step}"]`).classList.add('active');
  document.querySelector(`.step[data-step="${step}"]`).classList.remove('completed');
}

function validateStep(step) {
  if (step === 1) {
    const destination = document.getElementById('destination').value.trim();
    if (!destination) {
      showToast('Please enter a destination', 'error');
      return false;
    }
    newTripData.destination = destination;
    
    const parts = destination.split(',');
    newTripData.country = parts.length > 1 ? parts[1].trim() : parts[0];
  }

  if (step === 2) {
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;

    if (!startDate || !endDate) {
      showToast('Please select both start and end dates', 'error');
      return false;
    }

    if (new Date(startDate) >= new Date(endDate)) {
      showToast('End date must be after start date', 'error');
      return false;
    }

    newTripData.startDate = startDate;
    newTripData.endDate = endDate;
    newTripData.days = calculateDays(startDate, endDate);
  }

  return true;
}

async function createTrip() {
  const selectedThemes = Array.from(document.querySelectorAll('input[name="theme"]:checked'))
    .map(input => input.value);

  if (selectedThemes.length === 0) {
    showToast('Please select at least one theme', 'error');
    return;
  }

  newTripData.themes = selectedThemes;

  const loader = document.getElementById('createLoader');
  const btn = event.target;
  btn.disabled = true;
  loader.classList.add('active');

  try {
    // Calculate days properly
    const startDate = new Date(newTripData.startDate);
    const endDate = new Date(newTripData.endDate);
    const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
    
    // Generate itinerary structure for all days
    const itinerary = [];
    for (let i = 0; i < days; i++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(startDate.getDate() + i);
      
      itinerary.push({
        dayNumber: i + 1,
        day: i + 1, // Add both for compatibility
        date: currentDate.toISOString(),
        activities: []
      });
    }

    // Create itinerary in database via API
    const dbItinerary = await itineraryManager.createItinerary({
      destination: newTripData.destination.split(',')[0].trim(),
      startDate: newTripData.startDate,
      endDate: newTripData.endDate,
      tripName: `Trip to ${newTripData.destination.split(',')[0].trim()}`,
      days: itinerary,
      travelers: 1,
      status: 'planning'
    });

    // Convert to local format
    const newTrip = {
      id: dbItinerary._id,
      destination: dbItinerary.destination,
      country: newTripData.country,
      emoji: getDestinationEmoji(dbItinerary.destination),
      startDate: dbItinerary.startDate,
      endDate: dbItinerary.endDate,
      days: days,
      themes: selectedThemes,
      color: selectedThemes[0],
      itinerary: itinerary 
    };

    trips.push(newTrip);
    
    const empty = document.getElementById('passportEmpty');
    const pages = document.getElementById('passportPages');
    
    if (trips.length === 1 && empty) {
      empty.classList.remove('active');
      pages.classList.add('active');
    }
    
    currentPage = trips.length - 1;
    renderCurrentPage();
    updateBookmarks();
    
    closeModal('createTripModal');
    showToast('New trip saved to your account!', 'success');

  } catch (error) {
    console.error('Error creating trip:', error);
  } finally {
    btn.disabled = false;
    loader.classList.remove('active');
  }
}

function resetCreateForm() {
  currentStep = 1;
  newTripData = {};
  
  document.querySelectorAll('.modal-step').forEach(step => step.classList.remove('active'));
  document.querySelectorAll('.step').forEach(step => {
    step.classList.remove('active', 'completed');
  });
  document.querySelector('.modal-step[data-step="1"]').classList.add('active');
  document.querySelector('.step[data-step="1"]').classList.add('active');

  document.getElementById('destination').value = '';
  document.getElementById('startDate').value = '';
  document.getElementById('endDate').value = '';
  document.querySelectorAll('input[name="theme"]').forEach(input => input.checked = false);
  
  const tripDuration = document.getElementById('tripDuration');
  if (tripDuration) tripDuration.classList.remove('active');
}

// TRIP DETAIL VIEW - FIXED VERSION

function viewTripDetail(tripId) {
  console.log('Viewing trip detail:', tripId);
  currentTripId = tripId;
  
  // Handle both string and number IDs
  const trip = trips.find(t => String(t.id) === String(tripId));
  
  if (!trip) {
    console.error('Trip not found:', tripId);
    return;
  }

  document.getElementById('detailTitle').textContent = `${trip.emoji} ${trip.destination}`;
  document.getElementById('detailDates').textContent = 
    `${formatDate(trip.startDate)} - ${formatDate(trip.endDate)} • ${trip.days} days`;

  const tagsHtml = trip.themes.map(theme => {
    const icons = {
      adventure: '🏔️',
      relaxation: '🏖️',
      culture: '🏛️',
      food: '🍽️',
      shopping: '🛍️',
      nature: '🌲'
    };
    return `<span class="tag">${icons[theme]} ${theme.charAt(0).toUpperCase() + theme.slice(1)}</span>`;
  }).join('');
  document.getElementById('detailTags').innerHTML = tagsHtml;

  fetchWeatherData(trip.destination, trip.startDate);
  renderItinerary(trip);
  openModal('tripDetailModal');
}

// WEATHER API INTEGRATION

async function fetchWeatherData(destination, startDate) {
  const API_KEY = '12ce5cea83a3cf8b7e4a739d0aed623d'; 
  const weatherWidget = document.getElementById('weatherWidget');
  
  try {
    // Show loading state
    weatherWidget.innerHTML = `
      <div class="weather-loading">
        <div class="loading-spinner"></div>
        <p>Loading weather data...</p>
      </div>
    `;
    
    // Get coordinates for the destination
    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(destination)}&limit=1&appid=${API_KEY}`;
    const geoResponse = await fetch(geoUrl);
    
    if (!geoResponse.ok) {
      throw new Error('Location not found');
    }
    
    const geoData = await geoResponse.json();
    
    if (!geoData || geoData.length === 0) {
      throw new Error('Location not found');
    }
    
    const { lat, lon, name, country } = geoData[0];
    
    //Get weather data
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
    const weatherResponse = await fetch(weatherUrl);
    
    if (!weatherResponse.ok) {
      throw new Error('Weather data unavailable');
    }
    
    const weatherData = await weatherResponse.json();
    
    // Render weather widget
    renderWeatherWidget(weatherData, name, country);
    
  } catch (error) {
    console.error('Weather API error:', error);
    weatherWidget.innerHTML = `
      <div class="weather-error">
        <p><strong>Weather data unavailable</strong></p>
        <p>Unable to fetch weather information for ${destination}</p>
      </div>
    `;
  }
}

function renderWeatherWidget(data, cityName, country) {
  const weatherWidget = document.getElementById('weatherWidget');
  
  const temp = Math.round(data.main.temp);
  const feelsLike = Math.round(data.main.feels_like);
  const description = data.weather[0].description;
  const humidity = data.main.humidity;
  const windSpeed = Math.round(data.wind.speed * 3.6); // Convert m/s to km/h
  const iconCode = data.weather[0].icon;
  const iconUrl = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  
  weatherWidget.innerHTML = `
    <div class="weather-main">
      <div class="weather-icon-box">
        <img src="${iconUrl}" alt="${description}">
      </div>
      <div class="weather-primary">
        <div class="weather-temp">${temp}°C</div>
        <div class="weather-desc">${description}</div>
        <div class="weather-location">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
          </svg>
          ${cityName}, ${country}
        </div>
      </div>
    </div>
    <div class="weather-details">
      <div class="weather-detail-item">
        <div class="weather-detail-label">Feels Like</div>
        <div class="weather-detail-value">${feelsLike}°C</div>
      </div>
      <div class="weather-detail-item">
        <div class="weather-detail-label">Humidity</div>
        <div class="weather-detail-value">${humidity}%</div>
      </div>
      <div class="weather-detail-item">
        <div class="weather-detail-label">Wind</div>
        <div class="weather-detail-value">${windSpeed} km/h</div>
      </div>
    </div>
  `;
}

function renderItinerary(trip) {
  const container = document.getElementById('itineraryContainer');
  
  if (!trip.itinerary || trip.itinerary.length === 0) {
    container.innerHTML = '<p class="activities-empty">No itinerary planned yet. Start adding activities!</p>';
    return;
  }

  container.innerHTML = trip.itinerary.map((day, dayIndex) => {
    // Extract day number and date properly
    const dayNumber = day.dayNumber || day.day || (dayIndex + 1);
    
    // Format the date properly
    let formattedDate;
    if (day.date) {
      // If date exists, format it
      const dateObj = new Date(day.date);
      formattedDate = dateObj.toLocaleDateString('en-US', { 
        weekday: 'short',
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      });
    } else {
      // Calculate date from trip start date
      const tripStartDate = new Date(trip.startDate);
      const currentDayDate = new Date(tripStartDate);
      currentDayDate.setDate(tripStartDate.getDate() + dayIndex);
      formattedDate = currentDayDate.toLocaleDateString('en-US', { 
        weekday: 'short',
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      });
    }
    
    return `
      <div class="itinerary-day">
        <div class="day-header">
          <div class="day-number">${dayNumber}</div>
          <div class="day-info">
            <h3>Day ${dayNumber}</h3>
            <p>${formattedDate}</p>
          </div>
        </div>
        <div class="activities-list">
          ${day.activities && day.activities.length > 0 ? 
            day.activities.map((activity, actIndex) => 
              createEnhancedActivityItem(activity, dayIndex, actIndex)
            ).join('') : 
            '<p class="activities-empty">No activities yet for this day</p>'
          }
          <button class="add-activity-btn" onclick="handleAddActivity(${dayIndex})">
            ➕ Add Activity
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// ENHANCED ACTIVITY MANAGEMENT

function createEnhancedActivityItem(activity, dayIndex, activityIndex) {
  return `
    <div class="activity-item-enhanced" data-activity-id="${activity.id}">
      <!-- Time Badge -->
      <div class="time-badge">
        <div class="time-hour">${formatTime(activity.time)}</div>
        <div class="time-period">${getTimePeriod(activity.time)}</div>
      </div>
      
      <!-- Activity Content -->
      <div class="activity-content">
        <div class="activity-header-row">
          <h4 class="activity-title">
            ${activity.name}
            ${activity.isFromDiscover ? '<span title="From Discover Places" style="margin-left: 8px; font-size: 0.8em;">🗺️</span>' : ''}
           </h4>
          <div class="activity-dropdown">
            <button class="dropdown-trigger">⋮</button>
            <div class="dropdown-menu">
              <button onclick="handleEditActivity(${dayIndex}, ${activityIndex})">
                Edit Activity
              </button>
              <button onclick="handleDuplicateActivity(${dayIndex}, ${activityIndex})">
                Duplicate
              </button>
              <button onclick="handleDeleteActivity(${dayIndex}, ${activityIndex})" class="danger">
                Delete
              </button>
            </div>
          </div>
        </div>
        
        ${activity.notes ? `
          <p class="activity-description">
            ${activity.notes}
          </p>
        ` : ''}
        
        ${activity.duration ? `
          <div class="activity-meta">
            <span class="activity-duration">⏱️ ${activity.duration}</span>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// Helper functions for enhanced activity items
function formatTime(timeString) {
  return timeString.substring(0, 5);
}

function getTimePeriod(timeString) {
  const hour = parseInt(timeString.substring(0, 2));
  return hour < 12 ? 'AM' : 'PM';
}

// ADD ACTIVITY 
function handleAddActivity(dayIndex) {
  console.log('Adding activity to day:', dayIndex);
  editingDayIndex = dayIndex;
  editingActivityIndex = null;
  
  // Reset form
  document.getElementById('activityModalTitle').textContent = 'Add Activity';
  document.getElementById('activitySaveText').textContent = 'Add Activity';
  document.getElementById('activityTime').value = '';
  document.getElementById('activityName').value = '';
  document.getElementById('activityNotes').value = '';
  document.getElementById('activityDuration').value = '1-2 hours'; 
  
  openModal('editActivityModal');
}

// EDIT ACTIVITY
function handleEditActivity(dayIndex, activityIndex) {
  console.log('Editing activity:', dayIndex, activityIndex);
  editingDayIndex = dayIndex;
  editingActivityIndex = activityIndex;
  
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip || !trip.itinerary[dayIndex] || !trip.itinerary[dayIndex].activities[activityIndex]) {
    return;
  }
  
  const activity = trip.itinerary[dayIndex].activities[activityIndex];
  
  // Populate form with existing data
  document.getElementById('activityModalTitle').textContent = 'Edit Activity';
  document.getElementById('activitySaveText').textContent = 'Save Changes';
  document.getElementById('activityTime').value = activity.time;
  document.getElementById('activityName').value = activity.name;
  document.getElementById('activityNotes').value = activity.notes || '';
  document.getElementById('activityDuration').value = activity.duration || '1-2 hours';
  
  openModal('editActivityModal');
}

// DUPLICATE ACTIVITY 
async function handleDuplicateActivity(dayIndex, activityIndex) {
  console.log('Duplicating activity:', dayIndex, activityIndex);
  
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip || !trip.itinerary[dayIndex] || !trip.itinerary[dayIndex].activities[activityIndex]) {
    return;
  }
  
  const originalActivity = trip.itinerary[dayIndex].activities[activityIndex];
  
  // Create a duplicate with new ID
  const duplicatedActivity = {
    ...originalActivity,
    id: Date.now(),
    name: `${originalActivity.name} (Copy)`
  };
  
  // Add to the same day
  trip.itinerary[dayIndex].activities.push(duplicatedActivity);
  
  // Sort activities by time
  trip.itinerary[dayIndex].activities.sort((a, b) => a.time.localeCompare(b.time));
  
  // ⭐ SAVE TO DATABASE
  try {
    await itineraryManager.updateItinerary(trip.id, {
      days: trip.itinerary.map((day, idx) => ({
        dayNumber: day.dayNumber || (idx + 1),
        date: day.date || new Date(new Date(trip.startDate).setDate(new Date(trip.startDate).getDate() + idx)).toISOString(),
        activities: day.activities.map(act => ({
          id: act.id,
          time: act.time,
          title: act.name,
          description: act.notes,
          duration: act.duration,
          category: act.category,
          isFromDiscover: act.isFromDiscover,
          placeId: act.placeId,
          coordinates: act.coordinates
        }))
      }))
    });
    console.log('Duplicated activity saved to database');
  } catch (error) {
    console.error('Error saving duplicated activity to database:', error);
  }
  
  // Re-render itinerary
  renderItinerary(trip);
  
  showToast('Activity duplicated successfully!', 'success');
}


// SAVE ACTIVITY (Add or Update) 
async function saveActivity(event) {
  if (event) {
    event.preventDefault();
  }
  
  const time = document.getElementById('activityTime').value;
  const name = document.getElementById('activityName').value.trim();
  const notes = document.getElementById('activityNotes').value.trim();
  const duration = document.getElementById('activityDuration').value || '1-2 hours';
  
  if (!time || !name) {
    showToast('Please fill in all required fields', 'error');
    return;
  }
  
  const trip = trips.find(t => String(t.id) === String(currentTripId));
  if (!trip) {
    return;
  }
  
  // Ensure itinerary exists
  if (!trip.itinerary) {
    trip.itinerary = [];
  }
  
  // Ensure the day exists in itinerary with proper structure
  if (!trip.itinerary[editingDayIndex]) {
    const currentDate = new Date(trip.startDate);
    currentDate.setDate(currentDate.getDate() + editingDayIndex);
    
    trip.itinerary[editingDayIndex] = {
      dayNumber: editingDayIndex + 1,
      day: editingDayIndex + 1,
      date: currentDate.toISOString(),
      activities: []
    };
  }
  
  // Ensure activities array exists
  if (!trip.itinerary[editingDayIndex].activities) {
    trip.itinerary[editingDayIndex].activities = [];
  }
  
  // Preserve existing activity data if editing
const existingActivity = editingActivityIndex !== null ? 
  trip.itinerary[editingDayIndex].activities[editingActivityIndex] : {};

const activityData = {
  id: editingActivityIndex === null ? Date.now() : existingActivity.id,
  time: time,
  name: name,
  notes: notes,
  duration: duration,
  category: existingActivity.category,  
  isFromDiscover: existingActivity.isFromDiscover,  
  placeId: existingActivity.placeId, 
  coordinates: existingActivity.coordinates 
};
  
  if (editingActivityIndex === null) {
    // ADD NEW ACTIVITY
    trip.itinerary[editingDayIndex].activities.push(activityData);
    showToast('Activity added successfully!', 'success');
  } else {
    // UPDATE EXISTING ACTIVITY
    trip.itinerary[editingDayIndex].activities[editingActivityIndex] = activityData;
    showToast('Activity updated successfully!', 'success');
  }
  
  // Sort activities by time
  trip.itinerary[editingDayIndex].activities.sort((a, b) => {
    return a.time.localeCompare(b.time);
  });
  
  // Save to database
  try {
    await itineraryManager.updateItinerary(trip.id, {
    days: trip.itinerary.map((day, idx) => ({
    dayNumber: day.dayNumber || (idx + 1),
    date: day.date || new Date(new Date(trip.startDate).setDate(new Date(trip.startDate).getDate() + idx)),
    activities: day.activities.map(act => ({
      id: act.id,
      time: act.time,
      title: act.name,
      description: act.notes,
      duration: act.duration,
      category: act.category,  
      isFromDiscover: act.isFromDiscover,  
      placeId: act.placeId,  
      coordinates: act.coordinates 
    }))
  }))
});
    console.log('Activity saved to database');
  } catch (error) {
    console.error('Error saving to database:', error);
  }
  
  // Re-render itinerary
  renderItinerary(trip);
  
  // Close modal and reset
  closeModal('editActivityModal');
  resetActivityForm();
}

// DELETE ACTIVITY 
async function handleDeleteActivity(dayIndex, activityIndex) {
  console.log('Deleting activity:', dayIndex, activityIndex);
  
  if (!confirm('Are you sure you want to delete this activity?')) {
    return;
  }
  
  const trip = trips.find(t => t.id === currentTripId);
  if (!trip || !trip.itinerary[dayIndex]) {
    return;
  }
  
  // Get the activity element for animation
  const activityElement = document.querySelector(`.activity-item-enhanced[data-activity-id="${trip.itinerary[dayIndex].activities[activityIndex].id}"]`);
  
  // Function to complete deletion
  const completeDeletion = async () => {
    // Remove from data
    trip.itinerary[dayIndex].activities.splice(activityIndex, 1);
    
    // ⭐ SAVE TO DATABASE
    try {
      await itineraryManager.updateItinerary(trip.id, {
        days: trip.itinerary.map((day, idx) => ({
          dayNumber: day.dayNumber || (idx + 1),
          date: day.date || new Date(new Date(trip.startDate).setDate(new Date(trip.startDate).getDate() + idx)).toISOString(),
          activities: day.activities.map(act => ({
            id: act.id,
            time: act.time,
            title: act.name,
            description: act.notes,
            duration: act.duration,
            category: act.category,
            isFromDiscover: act.isFromDiscover,
            placeId: act.placeId,
            coordinates: act.coordinates
          }))
        }))
      });
      console.log('Activity deletion saved to database');
    } catch (error) {
      console.error('Error saving deletion to database:', error);
    }
    
    // Re-render itinerary
    renderItinerary(trip);
    showToast('Activity deleted', 'success');
  };
  
  if (activityElement) {
    // Add deleting animation
    activityElement.style.opacity = '0';
    activityElement.style.transform = 'translateX(-100px)';
    activityElement.style.transition = 'all 0.3s ease';
    
    // Wait for animation to complete
    setTimeout(completeDeletion, 300);
  } else {
    // If element not found, just delete immediately
    await completeDeletion();
  }
}

// Helper function to sync trip to database
async function syncTripToDatabase(trip) {
  try {
    await itineraryManager.updateItinerary(trip.id, {
      days: trip.itinerary.map((day, idx) => ({
        dayNumber: day.dayNumber || (idx + 1),
        date: day.date || new Date(new Date(trip.startDate).setDate(new Date(trip.startDate).getDate() + idx)).toISOString(),
        activities: day.activities.map(act => ({
          id: act.id,
          time: act.time,
          title: act.name,
          description: act.notes,
          duration: act.duration,
          category: act.category,
          isFromDiscover: act.isFromDiscover,
          placeId: act.placeId,
          coordinates: act.coordinates
        }))
      }))
    });
    console.log('Trip synced to database successfully');
    return true;
  } catch (error) {
    console.error('Error syncing trip to database:', error);
    return false;
  }
}

// RESET ACTIVITY FORM
function resetActivityForm() {
  editingDayIndex = null;
  editingActivityIndex = null;
  document.getElementById('activityForm').reset();
  // Set default duration
  document.getElementById('activityDuration').value = '1-2 hours';
}

// TRIP ACTIONS

async function deleteTrip() {
  if (!confirm('Are you sure you want to delete this trip from your passport?')) {
    return;
  }

  // Handle both string and number IDs
  const trip = trips.find(t => String(t.id) === String(currentTripId));
  
  if (!trip) {
    return;
  }
  
  try {
    // Delete from database
    await itineraryManager.deleteItinerary(trip.id);
    
    // Remove from local array
    const tripIndex = trips.findIndex(t => String(t.id) === String(currentTripId));
    trips.splice(tripIndex, 1);
    
    if (currentPage >= trips.length && currentPage > 0) {
      currentPage = trips.length - 1;
    }
    
    const empty = document.getElementById('passportEmpty');
    const pages = document.getElementById('passportPages');
    
    if (trips.length === 0) {
      pages.classList.remove('active');
      empty.classList.add('active');
    } else {
      renderCurrentPage();
      updateBookmarks();
    }
    
    closeModal('tripDetailModal');
    
  } catch (error) {
    console.error('Error deleting trip:', error);
  }
}

// HELPER FUNCTIONS

function calculateDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

function calculateDistance(coord1, coord2) {
  if (!coord1 || !coord2) return 0;
  
  const R = 6371; // Earth's radius in km
  const lat1 = coord1.lat * Math.PI / 180;
  const lat2 = coord2.lat * Math.PI / 180;
  const dLat = (coord2.lat - coord1.lat) * Math.PI / 180;
  const dLng = (coord2.lng - coord1.lng) * Math.PI / 180;
  
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function formatDate(dateString) {
  const options = { month: 'short', day: 'numeric', year: 'numeric' };
  return new Date(dateString).toLocaleDateString('en-US', options);
}

function getDestinationEmoji(destination) {
  const emojis = {
    'paris': '🗼',
    'tokyo': '🗾',
    'new york': '🗽',
    'dubai': '🏙️',
    'london': '🎡',
    'rome': '🏛️',
    'bali': '🏖️',
    'sydney': '🏖️',
    'barcelona': '🏰',
    'amsterdam': '🚲',
    'bangkok': '🛕',
    'singapore': '🦁',
    'istanbul': '🕌',
    'prague': '🏰',
    'vienna': '🎻',
    'berlin': '🐻',
    'iceland': '🏔️',
    'maldives': '🏝️',
    'santorini': '🏛️',
    'venice': '🚤'
  };
  
  const city = destination.toLowerCase();
  for (let key in emojis) {
    if (city.includes(key)) {
      return emojis[key];
    }
  }
  return '🌍';
}

function setMinDate() {
  const today = new Date().toISOString().split('T')[0];
  const startDate = document.getElementById('startDate');
  const endDate = document.getElementById('endDate');
  
  if (startDate) startDate.setAttribute('min', today);
  if (endDate) endDate.setAttribute('min', today);
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <div class="toast-message">${message}</div>
  `;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideInRight 0.3s ease-out reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// EVENT LISTENERS FOR DISCOVER PLACES

function initializeEventListeners() {
  console.log('Initializing event listeners with Discover Places feature');
  
  document.addEventListener('click', function(e) {
    // Handle stamp clicks
    const stamp = e.target.closest('.passport-stamp');
    if (stamp) {
      const tripId = stamp.getAttribute('data-trip-id');
      if (tripId) {
        viewTripDetail(tripId);
      }
      return;
    }
    
    // Handle boarding pass clicks (but not buttons)
    const boardingPass = e.target.closest('.boarding-pass');
    if (boardingPass && !e.target.closest('button')) {
      const tripId = boardingPass.getAttribute('data-trip-id');
      if (tripId) {
        viewTripDetail(tripId);
      }
      return;
    }
    
    // Handle View Details button
    const viewDetailsBtn = e.target.closest('[data-action="view-details"]');
    if (viewDetailsBtn) {
      e.stopPropagation();
      const boardingPass = viewDetailsBtn.closest('.boarding-pass');
      if (boardingPass) {
        const tripId = boardingPass.getAttribute('data-trip-id');
        if (tripId) {
          viewTripDetail(tripId);
        }
      }
      return;
    }
    
    // Handle Discover Places button
    const discoverBtn = e.target.closest('[data-action="discover-places"]');
    if (discoverBtn) {
      e.stopPropagation();
      const boardingPass = discoverBtn.closest('.boarding-pass');
      if (boardingPass) {
        const tripId = boardingPass.getAttribute('data-trip-id');
        if (tripId) {
          openDiscoverPlaces(tripId);
        }
      }
      return;
    }
  });
  
  // Activity Form Submission 
  const activityForm = document.getElementById('activityForm');
  if (activityForm) {
    activityForm.addEventListener('submit', function(event) {
      event.preventDefault();
      saveActivity();
    });
  }
  
  // Mobile Menu Toggle
  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');
  
  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      navMenu.classList.toggle('active');
      menuToggle.classList.toggle('active');
    });
  }

  // Date Change Listeners
  const startDateInput = document.getElementById('startDate');
  const endDateInput = document.getElementById('endDate');
  const tripDuration = document.getElementById('tripDuration');

  function updateDuration() {
    const startDate = startDateInput.value;
    const endDate = endDateInput.value;

    if (startDate && endDate) {
      const days = calculateDays(startDate, endDate);
      if (days > 0) {
        tripDuration.textContent = `📅 Your trip will be ${days} day${days > 1 ? 's' : ''} long`;
        tripDuration.classList.add('active');
      } else {
        tripDuration.classList.remove('active');
      }
    } else {
      tripDuration.classList.remove('active');
    }
  }

  if (startDateInput) startDateInput.addEventListener('change', updateDuration);
  if (endDateInput) endDateInput.addEventListener('change', updateDuration);

  // Destination Search
  const destinationInput = document.getElementById('destination');
  const suggestionsDropdown = document.getElementById('suggestions');

  const popularDestinations = [
    'Paris, France',
    'Tokyo, Japan',
    'New York, USA',
    'London, United Kingdom',
    'Dubai, UAE',
    'Rome, Italy',
    'Barcelona, Spain',
    'Sydney, Australia',
    'Bangkok, Thailand',
    'Istanbul, Turkey',
    'Amsterdam, Netherlands',
    'Singapore',
    'Los Angeles, USA',
    'Berlin, Germany',
    'Prague, Czech Republic',
    'Vienna, Austria',
    'Bali, Indonesia',
    'Santorini, Greece',
    'Maldives',
    'Iceland',
    'Venice, Italy',
    'Copenhagen, Denmark'
  ];

  if (destinationInput) {
    destinationInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();

      if (query.length < 2) {
        suggestionsDropdown.classList.remove('active');
        return;
      }

      const filtered = popularDestinations.filter(dest => 
        dest.toLowerCase().includes(query)
      );

      if (filtered.length > 0) {
        suggestionsDropdown.innerHTML = filtered.map(dest => 
          `<div class="suggestion-item" onclick="selectDestination('${dest}')">${dest}</div>`
        ).join('');
        suggestionsDropdown.classList.add('active');
      } else {
        suggestionsDropdown.classList.remove('active');
      }
    });
  }

  // Discover Places Search Input
  const placesSearchInput = document.getElementById('placesSearch');
  if (placesSearchInput) {
    placesSearchInput.addEventListener('keyup', function(event) {
      if (event.key === 'Enter') {
        searchPlaces();
      } else {
        filterPlaces();
      }
    });
  }

  // Close suggestions when clicking outside
  document.addEventListener('click', (e) => {
    // Destination suggestions
    if (destinationInput && suggestionsDropdown) {
      if (!destinationInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
        suggestionsDropdown.classList.remove('active');
      }
    }
    
    // Places search suggestions (if you add them later)
    const placesSearch = document.getElementById('placesSearch');
    const placesDropdown = document.getElementById('placesSuggestions');
    if (placesSearch && placesDropdown) {
      if (!placesSearch.contains(e.target) && !placesDropdown.contains(e.target)) {
        placesDropdown.classList.remove('active');
      }
    }
  });

  // Navbar Scroll Effect
  window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
      if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    }
  });

  // Close modal on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const activeModal = document.querySelector('.modal.active');
      if (activeModal) {
        const modalId = activeModal.id;
        closeModal(modalId);
        
        // If closing discover places modal, clear selection
        if (modalId === 'discoverPlacesModal') {
          selectedPlace = null;
          currentPlaces = [];
        }
      }
    }
  });

  // Keyboard navigation for pages
  document.addEventListener('keydown', (e) => {
    const book = document.getElementById('passportBook');
    if (book && book.classList.contains('active')) {
      if (e.key === 'ArrowLeft') {
        prevPage();
      } else if (e.key === 'ArrowRight') {
        nextPage();
      }
    }
  });
  
  console.log('Event listeners initialized with Discover Places feature');
}

function selectDestination(destination) {
  document.getElementById('destination').value = destination;
  document.getElementById('suggestions').classList.remove('active');
}

// EXPORT FUNCTIONS TO GLOBAL SCOPE 

window.openPassport = openPassport;
window.closePassport = closePassport;
window.openCreateTripModal = openCreateTripModal;
window.openModal = openModal;
window.closeModal = closeModal;
window.nextStep = nextStep;
window.prevStep = prevStep;
window.createTrip = createTrip;
window.nextPage = nextPage;
window.prevPage = prevPage;
window.viewTripDetail = viewTripDetail;
window.shareTrip = shareTrip;
window.shareTripFromPass = shareTripFromPass;
window.exportPDF = exportPDF;
window.deleteTrip = deleteTrip;
window.handleAddActivity = handleAddActivity;
window.handleEditActivity = handleEditActivity;
window.handleDeleteActivity = handleDeleteActivity;
window.handleDuplicateActivity = handleDuplicateActivity;
window.syncTripToDatabase = syncTripToDatabase;
window.saveActivity = saveActivity;
window.selectDestination = selectDestination;
window.openDiscoverPlaces = openDiscoverPlaces;
window.filterPlaces = filterPlaces;
window.searchPlaces = searchPlaces;
window.filterByCategory = filterByCategory;
window.selectPlace = selectPlace;
window.openAddToDayModal = openAddToDayModal;
window.addSelectedPlaceToItinerary = addSelectedPlaceToItinerary;
window.viewPlaceDetails = viewPlaceDetails;
window.resetMapView = resetMapView;
window.openAddToDayModalFromMap = openAddToDayModalFromMap;

console.log('Passport.js loaded');
