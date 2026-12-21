import mongoose from 'mongoose';

const { Schema } = mongoose;

// A friend on the trip. upiId is optional and used for "Pay via UPI".
const participantSchema = new Schema({
  name: { type: String, required: true, trim: true },
  upiId: { type: String, trim: true, default: '' },
});

// One dish on an itemized restaurant bill (prices stored in paise).
const itemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    pricePaise: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, default: 0, min: 0 },
    sharedBy: [{ type: Schema.Types.ObjectId, required: true }],
  },
  { _id: false }
);

// How much one person owes for one expense (computed by splitMath on the server).
const shareSchema = new Schema(
  {
    participant: { type: Schema.Types.ObjectId, required: true },
    amount: { type: Number, required: true }, // paise
  },
  { _id: false }
);

const expenseSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'other' },
    paidBy: { type: Schema.Types.ObjectId, required: true },
    splitType: { type: String, enum: ['equal', 'subset', 'itemized'], required: true },
    total: { type: Number, required: true }, // paise
    participants: [{ type: Schema.Types.ObjectId }], // equal / subset
    items: [itemSchema], // itemized only
    shares: [shareSchema], // always filled, always sums to total
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// A repayment between two friends ("Diya paid Aarav ₹88").
const paymentSchema = new Schema(
  {
    from: { type: Schema.Types.ObjectId, required: true },
    to: { type: Schema.Types.ObjectId, required: true },
    amount: { type: Number, required: true, min: 1 }, // paise
    note: { type: String, default: '' },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const tripSchema = new Schema(
  {
    // Privacy (see utils/owner.js): device IDs allowed to see this trip,
    // the device that created it, and the secret code used in share links.
    // Old trips created before this existed have no ownerIds, so nobody sees them.
    ownerIds: { type: [String], index: true, default: [] },
    createdBy: { type: String, default: '' },
    shareCode: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    destination: { type: String, trim: true, default: '' },
    participants: [participantSchema],
    expenses: [expenseSchema],
    payments: [paymentSchema],
  },
  { timestamps: true }
);

export default mongoose.model('Trip', tripSchema);
