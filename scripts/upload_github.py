# -*- coding: utf-8 -*-
"""一键把资料包上传到 GitHub（自动建仓 + git push）。

用法：
    python upload_github.py <你的GitHub用户名> <令牌>

令牌建议用 fine-grained token，勾选：
  - Repository access: All repositories（或至少允许新建）
  - Permissions: Contents = Read and write, Administration = Read and write（建仓需要）
或直接用 classic token 勾选 repo 权限。

脚本不会保存令牌：推送后立即移除带令牌的 remote。
"""
import json, os, subprocess, sys, urllib.request, urllib.error

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = "hk-flood-rain-tide-risk"
DESC = "香港社区雨潮复合水浸风险研判 · 可交互静态站点与成果资料包"


def api(method, path, token, body=None):
    req = urllib.request.Request(
        "https://api.github.com" + path,
        method=method,
        headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json",
            "User-Agent": "upload-script",
            "Content-Type": "application/json",
        },
        data=json.dumps(body).encode() if body else None,
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "ignore")


def run(*args):
    p = subprocess.run(args, cwd=SRC, capture_output=True, text=True)
    if p.returncode != 0:
        print("命令失败:", " ".join(args))
        print(p.stdout, p.stderr)
        sys.exit(1)
    return p.stdout.strip()


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    owner, token = sys.argv[1], sys.argv[2]

    code, body = api("GET", "/user", token)
    if code != 200:
        print("令牌无效:", code, body)
        sys.exit(1)
    login = body.get("login")
    print("已认证:", login)

    code, body = api("GET", "/repos/%s/%s" % (login, REPO), token)
    if code == 404:
        code, body = api("POST", "/user/repos", token,
                         {"name": REPO, "description": DESC, "private": False,
                          "has_issues": True, "has_wiki": False})
        print("建仓:", code, body.get("html_url") if isinstance(body, dict) else body)
        if code not in (200, 201):
            sys.exit(1)
    else:
        print("仓库已存在，直接推送")

    if not os.path.isdir(os.path.join(SRC, ".git")):
        run("git", "init", "-b", "main")
        run("git", "config", "user.name", login)
        run("git", "config", "user.email", "%s@users.noreply.github.com" % login)
    run("git", "add", "-A")
    run("git", "-c", "user.name=" + login,
        "-c", "user.email=%s@users.noreply.github.com" % login,
        "commit", "-m", "init: 香港社区雨潮复合水浸风险研判 资料包", "--allow-empty")

    url = "https://x-access-token:%s@github.com/%s/%s.git" % (token, login, REPO)
    run("git", "push", "-f", url, "HEAD:main")
    # 不保留带令牌的 remote
    subprocess.run(["git", "remote", "remove", "origin"], cwd=SRC, capture_output=True)
    print("完成: https://github.com/%s/%s" % (login, REPO))


if __name__ == "__main__":
    main()
