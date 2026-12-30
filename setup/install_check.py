#!/usr/bin/env python3
"""Checks of install.sh and install.ps1: python3 setup/install_check.py (needs no network, installs nothing).

Both scripts run from a copy, in a temporary folder, with stand-ins for python, git and herdr-app that only write
down how they were called. install.sh is checked with sh (not on Windows), install.ps1 with pwsh or powershell when
one is on the PATH. The user PATH merge gets a stand-in registry key: the real one is never opened.
"""
import gzip
import http.server
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
WINDOWS = os.name == "nt"
# After --mods too: a value left out never lets an install through (configure.py answers).
LOOKS = ([], ["--lang", "fr"], ["--mods"]), ("-h", "--help", "--list", "--doctor")


def stand_in(folder, name, batch):
    if batch:
        # python -c is a version probe: install.ps1 reads its "1".
        body = f'@echo off\r\nif "%~1"=="-c" (echo 1& exit /b 0)\r\necho {name} %*>>"%CALLS%"\r\nexit /b %CODE%\r\n'
        (folder / f"{name}.cmd").write_bytes(body.encode())  # its CRLF as they are
    else:
        probe = 'echo 1; exit 0' if WINDOWS or name != "python3" else 'exit 0'
        (folder / name).write_text(f'#!/bin/sh\n[ "$1" = -c ] && {{ {probe}; }}\necho "{name} $*" >> "$CALLS"\nexit $CODE\n')
        (folder / name).chmod(0o755)


def run(tmp, command, args, code=0, path=os.environ["PATH"]):
    calls = tmp / "calls"
    calls.write_text("")
    env = {**os.environ, "HOME": str(tmp), "HERDR_APP_HOME": str(tmp / "app"), "CALLS": str(calls), "CODE": str(code),
           "PATH": os.pathsep.join([str(tmp / "stubs" / "bin"), path])}
    r = subprocess.run([*command, *args], env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=60)
    return r, calls.read_text().splitlines()


def check_looks(tmp, command, label):
    before, options = LOOKS
    for lead in before:
        for option in options:
            args = [*lead, option]
            # Succeeding stand-ins: an install would go on and call more than configure.py. 7: its code is kept.
            for code in (0, 7):
                r, calls = run(tmp, command, args, code)
                assert r.returncode == code and not r.stdout and len(calls) == 1 \
                    and "setup/configure.py" in calls[0] and option in calls[0], \
                    f"{label} {args}: exit {r.returncode}, calls {calls}\n{r.stdout}{r.stderr}"
    print(f"ok  {label}: -h, --help, --list, --doctor only look, wherever they stand")


def check_herdr_fails(tmp, command, label):
    """No herdr-app and an installer that fails: code 1, the error, and nothing runs after it."""
    system = str(Path(os.environ["SystemRoot"], "System32")) if WINDOWS else "/usr/bin:/bin"
    r, calls = run(tmp, command, ["--lang", "en"], 1, system)
    error = json.loads((REPO / "setup/i18n/en.json").read_text(encoding="utf-8"))["sh.herdrFailed"]
    assert r.returncode == 1 and error in r.stderr and len(calls) == 1 and "releases.herdr.dev" in calls[0], \
        f"{label}: exit {r.returncode}, calls {calls}\n{r.stdout}{r.stderr}"
    print(f"ok  {label}: a failed Herdr install stops with its error and code 1")


def check_linux(tmp, repo):
    """A Linux without its tools, whatever this system is: what install.sh asks each package manager, and says when it fails."""
    tools = tmp / "tools"
    tools.mkdir()
    for name in ("sh", "dirname", "sed", "head", "grep", "cat", "mv"):
        (tools / name).symlink_to(shutil.which(name))

    def install(lang, manager=None, brings=True, code=0, old=False, ldd="glibc", herdr=True, there=(), password=False):
        """brings: the tools are there once manager has run. old: a python3 is there before, too old. there: tools already there.
        password: sudo asks for one."""
        with tempfile.TemporaryDirectory(dir=tmp) as folder:
            case = Path(folder)
            bin_, later = case / "stubs" / "bin", case / "later"
            bin_.mkdir(parents=True)
            later.mkdir()
            stubs = {"uname": "echo Linux", "id": "echo 1000", "ldd": f"echo {ldd}", "sudo": "exit 1" if password else '[ "$1" = -n ] || "$@"'}
            if manager:
                move = f'mv "{later}"/* "{bin_}" 2>/dev/null\n' if brings else ""
                stubs[manager] = f'echo "{manager} $*" >> "$CALLS"\n{move}exit {code}'
            if old:
                stubs["python3"] = 'case "$2" in *version_info*) exit 1 ;; esac'
            for name, body in stubs.items():
                (bin_ / name).write_text(f"#!/bin/sh\n{body}\n")
                (bin_ / name).chmod(0o755)
            for name in ("python3", "git", "ssh-keygen", *there):
                stand_in(bin_ if name in there else later, name, batch=False)
            if herdr:
                stand_in(bin_, "herdr-app", batch=False)
            return run(case, ["sh", str(repo / "install.sh")], ["--lang", lang], path=str(tools))

    def stops(what, result, said, asked=(), code=2):
        r, calls = result
        assert r.returncode == code and (r.stdout + r.stderr).splitlines()[-1] == said and calls == [*asked], \
            f"install.sh, {what}: exit {r.returncode}, calls {calls}\n{r.stdout}{r.stderr}\nexpected: {said}"

    arch = "python git fontconfig curl openssh"
    managers = {"apt-get": ["update", "install -y python3 git fontconfig curl openssh-client"],
                "dnf": ["install -y python3 git fontconfig curl openssh-clients"],
                "pacman": [f"-S --needed --noconfirm {arch}"],
                "zypper": ["install -y python3 git fontconfig curl openssh-clients"]}
    for lang in ("en", "fr"):
        text = json.loads((repo / f"setup/i18n/{lang}.json").read_text(encoding="utf-8"))
        for manager, args in managers.items():
            asked = [f"{manager} {a}" for a in args]
            # 107: zypper's, when the packages are in but a script of one failed.
            r, calls = install(lang, manager, code=107 if manager == "zypper" else 0)
            assert r.returncode == 0 and calls[:len(asked)] == asked and "setup/configure.py" in calls[len(asked)], \
                f"install.sh with {manager}: exit {r.returncode}, calls {calls}\n{r.stdout}{r.stderr}"
            by_hand = f"pacman -Syu --needed {arch}" if manager == "pacman" else " && ".join(asked)
            stops(f"{manager} fails", install(lang, manager, brings=False, code=1),
                  "ACTION: " + text["sh.action.pkgsFailed"].replace("{cmd}", by_hand), asked[:1])
            stops(f"{manager}, a password", install(lang, manager, password=True),
                  "ACTION: " + text["sh.action.sudo"].replace("{cmd}", by_hand))
        r, calls = install(lang, "dnf", there=("python3", "git", "curl"))
        assert r.returncode == 0 and calls[0] == "dnf install -y python3 git fontconfig openssh-clients", \
            f"install.sh, only ssh-keygen missing: exit {r.returncode}, calls {calls}\n{r.stdout}{r.stderr}"
        stops("no known package manager", install(lang), "ACTION: " + text["sh.action.pkgs"])
        stops("a python3 too old", install(lang, "dnf", old=True), "ACTION: " + text["sh.action.pythonOld"])
        stops("musl", install(lang, "dnf", ldd="musl", herdr=False), text["sh.musl"], code=1)
    print("ok  install.sh: the packages of each Linux family, and a sentence when it can't go on")


# A stand-in for HKCU\Environment: $null is an absent Path, "opt" records how it was read.
PATH_CHECK = r"""
$ErrorActionPreference = "Stop"
$errors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($env:SCRIPT, [ref]$null, [ref]$errors)
if ($errors) { throw "install.ps1 doesn't parse: $errors" }
$ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq "Add-UserPath" }, $true) |
    ForEach-Object { Invoke-Expression $_.Extent.Text }
function Key($value, $kind) {
    $k = New-Object psobject -Property @{ value = $value; kind = $kind; opt = ""; writes = 0 }
    $k | Add-Member ScriptMethod GetValue { param($n, $default, $o) $this.opt = "$o"; if ($null -eq $this.value) { $default } else { $this.value } }
    $k | Add-Member ScriptMethod GetValueNames { if ($null -ne $this.value) { "Path" } }
    $k | Add-Member ScriptMethod GetValueKind { $this.kind }
    $k | Add-Member ScriptMethod SetValue { param($n, $v, $kd) $this.value = $v; $this.kind = "$kd"; $this.writes++ }
    $k
}
function Expect($k, $added, $value, $kind, $writes) {
    $got = Add-UserPath $k "C:\Git\usr\bin"
    if ($got -ne $added -or $k.value -cne $value -or $k.kind -ne $kind -or $k.writes -ne $writes -or $k.opt -ne "DoNotExpandEnvironmentNames") {
        throw "PATH merge: got $got '$($k.value)' $($k.kind) writes=$($k.writes) read=$($k.opt), expected $added '$value' $kind writes=$writes"
    }
}
Expect (Key '%USERPROFILE%\bin;C:\x;' "ExpandString") $true '%USERPROFILE%\bin;C:\x;C:\Git\usr\bin' "ExpandString" 1
Expect (Key 'C:\x' "String") $true 'C:\x;C:\Git\usr\bin' "String" 1
Expect (Key '' "ExpandString") $true 'C:\Git\usr\bin' "ExpandString" 1
Expect (Key $null $null) $true 'C:\Git\usr\bin' "ExpandString" 1
Expect (Key 'c:\git\usr\bin\;C:\x' "String") $false 'c:\git\usr\bin\;C:\x' "String" 0
$env:GITROOT = "C:\Git"
if ($env:OS -eq "Windows_NT") { Expect (Key '%GITROOT%\usr\bin' "ExpandString") $false '%GITROOT%\usr\bin' "ExpandString" 0 }
$twice = Key 'C:\x' "String"
$null = Add-UserPath $twice "C:\Git\usr\bin"
Expect $twice $false 'C:\x;C:\Git\usr\bin' "String" 1
# A temporary folder named with a quote, straight or curly: Herdr's installer is still found there.
$t = "C:\O" + ([char[]](@(0x27) + (0x2018..0x201B)) -join "x")
Invoke-Expression $ast.Find({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and "$($n.Left)" -eq '$q' }, $true).Extent.Text
if (-not $t.Equals((Invoke-Expression "'$q'"))) { throw "a quote in the temporary folder: got '$q' for $t" }
# Named with brackets, as the folder of this copy: the installer downloaded there runs.
$t = Join-Path (Split-Path $env:SCRIPT) "herdr's.ps1"
Invoke-Expression $ast.Find({ param($n) $n -is [System.Management.Automation.Language.AssignmentStatementAst] -and "$($n.Left)" -eq '$q' }, $true).Extent.Text
function Invoke-WebRequest { @{ RawContentStream = New-Object IO.MemoryStream (,[Text.Encoding]::UTF8.GetBytes('"it ran"')) } }
$command = $ast.Find({ param($n) $n -is [System.Management.Automation.Language.CommandAst] -and $n.GetCommandName() -eq "powershell" }, $true)
$got = Invoke-Expression (Invoke-Expression ($command.CommandElements | Select-Object -Last 1).Extent.Text)
if ($got -ne "it ran") { throw "brackets in the temporary folder: got '$got'" }
# Its own process and a real answer. Only Windows PowerShell, used here where it is, says nothing of one cut short.
if (-not (Get-Command powershell -ErrorAction SilentlyContinue)) { Set-Alias powershell (Get-Process -Id $PID).Path }
foreach ($case in @("whole", "it ran", 0), @("cut", "", 1)) {
    $got = Invoke-Expression $command.Extent.Text.Replace("https://releases.herdr.dev", "$env:SERVER/$($case[0])")
    if ("$got" -ne $case[1] -or $LASTEXITCODE -ne $case[2]) { throw "$($case[0]) answer: got '$got', exit $LASTEXITCODE" }
}
"""


class Answers(http.server.BaseHTTPRequestHandler):
    """Herdr's installer, compressed for who takes it. Under /cut, more bytes are announced than sent."""
    def do_GET(self):
        body, packed = b'"it ran"', "gzip" in self.headers.get("Accept-Encoding", "")
        body = gzip.compress(body) if packed else body
        self.send_response(200)
        self.send_header("Content-Length", str(len(body) + 9 * self.path.startswith("/cut/")))
        if packed:
            self.send_header("Content-Encoding", "gzip")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


def main():
    with tempfile.TemporaryDirectory() as folder:
        tmp = Path(folder)
        bin_ = tmp / "stubs" / "bin"
        bin_.mkdir(parents=True)
        repo = tmp / "re[p]o"  # PowerShell takes the brackets of a path for a pattern, unless told -LiteralPath
        (repo / "setup").mkdir(parents=True)
        for f in ("install.sh", "install.ps1"):
            shutil.copy(REPO / f, repo / f)
        shutil.copytree(REPO / "setup" / "i18n", repo / "setup" / "i18n")
        loose = re.findall(r"\b(?:Set-Location|Get-Content|Test-Path|Remove-Item) (?!-LiteralPath ).*", (repo / "install.ps1").read_text(encoding="utf-8"))
        assert not loose, f"install.ps1, without -LiteralPath: {loose}"
        ps = shutil.which("pwsh") or shutil.which("powershell")
        if not WINDOWS:
            for name in ("python3", "python", "git", "herdr-app", "curl", "powershell", "sudo", "xcode-select", "ssh-keygen"):
                stand_in(bin_, name, batch=False)
            check_looks(tmp, ["sh", str(repo / "install.sh")], "install.sh")
            # Without one of those options it goes on past configure.py: the check above would see it.
            r, calls = run(tmp, ["sh", str(repo / "install.sh")], ["--lang", "fr"])
            assert len(calls) > 1 and "setup/configure.py --lang fr" in calls[0], (r.returncode, calls)
        else:
            for name in ("python", "git", "herdr-app", "powershell"):
                stand_in(bin_, name, batch=True)
        herdr = bin_ / ("herdr-app.cmd" if WINDOWS else "herdr-app")
        if not WINDOWS:
            herdr.rename(tmp / "herdr-app")
            check_herdr_fails(tmp, ["sh", str(repo / "install.sh")], "install.sh")
            (tmp / "herdr-app").rename(herdr)
            check_linux(tmp, repo)
        if not ps:
            print("--  install.ps1: not checked (no pwsh or powershell on the PATH)")
            return
        command = [ps, "-NoProfile", "-ExecutionPolicy", "Bypass"]
        check_looks(tmp, [*command, "-File", str(repo / "install.ps1")], "install.ps1")
        herdr.unlink()
        check_herdr_fails(tmp, [*command, "-File", str(repo / "install.ps1")], "install.ps1")
        (tmp / "path_check.ps1").write_text(PATH_CHECK, encoding="utf-8")
        with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Answers) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            r = subprocess.run([*command, "-File", str(tmp / "path_check.ps1")], capture_output=True, text=True, errors="replace", timeout=60,
                               env={**os.environ, "SCRIPT": str(repo / "install.ps1"), "SERVER": f"http://127.0.0.1:{server.server_port}"})
            server.shutdown()
        assert r.returncode == 0, r.stdout + r.stderr
        print("ok  install.ps1: the user PATH keeps its %VARIABLES% and kind, empty or absent too, one entry only")
        print("ok  install.ps1: a temporary folder named with a quote, straight or curly, or with brackets")
        print("ok  install.ps1: Herdr's installer runs once whole, never cut short")


if __name__ == "__main__":
    main()
