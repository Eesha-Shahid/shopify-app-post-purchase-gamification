const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function getCurrentBranch() {
  return execSync("git rev-parse --abbrev-ref HEAD").toString().trim();
}

const branch = getCurrentBranch();

if (branch.includes("staging") || branch.includes("main")) {
  console.error(
    `\n❌ You're on branch "${branch}", not a local branch.\n` +
      `   Switch to your local branch first: git checkout local\n`,
  );
  process.exit(1);
}

const rootDir = process.cwd();
const stagingEnvPath = path.join(rootDir, ".env.local");
const activeEnvPath = path.join(rootDir, ".env");
const backupEnvPath = path.join(rootDir, ".env.backup");

if (!fs.existsSync(stagingEnvPath)) {
  console.error(`\n❌ .env.local not found at ${stagingEnvPath}\n`);
  process.exit(1);
}

// Back up whatever .env currently has, so we can restore it afterward
// (protects against accidentally leaving staging config active for
// a future `npm run dev` that expects production .env).
if (fs.existsSync(activeEnvPath)) {
  fs.copyFileSync(activeEnvPath, backupEnvPath);
}

fs.copyFileSync(stagingEnvPath, activeEnvPath);
console.log(`✅ On branch "${branch}" — copied .env.local → .env\n`);

function restoreEnv() {
  if (fs.existsSync(backupEnvPath)) {
    fs.copyFileSync(backupEnvPath, activeEnvPath);
    fs.unlinkSync(backupEnvPath);
    console.log(`\n↩️  Restored original .env\n`);
  }
}

// Restore original .env when this script exits, however it exits
// (Ctrl+C, crash, or normal completion) — shopify app dev runs until
// you kill it, so this cleanup matters.
process.on("exit", restoreEnv);
process.on("SIGINT", () => process.exit());
process.on("SIGTERM", () => process.exit());

try {
  execSync("shopify app config use shopify.app.staging.toml", {
    stdio: "inherit",
  });
  execSync(
    "shopify app dev --store shopxr-post-purchase-games-staging.myshopify.com",
    { stdio: "inherit" },
  );
} catch (err) {
  process.exitCode = 1;
}
