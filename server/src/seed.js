require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Department, Complaint } = require('./models');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([User.deleteMany({}), Department.deleteMany({}), Complaint.deleteMany({})]);
  const departments = await Department.insertMany([
    { name: 'Roads & Infrastructure', code: 'RDI', categories: ['Road damage','Public safety'], resolutionDays: 5 },
    { name: 'Water & Drainage', code: 'WDG', categories: ['Water supply','Drainage and sanitation'], resolutionDays: 4 },
    { name: 'Sanitation Services', code: 'SAN', categories: ['Waste management','Drainage and sanitation'], resolutionDays: 3 },
    { name: 'Electrical Services', code: 'ELE', categories: ['Streetlight failure','Electricity'], resolutionDays: 2 },
    { name: 'Public Safety Unit', code: 'PSU', categories: ['Public safety','Other civic issues'], resolutionDays: 7 }
  ]);
  const password = await bcrypt.hash('Civic@123', 12);
  const citizen = await User.create({ name: 'Demo Citizen', email: 'citizen@civictrack.demo', password, role: 'citizen', phone: '9876543210' });
  const admin = await User.create({ name: 'System Administrator', email: 'admin@civictrack.demo', password, role: 'admin' });
  const officer = await User.create({ name: 'Priya Kumar', email: 'officer@civictrack.demo', password, role: 'officer', department: departments[0]._id });
  const samples = [
    ['Large pothole near central market', 'A deep pothole is causing accidents near the central market bus stop.', 'Road damage', 'Critical', 'In Progress', 13.0827, 80.2707],
    ['Streetlight not working', 'The streetlight has failed and the road remains dark after sunset.', 'Streetlight failure', 'High', 'Assigned', 13.0878, 80.2785],
    ['Overflowing waste bin', 'Garbage is overflowing from the bin and creating a sanitation problem.', 'Waste management', 'Medium', 'Submitted', 13.0808, 80.2603],
    ['Main pipeline water leak', 'A major water pipe leak is flooding the residential street.', 'Water supply', 'Critical', 'Under Review', 13.0765, 80.2586],
    ['Drain blocked after rain', 'The roadside drain is completely blocked and water has started overflowing.', 'Drainage and sanitation', 'High', 'Resolved', 13.0901, 80.2741]
  ];
  for (const [title, description, category, priority, status, lat, lng] of samples) {
    const dept = departments.find(d => d.categories.includes(category));
    await Complaint.create({
      trackingId: `CT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`,
      citizen: citizen._id, title, description, category, priority, status, department: dept?._id,
      assignedOfficer: status === 'Submitted' ? undefined : officer._id,
      location: { address: 'Chennai, Tamil Nadu', coordinates: { lat, lng } },
      deadline: new Date(Date.now() + 5 * 86400000),
      ai: { method: 'Local transparent NLP fallback', summary: description, explanation: `Local keyword and severity analysis identified ${category} and ${priority} priority.` },
      history: [{ previousStatus: null, newStatus: 'Submitted', updatedBy: citizen._id, remarks: 'Complaint submitted' }]
    });
  }
  console.log('Seed complete');
  console.log('Accounts: citizen@civictrack.demo | admin@civictrack.demo | officer@civictrack.demo');
  console.log('Password for all accounts: Civic@123');
  await mongoose.disconnect();
}

seed().catch(error => { console.error(error); process.exit(1); });
