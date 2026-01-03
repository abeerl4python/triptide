class ItineraryManager {
    constructor() {
        this.currentItinerary = null;
    }

    // Helper to get auth token
    getAuthToken() {
        return localStorage.getItem('token');
    }

    // Helper to make authenticated requests
    async fetchWithAuth(url, options = {}) {
        const token = this.getAuthToken();
        
        if (!token) {
            window.location.href = '/';
            throw new Error('No authentication token');
        }
        
        options.headers = {
            ...options.headers,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };
        
        const response = await fetch(url, options);
        
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/';
            throw new Error('Unauthorized');
        }
        
        return response;
    }

    // Get all itineraries for current user
    async getAllItineraries() {
        try {
            const response = await this.fetchWithAuth('/api/itineraries');
            return await response.json();
        } catch (error) {
            console.error('Error fetching itineraries:', error);
            throw error;
        }
    }

    // Get single itinerary
    async getItinerary(id) {
        try {
            const response = await this.fetchWithAuth(`/api/itineraries/${id}`);
            this.currentItinerary = await response.json();
            return this.currentItinerary;
        } catch (error) {
            console.error('Error fetching itinerary:', error);
            throw error;
        }
    }

    // Create new itinerary
    async createItinerary(data) {
        try {
            const response = await this.fetchWithAuth('/api/itineraries', {
                method: 'POST',
                body: JSON.stringify(data)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to create itinerary');
            }
            
            this.currentItinerary = await response.json();
            return this.currentItinerary;
        } catch (error) {
            console.error('Error creating itinerary:', error);
            throw error;
        }
    }

    // Update itinerary
    async updateItinerary(id, data) {
        try {
            const response = await this.fetchWithAuth(`/api/itineraries/${id}`, {
                method: 'PUT',
                body: JSON.stringify(data)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to update itinerary');
            }
            
            this.currentItinerary = await response.json();
            return this.currentItinerary;
        } catch (error) {
            console.error('Error updating itinerary:', error);
            throw error;
        }
    }

    // Delete itinerary
    async deleteItinerary(id) {
        try {
            const response = await this.fetchWithAuth(`/api/itineraries/${id}`, {
                method: 'DELETE'
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete itinerary');
            }
            
            if (this.currentItinerary && this.currentItinerary._id === id) {
                this.currentItinerary = null;
            }
            
            return await response.json();
        } catch (error) {
            console.error('Error deleting itinerary:', error);
            throw error;
        }
    }

    // Save a place to itinerary
    async savePlaceToItinerary(itineraryId, placeData) {
        try {
            const response = await this.fetchWithAuth(`/api/itineraries/${itineraryId}/places`, {
                method: 'POST',
                body: JSON.stringify(placeData)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to save place');
            }
            
            this.currentItinerary = await response.json();
            return this.currentItinerary;
        } catch (error) {
            console.error('Error saving place:', error);
            throw error;
        }
    }

    // Remove place from itinerary
    async removePlaceFromItinerary(itineraryId, placeIndex) {
        try {
            const response = await this.fetchWithAuth(`/api/itineraries/${itineraryId}/places/${placeIndex}`, {
                method: 'DELETE'
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to remove place');
            }
            
            this.currentItinerary = await response.json();
            return this.currentItinerary;
        } catch (error) {
            console.error('Error removing place:', error);
            throw error;
        }
    }

    // Add activity to a day
    async addActivityToDay(itineraryId, dayNumber, activityData) {
        try {
            const response = await this.fetchWithAuth(`/api/itineraries/${itineraryId}/days/${dayNumber}/activities`, {
                method: 'POST',
                body: JSON.stringify(activityData)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to add activity');
            }
            
            this.currentItinerary = await response.json();
            return this.currentItinerary;
        } catch (error) {
            console.error('Error adding activity:', error);
            throw error;
        }
    }
}

// Make it globally available
window.ItineraryManager = ItineraryManager;