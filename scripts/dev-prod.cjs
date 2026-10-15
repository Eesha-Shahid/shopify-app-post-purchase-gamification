const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function getCurrentBranch() {
  return execSync("git rev-parse --abbrev-ref HEAD").toString().trim();
}

const branch = getCurrentBranch();

// if (!branch.includes("main")) {
//   console.error(
//     `\n❌ You're on branch "${branch}", not a main branch.\n` +
//       `   Switch to your main branch first: git checkout main\n`,
//   );
//   process.exit(1);
// }

const rootDir = process.cwd();
const prodEnvPath = path.join(rootDir, ".env.production");
const activeEnvPath = path.join(rootDir, ".env");
const backupEnvPath = path.join(rootDir, ".env.backup");

if (!fs.existsSync(prodEnvPath)) {
  console.error(`\n❌ .env.production not found at ${prodEnvPath}\n`);
  process.exit(1);
}

// Back up whatever .env currently has, so we can restore it afterward
// (protects against accidentally leaving production config active for
// a future `npm run dev` that expects production .env).
if (fs.existsSync(activeEnvPath)) {
  fs.copyFileSync(activeEnvPath, backupEnvPath);
}

fs.copyFileSync(prodEnvPath, activeEnvPath);
console.log(`✅ On branch "${branch}" — copied .env.production → .env\n`);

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
  execSync("shopify app config use shopify.app.toml", {
    stdio: "inherit",
  });
  execSync("shopify app dev --store shopxr-live-testing.myshopify.com", {
    stdio: "inherit",
  });
} catch (err) {
  process.exitCode = 1;
}
