const ensureAuthorized = (user, allowedRoles, context) => {
  if (!user) {
    const error = new Error(context ? `${context} is required.` : "Authentication is required.");
    error.status = 401;
    throw error;
  }

  if (!allowedRoles.includes(user.role)) {
    const error = new Error(`This action requires one of the following roles: ${allowedRoles.join(", ")}.`);
    error.status = 403;
    throw error;
  }
};

const ensureAdmin = (user, context = "Administrator access") => {
  ensureAuthorized(user, ["admin"], context);
};

const RECOMMENDATION_APPROVE_PERMISSION = "ai:recommendation:approve";
const PREDICTION_READ_PERMISSION = "prediction:read";
const ANALYTICS_READ_PERMISSION = "analytics:read";
const WASTE_MEASUREMENT_READ_PERMISSION = "waste:measurement:read";
const WASTE_MEASUREMENT_CREATE_PERMISSION = "waste:measurement:create";

const hasPermission = (db, user, permission) => {
  if (!user || !db || typeof db.prepare !== "function") return false;
  try {
    const tableExists = db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'user_permissions'`).get();
    if (!tableExists) return false;
    return Boolean(db.prepare(`
      SELECT 1 FROM user_permissions WHERE user_id = ? AND permission = ?
    `).get(user.id, permission));
  } catch (_error) {
    return false;
  }
};

const canApproveRecommendations = (db, user) => Boolean(user && hasPermission(db, user, RECOMMENDATION_APPROVE_PERMISSION));

const ensureRecommendationApprover = (db, user) => {
  ensureAdmin(user, "Administrator access");
  if (!canApproveRecommendations(db, user)) {
    const error = new Error(`The ${RECOMMENDATION_APPROVE_PERMISSION} permission is required.`);
    error.status = 403;
    throw error;
  }
};

const canReadPredictions = (db, user) => Boolean(user && user.role === "admin" && hasPermission(db, user, PREDICTION_READ_PERMISSION));

const ensurePredictionRead = (db, user) => {
  ensureAdmin(user, "Administrator access");
  if (!canReadPredictions(db, user)) {
    const error = new Error(`The ${PREDICTION_READ_PERMISSION} permission is required.`);
    error.status = 403;
    throw error;
  }
};

const ensureAnalyticsRead = (db, user) => {
  ensureAdmin(user, "Administrator access");
  if (!hasPermission(db, user, ANALYTICS_READ_PERMISSION)) {
    const error = new Error(`The ${ANALYTICS_READ_PERMISSION} permission is required.`);
    error.status = 403;
    throw error;
  }
};

const ensureWasteMeasurementRead = (db, user) => {
  ensureAdmin(user, "Administrator access");
  if (!hasPermission(db, user, WASTE_MEASUREMENT_READ_PERMISSION)) {
    const error = new Error(`The ${WASTE_MEASUREMENT_READ_PERMISSION} permission is required.`);
    error.status = 403;
    throw error;
  }
};

const ensureWasteMeasurementCreate = (db, user) => {
  ensureAdmin(user, "Administrator access");
  if (!hasPermission(db, user, WASTE_MEASUREMENT_CREATE_PERMISSION)) {
    const error = new Error(`The ${WASTE_MEASUREMENT_CREATE_PERMISSION} permission is required.`);
    error.status = 403;
    throw error;
  }
};

const ensureCitizenOrAdmin = (user, context = "Citizen access") => {
  ensureAuthorized(user, ["citizen", "admin"], context);
};

const ensureCompanyOrAdmin = (user, context = "Company access") => {
  ensureAuthorized(user, ["company", "admin"], context);
};

module.exports = {
  ensureAuthorized,
  ensureAdmin,
  RECOMMENDATION_APPROVE_PERMISSION,
  PREDICTION_READ_PERMISSION,
  ANALYTICS_READ_PERMISSION,
  WASTE_MEASUREMENT_READ_PERMISSION,
  WASTE_MEASUREMENT_CREATE_PERMISSION,
  hasPermission,
  canApproveRecommendations,
  ensureRecommendationApprover,
  canReadPredictions,
  ensurePredictionRead,
  ensureAnalyticsRead,
  ensureWasteMeasurementRead,
  ensureWasteMeasurementCreate,
  ensureCitizenOrAdmin,
  ensureCompanyOrAdmin,
};
