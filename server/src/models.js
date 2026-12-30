const mongoose = require('mongoose');

const historySchema = new mongoose.Schema({
  previousStatus: String,
  newStatus: { type: String, required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  remarks: String,
  timestamp: { type: Date, default: Date.now }
});

const escalationSchema = new mongoose.Schema({
  level: { type: Number, default: 1 },
  reason: String,
  escalatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  timestamp: { type: Date, default: Date.now }
});

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['citizen', 'officer', 'admin'], default: 'citizen' },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  phone: String,
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

const departmentSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  code: { type: String, required: true, unique: true },
  categories: [String],
  resolutionDays: { type: Number, default: 7 }
}, { timestamps: true });

const complaintSchema = new mongoose.Schema({
  trackingId: { type: String, unique: true, index: true },
  citizen: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, required: true, enum: ['Road damage','Water supply','Waste management','Streetlight failure','Drainage and sanitation','Electricity','Public safety','Other civic issues'] },
  status: { type: String, enum: ['Submitted','Under Review','Assigned','In Progress','Resolved','Citizen Verified','Rejected','Reopened'], default: 'Submitted', index: true },
  priority: { type: String, enum: ['Critical','High','Medium','Low'], default: 'Medium', index: true },
  location: {
    address: String,
    coordinates: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 }
    }
  },
  images: [{ url: String, originalName: String }],
  resolutionEvidence: [{ url: String, originalName: String }],
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  assignedOfficer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  ai: {
    method: { type: String, default: 'Local transparent NLP fallback' },
    category: String,
    summary: String,
    explanation: String,
    duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' }
  },
  deadline: Date,
  history: [historySchema],
  escalations: [escalationSchema],
  verification: {
    verified: { type: Boolean, default: false },
    verifiedAt: Date,
    remarks: String,
    reopenedReason: String
  }
}, { timestamps: true });

complaintSchema.index({ 'location.coordinates.lat': 1, 'location.coordinates.lng': 1 });
complaintSchema.index({ title: 'text', description: 'text' });

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, default: 'info' },
  title: String,
  message: String,
  complaint: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' },
  read: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = {
  User: mongoose.model('User', userSchema),
  Department: mongoose.model('Department', departmentSchema),
  Complaint: mongoose.model('Complaint', complaintSchema),
  Notification: mongoose.model('Notification', notificationSchema)
};
