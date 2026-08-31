const Collection = require('../models/Collection');
const Robot = require('../models/Robot');

/** GET /api/dashboard - everything the dashboard page needs in one call */
async function getDashboardData(req, res) {
  try {
    const robots = await Robot.find().sort({ robotId: 1 });

    const totalCollections = await Collection.countDocuments();
    const completed = await Collection.countDocuments({ status: 'COMPLETED' });
    const pending = await Collection.countDocuments({
      status: { $nin: ['COMPLETED', 'FAILED'] }
    });

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const collectedToday = await Collection.countDocuments({
      status: 'COMPLETED',
      completedAt: { $gte: startOfToday }
    });

    const weightAgg = await Collection.aggregate([
      { $match: { status: 'COMPLETED' } },
      { $group: { _id: null, totalWeight: { $sum: '$weight' } } }
    ]);
    const totalWasteKg = weightAgg[0]?.totalWeight || 0;

    const categoryAgg = await Collection.aggregate([
      { $match: { status: 'COMPLETED', category: { $ne: null } } },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);
    const wasteByCategory = categoryAgg.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

    const recentCollections = await Collection.find()
      .sort({ createdAt: -1 })
      .limit(10);

    return res.status(200).json({
      robots,
      stats: {
        totalCollections,
        completed,
        pending,
        collectedToday,
        totalWasteKg: Number(totalWasteKg.toFixed(2)),
        wasteByCategory
      },
      recentCollections
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to load dashboard data.' });
  }
}

/** GET /api/analytics - lightweight breakdowns for extra charts/visuals */
async function getAnalytics(req, res) {
  try {
    const categoryAgg = await Collection.aggregate([
      { $match: { status: 'COMPLETED', category: { $ne: null } } },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const dailyAgg = await Collection.aggregate([
      { $match: { status: 'COMPLETED', completedAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    return res.status(200).json({
      byCategory: categoryAgg.map((row) => ({ category: row._id, count: row.count })),
      byDay: dailyAgg.map((row) => ({ date: row._id, count: row.count }))
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to load analytics.' });
  }
}

module.exports = { getDashboardData, getAnalytics };
