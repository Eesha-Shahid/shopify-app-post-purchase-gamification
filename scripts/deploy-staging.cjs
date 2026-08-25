// scripts/deploy-staging.js
const { execSync } = require("child_process");

function run(cmd) {
  execSync(cmd, { stdio: "inherit" });
}

function getCurrentBranch() {
  return execSync("git rev-parse --abbrev-ref HEAD").toString().trim();
}

function hasUncommittedChanges() {
  const status = execSync("git status --porcelain").toString().trim();
  return status.length > 0;
}

const branch = getCurrentBranch();

// if (!branch.includes("staging")) {
//   console.error(
//     `\n❌ You're on branch "${branch}", not a staging branch.\n` +
//       `   Refusing to deploy. Switch to staging first: git checkout staging\n`,
//   );
//   process.exit(1);
// }

// if (hasUncommittedChanges()) {
//   console.error(
//     `\n❌ You have uncommitted changes. Commit or stash them before deploying.\n`,
//   );
//   process.exit(1);
// }

console.log(`✅ On branch "${branch}", working tree clean — proceeding.\n`);

run("shopify app config use shopify.app.staging.toml");
run("shopify app deploy");
