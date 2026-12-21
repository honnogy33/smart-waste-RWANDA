const { randomBytes } = require("node:crypto");
const { HORIZONS, readPredictionHistory } = require("./predictionDataService");

const MODEL_VERSION = "daily-report-moving-average-v1";
const shiftIsoDate = (isoDate, dayDelta) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + dayDelta)).toISOString().slice(0, 10);
};

const roundExpectedCount = (value) => Math.round(value * 100) / 100;

const generatePrediction = (db, currentUser, params = {}) => {
  const history = readPredictionHistory(db, currentUser, params);
  const { filters, trainingWindow } = history;
  const generatedAt = new Date().toISOString();
  const today = generatedAt.slice(0, 10);
  const requiredHistory = {
    calendarDays: filters.minimumCalendarDays,
    activeDays: filters.minimumActiveDays,
  };
  const hasEnoughHistory = trainingWindow.calendarDays >= requiredHistory.calendarDays &&
    trainingWindow.activeDays >= requiredHistory.activeDays;

  let baselineDailyAverage = null;
  let predictedQuantity = null;
  if (hasEnoughHistory) {
    const averageStart = shiftIsoDate(trainingWindow.endDate, -(filters.averageWindowDays - 1));
    const recentCounts = history.dailyHistory.filter((entry) => entry.date >= averageStart && entry.date <= trainingWindow.endDate);
    const observedTotal = recentCounts.reduce((total, entry) => total + entry.reportCount, 0);
    baselineDailyAverage = observedTotal / filters.averageWindowDays;
    predictedQuantity = roundExpectedCount(baselineDailyAverage * filters.days);
  }

  const status = hasEnoughHistory ? "BASELINE" : "INSUFFICIENT_DATA";
  const note = hasEnoughHistory
    ? "Baseline forecast of reported waste-request counts using a trailing daily moving average; this is not a mass or volume forecast and is not an ML model."
    : history.totalReports === 0
      ? "No matching historical waste-request records are available for the selected scope and lookback window."
      : `Insufficient history for a ${filters.horizon} baseline: requires at least ${requiredHistory.calendarDays} calendar days and ${requiredHistory.activeDays} active reporting days; found ${trainingWindow.calendarDays} calendar days and ${trainingWindow.activeDays} active days.`;

  return {
    predictionId: `pred-${randomBytes(8).toString("hex")}`,
    locationScope: history.locationScope,
    locationType: history.locationScope.type,
    locationId: history.locationScope.id,
    wasteType: history.wasteType,
    forecastDate: shiftIsoDate(today, filters.days),
    forecastHorizon: filters.horizon,
    predictedQuantity,
    baselineDailyAverage: baselineDailyAverage === null ? null : roundExpectedCount(baselineDailyAverage),
    unit: history.unit,
    lowerBound: null,
    upperBound: null,
    modelVersion: MODEL_VERSION,
    dataAsOf: history.dataAsOf,
    trainingWindow: {
      ...trainingWindow,
      minimumCalendarDays: requiredHistory.calendarDays,
      minimumActiveDays: requiredHistory.activeDays,
      averageWindowDays: filters.averageWindowDays,
    },
    features: ["reported_request_count", "created_at", "location_scope", "waste_type"],
    confidence: null,
    status,
    dataState: history.dataState,
    source: history.source,
    freshness: history.freshness,
    history: history.dailyHistory,
    availableFilters: history.availableFilters,
    generatedAt,
    note,
  };
};

module.exports = { generatePrediction };
