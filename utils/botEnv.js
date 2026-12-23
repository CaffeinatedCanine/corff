function getBotEnv() {
  const env = process.env.BOT_ENV;
  if (env !== "test" && env !== "prod") {
    throw new Error(
      `BOT_ENV must be set to "test" or "prod" in .env (got: ${JSON.stringify(env)}).`,
    );
  }
  return env;
}

// Reads NAME_TEST or NAME_PROD. There is deliberately no fallback to a plain
// NAME, so the test bot can never pick up a production value.
function getEnvVar(name) {
  return process.env[`${name}_${getBotEnv().toUpperCase()}`];
}

function getBotCredentials() {
  const env = getBotEnv();
  const token = getEnvVar("TOKEN");
  const clientId = getEnvVar("CLIENT_ID");

  const suffix = env.toUpperCase();
  const missing = [
    !token && `TOKEN_${suffix}`,
    !clientId && `CLIENT_ID_${suffix}`,
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(
      `Cannot start: BOT_ENV is "${env}" but ${missing.join(", ")} not set in .env.`,
    );
  }

  return { env, token, clientId };
}

// Keeps each bot's saved data separate. Production keeps the original file
// name; the test bot gets "<name>.test.json".
function getDataFileName(name) {
  return getBotEnv() === "prod" ? `${name}.json` : `${name}.test.json`;
}

module.exports = {
  getBotCredentials,
  getBotEnv,
  getDataFileName,
  getEnvVar,
};
