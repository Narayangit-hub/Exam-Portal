// Central JWT config with a safe fallback so the server never crashes
// with "secretOrPrivateKey must have a value" when .env is missing.
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
    ? process.env.JWT_SECRET
    : 'dev_default_secret_change_me_in_production';

const JWT_EXPIRES = process.env.JWT_EXPIRES || '7d';

if (!process.env.JWT_SECRET) {
  console.warn(
    '[auth] JWT_SECRET not set in .env — using insecure dev default. Set JWT_SECRET before deploying.'
  );
}

module.exports = { JWT_SECRET, JWT_EXPIRES };
