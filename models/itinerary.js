const mongoose = require('mongoose');

const ItinerarySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true // For faster queries
    },
    destination: {
        type: String,
        required: true
    },
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    // Store daily plans
    days: [{
        dayNumber: Number,
        date: Date,
        activities: [{
            time: String,
            title: String,
            description: String,
            location: String,
            placeId: String, // Google Place ID if available
            notes: String
        }]
    }],
    // Store selected places from search
    savedPlaces: [{
        title: String,
        type: String,
        rating: Number,
        reviews: Number,
        address: String,
        placeId: String,
        thumbnail: String,
        notes: String,
        addedAt: {
            type: Date,
            default: Date.now
        }
    }],
    // Trip metadata
    tripName: {
        type: String,
        default: function() {
            return `Trip to ${this.destination}`;
        }
    },
    budget: {
        total: Number,
        spent: Number,
        currency: {
            type: String,
            default: 'USD'
        }
    },
    travelers: {
        type: Number,
        default: 1
    },
    notes: String,
    status: {
        type: String,
        enum: ['planning', 'booked', 'completed', 'cancelled'],
        default: 'planning'
    }
}, {
    timestamps: true // Adds createdAt and updatedAt
});

// Index for efficient queries
ItinerarySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Itinerary', ItinerarySchema);