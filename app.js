require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const path = require('path');
const axios = require('axios'); 
const cors = require('cors');  
const User = require('./models/user');
const auth = require('./middleware/auth');

const app = express();
const port = process.env.PORT || 3000; 

// MIDDLEWARE
app.use(cors()); // Enable CORS for all routes
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MONGODB CONNECTION (UPDATED FOR PRODUCTION)
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/mywebapp';

mongoose.connect(MONGODB_URI, { 
    useNewUrlParser: true, 
    useUnifiedTopology: true 
})
.then(() => console.log('✅ MongoDB Connected Successfully'))
.catch(err => {
    console.error('❌ MongoDB Connection Error:', err);
    process.exit(1); // Exit if DB connection fails
});

// SERP API PROXY ROUTE 

// Simple test route
app.get('/api/test', (req, res) => {
    res.json({ 
        message: 'Proxy server is working!',
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
    });
});

// SERP API Proxy Endpoint
app.get('/api/search-places', async (req, res) => {
    try {
        const { destination, search, lat, lng } = req.query;
        
        console.log('Proxy request received:', { destination, search, lat, lng });
        
        if (!destination) {
            return res.status(400).json({ error: 'Destination is required' });
        }

        // SERP API key from environment variable
        const SERP_API_KEY = process.env.SERP_API_KEY;
        
        if (!SERP_API_KEY) {
            console.log('SERP_API_KEY not configured, using sample data');
            return res.json(getSampleData());
        }
        
        // Build query 
        const queryText = search ? `${search} in ${destination}` : `tourist attractions in ${destination}`;
        
        const params = {
            engine: 'google_maps',
            q: queryText,
            type: 'search',
            api_key: SERP_API_KEY,
            hl: 'en'
        };

        // Add location if provided
        if (lat && lng) {
            params.ll = `@${lat},${lng},15z`;
        }

        console.log('Calling SERP API with params:', params);

        // Call SERP API
        const response = await axios.get('https://serpapi.com/search.json', { 
            params,
            timeout: 10000
        });
        
        console.log('SERP API response received');
        
        res.json(response.data);
        
    } catch (error) {
        console.error('Proxy error details:', error.response?.data || error.message);
        
        // Return sample data as fallback
        res.json(getSampleData());
    }
});

// Helper function for sample data
function getSampleData() {
    return {
        local_results: [
            {
                title: "Eiffel Tower",
                type: "tourist attraction",
                rating: 4.7,
                reviews: 150000,
                address: "Champ de Mars, 5 Avenue Anatole France, 75007 Paris, France",
                position: 1,
                thumbnail: "https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=300&h=200&fit=crop"
            },
            {
                title: "Louvre Museum",
                type: "museum",
                rating: 4.8,
                reviews: 120000,
                address: "Rue de Rivoli, 75001 Paris, France",
                position: 2,
                thumbnail: "https://images.unsplash.com/photo-1580502304784-8985b7eb7260?w=300&h=200&fit=crop"
            },
            {
                title: "Notre-Dame Cathedral",
                type: "church",
                rating: 4.6,
                reviews: 95000,
                address: "6 Parvis Notre-Dame - Pl. Jean-Paul II, 75004 Paris, France",
                position: 3,
                thumbnail: "https://images.unsplash.com/photo-1511735111819-9a3f7709049c?w=300&h=200&fit=crop"
            },
            {
                title: "Montmartre",
                type: "neighborhood",
                rating: 4.5,
                reviews: 85000,
                address: "Montmartre, 75018 Paris, France",
                position: 4,
                thumbnail: "https://images.unsplash.com/photo-1520962880247-64a7a43c4f0f?w=300&h=200&fit=crop"
            },
            {
                title: "Arc de Triomphe",
                type: "monument",
                rating: 4.5,
                reviews: 78000,
                address: "Place Charles de Gaulle, 75008 Paris, France",
                position: 5,
                thumbnail: "https://images.unsplash.com/photo-1543349689-9a4d426bee8e?w=300&h=200&fit=crop"
            }
        ]
    };
}

// API ROUTES
const usersRouter = require('./routes/users');
app.use('/api/users', usersRouter);

const itinerariesRouter = require('./routes/itineraries');
app.use('/api/itineraries', itinerariesRouter);

// STATIC FILE ROUTES & FRONTEND SERVING

// Admin routes (protected)
app.use('/admin', auth, express.static(path.join(__dirname, 'public/admin')));

// Dashboard routes
app.use('/dashboard', express.static(path.join(__dirname, 'public/dashboard')));

// Landing page route
app.use('/landing', express.static(path.join(__dirname, 'public/landing')));

// SPECIFIC HTML ROUTES
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/signup', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'signup.html'));
});

app.get('/passport', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard', 'passport.html'));
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString(),
        mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
    });
});

// ERROR HANDLING
app.use((req, res, next) => {
    // If it's an API request that wasn't found
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    // Otherwise return 404 for other routes
    res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Server Error:', err.stack);
    res.status(500).json({ 
        error: 'Something went wrong!',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// START SERVER
app.listen(port, () => {
    console.log(`
╔════════════════════════════════════════╗
║                                        ║
║   🚀 Server is running!                ║
║   📍 Port: ${port}                       
║   🌍 Environment: ${process.env.NODE_ENV || 'development'}      
║   🗄️  Database: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Connecting...'}
║                                        ║
╚════════════════════════════════════════╝
    `);
    console.log(`📄 Login: http://localhost:${port}`);
    console.log(`📝 Signup: http://localhost:${port}/signup`);
    console.log(`🏠 Landing: http://localhost:${port}/landing`);
    console.log(`📊 Dashboard: http://localhost:${port}/dashboard/dashboard.html`);
    console.log(`🔍 API Test: http://localhost:${port}/api/test`);
});

module.exports = app;