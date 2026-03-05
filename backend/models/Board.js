const mongoose = require('mongoose');

const boardSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'Board title is required'],
            trim: true,
            maxlength: 60,
            default: 'Untitled Board',
        },
        roomId: {
            type: String,
            required: true,
        },
        // All drawing strokes serialized as JSON array
        strokes: {
            type: Array,
            default: [],
        },
        // Reference to the user who saved the board
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Board', boardSchema);
