const { execSync } = require("child_process");

function run(cmd) {
  execSync(cmd, { stdio: "inherit" });
}

function getCurrentBranch() {
  return execSync("git rev-parse --abbrev-ref HEAD").toString().trim();
}

function hasUncommittedChanges() {
  return execSync("git status --porcelain").toString().trim().length > 0;
}

const branch = getCurrentBranch();

if (branch !== "main") {
  console.error(
    `\n❌ You're on branch "${branch}", not "main".\n` +
      `   Refusing to deploy to production from a non-main branch.\n`,
  );
  process.exit(1);
}

if (hasUncommittedChanges()) {
  console.error(
    `\n❌ You have uncommitted changes. Commit or stash them first.\n`,
  );
  process.exit(1);
}

console.log(`✅ On "main", working tree clean — proceeding.\n`);

run("shopify app config use shopify.app.toml");
run("shopify app deploy");
