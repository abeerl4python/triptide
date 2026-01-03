const express = require('express');
const router = express.Router();
const User = require('../models/user');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs'); 

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key-change-this';

// Helper function to generate JWT
function generateToken(user) {
    return jwt.sign(
        { 
            userId: user._id, 
            email: user.email,
            name: user.name 
        },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
}

// Create a new user (Signup)
router.post('/', async (req, res) => {
    const { name, email, password } = req.body;
    
    if (!name || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }
    
    try {
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ error: 'Email already registered' });
        }
        
        const newUser = new User({ name, email, password });
        await newUser.save();
        
        const token = generateToken(newUser);
        
        const userResponse = {
            _id: newUser._id,
            name: newUser.name,
            email: newUser.email,
            createdAt: newUser.createdAt
        };
        
        res.status(201).json({ 
            user: userResponse,
            token: token
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ error: 'Email already registered' });
        }
        console.error('Signup error:', error);
        res.status(400).json({ error: error.message });
    }
});

// Login route
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }
    
    try {
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        
        const token = generateToken(user);
        
        const userResponse = {
            _id: user._id,
            name: user.name,
            email: user.email
        };
        
        res.json({ 
            message: 'Login successful',
            user: userResponse,
            token: token
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'An error occurred during login' });
    }
});

// Get all users
router.get('/', async (req, res) => {
    try {
        const users = await User.find().select('-password');
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get single user
router.get('/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update user - THIS IS THE CRITICAL FIX!
router.put('/:id', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Validate input
        if (!name || !email) {
            return res.status(400).json({ error: 'Name and email are required' });
        }

        // Check if email is taken by another user
        const existingUser = await User.findOne({ 
            email: email.toLowerCase(), 
            _id: { $ne: req.params.id } 
        });
        
        if (existingUser) {
            return res.status(400).json({ error: 'Email already in use' });
        }

        // Prepare update data
        const updateData = { name, email: email.toLowerCase() };

        // CRITICAL FIX: Hash password if provided
        if (password && password.trim().length > 0) {
            if (password.length < 6) {
                return res.status(400).json({ error: 'Password must be at least 6 characters' });
            }
            // Hash the new password before saving
            const hashedPassword = await bcrypt.hash(password, 10);
            updateData.password = hashedPassword;
            
            console.log('Password updated for user:', req.params.id);
        }

        // Update user
        const user = await User.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, runValidators: true }
        ).select('-password');

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({
            message: 'User updated successfully',
            user
        });
    } catch (error) {
        console.error('Error updating user:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete user
router.delete('/:id', async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;