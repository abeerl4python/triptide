// Mobile Menu Toggle
const menuToggle = document.getElementById('menuToggle');
const navMenu = document.getElementById('navMenu');

if (menuToggle) {
  menuToggle.addEventListener('click', () => {
    navMenu.classList.toggle('active');
    menuToggle.classList.toggle('active');
  });
}

// Close menu when clicking on a link
const navLinks = navMenu.querySelectorAll('a');
navLinks.forEach(link => {
  link.addEventListener('click', () => {
    navMenu.classList.remove('active');
    menuToggle.classList.remove('active');
  });
});

// Navbar scroll effect
window.addEventListener('scroll', () => {
  const navbar = document.querySelector('.navbar');
  if (window.scrollY > 50) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

// Scroll Animation for Features (Animate On Scroll)
const observerOptions = {
  threshold: 0.2,
  rootMargin: '0px 0px -100px 0px'
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('aos-animate');
    }
  });
}, observerOptions);

document.querySelectorAll('[data-aos]').forEach(element => {
  observer.observe(element);
});

// UNSPLASH API 

const UNSPLASH_ACCESS_KEY = 'I14nPdgULC9rHytF0WYBZZp41WfCK7V6NZakhuC3y94'; 
const gallery = document.getElementById('gallery');
const loading = document.getElementById('loading');
const modal = document.getElementById('modal');
const modalClose = document.getElementById('modalClose');
const modalImage = document.getElementById('modalImage');
const modalTitle = document.getElementById('modalTitle');
const modalDescription = document.getElementById('modalDescription');

// Destination data with travel information
const destinationData = {
  'Paris, France': {
    temperature: '8°C - 25°C',
    bestSeason: 'Spring (Apr-Jun) & Fall (Sep-Oct)',
    description: 'Perfect for romantic getaways and cultural exploration'
  },
  'Tokyo, Japan': {
    temperature: '5°C - 30°C',
    bestSeason: 'Spring (Mar-May) & Autumn (Sep-Nov)',
    description: 'Ideal for cherry blossom viewing and cultural experiences'
  },
  'Santorini, Greece': {
    temperature: '15°C - 30°C',
    bestSeason: 'Late Spring (May) & Early Fall (Sep)',
    description: 'Best for stunning sunsets and island hopping'
  },
  'New York, USA': {
    temperature: '-2°C - 29°C',
    bestSeason: 'Spring (Apr-Jun) & Fall (Sep-Oct)',
    description: 'Perfect for Broadway shows and city exploration'
  },
  'Dubai, UAE': {
    temperature: '15°C - 42°C',
    bestSeason: 'Winter (Nov-Mar)',
    description: 'Ideal for luxury shopping and desert adventures'
  },
  'Bali, Indonesia': {
    temperature: '24°C - 32°C',
    bestSeason: 'Dry Season (Apr-Oct)',
    description: 'Perfect for beaches, temples, and spiritual retreats'
  },
  'Amazing Destination': {
    temperature: 'Varies by season',
    bestSeason: 'Year-round destination',
    description: 'Discover the beauty of this amazing location'
  }
};

async function fetchDestinations() {
  try {
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=travel+destination&per_page=6&client_id=${UNSPLASH_ACCESS_KEY}`
    );
    
    if (!response.ok) throw new Error('Failed to fetch images');
    
    const data = await response.json();
    displayDestinations(data.results);
    
  } catch (error) {
    console.error('Error fetching destinations:', error);
    displayFallbackDestinations();
  }
}

function displayDestinations(destinations) {
  loading.style.display = 'none';
  
  destinations.forEach((dest, index) => {
    const card = document.createElement('div');
    card.className = 'destination-card';
    
    card.innerHTML = `
      <img src="${dest.urls.regular}" alt="${dest.alt_description || 'Destination'}">
      <div class="destination-overlay"></div>
      <div class="destination-content">
        <h3 class="destination-name">${dest.user.location || 'Amazing Destination'}</h3>
      </div>
    `;
    
    card.addEventListener('click', () => {
      openModal(dest);
    });
    
    gallery.appendChild(card);
    
    setTimeout(() => {
      card.classList.add('loaded');
    }, index * 100);
  });
}

function displayFallbackDestinations() {
  const fallbackData = [
    {
      urls: { regular: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800' },
      user: { location: 'Paris, France' },
      alt_description: 'Eiffel Tower at sunset'
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800' },
      user: { location: 'Tokyo, Japan' },
      alt_description: 'Tokyo cityscape'
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-1613395877344-13d4a8e0d49e?w=800' },
      user: { location: 'Santorini, Greece' },
      alt_description: 'Santorini sunset'
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800' },
      user: { location: 'New York, USA' },
      alt_description: 'New York skyline'
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800' },
      user: { location: 'Dubai, UAE' },
      alt_description: 'Dubai skyline'
    },
    {
      urls: { regular: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=800' },
      user: { location: 'Bali, Indonesia' },
      alt_description: 'Bali beach'
    }
  ];
  
  displayDestinations(fallbackData);
}

function openModal(destination) {
  modalImage.src = destination.urls.regular;
  modalImage.alt = destination.alt_description || 'Destination';
  modalTitle.textContent = destination.user.location || 'Amazing Destination';
  modalDescription.textContent = destination.description || 
    destination.alt_description || 
    'Discover the beauty and culture of this amazing destination. Plan your perfect itinerary with TravelMate.';
  
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('active');
  document.body.style.overflow = 'auto';
}

modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
  if (e.target === modal || e.target.classList.contains('modal-overlay')) {
    closeModal();
  }
});

fetchDestinations();

// ========================================
// 3D GLOBE WITH MANY PINS & AUTO ROTATION
// ========================================

let scene, camera, renderer, earth, atmosphere;
let targetRotation = { x: 0, y: 0 };
let pins = [];
let pinGroups = [];
let countryInfoCard = null;
let clock;
let autoRotate = true;

function initGlobe() {
  const container = document.getElementById('globe-container');
  if (!container) return;

  // Scene setup
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.z = 6.5;

  renderer = new THREE.WebGLRenderer({ 
    alpha: true,
    antialias: true 
  });
  
  const updateSize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  
  updateSize();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
  directionalLight.position.set(5, 3, 5);
  scene.add(directionalLight);

  // Create Earth
  const geometry = new THREE.SphereGeometry(2, 64, 64);
  
  const textureLoader = new THREE.TextureLoader();
  const earthMaterial = new THREE.MeshPhongMaterial({
    map: textureLoader.load('https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg'),
    bumpMap: textureLoader.load('https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_normal_2048.jpg'),
    bumpScale: 0.05,
    specular: new THREE.Color('grey'),
    shininess: 10
  });

  earth = new THREE.Mesh(geometry, earthMaterial);
  scene.add(earth);

  // Add atmosphere
  const atmosphereGeometry = new THREE.SphereGeometry(2.15, 64, 64);
  const atmosphereMaterial = new THREE.MeshBasicMaterial({
    color: 0x2563EB,
    transparent: true,
    opacity: 0.15,
    side: THREE.BackSide
  });
  atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
  scene.add(atmosphere);

  // Many destinations around the world with travel info
  const destinations = [
    // North America
    { 
      lat: 40.7128, lon: -74.0060, name: 'New York', color: 0x2563EB,
      temperature: '-2°C - 29°C', bestSeason: 'Spring (Apr-Jun) & Fall (Sep-Oct)'
    },
    { 
      lat: 34.0522, lon: -118.2437, name: 'Los Angeles', color: 0x3B82F6,
      temperature: '10°C - 29°C', bestSeason: 'Spring (Mar-May) & Fall (Sep-Nov)'
    },
    { 
      lat: 41.8781, lon: -87.6298, name: 'Chicago', color: 0x2563EB,
      temperature: '-6°C - 29°C', bestSeason: 'Summer (Jun-Aug)'
    },
    { 
      lat: 25.7617, lon: -80.1918, name: 'Miami', color: 0x3B82F6,
      temperature: '19°C - 32°C', bestSeason: 'Winter (Dec-Feb)'
    },
    { 
      lat: 49.2827, lon: -123.1207, name: 'Vancouver', color: 0x2563EB,
      temperature: '3°C - 22°C', bestSeason: 'Summer (Jun-Aug)'
    },
    
    // Europe
    { 
      lat: 48.8566, lon: 2.3522, name: 'Paris', color: 0x06B6D4,
      temperature: '8°C - 25°C', bestSeason: 'Spring (Apr-Jun) & Fall (Sep-Oct)'
    },
    { 
      lat: 51.5074, lon: -0.1278, name: 'London', color: 0x0891B2,
      temperature: '3°C - 22°C', bestSeason: 'Summer (Jun-Aug) & Spring (Mar-May)'
    },
    { 
      lat: 52.5200, lon: 13.4050, name: 'Berlin', color: 0x06B6D4,
      temperature: '0°C - 24°C', bestSeason: 'Summer (Jun-Aug)'
    },
    { 
      lat: 41.9028, lon: 12.4964, name: 'Rome', color: 0x0891B2,
      temperature: '4°C - 30°C', bestSeason: 'Spring (Apr-Jun) & Fall (Sep-Oct)'
    },
    { 
      lat: 40.4168, lon: -3.7038, name: 'Madrid', color: 0x06B6D4,
      temperature: '3°C - 32°C', bestSeason: 'Spring (Mar-May) & Fall (Sep-Oct)'
    },
    { 
      lat: 52.3676, lon: 4.9041, name: 'Amsterdam', color: 0x0891B2,
      temperature: '2°C - 22°C', bestSeason: 'Spring (Apr-May)'
    },
    { 
      lat: 59.3293, lon: 18.0686, name: 'Stockholm', color: 0x06B6D4,
      temperature: '-3°C - 22°C', bestSeason: 'Summer (Jun-Aug)'
    },
    
    // Asia
    { 
      lat: 35.6762, lon: 139.6503, name: 'Tokyo', color: 0x8B5CF6,
      temperature: '5°C - 30°C', bestSeason: 'Spring (Mar-May) & Autumn (Sep-Nov)'
    },
    { 
      lat: 31.2304, lon: 121.4737, name: 'Shanghai', color: 0xA78BFA,
      temperature: '3°C - 32°C', bestSeason: 'Spring (Mar-May) & Autumn (Sep-Nov)'
    },
    { 
      lat: 37.5665, lon: 126.9780, name: 'Seoul', color: 0x8B5CF6,
      temperature: '-6°C - 29°C', bestSeason: 'Spring (Apr-Jun) & Fall (Sep-Nov)'
    },
    { 
      lat: 1.3521, lon: 103.8198, name: 'Singapore', color: 0xA78BFA,
      temperature: '25°C - 32°C', bestSeason: 'Year-round'
    },
    { 
      lat: 13.7563, lon: 100.5018, name: 'Bangkok', color: 0x8B5CF6,
      temperature: '25°C - 35°C', bestSeason: 'Dry Season (Nov-Feb)'
    },
    { 
      lat: 39.9042, lon: 116.4074, name: 'Beijing', color: 0xA78BFA,
      temperature: '-4°C - 30°C', bestSeason: 'Spring (Apr-May) & Fall (Sep-Oct)'
    },
    { 
      lat: 19.0760, lon: 72.8777, name: 'Mumbai', color: 0x8B5CF6,
      temperature: '20°C - 33°C', bestSeason: 'Winter (Nov-Feb)'
    },
    
    // Australia & Oceania
    { 
      lat: -33.8688, lon: 151.2093, name: 'Sydney', color: 0x10B981,
      temperature: '9°C - 26°C', bestSeason: 'Spring (Sep-Nov) & Autumn (Mar-May)'
    },
    { 
      lat: -37.8136, lon: 144.9631, name: 'Melbourne', color: 0x34D399,
      temperature: '7°C - 26°C', bestSeason: 'Spring (Sep-Nov) & Autumn (Mar-May)'
    },
    { 
      lat: -36.8485, lon: 174.7633, name: 'Auckland', color: 0x10B981,
      temperature: '8°C - 24°C', bestSeason: 'Summer (Dec-Feb)'
    },
    
    // South America
    { 
      lat: -23.5505, lon: -46.6333, name: 'São Paulo', color: 0xEF4444,
      temperature: '13°C - 27°C', bestSeason: 'Spring (Sep-Nov)'
    },
    { 
      lat: -34.6037, lon: -58.3816, name: 'Buenos Aires', color: 0xF87171,
      temperature: '8°C - 29°C', bestSeason: 'Spring (Sep-Nov) & Fall (Mar-May)'
    },
    { 
      lat: -12.0464, lon: -77.0428, name: 'Lima', color: 0xEF4444,
      temperature: '15°C - 27°C', bestSeason: 'Summer (Dec-Mar)'
    },
    { 
      lat: 4.7110, lon: -74.0721, name: 'Bogotá', color: 0xF87171,
      temperature: '9°C - 20°C', bestSeason: 'Dry Season (Dec-Mar)'
    },
    
    // Africa
    { 
      lat: -33.9249, lon: 18.4241, name: 'Cape Town', color: 0xF59E0B,
      temperature: '8°C - 27°C', bestSeason: 'Summer (Nov-Feb)'
    },
    { 
      lat: 30.0444, lon: 31.2357, name: 'Cairo', color: 0xFBBF24,
      temperature: '14°C - 35°C', bestSeason: 'Winter (Oct-Apr)'
    },
    { 
      lat: 6.5244, lon: 3.3792, name: 'Lagos', color: 0xF59E0B,
      temperature: '24°C - 32°C', bestSeason: 'Dry Season (Nov-Mar)'
    },
    { 
      lat: -1.2921, lon: 36.8219, name: 'Nairobi', color: 0xFBBF24,
      temperature: '12°C - 26°C', bestSeason: 'Dry Season (Jan-Feb & Jun-Oct)'
    },
    
    // Middle East
    { 
      lat: 25.2048, lon: 55.2708, name: 'Dubai', color: 0x84CC16,
      temperature: '15°C - 42°C', bestSeason: 'Winter (Nov-Mar)'
    },
    { 
      lat: 24.7136, lon: 46.6753, name: 'Riyadh', color: 0xA3E635,
      temperature: '10°C - 43°C', bestSeason: 'Winter (Nov-Feb)'
    },
    { 
      lat: 31.7683, lon: 35.2137, name: 'Jerusalem', color: 0x84CC16,
      temperature: '8°C - 29°C', bestSeason: 'Spring (Mar-May) & Fall (Sep-Nov)'
    }
  ];

  // Create country info card
  createCountryInfoCard();

  // Create clean, simple pins
  destinations.forEach((dest, index) => {
    createCountryPin(dest, index);
  });

  // Mouse interaction
  let isDragging = false;
  let previousMousePosition = { x: 0, y: 0 };

  container.addEventListener('mousedown', (e) => {
    isDragging = true;
    autoRotate = false;
    container.style.cursor = 'grabbing';
    hideCountryInfoCard();
  });

  container.addEventListener('mousemove', (e) => {
    if (isDragging) {
      const deltaMove = {
        x: e.offsetX - previousMousePosition.x,
        y: e.offsetY - previousMousePosition.y
      };

      targetRotation.y += deltaMove.x * 0.005;
      targetRotation.x += deltaMove.y * 0.005;
    }

    previousMousePosition = {
      x: e.offsetX,
      y: e.offsetY
    };
  });

  container.addEventListener('mouseup', () => {
    isDragging = false;
    container.style.cursor = 'grab';
    // Resume auto-rotation after 3 seconds
    setTimeout(() => { autoRotate = true; }, 3000);
  });

  container.addEventListener('mouseleave', () => {
    isDragging = false;
    container.style.cursor = 'grab';
    autoRotate = true;
  });

  // Raycaster for pin interaction
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  container.addEventListener('click', (event) => {
    if (isDragging) return;
    
    const rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(pins);

    if (intersects.length > 0) {
      const pin = intersects[0].object;
      showCountryInfoCard(pin.userData, event.clientX, event.clientY);
    } else {
      hideCountryInfoCard();
    }
  });

  // Initialize clock for animations
  clock = new THREE.Clock();

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);
    const elapsedTime = clock.getElapsedTime();

    // Auto-rotation when not dragging
    if (autoRotate && !isDragging) {
      targetRotation.y += 0.002;
    }
    
    // Smooth rotation towards target
    earth.rotation.y += (targetRotation.y - earth.rotation.y) * 0.05;
    earth.rotation.x += (targetRotation.x - earth.rotation.x) * 0.05;
    
    // Atmosphere follows earth
    atmosphere.rotation.copy(earth.rotation);

    // Animate all pins with subtle pulsing
    pinGroups.forEach(({ pin, ring }, i) => {
      animatePin(pin, ring, elapsedTime, i);
    });

    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener('resize', updateSize);
}

// Create clean, simple pins
function createCountryPin(dest, index) {
  const pinGroup = new THREE.Group();
  
  // Convert lat/lon to 3D coordinates on sphere surface
  const phi = (90 - dest.lat) * (Math.PI / 180);
  const theta = (dest.lon + 180) * (Math.PI / 180);
  const radius = 2.05;

  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  // Simple pin - colored sphere
  const pinGeometry = new THREE.SphereGeometry(0.035, 12, 12);
  const pinMaterial = new THREE.MeshBasicMaterial({
    color: dest.color,
    emissive: dest.color,
    emissiveIntensity: 0.2
  });
  const pin = new THREE.Mesh(pinGeometry, pinMaterial);
  pin.position.set(x, y, z);
  pin.userData = { ...dest, index: index };
  pinGroup.add(pin);
  pins.push(pin);

  // Simple glow ring
  const ringGeometry = new THREE.RingGeometry(0.05, 0.07, 16);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: dest.color,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.position.set(x, y, z);
  ring.lookAt(0, 0, 0);
  ring.userData = { baseScale: 1 };
  pinGroup.add(ring);

  earth.add(pinGroup);
  pinGroups.push({ 
    pin: pin, 
    ring: ring,
    group: pinGroup 
  });
}

// Simple pin animation
function animatePin(pin, ring, elapsedTime, index) {
  // Subtle pulsing
  const scale = 1 + Math.sin(elapsedTime * 2 + index) * 0.1;
  pin.scale.set(scale, scale, scale);
  
  if (ring) {
    const ringScale = 1 + Math.sin(elapsedTime * 1.5 + index) * 0.15;
    ring.scale.set(ringScale, ringScale, 1);
    ring.material.opacity = 0.1 + Math.sin(elapsedTime * 2 + index) * 0.08;
  }
}

// Create country info card element
function createCountryInfoCard() {
  countryInfoCard = document.createElement('div');
  countryInfoCard.className = 'country-info-card';
  countryInfoCard.style.cssText = `
    position: fixed;
    background: var(--cream);
    border-radius: 12px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
    padding: 25px;
    max-width: 320px;
    z-index: 1000;
    opacity: 0;
    visibility: hidden;
    transform: translateY(20px);
    transition: all 0.3s ease;
    border: 2px solid rgba(255, 255, 255, 0.3);
    backdrop-filter: blur(10px);
    color: white;
  `;
  
  countryInfoCard.innerHTML = `
    <div class="country-card-header">
      <h3 class="country-name" style="margin: 0 0 20px 0; color: black; font-size: 1.4rem; font-weight: 700;"></h3>
    </div>
    <div class="travel-info">
      <div class="info-item" style="display: flex; align-items: start; gap: 12px; margin-bottom: 15px;">
        <div class="info-content" style="flex: 1;">
          <strong style="display: block; margin-bottom: 4px; color: rgba(85, 85, 85, 0.9);">Average Temperature</strong>
          <p style="margin: 0; color: rgba(130, 130, 130, 0.8); font-size: 0.95rem;" class="temperature"></p>
        </div>
      </div>
      <div class="info-item" style="display: flex; align-items: start; gap: 12px; margin-bottom: 15px;">
        <div class="info-content" style="flex: 1;">
          <strong style="display: block; margin-bottom: 4px; color: rgba(85, 85, 85, 0.9);">Best Time to Visit</strong>
          <p style="margin: 0; color: rgba(130,130,130,0.8); font-size: 0.95rem;" class="best-season"></p>
        </div>
      </div>
    </div>
    <button class="plan-trip-btn" style="
      background: linear-gradient(135deg, var(--primary), var(--primary-dark));
      color: var(--text-light);
      border: none;
      padding: 12px 24px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 20px;
      width: 100%;
      transition: all 0.3s ease;
      font-family: 'Poppins', sans-serif;
    ">Plan Trip Here →</button>
  `;
  
  document.body.appendChild(countryInfoCard);
  
  const planBtn = countryInfoCard.querySelector('.plan-trip-btn');
  planBtn.addEventListener('mouseenter', () => {
    planBtn.style.transform = 'translateY(-2px)';
    planBtn.style.boxShadow = '0 8px 20px rgba(247, 184, 1, 0.4)';
  });
  
  planBtn.addEventListener('mouseleave', () => {
    planBtn.style.transform = 'translateY(0)';
    planBtn.style.boxShadow = 'none';
  });
  
  planBtn.addEventListener('click', () => {
    window.location.href = '../dashboard/dashboard.html';
  });
}

// Show country info card
function showCountryInfoCard(countryData, mouseX, mouseY) {
  if (!countryInfoCard) return;
  
  const card = countryInfoCard;
  const nameElement = card.querySelector('.country-name');
  const tempElement = card.querySelector('.temperature');
  const seasonElement = card.querySelector('.best-season');
  
  nameElement.textContent = countryData.name;
  tempElement.textContent = countryData.temperature || 'Varies by season';
  seasonElement.textContent = countryData.bestSeason || 'Year-round destination';
  
  const cardWidth = 320;
  const cardHeight = 280;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  
  let left = mouseX + 20;
  let top = mouseY - cardHeight / 2;
  
  if (left + cardWidth > viewportWidth - 20) {
    left = mouseX - cardWidth - 20;
  }
  
  if (top + cardHeight > viewportHeight - 20) {
    top = viewportHeight - cardHeight - 20;
  }
  
  if (top < 20) {
    top = 20;
  }
  
  card.style.left = left + 'px';
  card.style.top = top + 'px';
  card.style.opacity = '1';
  card.style.visibility = 'visible';
  card.style.transform = 'translateY(0)';
}

// Hide country info card
function hideCountryInfoCard() {
  if (countryInfoCard) {
    countryInfoCard.style.opacity = '0';
    countryInfoCard.style.visibility = 'hidden';
    countryInfoCard.style.transform = 'translateY(20px)';
  }
}

// Initialize globe when page loads
window.addEventListener('load', initGlobe);