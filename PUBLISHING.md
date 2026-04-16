# Publishing autodoc-ai to npm

This guide walks through publishing for the first time and for every subsequent release.

---

## One-time setup

### 1. Create an npm account

Go to https://www.npmjs.com/signup and create a free account.

### 2. Create a publish token

1. Log in at npmjs.com → click your avatar → **Access Tokens**
2. Click **Generate New Token** → choose **Automation** (works with CI)
3. Copy the token — you won't see it again

### 3. Add the token to GitHub Secrets

In your GitHub repo:
1. **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**
3. Name: `NPM_TOKEN`, Value: paste the token
4. Save

---

## First publish (manual)

```bash
# 1. Login locally
npm login
# Enter your npm username, password, email, OTP if 2FA enabled

# 2. Check the package looks right
npm pack --dry-run

# 3. Publish
npm publish --access public
```

After publishing, anyone can install with:
```bash
npm install -g autodoc-ai
```

---

## Releasing a new version

### Option A — via GitHub UI (recommended)

1. Go to your repo → **Actions** → **Publish to npm**
2. Click **Run workflow**
3. Choose bump type: `patch` (bug fix), `minor` (new feature), `major` (breaking change)
4. Click **Run workflow**

The workflow will:
- Bump version in `package.json`
- Create a git commit + tag `v1.x.x`
- Push back to the repo
- Publish to npm

### Option B — local

```bash
# Bump and tag (choose patch/minor/major)
npm version patch

# Push the tag
git push --follow-tags

# Publish
npm publish --access public
```

---

## Versioning guide

| Change type         | Bump    | Example     |
|---------------------|---------|-------------|
| Bug fix             | `patch` | 1.0.0 → 1.0.1 |
| New feature (no breaking change) | `minor` | 1.0.1 → 1.1.0 |
| Breaking CLI change | `major` | 1.1.0 → 2.0.0 |

---

## Checking what's published

```bash
# See published versions
npm view autodoc-ai versions

# See latest
npm view autodoc-ai version

# Test install from npm
npm install -g autodoc-ai@latest
autodoc --version
```

---

## Unpublishing (emergency only)

```bash
# Within 72 hours of publish
npm unpublish autodoc-ai@1.0.0

# After 72 hours — deprecate instead
npm deprecate autodoc-ai@1.0.0 "Critical bug — upgrade to 1.0.1"
```

---

## Share with teammates (before publishing to npm)

If you want to share before publishing publicly:

```bash
# Pack a local tarball
npm pack
# Creates: autodoc-ai-1.0.0.tgz

# Teammates install from tarball
npm install -g ./autodoc-ai-1.0.0.tgz

# Or install directly from your GitHub repo
npm install -g github:your-username/autodoc-ai
```
