require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { User, Department, Complaint, Notification } = require('./models');
const { protect, allow } = require('./middleware');
const ai = require('./ai');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => ['image/jpeg','image/png','image/webp'].includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error('Only JPEG, PNG and WebP images are allowed'))
});

const ok = (res, data, message) => res.json({ success: true, message, data });
const sign = user => jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

app.get('/api/health', (_req, res) => ok(res, { status: 'ok' }, 'CivicTrack API is healthy'));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password || password.length < 8) return res.status(400).json({ success: false, message: 'Name, email and an 8-character password are required' });
    if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ success: false, message: 'An account already exists with this email' });
    const user = await User.create({ name: name.trim(), email: email.toLowerCase(), password: await bcrypt.hash(password, 12), phone, role: 'citizen' });
    ok(res, { token: sign(user), user: await User.findById(user._id) }, 'Registration successful');
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() }).select('+password');
    if (!user || !(await bcrypt.compare(password || '', user.password))) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    if (!user.isActive) return res.status(403).json({ success: false, message: 'Account is inactive' });
    ok(res, { token: sign(user), user: await User.findById(user._id).populate('department') }, 'Login successful');
  } catch (error) { next(error); }
});

app.get('/api/auth/me', protect, async (req, res) => ok(res, req.user));

app.patch('/api/auth/me', protect, async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    if (name !== undefined && !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty' });
    }
    req.user.name = name?.trim() || req.user.name;
    req.user.phone = phone?.trim() || '';
    await req.user.save();
    ok(res, req.user, 'Profile updated');
  } catch (error) { next(error); }
});

app.get('/api/departments', protect, async (_req, res) => ok(res, await Department.find().sort({ name: 1 })));

app.get('/api/complaints/track/:trackingId', async (req, res, next) => {
  try {
    const complaint = await Complaint.findOne({ trackingId: req.params.trackingId })
      .populate('department', 'name code').populate('citizen', 'name').populate('history.updatedBy', 'name role');
    if (!complaint) return res.status(404).json({ success: false, message: 'No complaint found with this tracking ID' });
    ok(res, complaint);
  } catch (error) { next(error); }
});

app.post('/api/complaints', protect, allow('citizen', 'admin'), upload.array('images', 5), async (req, res, next) => {
  try {
    const { title, description, category, address, lat, lng } = req.body;
    if (!title?.trim() || !description?.trim() || !category) return res.status(400).json({ success: false, message: 'Title, description and category are required' });
    if (title.trim().length > 160 || description.trim().length > 5000) return res.status(400).json({ success: false, message: 'Title or description exceeds the allowed length' });
    const categories = ['Road damage','Water supply','Waste management','Streetlight failure','Drainage and sanitation','Electricity','Public safety','Other civic issues'];
    if (!categories.includes(category)) return res.status(400).json({ success: false, message: 'Invalid complaint category' });
    if (lat !== undefined && lat !== '' && (Number(lat) < -90 || Number(lat) > 90)) return res.status(400).json({ success: false, message: 'Latitude must be between -90 and 90' });
    if (lng !== undefined && lng !== '' && (Number(lng) < -180 || Number(lng) > 180)) return res.status(400).json({ success: false, message: 'Longitude must be between -180 and 180' });
    const classification = ai.classify(description);
    const location = { address: address || '', coordinates: { lat: lat ? Number(lat) : undefined, lng: lng ? Number(lng) : undefined } };
    const candidates = await Complaint.find({ status: { $nin: ['Resolved','Citizen Verified','Rejected'] } }).limit(500);
    let duplicate = null;
    for (const existing of candidates) {
      const textScore = ai.textSimilarity(description, existing.description);
      const geoKm = ai.distanceKm(location.coordinates, existing.location?.coordinates);
      if (textScore >= 0.42 && geoKm <= 2) { duplicate = existing; break; }
    }
    const relatedCount = duplicate ? 1 : candidates.filter(c => ai.textSimilarity(description, c.description) >= 0.25).length;
    const priority = ai.priority(description, relatedCount);
    const trackingId = `CT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const department = await Department.findOne({ categories: category });
    const complaint = await Complaint.create({
      trackingId, citizen: req.user._id, title: title.trim(), description: description.trim(), category,
      priority, location, department: department?._id,
      deadline: new Date(Date.now() + (department?.resolutionDays || 7) * 86400000),
      images: (req.files || []).map(file => ({ url: `/uploads/${file.filename}`, originalName: file.originalname })),
      ai: {
        summary: ai.summarize(description),
        category: classification.category,
        explanation: duplicate
          ? `Local NLP matched ${Math.round(ai.textSimilarity(description, duplicate.description) * 100)}% text overlap within 2 km. The complaint is linked for duplicate monitoring.`
          : `Local transparent NLP matched the category using keywords (${classification.matches.join(', ') || 'none'}). Priority factors include severity language and ${relatedCount} related complaint(s).`
      },
      history: [{ previousStatus: null, newStatus: 'Submitted', updatedBy: req.user._id, remarks: 'Complaint submitted' }]
    });
    if (duplicate) complaint.ai.duplicateOf = duplicate._id;
    await complaint.save();
    if (duplicate) await Notification.create({ recipient: req.user._id, type: 'duplicate', title: 'Possible duplicate detected', message: `This complaint may relate to ${duplicate.trackingId}.`, complaint: complaint._id });
    ok(res, complaint, 'Complaint submitted successfully');
  } catch (error) { next(error); }
});

app.get('/api/complaints', protect, async (req, res, next) => {
  try {
    const { status, category, priority, search, page = 1, limit = 10 } = req.query;
    const filter = {};
    if (req.user.role === 'citizen') filter.citizen = req.user._id;
    if (req.user.role === 'officer') filter.assignedOfficer = req.user._id;
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (priority) filter.priority = priority;
    if (search) {
      const escapedSearch = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const expression = new RegExp(escapedSearch, 'i');
      filter.$or = [{ title: expression }, { trackingId: expression }, { description: expression }];
    }
    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      Complaint.find(filter).populate('department', 'name').populate('assignedOfficer', 'name').populate('citizen', 'name').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Complaint.countDocuments(filter)
    ]);
    ok(res, { items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) { next(error); }
});

app.get('/api/complaints/:id', protect, async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id).populate('citizen department assignedOfficer', 'name email role');
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
    if (req.user.role === 'citizen' && !complaint.citizen._id.equals(req.user._id)) return res.status(403).json({ success: false, message: 'Not authorized' });
    ok(res, complaint);
  } catch (error) { next(error); }
});

app.patch('/api/complaints/:id/assign', protect, allow('admin'), async (req, res, next) => {
  try {
    const { departmentId, officerId, priority } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
    const department = await Department.findById(departmentId);
    if (department) complaint.department = department._id;
    if (officerId) complaint.assignedOfficer = officerId;
    if (priority) complaint.priority = priority;
    const previous = complaint.status;
    complaint.status = 'Assigned';
    complaint.history.push({ previousStatus: previous, newStatus: 'Assigned', updatedBy: req.user._id, remarks: 'Complaint assigned to department' });
    await complaint.save();
    await Notification.create({ recipient: complaint.citizen, type: 'assignment', title: 'Complaint assigned', message: `${complaint.trackingId} has been assigned for review.`, complaint: complaint._id });
    ok(res, complaint, 'Complaint assigned');
  } catch (error) { next(error); }
});

app.patch('/api/complaints/:id/status', protect, allow('officer', 'admin'), upload.array('resolutionEvidence', 5), async (req, res, next) => {
  try {
    const { status, remarks } = req.body;
    const allowed = ['Under Review','Assigned','In Progress','Resolved','Rejected','Reopened'];
    if (!allowed.includes(status)) return res.status(400).json({ success: false, message: 'Invalid status' });
    if (status === 'Resolved' && (!req.files || req.files.length === 0)) return res.status(400).json({ success: false, message: 'Resolution evidence is required when resolving a complaint' });
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
    if (req.user.role === 'officer' && !complaint.assignedOfficer?.equals(req.user._id)) return res.status(403).json({ success: false, message: 'Complaint is not assigned to you' });
    const previous = complaint.status;
    complaint.status = status;
    complaint.history.push({ previousStatus: previous, newStatus: status, updatedBy: req.user._id, remarks: remarks || `Status changed to ${status}` });
    if (status === 'Resolved') complaint.resolutionEvidence = (req.files || []).map(file => ({ url: `/uploads/${file.filename}`, originalName: file.originalname }));
    await complaint.save();
    await Notification.create({ recipient: complaint.citizen, type: 'status', title: `Complaint ${status.toLowerCase()}`, message: `${complaint.trackingId}: ${remarks || `Status changed to ${status}`}`, complaint: complaint._id });
    ok(res, complaint, 'Status updated');
  } catch (error) { next(error); }
});

app.patch('/api/complaints/:id/verify', protect, allow('citizen'), async (req, res, next) => {
  try {
    const { action, remarks } = req.body;
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found' });
    if (!complaint.citizen.equals(req.user._id)) return res.status(403).json({ success: false, message: 'Not authorized' });
    if (complaint.status !== 'Resolved') return res.status(400).json({ success: false, message: 'Only resolved complaints can be verified' });
    const previous = complaint.status;
    if (action === 'verify') {
      complaint.status = 'Citizen Verified';
      complaint.verification = { verified: true, verifiedAt: new Date(), remarks: remarks || '' };
    } else if (action === 'reopen') {
      complaint.status = 'Reopened';
      complaint.verification = { verified: false, reopenedReason: remarks || 'Citizen reported the issue unresolved' };
    } else return res.status(400).json({ success: false, message: 'Action must be verify or reopen' });
    complaint.history.push({ previousStatus: previous, newStatus: complaint.status, updatedBy: req.user._id, remarks: remarks || complaint.status });
    await complaint.save();
    ok(res, complaint, action === 'verify' ? 'Resolution verified' : 'Complaint reopened');
  } catch (error) { next(error); }
});

app.get('/api/notifications', protect, async (req, res) => {
  const items = await Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(50);
  ok(res, items);
});

app.patch('/api/notifications/:id/read', protect, async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { read: true }, { new: true });
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
    ok(res, notification);
  } catch (error) { next(error); }
});

app.get('/api/analytics', protect, allow('admin', 'officer', 'citizen'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') filter.citizen = req.user._id;
    if (req.user.role === 'officer') filter.assignedOfficer = req.user._id;
    const all = await Complaint.find(filter).populate('department', 'name');
    const count = status => all.filter(c => c.status === status).length;
    const categoryDistribution = [...new Set(all.map(c => c.category))].map(name => ({ name, value: all.filter(c => c.category === name).length }));
    const priorityDistribution = ['Critical','High','Medium','Low'].map(name => ({ name, value: all.filter(c => c.priority === name).length }));
    const statusDistribution = ['Submitted','Under Review','Assigned','In Progress','Resolved','Citizen Verified','Rejected','Reopened'].map(name => ({ name, value: all.filter(c => c.status === name).length }));
    const departmentMap = {};
    all.forEach(c => { const name = c.department?.name || 'Unassigned'; departmentMap[name] = (departmentMap[name] || 0) + 1; });
    const departmentDistribution = Object.entries(departmentMap).map(([name, value]) => ({ name, value }));
    const monthlyMap = {};
    all.forEach(c => { const key = new Date(c.createdAt).toLocaleString('en-US', { month: 'short' }); monthlyMap[key] = (monthlyMap[key] || 0) + 1; });
    const monthlyTrends = Object.entries(monthlyMap).map(([name, value]) => ({ name, value }));
    const resolved = all.filter(c => ['Resolved','Citizen Verified'].includes(c.status));
    const resolutionTimes = resolved.map(c => Math.max(0, (new Date(c.updatedAt) - new Date(c.createdAt)) / 86400000));
    const averageResolutionDays = resolutionTimes.length ? Number((resolutionTimes.reduce((a,b) => a+b, 0) / resolutionTimes.length).toFixed(1)) : 0;
    ok(res, {
      totals: {
        total: all.length,
        pending: all.filter(c => ['Submitted','Under Review','Assigned'].includes(c.status)).length,
        progress: count('In Progress'),
        resolved: count('Resolved') + count('Citizen Verified'),
        unresolved: all.filter(c => !['Resolved','Citizen Verified','Rejected'].includes(c.status)).length,
        critical: all.filter(c => c.priority === 'Critical').length
      },
      categoryDistribution, priorityDistribution, statusDistribution, departmentDistribution, monthlyTrends, averageResolutionDays,
      hotspots: all.filter(c => c.location?.coordinates?.lat != null).map(c => ({ trackingId: c.trackingId, category: c.category, lat: c.location.coordinates.lat, lng: c.location.coordinates.lng, priority: c.priority }))
    });
  } catch (error) { next(error); }
});

app.get('/api/users', protect, allow('admin'), async (_req, res) => ok(res, await User.find().populate('department', 'name').sort({ createdAt: -1 })));

app.patch('/api/users/:id', protect, allow('admin'), async (req, res, next) => {
  try {
    const { role, department, isActive } = req.body;
    const updates = {
      ...(role && { role }),
      ...(typeof department === 'string' && { department: department || null }),
      ...(typeof isActive === 'boolean' && { isActive })
    };
    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).populate('department', 'name');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    ok(res, user, 'User updated');
  } catch (error) { next(error); }
});

app.post('/api/escalations/run', protect, allow('admin'), async (req, res, next) => {
  try {
    const overdue = await Complaint.find({ deadline: { $lt: new Date() }, status: { $nin: ['Resolved','Citizen Verified','Rejected'] } });
    const admins = await User.find({ role: 'admin', isActive: true });
    for (const complaint of overdue) {
      complaint.escalations.push({ level: complaint.escalations.length + 1, reason: 'Complaint exceeded its resolution deadline', escalatedBy: req.user._id });
      await complaint.save();
      await Notification.insertMany(admins.map(admin => ({
        recipient: admin._id,
        type: 'escalation',
        title: 'Overdue complaint escalated',
        message: `${complaint.trackingId} exceeded its resolution deadline.`,
        complaint: complaint._id
      })));
    }
    ok(res, { escalated: overdue.length }, 'Escalation check completed');
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ success: false, message: error.message });
  console.error(error);
  res.status(error.status || 500).json({ success: false, message: error.message || 'Server error' });
});

async function start() {
  const uri = process.env.MONGODB_URI;
  await mongoose.connect(uri);
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`CivicTrack API listening on http://localhost:${port}`));
}

if (require.main === module) start().catch(error => { console.error('Failed to start:', error.message); process.exit(1); });
module.exports = app;
