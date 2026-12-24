"""A data ág betöltő és mentő szkriptjeinek adatvédelmi tesztje, helyi (ideiglenes) git-tárakkal, hálózat nélkül.
Futtatás:  python -I tests/test_data_scripts.py      (Windowson a GitHub Desktop vagy a Git for Windows héját keresi; GF_BASH felülírja)
"""
import glob
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

SCRIPTS = pathlib.Path(__file__).resolve().parent.parent / "scripts"


def find_tools():
    git = shutil.which("git")
    bash = os.environ.get("GF_BASH")
    if os.name == "nt":
        roots = sorted(glob.glob(os.path.expandvars(r"%LOCALAPPDATA%\GitHubDesktop\app-*\resources\app\git")), reverse=True)
        roots += [r"C:\Program Files\Git"]
        for r in roots:
            sh = [p for p in (os.path.join(r, "bin", "bash.exe"), os.path.join(r, "usr", "bin", "sh.exe")) if os.path.exists(p)]
            if sh and os.path.exists(os.path.join(r, "cmd", "git.exe")):
                return os.path.join(r, "cmd", "git.exe"), bash or sh[0], r
        return git, bash, None
    return git, bash or shutil.which("bash"), None


GIT, BASH, ROOT = find_tools()
if not GIT or not BASH:
    print("KIMARAD: nincs git és bash; a data ág szkriptjeit a CI (Linux) ellenőrzi.")
    sys.exit(0)

tmp = pathlib.Path(tempfile.mkdtemp(prefix="gf-data-"))
env = dict(os.environ, GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=str(tmp / "gitconfig"), DATA_RETRY_SECONDS="0",
           GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@example.invalid", GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@example.invalid")
if ROOT:
    env["PATH"] = os.pathsep.join([os.path.join(ROOT, d) for d in (r"cmd", r"usr\bin", r"ucrt64\bin", r"mingw64\bin")] + [env.get("PATH", "")])
(tmp / "gitconfig").write_text("[core]\n\tautocrlf = false\n", encoding="utf-8")


def git(cwd, *a):
    return subprocess.run([GIT, *a], cwd=cwd, env=env, check=True, capture_output=True, text=True, encoding="utf-8").stdout.strip()


def script(cwd, name, *a, **extra):
    return subprocess.run([BASH, f"scripts/{name}", *a], cwd=cwd, env=dict(env, **extra), capture_output=True, text=True, encoding="utf-8", errors="replace")


def write(p, text):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8", newline="\n")


# kiinduló tár: main ág app/scripts-szel, data ág a tárolt adatokkal
origin = tmp / "origin.git"
subprocess.run([GIT, "init", "-q", "--bare", str(origin)], env=env, check=True)
seed = tmp / "seed"
subprocess.run([GIT, "init", "-q", "-b", "data", str(seed)], env=env, check=True)
write(seed / "history.json", '{"v": "eredeti"}')
write(seed / "hist" / "manifest.json", '{"years": [2025, 2026]}')
git(seed, "add", "-A")
git(seed, "commit", "-q", "-m", "data 1")
git(seed, "push", "-q", origin.as_posix(), "data")
work = tmp / "work"
subprocess.run([GIT, "init", "-q", "-b", "main", str(work)], env=env, check=True)
for n in ("load_data.sh", "save_data.sh"):
    write(work / "app" / "scripts" / n, (SCRIPTS / n).read_text(encoding="utf-8"))
git(work, "add", "-A")
git(work, "commit", "-q", "-m", "kód")
git(work, "remote", "add", "origin", origin.as_posix())
app = work / "app"

r = script(app, "load_data.sh", "history.json", "hist", "nincs.json")
assert r.returncode == 0, r.stdout + r.stderr
assert (app / "history.json").read_text(encoding="utf-8") == '{"v": "eredeti"}' and (app / "hist" / "manifest.json").exists()
assert "Nincs a data ágon: nincs.json" in r.stdout
print("1 OK  betöltés")

# 2. a kiszolgáló nem érhető el: hiba, a futás nem mehet tovább üres tárral
git(work, "remote", "set-url", "origin", (tmp / "nincs-ilyen.git").as_posix())
r = script(app, "load_data.sh", "history.json")
assert r.returncode == 1 and "nem tölthető le" in r.stdout, (r.returncode, r.stdout, r.stderr)
print("2 OK  letöltési hiba -> megáll")

# 3. még nincs data ág: nem hiba
empty = tmp / "empty.git"
subprocess.run([GIT, "init", "-q", "--bare", str(empty)], env=env, check=True)
git(work, "remote", "set-url", "origin", empty.as_posix())
r = script(app, "load_data.sh", "history.json")
assert r.returncode == 0 and "Még nincs data ág" in r.stdout, (r.returncode, r.stdout, r.stderr)
print("3 OK  nincs data ág -> rendben")

# 4. squash előtt mentés-címke; a második mentés ugyanazon a napon nem írja felül az első állapotot
git(work, "remote", "set-url", "origin", origin.as_posix())


def stored(ref, path):
    git(work, "fetch", "-q", "origin", ref)
    return git(work, "show", f"FETCH_HEAD:{path}")


for content in ('{"v": "uj"}', '{"v": "legujabb"}'):
    write(app / "history.json", content)
    r = script(app, "save_data.sh", "history.json", DATA_SQUASH="1", DATA_MSG="teszt")
    assert r.returncode == 0, r.stdout + r.stderr
assert stored("data", "history.json") == '{"v": "legujabb"}'
assert stored("data", "hist/manifest.json") == '{"years": [2025, 2026]}', "a többi fájl megmarad"
git(work, "fetch", "-q", "origin", "data")
assert git(work, "rev-list", "--count", "FETCH_HEAD") == "1", "a data ág egy commitra van összevonva"
tags = git(work, "ls-remote", "--tags", "origin").split()
tag = [t for t in tags if t.startswith("refs/tags/data-backup-")]
assert len(tag) == 1 and stored(tag[0], "history.json") == '{"v": "eredeti"}', tags
print("4 OK  squash előtti mentés:", tag[0])

shutil.rmtree(tmp, ignore_errors=True)
print("MINDEN TESZT ÁTMENT")
