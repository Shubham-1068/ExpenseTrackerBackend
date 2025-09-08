import simpleSchema from "../models/simpleSchema.js";

async function analytics(req, res) {
  try {
    console.log('Analytics request body:', req.body);
    const { user_id, period = 'all', month, year } = req.body;
    
    if (!user_id) {
      return res.status(400).json({
        success: false,
        error: "User ID is required"
      });
    }

    // Get current month/year if not provided
    const currentDate = new Date();
    const currentMonth = month || currentDate.getMonth() + 1;
    const currentYear = year || currentDate.getFullYear();

    // Initialize analytics data
    const analyticsData = {
      user_id,
      period,
      month: currentMonth,
      year: currentYear,
      summary: {},
      categoryBreakdown: [],
      topCategories: [],
      monthlyTrends: [],
      paymentMethodBreakdown: []
    };

    // Get analytics data using simple schema
    const analyticsResult = await simpleSchema.getAnalytics(user_id, {
      startDate: period === 'monthly' ? `${currentYear}-${currentMonth.toString().padStart(2, '0')}-01` : null,
      endDate: period === 'monthly' ? `${currentYear}-${currentMonth.toString().padStart(2, '0')}-31` : null
    });
    
    if (!analyticsResult.summary || analyticsResult.summary.transactionCount === 0) {
      return res.status(200).json({
        success: true,
        data: {
          ...analyticsData,
          summary: {
            totalExpenses: 0,
            totalIncome: 0,
            netSavings: 0,
            transactionCount: 0
          },
          categoryBreakdown: { expense: [], income: [] },
          message: "No transactions found for this user"
        }
      });
    }

    // Process category breakdown
    const expenseCategories = [];
    const incomeCategories = [];
    const totalExpenses = analyticsResult.summary.totalExpenses;
    const totalIncome = analyticsResult.summary.totalIncome;

    Object.entries(analyticsResult.categoryBreakdown).forEach(([category, data]) => {
      if (data.type === 'expense') {
        expenseCategories.push({
          category,
          amount: data.total,
          count: data.count,
          percentage: totalExpenses > 0 ? (data.total / totalExpenses) * 100 : 0
        });
      } else if (data.type === 'income') {
        incomeCategories.push({
          category,
          amount: data.total,
          count: data.count,
          percentage: totalIncome > 0 ? (data.total / totalIncome) * 100 : 0
        });
      }
    });

    analyticsData.summary = {
      totalExpenses: analyticsResult.summary.totalExpenses,
      totalIncome: analyticsResult.summary.totalIncome,
      netSavings: analyticsResult.summary.netBalance,
      transactionCount: analyticsResult.summary.transactionCount
    };
    
    analyticsData.categoryBreakdown = {
      expense: expenseCategories.sort((a, b) => b.amount - a.amount),
      income: incomeCategories.sort((a, b) => b.amount - a.amount)
    };

    res.status(200).json({
      success: true,
      data: analyticsData
    });

  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to generate analytics"
    });
  }
}


// Helper function to get month name
function getMonthName(monthNumber) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return months[monthNumber - 1];
}

export default analytics;
