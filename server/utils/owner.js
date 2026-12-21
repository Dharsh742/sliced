import crypto from 'node:crypto';

/**
 * "Private trips per device", with no login.
 *
 * The browser makes up a random ID the first time it opens Sliced, keeps it
 * in localStorage, and sends it on every request in the X-Owner-Id header.
 * Every trip remembers which IDs may see it (trip.ownerIds). The server only
 * ever returns trips whose ownerIds contain the caller's ID.
 *
 * A friend can join a trip through a share link that contains the trip's
 * secret shareCode; joining adds their device's ID to ownerIds.
 */

// A UUID (36 chars) or anything similar: letters, digits and dashes, 16-64 long
const OWNER_ID = /^[A-Za-z0-9-]{16,64}$/;

export function isValidOwnerId(id) {
  return typeof id === 'string' && OWNER_ID.test(id);
}

/** Can this device see / edit this trip? */
export function canAccess(trip, ownerId) {
  return Boolean(trip && ownerId && Array.isArray(trip.ownerIds) && trip.ownerIds.includes(ownerId));
}

/** Random, URL-safe secret for share links (10 chars ≈ 60 bits). */
export function newShareCode() {
  return crypto.randomBytes(8).toString('base64url').slice(0, 10);
}

/** Express middleware: reads the header and rejects requests without a valid one. */
export function requireOwner(req, res, next) {
  const id = req.get('X-Owner-Id');
  if (!isValidOwnerId(id)) {
    return res.status(400).json({ error: 'Missing device ID. Reload the page and try again.' });
  }
  req.ownerId = id;
  next();
}
