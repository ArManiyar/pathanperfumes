export class HttpError extends Error {
  /** `code` is a short machine-readable reason the React app can act on (e.g. NOT_VERIFIED). */
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

/** Express error middleware: turns HttpErrors and MySQL errors into clean JSON. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.status) return res.status(err.status).json({ error: err.message, ...(err.code && { code: err.code }) });
  switch (err.code) {
    case "ER_DUP_ENTRY": // 1062 unique violation
      return res.status(409).json({ error: "Duplicate value (slug, SKU or email already exists)" });
    case "ER_CHECK_CONSTRAINT_VIOLATED": // 3819
    case "ER_BAD_NULL_ERROR": // 1048
    case "ER_NO_REFERENCED_ROW_2": // 1452 foreign key: parent row missing
    case "ER_DATA_TOO_LONG": // 1406
    case "ER_TRUNCATED_WRONG_VALUE": // 1292
    case "ER_WARN_DATA_OUT_OF_RANGE": // 1264
    case "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": // 1366
      return res.status(400).json({ error: "Invalid data" });
    case "ECONNREFUSED":
    case "ETIMEDOUT":
    case "PROTOCOL_CONNECTION_LOST":
    case "ER_CON_COUNT_ERROR":
      console.error(err);
      return res.status(503).json({ error: "Database unavailable, try again shortly" });
    default:
      console.error(err);
      return res.status(500).json({ error: "Something went wrong" });
  }
}
