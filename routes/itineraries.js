const express = require('express');
const router = express.Router();
const Itinerary = require('../models/itinerary');
const auth = require('../middleware/auth');

// All routes require authentication
router.use(auth);

// Get all itineraries for logged-in user
router.get('/', async (req, res) => {
    try {
        const itineraries = await Itinerary.find({ userId: req.user.userId })
            .sort({ createdAt: -1 }); // Most recent first
        
        res.json(itineraries);
    } catch (error) {
        console.error('Get itineraries error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get single itinerary by ID (only if it belongs to user)
router.get('/:id', async (req, res) => {
    try {
        const itinerary = await Itinerary.findOne({
            _id: req.params.id,
            userId: req.user.userId // Security: only return if belongs to user
        });
        
        if (!itinerary) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        
        res.json(itinerary);
    } catch (error) {
        console.error('Get itinerary error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Create new itinerary
router.post('/', async (req, res) => {
    try {
        const itineraryData = {
            ...req.body,
            userId: req.user.userId // Associate with logged-in user
        };
        
        const itinerary = new Itinerary(itineraryData);
        await itinerary.save();
        
        res.status(201).json(itinerary);
    } catch (error) {
        console.error('Create itinerary error:', error);
        res.status(400).json({ error: error.message });
    }
});

// Update itinerary (only if it belongs to user)
router.put('/:id', async (req, res) => {
    try {
        const itinerary = await Itinerary.findOneAndUpdate(
            { 
                _id: req.params.id,
                userId: req.user.userId // Security: only update if belongs to user
            },
            req.body,
            { new: true, runValidators: true }
        );
        
        if (!itinerary) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        
        res.json(itinerary);
    } catch (error) {
        console.error('Update itinerary error:', error);
        res.status(400).json({ error: error.message });
    }
});

// Delete itinerary (only if it belongs to user)
router.delete('/:id', async (req, res) => {
    try {
        const itinerary = await Itinerary.findOneAndDelete({
            _id: req.params.id,
            userId: req.user.userId // Security: only delete if belongs to user
        });
        
        if (!itinerary) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        
        res.json({ message: 'Itinerary deleted successfully' });
    } catch (error) {
        console.error('Delete itinerary error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Add a place to saved places
router.post('/:id/places', async (req, res) => {
    try {
        const itinerary = await Itinerary.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });
        
        if (!itinerary) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        
        itinerary.savedPlaces.push(req.body);
        await itinerary.save();
        
        res.json(itinerary);
    } catch (error) {
        console.error('Add place error:', error);
        res.status(400).json({ error: error.message });
    }
});

// Remove a place from saved places
router.delete('/:id/places/:placeIndex', async (req, res) => {
    try {
        const itinerary = await Itinerary.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });
        
        if (!itinerary) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        
        itinerary.savedPlaces.splice(req.params.placeIndex, 1);
        await itinerary.save();
        
        res.json(itinerary);
    } catch (error) {
        console.error('Remove place error:', error);
        res.status(400).json({ error: error.message });
    }
});

// Add activity to a specific day
router.post('/:id/days/:dayNumber/activities', async (req, res) => {
    try {
        const itinerary = await Itinerary.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });
        
        if (!itinerary) {
            return res.status(404).json({ error: 'Itinerary not found' });
        }
        
        // Find or create day
        let day = itinerary.days.find(d => d.dayNumber === parseInt(req.params.dayNumber));
        
        if (!day) {
            day = {
                dayNumber: parseInt(req.params.dayNumber),
                date: new Date(itinerary.startDate.getTime() + (req.params.dayNumber - 1) * 24 * 60 * 60 * 1000),
                activities: []
            };
            itinerary.days.push(day);
        }
        
        day.activities.push(req.body);
        await itinerary.save();
        
        res.json(itinerary);
    } catch (error) {
        console.error('Add activity error:', error);
        res.status(400).json({ error: error.message });
    }
});

module.exports = router;