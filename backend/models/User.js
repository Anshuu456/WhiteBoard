const mongoose = require('mongoose');

// Simple schema — NO pre-save hook (password is hashed in the route directly)
const userSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: [true, 'Username is required'],
            trim: true,
            minlength: 2,
            maxlength: 30,
        },
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
