import { spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

const port = 3456;
const base = `http://127.0.0.1:${port}`;

function cookieFrom(response) {
  const raw = response.headers.getSetCookie?.() ?? [];
  const header = raw[0] || response.headers.get("set-cookie") || "";
  return header.split(";")[0];
}

async function signup(email) {
  const response = await fetch(`${base}/api/auth/signup`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, "sec-fetch-site": "same-origin" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  assert.equal(response.status, 200);
  return cookieFrom(response);
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      // still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("server did not start");
}

test("user A cannot list, view, or download user B files", async () => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), "plateswap-test-"));
  const child = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: process.cwd(),
    env: { ...process.env, DATA_DIR: dataDir, NODE_ENV: "production", PORT: String(port) },
    stdio: "ignore",
    detached: true,
  });
  try {
    await waitForServer();
    const cookieA = await signup(`a-${Date.now()}@example.com`);
    const cookieB = await signup(`b-${Date.now()}@example.com`);

    const video = await readFile("assets/sample-reel.mp4");
    const dish = await readFile("public/examples/example-dish.jpg");
    const background = await readFile("public/examples/example-background.jpg");

    async function upload(cookie, kind, bytes, filename, type) {
      const form = new FormData();
      form.set("kind", kind);
      form.set("file", new Blob([bytes], { type }), filename);
      const response = await fetch(`${base}/api/uploads`, {
        method: "POST",
        headers: { cookie, origin: base, "sec-fetch-site": "same-origin" },
        body: form,
      });
      const body = await response.json();
      assert.equal(response.status, 200, body.error);
      return body;
    }

    const videoA = await upload(cookieA, "video", video, "clip.mp4", "video/mp4");
    const dishA = await upload(cookieA, "dish", dish, "dish.jpg", "image/jpeg");
    const backgroundA = await upload(cookieA, "background", background, "place.jpg", "image/jpeg");

    const created = await fetch(`${base}/api/reels`, {
      method: "POST",
      headers: {
        cookie: cookieA,
        origin: base,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        videoFileId: videoA.id,
        dishFileId: dishA.id,
        backgroundFileId: backgroundA.id,
        rightsConfirmed: true,
      }),
    });
    const reel = await created.json();
    assert.equal(created.status, 200, reel.error);

    const listB = await fetch(`${base}/api/reels`, { headers: { cookie: cookieB } });
    const listBody = await listB.json();
    assert.equal(listB.status, 200);
    assert.equal(listBody.reels.length, 0);

    const viewB = await fetch(`${base}/api/reels/${reel.id}`, { headers: { cookie: cookieB } });
    assert.equal(viewB.status, 404);

    let viewBody = null;
    for (let i = 0; i < 20; i += 1) {
      const viewA = await fetch(`${base}/api/reels/${reel.id}`, { headers: { cookie: cookieA } });
      assert.equal(viewA.status, 200);
      viewBody = await viewA.json();
      if (viewBody.status === "completed" || viewBody.status === "failed") break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    assert.equal(viewBody.status, "completed");
    assert.ok(viewBody.previewUrl);

    const unsigned = await fetch(`${base}/api/files/${videoA.id}`, { headers: { cookie: cookieA } });
    assert.equal(unsigned.status, 404);

    const downloadA = await fetch(`${base}${viewBody.previewUrl}`, { headers: { cookie: cookieA } });
    assert.equal(downloadA.status, 200);

    const downloadB = await fetch(`${base}${viewBody.previewUrl}`, { headers: { cookie: cookieB } });
    assert.equal(downloadB.status, 404);

    const deleteB = await fetch(`${base}/api/reels/${reel.id}`, {
      method: "DELETE",
      headers: { cookie: cookieB, origin: base, "sec-fetch-site": "same-origin" },
    });
    assert.equal(deleteB.status, 404);

    const ownFileGuess = await fetch(`${base}/api/files/${dishA.id}?exp=9999999999&sig=nope`, {
      headers: { cookie: cookieB },
    });
    assert.equal(ownFileGuess.status, 404);
  } finally {
    if (child.pid) {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
    }
  }
});
