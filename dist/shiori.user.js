// ==UserScript==
// @name         栞
// @namespace    https://github.com/santamn/shiori
// @version      1.0.1
// @match        https://x.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      api.github.com
// @noframes
// @downloadURL  https://raw.githubusercontent.com/santamn/shiori/main/dist/shiori.user.js
// @updateURL    https://raw.githubusercontent.com/santamn/shiori/main/dist/shiori.user.js
// ==/UserScript==
(() => {

  // src/snowflake.ts
  var EPOCH = 1288834974657;
  var tweetTime = (id) => Number(BigInt(id) >> 22n) + EPOCH;
  var idAt = (ms) => String(BigInt(ms - EPOCH) << 22n);
  var isOlder = (a, b) => BigInt(a) < BigInt(b);

  // src/post.ts
  var TEXT_LENGTH = 40;
  var targetPost = (posts, edge) => {
    const candidates = posts.filter((post) => post.bottom > edge && !post.repost && !post.ad).toSorted((a, b) => a.top - b.top);
    return candidates.find((post, i) => {
      const below = candidates[i + 1];
      return below === undefined || !isOlder(post.id, below.id);
    });
  };
  var markOf = (post) => ({
    tweetId: post.id,
    author: post.author,
    text: [...post.text.replace(/\s+/g, " ").trim()].slice(0, TEXT_LENGTH).join("")
  });

  // src/search.ts
  var SEARCH_PREFIX = "filter:follows (-filter:replies OR filter:self_threads) include:retweets max_id:";
  var searchUrl = (tweetId) => {
    const url = new URL("https://x.com/search");
    url.searchParams.set("q", SEARCH_PREFIX + tweetId);
    url.searchParams.set("f", "live");
    return url.href;
  };
  var searchedId = (href) => {
    const url = new URL(href);
    const q = url.searchParams.get("q");
    if (url.pathname !== "/search" || !q?.startsWith(SEARCH_PREFIX))
      return;
    const id = q.slice(SEARCH_PREFIX.length);
    return /^\d+$/.test(id) ? id : undefined;
  };

  // src/platform.ts
  var getValue = (key, fallback) => GM_getValue(key, fallback);
  var setValue = (key, value) => GM_setValue(key, value);
  var addStyle = (css) => {
    GM_addStyle(css);
  };
  var httpRequest = (req) => new Promise((resolve) => {
    const unreachable = () => resolve({ status: 0, text: "" });
    GM_xmlhttpRequest({
      method: req.method,
      url: req.url,
      headers: { ...req.headers },
      data: req.body,
      timeout: 15000,
      onload: (response) => resolve({ status: response.status, text: response.responseText }),
      onerror: unreachable,
      ontimeout: unreachable,
      onabort: unreachable
    });
  });

  // src/state.ts
  var EMPTY_STATE = { version: 1, round: 0, bookmarks: [] };
  var HISTORY_LIMIT = 10;
  var addBookmark = (state, op, via) => {
    const { tweetId, author, text } = op.mark;
    const bookmark = { tweetId, author, text, savedAt: op.at, device: op.device, via };
    return { ...state, bookmarks: [bookmark, ...state.bookmarks].slice(0, HISTORY_LIMIT) };
  };
  var applyOp = (state, op) => {
    switch (op.kind) {
      case "manual":
        return addBookmark(state, op, "manual");
      case "pick":
        return state.bookmarks[0]?.tweetId === op.mark.tweetId ? state : addBookmark(state, op, "pick");
      case "auto": {
        const [latest, ...older] = state.bookmarks;
        if (!latest || op.round !== state.round || !isOlder(op.mark.tweetId, latest.tweetId))
          return state;
        const replaces = op.continueRow && latest.device === op.device;
        return addBookmark(replaces ? { ...state, bookmarks: older } : state, op, "auto");
      }
      case "latest":
        return {
          ...addBookmark(state, op, "latest"),
          round: state.round + 1,
          lastLatestId: op.mark.tweetId,
          boundaryId: state.lastLatestId ?? state.boundaryId
        };
      case "undo":
        return state.round === op.round ? op.before : state;
      case "boundary":
        return { ...state, boundaryId: op.boundaryId };
    }
  };
  var enqueue = (pending, op) => {
    const last = pending.at(-1);
    return op.kind === "auto" && last?.kind === "auto" ? [...pending.slice(0, -1), { ...op, continueRow: last.continueRow }] : [...pending, op];
  };
  var reachesLatest = (state, topId) => {
    const latest = state.bookmarks[0];
    return latest !== undefined && !isOlder(topId, latest.tweetId);
  };
  var shouldShowBanner = (state, topId, dismissed) => !dismissed && topId !== undefined && state.boundaryId !== undefined && isOlder(topId, state.boundaryId);

  // src/store/crypto.ts
  var toBase64 = (bytes) => bytes.toBase64().replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  var fromBase64 = (text) => Uint8Array.fromBase64(text.replaceAll("-", "+").replaceAll("_", "/"));
  var importKey = (key) => crypto.subtle.importKey("raw", fromBase64(key), "AES-GCM", false, ["encrypt", "decrypt"]);
  var newKey = () => toBase64(crypto.getRandomValues(new Uint8Array(32)));
  var encryptState = async (state, key) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(state));
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(key), plain));
    return `${toBase64(iv)}.${toBase64(cipher)}`;
  };
  var decryptState = async (payload, key) => {
    const [iv, cipher] = payload.split(".");
    if (iv === undefined || cipher === undefined)
      return;
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, await importKey(key), fromBase64(cipher));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch {
      return;
    }
  };

  // src/store/gist.ts
  var FILE_NAME = "shiori.enc";
  var API = "https://api.github.com/gists";
  var parse = (text) => {
    try {
      return JSON.parse(text) ?? {};
    } catch {
      return {};
    }
  };
  var request = (send, token, method, url, body) => send({
    method,
    url,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Cache-Control": "no-cache",
      ...body === undefined ? {} : { "Content-Type": "application/json" }
    },
    ...body === undefined ? {} : { body: JSON.stringify(body) }
  });
  var succeeded = (status) => status === 200 || status === 201;
  var failure = (status) => {
    switch (status) {
      case 0:
        return { ok: false, reason: "network" };
      case 401:
        return { ok: false, reason: "token" };
      case 404:
        return { ok: false, reason: "notFound" };
      default:
        return { ok: false, reason: "http", status };
    }
  };
  var fileBody = (content) => ({ files: { [FILE_NAME]: { content } } });
  var createGist = async (send, token, content) => {
    const res = await request(send, token, "POST", API, { description: "栞", public: false, ...fileBody(content) });
    if (!succeeded(res.status))
      return failure(res.status);
    const { id } = parse(res.text);
    return typeof id === "string" ? { ok: true, value: id } : { ok: false, reason: "http", status: res.status };
  };
  var readGist = async (send, token, gistId) => {
    const res = await request(send, token, "GET", `${API}/${gistId}`);
    if (!succeeded(res.status))
      return failure(res.status);
    const content = parse(res.text).files?.[FILE_NAME]?.content;
    return typeof content === "string" ? { ok: true, value: content } : { ok: false, reason: "notFound" };
  };
  var writeGist = async (send, token, gistId, content) => {
    const res = await request(send, token, "PATCH", `${API}/${gistId}`, fileBody(content));
    return succeeded(res.status) ? { ok: true, value: undefined } : failure(res.status);
  };

  // src/store/setup-code.ts
  var SETUP_CODE = /^([0-9a-f]+)\.([A-Za-z0-9_-]{43}):(github_pat_[A-Za-z0-9_]+)$/;
  var formatSetupCode = ({ gistId, key, token }) => `${gistId}.${key}:${token}`;
  var parseSetupCode = (code) => {
    const [, gistId, key, token] = code.replace(/\s/g, "").match(SETUP_CODE) ?? [];
    return gistId && key && token ? { gistId, key, token } : undefined;
  };

  // src/store/sync.ts
  var syncOnce = async ({
    send,
    config,
    loadPending,
    savePending,
    saveCache
  }) => {
    const read = await readGist(send, config.token, config.gistId);
    if (!read.ok)
      return read;
    const remote = await decryptState(read.value, config.key);
    if (remote === undefined)
      return { ok: false, reason: "decrypt" };
    const ops = loadPending();
    const next = ops.reduce(applyOp, remote);
    const wrote = next !== remote;
    if (wrote) {
      const written = await writeGist(send, config.token, config.gistId, await encryptState(next, config.key));
      if (!written.ok)
        return written;
    }
    savePending(loadPending().slice(ops.length));
    saveCache(next);
    return { ok: true, wrote };
  };

  // src/store/index.ts
  var SAVED_MS = 2000;
  var SOON_MS = 3000;
  var listeners = new Set;
  var notify = () => {
    for (const listener of listeners)
      listener();
  };
  var subscribe = (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  var loadPending = () => getValue("pending", []);
  var savePending = (ops) => {
    setValue("pending", ops);
    notify();
  };
  var loadCache = () => getValue("cache", EMPTY_STATE);
  var saveCache = (state) => {
    setValue("cache", state);
    notify();
  };
  var config = () => getValue("config", null) ?? undefined;
  var saveConfig = (next) => {
    setValue("config", next ?? null);
    if (next === undefined) {
      setValue("pending", []);
      setValue("cache", EMPTY_STATE);
    }
    notify();
  };
  var deviceName = () => config()?.device ?? (navigator.userAgent.includes("Android") ? "スマホ" : "PC");
  var view = () => loadPending().reduce(applyOp, loadCache());
  var current = { kind: "idle" };
  var savedTimer;
  var status = () => current;
  var setStatus = (next) => {
    current = next;
    notify();
  };
  var showSaved = () => {
    clearTimeout(savedTimer);
    setStatus({ kind: "saved" });
    savedTimer = setTimeout(() => {
      if (current.kind === "saved")
        setStatus({ kind: "idle" });
    }, SAVED_MS);
  };
  var syncNow = async () => {
    const saved = config();
    if (saved === undefined)
      return;
    const outcome = await syncOnce({ send: httpRequest, config: saved, loadPending, savePending, saveCache }).catch((error) => {
      console.error(error);
      return { ok: false, reason: "unexpected" };
    });
    if (!outcome.ok) {
      setStatus({ kind: "error", ...outcome });
    } else if (outcome.wrote) {
      showSaved();
    } else if (current.kind === "error") {
      setStatus({ kind: "idle" });
    }
  };
  var running;
  var rerun;
  var refresh = () => {
    if (running === undefined) {
      running = syncNow().finally(() => {
        running = undefined;
      });
      return running;
    }
    rerun ??= running.then(() => {
      rerun = undefined;
      return refresh();
    });
    return rerun;
  };
  var scheduled;
  var commit = (op, when = "now") => {
    const pending = loadPending();
    savePending(running === undefined ? enqueue(pending, op) : [...pending, op]);
    if (when === "now")
      return refresh();
    scheduled ??= setTimeout(() => {
      scheduled = undefined;
      refresh();
    }, SOON_MS);
    return Promise.resolve();
  };
  var settle = () => {
    clearTimeout(scheduled);
    scheduled = undefined;
    return rerun ?? running ?? Promise.resolve();
  };
  var deviceOr = (device) => device.trim() || deviceName();
  var setupFirstDevice = async (token, device) => {
    const trimmed = token.trim();
    if (!trimmed.startsWith("github_pat_"))
      return { reason: "badToken" };
    const key = newKey();
    const created = await createGist(httpRequest, trimmed, await encryptState(EMPTY_STATE, key));
    if (!created.ok)
      return created;
    saveConfig({ gistId: created.value, key, token: trimmed, device: deviceOr(device) });
    return;
  };
  var setupWithCode = async (code, device) => {
    const secrets = parseSetupCode(code);
    if (secrets === undefined)
      return { reason: "badCode" };
    const read = await readGist(httpRequest, secrets.token, secrets.gistId);
    if (!read.ok)
      return read;
    if (await decryptState(read.value, secrets.key) === undefined)
      return { reason: "decrypt" };
    saveConfig({ ...secrets, device: deviceOr(device) });
    refresh();
    return;
  };
  var setupCode = () => {
    const saved = config();
    return saved && formatSetupCode(saved);
  };

  // src/x.ts
  var SEL = {
    post: 'article[data-testid="tweet"]',
    text: '[data-testid="tweetText"]',
    repostLabel: '[data-testid="socialContext"]',
    column: '[data-testid="primaryColumn"]',
    tabs: '[role="tablist"]',
    tab: '[role="tab"]',
    selectedTab: '[role="tab"][aria-selected="true"]',
    bottomBar: '[data-testid="BottomBar"]',
    compose: 'a[href="/compose/post"]',
    cell: '[data-testid="cellInnerDiv"]'
  };
  var isFollowingTab = (tab) => tab?.textContent?.trim() === "フォロー中";
  var currentPlace = () => {
    if (location.pathname === "/home" && isFollowingTab(document.querySelector(SEL.selectedTab)))
      return "following";
    return searchedId(location.href) === undefined ? undefined : "search";
  };
  var selectFollowingTab = () => {
    const tab = [...document.querySelectorAll(SEL.tab)].find(isFollowingTab);
    tab?.click();
    return tab !== undefined;
  };
  var readColors = () => {
    const compose = document.querySelector(SEL.compose);
    return {
      background: getComputedStyle(document.body).backgroundColor,
      accent: compose ? getComputedStyle(compose).backgroundColor : ""
    };
  };
  var layout = () => ({
    mobile: matchMedia("(max-width: 499px)").matches,
    compose: document.querySelector(SEL.compose)?.getBoundingClientRect(),
    column: document.querySelector(SEL.column)?.getBoundingClientRect(),
    bottomBar: document.querySelector(SEL.bottomBar)?.getBoundingClientRect()
  });
  var liftCompose = (px) => {
    const compose = document.querySelector(SEL.compose);
    if (compose)
      compose.style.translate = px > 0 ? `0 ${-px}px` : "";
  };
  var postsOnScreen = () => [...document.querySelectorAll(SEL.post)].map((el) => {
    const permalink = el.querySelector("time")?.closest("a")?.getAttribute("href")?.match(/^\/([^/]+)\/status\/(\d+)/);
    const { top, bottom } = el.getBoundingClientRect();
    return {
      el,
      id: permalink?.[2] ?? "",
      author: permalink?.[1] ?? "",
      text: el.querySelector(SEL.text)?.textContent ?? "",
      repost: el.querySelector(SEL.repostLabel) !== null,
      ad: !permalink,
      top,
      bottom
    };
  });
  var headerBottom = () => Math.max(0, document.querySelector(SEL.tabs)?.getBoundingClientRect().bottom ?? 0);
  var topPost = () => targetPost(postsOnScreen(), headerBottom());
  var findPost = (tweetId) => postsOnScreen().find((post) => post.id === tweetId && !post.repost)?.el;
  var timelineList = () => document.querySelector(`${SEL.cell}:has(${SEL.post})`)?.parentElement?.parentElement ?? undefined;

  // src/reading/session.ts
  var CONTINUE_ROW = "shiori:continueRow";
  var continues = sessionStorage.getItem(CONTINUE_ROW) === "1";
  sessionStorage.removeItem(CONTINUE_ROW);
  var jumping = false;
  var rowContinues = () => continues;
  var continueRow = () => {
    continues = true;
  };
  var endRow = () => {
    continues = false;
  };
  var isJumping = () => jumping;
  var beginJump = ({ keepRow = false } = {}) => {
    jumping = true;
    if (keepRow)
      sessionStorage.setItem(CONTINUE_ROW, "1");
  };
  var endJump = () => {
    jumping = false;
  };
  var round;
  var pageRound = () => round;
  var joinRound = (next) => {
    round = next;
  };

  // src/reading/jump.ts
  var LATEST = "shiori:latest";
  var LATEST_EXPIRES_MS = 30000;
  var FIND_TOP_MS = 15000;
  var moveTo = async (url) => {
    await settle();
    location.assign(url);
  };
  var pickBookmark = async (bookmark) => {
    beginJump({ keepRow: true });
    await commit({ kind: "pick", mark: bookmark, at: Date.now(), device: deviceName() });
    await moveTo(searchUrl(bookmark.tweetId));
  };
  var resume = async () => {
    beginJump();
    await refresh();
    const latest = view().bookmarks[0];
    if (latest)
      await moveTo(searchUrl(latest.tweetId));
    else
      endJump();
  };
  var goLatest = async () => {
    beginJump();
    sessionStorage.setItem(LATEST, String(Date.now()));
    await moveTo("https://x.com/home");
  };
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var findTop = async () => {
    const deadline = Date.now() + FIND_TOP_MS;
    let previousId;
    while (Date.now() < deadline) {
      if (currentPlace() === "following") {
        scrollTo(0, 0);
        const top = topPost();
        if (top && top.id === previousId)
          return top;
        previousId = top?.id;
        await sleep(250);
      } else {
        await sleep(location.pathname === "/home" && selectFollowingTab() ? 1000 : 250);
      }
    }
    return;
  };
  var saveLatest = async () => {
    const top = await findTop();
    if (!top)
      return { ok: false };
    await refresh();
    const before = view();
    commit({ kind: "latest", mark: markOf(top), at: Date.now(), device: deviceName() });
    joinRound(view().round);
    continueRow();
    return {
      ok: true,
      undo: () => {
        endRow();
        commit({ kind: "undo", round: before.round + 1, before });
        joinRound(view().round);
      }
    };
  };
  var finishLatest = () => {
    const startedAt = Number(sessionStorage.getItem(LATEST));
    sessionStorage.removeItem(LATEST);
    if (Date.now() - startedAt > LATEST_EXPIRES_MS)
      return;
    beginJump();
    return saveLatest().finally(endJump);
  };

  // src/reading/save.ts
  var pin = (post) => {
    commit({ kind: "manual", mark: markOf(post), at: Date.now(), device: deviceName() });
    joinRound(view().round);
    continueRow();
  };
  var recordCandidate = (when) => {
    if (isJumping() || currentPlace() === undefined || config() === undefined)
      return;
    const state = view();
    const post = topPost();
    if (post && reachesLatest(state, post.id))
      joinRound(state.round);
    const op = post && {
      kind: "auto",
      mark: markOf(post),
      at: Date.now(),
      device: deviceName(),
      round: pageRound() ?? state.round,
      continueRow: rowContinues()
    };
    if (op && applyOp(state, op) !== state) {
      commit(op, when);
      continueRow();
    } else if (when === "now") {
      refresh();
    }
  };
  var leavePage = (when) => {
    recordCandidate(when);
    endRow();
  };
  var startAutosave = () => {
    let unloading = false;
    document.addEventListener("scrollend", () => recordCandidate("soon"));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && !unloading)
        leavePage("now");
    });
    window.addEventListener("pagehide", () => {
      unloading = true;
      leavePage("soon");
    });
    window.addEventListener("pageshow", (event) => {
      unloading = false;
      if (event.persisted)
        endJump();
    });
  };
  var enterPlace = async () => {
    await refresh();
    if (config() !== undefined && pageRound() === undefined)
      joinRound(view().round);
  };
  var leavePlace = () => {
    refresh();
    endRow();
  };

  // src/ui/dock.ts
  var GAP = 8;
  var position = ({ mobile, column, bottomBar }) => {
    if (mobile) {
      const nav = bottomBar ? Math.max(0, innerHeight - bottomBar.top) : 0;
      return { left: `${GAP}px`, right: `${GAP}px`, bottom: `${nav + GAP}px` };
    }
    const width = document.documentElement.clientWidth;
    return {
      left: `${(column?.left ?? 0) + 16}px`,
      right: `${width - (column?.right ?? width) + 16}px`,
      bottom: "16px"
    };
  };
  var dock = (el, layout) => {
    if (!el.isConnected)
      document.body.append(el);
    Object.assign(el.style, position(layout));
  };
  var dockedHeight = (el) => el.isConnected ? el.offsetHeight + GAP : 0;

  // src/ui/h.ts
  var h = (tag, props = {}, ...children) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  };

  // src/ui/banner.ts
  var dismissed = false;
  var dismiss = () => {
    dismissed = true;
    banner.remove();
  };
  var banner = h("div", { className: "shiori-banner", role: "status" }, h("div", { className: "shiori-banner-title" }, "新着ツイートを読み終わりましたか？"), h("div", { className: "shiori-banner-buttons" }, h("button", { className: "shiori-outline", onclick: dismiss }, "閉じる"), h("button", { className: "shiori-primary", onclick: () => void goLatest() }, "↑ 最新に戻る")));
  var updateBanner = (layout) => {
    if (layout && shouldShowBanner(view(), topPost()?.id, dismissed))
      dock(banner, layout);
    else
      banner.remove();
    return dockedHeight(banner);
  };

  // src/ui/button.ts
  var createButton = (onClick) => {
    const badge = h("span", { ariaHidden: "true" });
    const showStatus = () => {
      const { kind } = status();
      badge.className = `shiori-badge shiori-badge-${kind}`;
      badge.textContent = kind === "error" ? "!" : "";
    };
    showStatus();
    subscribe(showStatus);
    return h("button", { className: "shiori-button", ariaLabel: "栞", onclick: onClick }, "\uD83D\uDD16", badge);
  };
  var position2 = ({ mobile, compose, column }, lift) => {
    if (mobile) {
      return {
        left: `${compose ? innerWidth - compose.right : 16}px`,
        right: "auto",
        bottom: `${compose ? innerHeight - compose.bottom : 72 + lift}px`
      };
    }
    if (!column)
      return { left: "auto", right: "24px", bottom: "24px" };
    const width = document.documentElement.clientWidth;
    return width - column.right >= 48 + 2 * 16 ? { left: `${column.right + 16}px`, right: "auto", bottom: "24px" } : { left: "auto", right: `${width - column.right + 16}px`, bottom: `${24 + lift}px` };
  };
  var placeButton = (button, layout, lift) => {
    if (!button.isConnected)
      document.body.append(button);
    Object.assign(button.style, position2(layout, lift));
  };

  // src/ui/format.ts
  var pad = (n) => String(n).padStart(2, "0");
  var hourMinute = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  var monthDayTime = (ms) => {
    const date = new Date(ms);
    return `${date.getMonth() + 1}/${date.getDate()} ${hourMinute(date)}`;
  };
  var savedAgo = (savedAt, now) => {
    const minutes = Math.floor((now - savedAt) / 60000);
    if (minutes < 1)
      return "たった今";
    if (minutes < 60)
      return `${minutes} 分前`;
    const saved = new Date(savedAt);
    const today = new Date(now);
    if (saved.toDateString() === today.toDateString())
      return `今日 ${hourMinute(saved)}`;
    today.setDate(today.getDate() - 1);
    if (saved.toDateString() === today.toDateString())
      return `昨日 ${hourMinute(saved)}`;
    return monthDayTime(savedAt);
  };
  var parseDateTimeInput = (value) => {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? undefined : ms;
  };
  var failureMessage = (failure) => {
    switch (failure.reason) {
      case "token":
        return "トークンが無効か、期限が切れています";
      case "notFound":
        return "Gist が見つかりません";
      case "decrypt":
        return "栞を復号できません。設定コードの鍵が違う可能性があります";
      case "unexpected":
        return "予期しないエラーが起きました";
      case "network":
        return "GitHub に接続できません";
      case "http":
        return `GitHub がエラーを返しました（HTTP ${failure.status}）`;
      case "badToken":
        return "github_pat_ で始まるトークンを貼り付けてください";
      case "badCode":
        return "設定コードが正しくありません";
    }
  };

  // src/ui/row.ts
  var bookmarkBody = (bookmark, now) => h("span", { className: "shiori-row-body" }, h("span", {}, h("b", {}, `@${bookmark.author}`), h("span", { className: "shiori-sub" }, ` · ${monthDayTime(tweetTime(bookmark.tweetId))}`)), h("span", {}, bookmark.text), h("span", { className: "shiori-sub shiori-small" }, `${bookmark.device} · ${savedAgo(bookmark.savedAt, now)}`));
  var bookmarkRow = (bookmark, now, onClick) => h("button", { className: "shiori-row", onclick: onClick }, bookmarkBody(bookmark, now), h("span", { className: "shiori-sub shiori-chevron", ariaHidden: "true" }, "›"));

  // src/ui/card.ts
  var card = h("div", { className: "shiori-card" });
  var expanded = false;
  var stopLive = () => {};
  var render = () => {
    const [latest, ...others] = view().bookmarks;
    if (!latest)
      return;
    const now = Date.now();
    const main = h("button", {
      className: "shiori-card-main",
      onclick: () => {
        resume();
      }
    }, h("span", { className: "shiori-card-go" }, "続きから読む ›"), bookmarkBody(latest, now));
    const more = h("button", {
      className: "shiori-card-more",
      ariaExpanded: String(expanded),
      onclick: () => {
        expanded = !expanded;
        render();
      }
    }, "ほかの栞 ⌄");
    const rows = others.map((bookmark) => bookmarkRow(bookmark, now, () => {
      pickBookmark(bookmark);
    }));
    card.replaceChildren(h("div", { className: "shiori-card-box" }, h("div", { className: "shiori-card-top" }, main, ...others.length > 0 ? [more] : []), ...expanded ? rows : []));
  };
  var place = (list) => {
    stopLive();
    expanded = false;
    render();
    stopLive = subscribe(render);
    list.before(card);
  };
  var remove = () => {
    stopLive();
    stopLive = () => {};
    card.remove();
  };
  var latestIsOffTimeline = () => {
    const latest = view().bookmarks[0];
    return latest !== undefined && findPost(latest.tweetId) === undefined;
  };
  var updateCard = (current) => {
    const list = current === "following" && config() !== undefined ? timelineList() : undefined;
    if (list === undefined) {
      remove();
      return;
    }
    const placed = card.nextElementSibling === list;
    if (placed === latestIsOffTimeline())
      return;
    if (!placed && isJumping())
      return;
    if ((placed ? card.getBoundingClientRect().bottom : list.getBoundingClientRect().top) < 0)
      return;
    if (placed)
      remove();
    else
      place(list);
  };

  // src/ui/history.ts
  var boundaryForm = (boundaryId, onBoundary) => {
    const input = h("input", { type: "datetime-local", className: "shiori-input", ariaLabel: "新着の範囲" });
    if (boundaryId !== undefined) {
      const at = new Date(tweetTime(boundaryId));
      at.setSeconds(0, 0);
      input.valueAsNumber = at.getTime() - at.getTimezoneOffset() * 60000;
    }
    const submit = h("button", { className: "shiori-primary" }, "決定");
    const showSubmit = () => {
      submit.hidden = input.value === "";
    };
    showSubmit();
    return h("form", {
      className: "shiori-range-form",
      oninput: showSubmit,
      onsubmit: (event) => {
        event.preventDefault();
        onBoundary(parseDateTimeInput(input.value));
      }
    }, input, h("button", { type: "button", className: "shiori-outline", onclick: () => onBoundary(undefined) }, "戻る"), submit);
  };
  var historyView = (props) => h("div", { className: "shiori-history" }, h("div", { className: "shiori-heading" }, "栞から読む"), ...props.failure ? [h("div", { className: "shiori-error", role: "alert" }, failureMessage(props.failure))] : [], h("div", { className: "shiori-list" }, ...props.bookmarks.map((bookmark) => bookmarkRow(bookmark, props.now, () => props.onPick(bookmark)))), h("div", { className: "shiori-foot" }, ...props.editingBoundary ? [boundaryForm(props.boundaryId, props.onBoundary)] : [
    h("button", { className: "shiori-latest", onclick: props.onLatest }, "↑ 最新に戻る"),
    h("button", { className: "shiori-range", onclick: props.onEditBoundary }, props.boundaryId === undefined ? "新着の範囲：未設定 ›" : `新着は ${monthDayTime(tweetTime(props.boundaryId))} まで ›`),
    h("button", { className: "shiori-gear", ariaLabel: "設定", onclick: props.onSettings }, "⚙︎")
  ]));

  // src/ui/setup.ts
  var tokenUrl = (now) => `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
    name: `shiori ${monthDayTime(now)}`,
    expires_in: "none",
    gists: "write"
  })}`;
  var startButton = (start) => {
    const error = h("div", { className: "shiori-error", role: "alert" });
    const button = h("button", { className: "shiori-primary" }, "はじめる");
    button.onclick = async () => {
      button.disabled = true;
      try {
        error.textContent = await start() ?? "";
      } catch (cause) {
        error.textContent = failureMessage({ reason: "unexpected" });
        throw cause;
      } finally {
        button.disabled = false;
      }
    };
    return [error, button];
  };
  var deviceField = () => {
    const input = h("input", { className: "shiori-input", value: deviceName() });
    return [
      h("label", { className: "shiori-field" }, h("span", { className: "shiori-sub" }, "この端末の名前"), input),
      input
    ];
  };
  var step = (n, title, ...body) => h("div", { className: "shiori-step" }, h("span", { className: "shiori-num", ariaHidden: "true" }, String(n)), h("div", { className: "shiori-step-body" }, h("div", { className: "shiori-step-title" }, title), ...body));
  var firstDeviceForm = (props) => {
    const token = h("input", {
      className: "shiori-input",
      placeholder: "github_pat_ で始まる文字列",
      ariaLabel: "トークン",
      autocomplete: "off",
      spellcheck: false
    });
    const [field, device] = deviceField();
    return h("div", { className: "shiori-setup" }, h("div", { className: "shiori-title" }, "栞の保存場所を用意する"), h("p", { className: "shiori-sub" }, "栞の位置は、あなたの GitHub アカウントの Gist に暗号化して保存します。異なる端末で同じ Gist を読み書きすることで栞を共有します。"), step(1, "GitHub でトークンを作る", h("p", { className: "shiori-sub" }, "開いたページの一番下にある「Generate token」を押し、表示された文字列をコピーしてください。"), h("button", {
      className: "shiori-outline",
      onclick: () => {
        window.open(tokenUrl(Date.now()), "_blank", "noopener");
      }
    }, "GitHub を開く ↗")), step(2, "トークンを貼り付ける", token), field, ...startButton(() => props.onStart(token.value, device.value)), h("button", { className: "shiori-link", onclick: props.onUseCode }, "ほかの端末で設定済みの場合（設定コードで始める）"));
  };
  var codeEntryForm = (props) => {
    const code = h("textarea", {
      className: "shiori-input shiori-code",
      rows: 3,
      ariaLabel: "設定コード",
      autocomplete: "off",
      spellcheck: false
    });
    const [field, device] = deviceField();
    return h("div", { className: "shiori-setup" }, h("div", { className: "shiori-title" }, "設定コードで始める"), code, field, ...startButton(() => props.onStart(code.value, device.value)));
  };
  var COPY_LABEL = "設定コードをコピー";
  var codeView = (props) => {
    const copy = h("button", { className: "shiori-primary" }, COPY_LABEL);
    const showResult = (label) => {
      copy.textContent = label;
      setTimeout(() => {
        copy.textContent = COPY_LABEL;
      }, 2000);
    };
    copy.onclick = () => navigator.clipboard.writeText(props.code).then(() => showResult("コピーしました"), () => showResult("コピーできませんでした"));
    return h("div", { className: "shiori-setup" }, h("div", { className: "shiori-title" }, "他の端末と栞を共有する"), h("div", { className: "shiori-code shiori-code-box" }, props.code), copy, h("button", { className: "shiori-outline", onclick: props.onClose }, "閉じる"));
  };
  var settingsView = (props) => {
    const rename = h("button", { className: "shiori-menu-item" }, "端末の名前を変える");
    rename.onclick = () => {
      const input = h("input", { className: "shiori-input", value: props.device, ariaLabel: "この端末の名前" });
      rename.replaceWith(h("div", { className: "shiori-rename" }, input, h("button", { className: "shiori-primary", onclick: () => props.onRename(input.value) }, "保存")));
      input.focus();
    };
    return h("div", { className: "shiori-setup" }, h("button", { className: "shiori-menu-item", onclick: props.onShowCode }, "設定コードを表示する"), rename, h("button", {
      className: "shiori-menu-item shiori-danger",
      onclick: () => {
        if (confirm("この端末の設定を消しますか？"))
          props.onReset();
      }
    }, "この端末の設定を消す"));
  };

  // src/ui/sheet.ts
  var PIN_ROOM = 48;
  var POPUP_WIDTH = 360;
  var close;
  var closeSheet = () => close?.();
  var toggleSheet = (anchor) => {
    if (close)
      closeSheet();
    else
      close = openSheet(anchor);
  };
  var panelFor = (anchor) => {
    if (layout().mobile)
      return h("div", { className: "shiori-sheet" });
    const rect = anchor.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const panel = h("div", { className: "shiori-popup" });
    Object.assign(panel.style, { width: `${POPUP_WIDTH}px`, bottom: `${innerHeight - rect.top + 8}px` }, rect.left + POPUP_WIDTH <= width - 16 ? { left: `${rect.left}px` } : { right: `${width - rect.right}px` });
    return panel;
  };
  var highlight = (post) => {
    const { el } = post;
    const padding = el.style.paddingBottom;
    el.style.paddingBottom = `${Number.parseFloat(getComputedStyle(el).paddingBottom) + PIN_ROOM}px`;
    const pinButton = h("button", {
      className: "shiori-pin",
      onclick: () => {
        pin(post);
        closeSheet();
      }
    }, h("span", {}, "\uD83D\uDD16"), h("span", {}, "栞をはさむ"));
    const frame = h("div", { className: "shiori-frame" }, pinButton);
    document.body.append(frame);
    let raf = 0;
    const follow = () => {
      const { top, left, width, height } = el.getBoundingClientRect();
      Object.assign(frame.style, { top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` });
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => {
      cancelAnimationFrame(raf);
      frame.remove();
      el.style.paddingBottom = padding;
    };
  };
  var setupForm = (show) => firstDeviceForm({
    onStart: async (token, device) => {
      const failure = await setupFirstDevice(token, device);
      if (failure)
        return failureMessage(failure);
      show(codeView({ code: setupCode() ?? "", onClose: closeSheet }));
      return;
    },
    onUseCode: () => show(codeEntryForm({
      onStart: async (code, device) => {
        const failure = await setupWithCode(code, device);
        if (failure)
          return failureMessage(failure);
        closeSheet();
        return;
      }
    }))
  });
  var historyContent = (actions) => {
    const current = status();
    const { bookmarks, boundaryId } = view();
    return historyView({
      ...actions,
      bookmarks,
      boundaryId,
      now: Date.now(),
      onPick: (bookmark) => {
        pickBookmark(bookmark);
      },
      failure: current.kind === "error" ? current : undefined,
      onLatest: () => {
        goLatest();
      }
    });
  };
  var settingsContent = (show, showHistory) => settingsView({
    device: deviceName(),
    onShowCode: () => show(codeView({ code: setupCode() ?? "", onClose: closeSheet })),
    onRename: (device) => {
      const saved = config();
      if (saved && device.trim())
        saveConfig({ ...saved, device: device.trim() });
      showHistory();
    },
    onReset: () => {
      saveConfig(undefined);
      closeSheet();
    }
  });
  var openSheet = (anchor) => {
    const configured = config() !== undefined;
    const post = configured ? topPost() : undefined;
    const backdrop = h("div", { className: post ? "shiori-backdrop" : "shiori-backdrop shiori-dim", onclick: closeSheet });
    const panel = panelFor(anchor);
    let stopLive = () => {};
    const show = (content) => {
      stopLive();
      stopLive = () => {};
      panel.replaceChildren(content);
    };
    const history = (editingBoundary) => historyContent({
      editingBoundary,
      onEditBoundary: () => show(history(true)),
      onBoundary: (ms) => {
        if (ms !== undefined)
          commit({ kind: "boundary", boundaryId: idAt(ms) });
        showHistory();
      },
      onSettings: openSettings
    });
    const showHistory = () => {
      stopLive();
      const render = () => panel.replaceChildren(history(false));
      render();
      stopLive = subscribe(render);
    };
    const openSettings = () => show(settingsContent(show, showHistory));
    if (configured) {
      showHistory();
      refresh();
    } else {
      show(setupForm(show));
    }
    const onKey = (event) => {
      if (event.key === "Escape")
        closeSheet();
    };
    const unhighlight = post ? highlight(post) : () => {};
    document.body.append(backdrop, panel);
    document.addEventListener("keydown", onKey);
    return () => {
      close = undefined;
      stopLive();
      unhighlight();
      backdrop.remove();
      panel.remove();
      document.removeEventListener("keydown", onKey);
    };
  };

  // src/ui/style.ts
  var DEFAULT_ACCENT = "#1d9bf0";
  var channels = (color) => (color.match(/[\d.]+/g) ?? []).map(Number);
  var isDark = (background) => {
    const [r = 255, g = 255, b = 255] = channels(background);
    return 0.299 * r + 0.587 * g + 0.114 * b < 128;
  };
  var readableAccent = (accent) => {
    const [, , b, alpha] = channels(accent);
    return b === undefined || alpha === 0 ? DEFAULT_ACCENT : accent;
  };
  var palette = (background, accent) => ({
    "--shiori-bg": background,
    ...isDark(background) ? { "--shiori-text": "#e7e9ea", "--shiori-sub": "#71767b", "--shiori-line": "#2f3336" } : { "--shiori-text": "#0f1419", "--shiori-sub": "#536471", "--shiori-line": "#eff3f4" },
    "--shiori-accent": readableAccent(accent)
  });
  var CSS = `
.shiori-button {
  position: fixed;
  z-index: 9999;
  width: 48px;
  height: 48px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--shiori-accent);
  color: #fff;
  font-size: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .6);
  cursor: pointer;
}
.shiori-badge {
  position: absolute;
  top: -2px;
  right: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 2px solid var(--shiori-bg);
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}
.shiori-badge-idle {
  display: none;
}
.shiori-badge-saved {
  background: #00ba7c;
}
.shiori-badge-saved::after {
  content: "";
  width: 3px;
  height: 7px;
  margin-top: -2px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.shiori-badge-error {
  background: #f4212e;
}
.shiori-sheet, .shiori-popup, .shiori-pin, .shiori-card, .shiori-toast, .shiori-banner {
  font-family: TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  font-size: 15px;
  line-height: 1.35;
}
.shiori-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10000;
  touch-action: none;
}
.shiori-dim {
  background: rgba(91, 112, 131, .4);
}
.shiori-frame {
  position: fixed;
  z-index: 10001;
  pointer-events: none;
  background: color-mix(in srgb, var(--shiori-accent) 6%, transparent);
  box-shadow: inset 3px 0 0 var(--shiori-accent), 0 0 0 100vmax rgba(91, 112, 131, .4);
}
.shiori-pin {
  pointer-events: auto;
  position: absolute;
  right: 12px;
  bottom: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: none;
  border-radius: 9999px;
  background: var(--shiori-accent);
  color: #fff;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .6);
  cursor: pointer;
}
.shiori-sheet, .shiori-popup {
  position: fixed;
  z-index: 10002;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--shiori-bg);
  color: var(--shiori-text);
  box-shadow: 0 -4px 16px rgba(0, 0, 0, .5);
}
.shiori-sheet {
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 75vh;
  padding-top: 8px;
  border-top: 1px solid var(--shiori-line);
  border-radius: 16px 16px 0 0;
}
.shiori-sheet::before {
  content: "";
  flex: none;
  width: 32px;
  height: 4px;
  margin: 0 auto 10px;
  border-radius: 2px;
  background: var(--shiori-sub);
  opacity: .5;
}
.shiori-popup {
  max-height: 70vh;
  padding-top: 12px;
  border: 1px solid var(--shiori-line);
  border-radius: 16px;
}
.shiori-history {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.shiori-heading {
  padding: 2px 16px 8px;
  color: var(--shiori-sub);
  font-size: 13px;
  font-weight: 700;
}
.shiori-list {
  overflow-y: auto;
  overscroll-behavior: contain;
}
.shiori-history > .shiori-error {
  padding: 0 16px 8px;
}
.shiori-foot {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--shiori-line);
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
  font-size: 13px;
}
.shiori-latest, .shiori-range {
  padding: 4px 0;
  border: none;
  background: transparent;
  color: var(--shiori-sub);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.shiori-latest {
  color: var(--shiori-accent);
  font-weight: 700;
}
.shiori-range-form {
  display: flex;
  flex: 1;
  gap: 8px;
  min-width: 0;
}
.shiori-range-form button {
  flex: none;
  padding: 8px 14px;
}
.shiori-gear {
  margin-left: auto;
  padding: 4px 6px;
  border: none;
  background: transparent;
  color: var(--shiori-sub);
  font-size: 18px;
  cursor: pointer;
}
.shiori-menu-item {
  padding: 10px 0;
  border: none;
  border-bottom: 1px solid var(--shiori-line);
  background: transparent;
  color: var(--shiori-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.shiori-danger {
  color: #f4212e;
}
.shiori-rename {
  display: flex;
  gap: 8px;
}
.shiori-rename .shiori-primary {
  flex: none;
  white-space: nowrap;
}
.shiori-row {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 16px;
  border-top: 1px solid var(--shiori-line);
  cursor: pointer;
}
.shiori-row:focus-visible {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
}
.shiori-history .shiori-row:first-child {
  background: color-mix(in srgb, var(--shiori-text) 4%, transparent);
}
.shiori-row-body {
  flex: 1;
  min-width: 0;
}
.shiori-row-body > span {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.shiori-card {
  padding: 12px;
  border-bottom: 1px solid var(--shiori-line);
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
}
.shiori-card-box {
  border: 1px solid var(--shiori-accent);
  border-radius: 16px;
  overflow: hidden;
  background: var(--shiori-bg);
  color: var(--shiori-text);
}
.shiori-card-top {
  position: relative;
  background: color-mix(in srgb, var(--shiori-accent) 12%, transparent);
}
.shiori-card-main {
  all: unset;
  box-sizing: border-box;
  display: block;
  width: 100%;
  padding: 12px 16px;
  cursor: pointer;
}
.shiori-card-main:focus-visible, .shiori-card-more:focus-visible {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
  border-radius: 16px;
}
.shiori-card-go {
  display: block;
  margin-bottom: 6px;
  color: var(--shiori-accent);
  font-weight: 800;
}
.shiori-card-main .shiori-small {
  padding-right: 96px;
}
.shiori-card-more {
  position: absolute;
  right: 8px;
  bottom: 6px;
  padding: 6px 8px;
  border: none;
  background: transparent;
  color: var(--shiori-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.shiori-sub {
  color: var(--shiori-sub);
}
.shiori-small {
  font-size: 13px;
}
.shiori-chevron {
  font-size: 20px;
}
.shiori-setup {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 2px 16px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.shiori-setup p {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
}
.shiori-title {
  font-size: 17px;
  font-weight: 800;
}
.shiori-step {
  display: flex;
  gap: 10px;
}
.shiori-num {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--shiori-accent);
  color: #fff;
  font-size: 13px;
  font-weight: 800;
}
.shiori-step-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.shiori-step-title {
  font-weight: 700;
}
.shiori-input {
  box-sizing: border-box;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--shiori-sub);
  border-radius: 6px;
  background: transparent;
  color: var(--shiori-text);
  font: inherit;
}
.shiori-input:focus {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -1px;
}
.shiori-field {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  white-space: nowrap;
}
.shiori-code {
  font-family: ui-monospace, monospace;
  font-size: 13px;
  word-break: break-all;
  resize: none;
}
.shiori-code-box {
  padding: 8px 10px;
  border: 1px solid var(--shiori-line);
  border-radius: 6px;
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
  user-select: all;
}
.shiori-primary, .shiori-outline, .shiori-link {
  padding: 8px 16px;
  text-align: center;
  border-radius: 9999px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.shiori-primary {
  border: none;
  background: var(--shiori-accent);
  color: #fff;
}
.shiori-primary:disabled {
  opacity: .5;
  cursor: default;
}
.shiori-outline {
  border: 1px solid var(--shiori-sub);
  background: transparent;
  color: var(--shiori-text);
}
.shiori-link {
  border: none;
  background: transparent;
  color: var(--shiori-accent);
  font-size: 13px;
  font-weight: 400;
}
.shiori-error:not(:empty) {
  color: #f4212e;
  font-size: 13px;
}
.shiori-banner {
  position: fixed;
  z-index: 9998;
  box-sizing: border-box;
  padding: 12px 16px;
  border: 1px solid var(--shiori-line);
  border-radius: 16px;
  background: color-mix(in srgb, var(--shiori-text) 6%, var(--shiori-bg));
  color: var(--shiori-text);
  box-shadow: 0 4px 14px rgba(0, 0, 0, .4);
}
.shiori-banner-title {
  font-weight: 700;
}
.shiori-banner-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.shiori-banner-buttons button {
  min-width: 88px;
}
.shiori-toast {
  position: fixed;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--shiori-accent, ${DEFAULT_ACCENT});
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .4);
}
.shiori-toast button {
  flex: none;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}
[data-shiori-start] {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
}
`;

  // src/ui/toast.ts
  var SHOW_MS = 5000;
  var toast = h("div", { className: "shiori-toast", role: "status" });
  var timer;
  var hideLater = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (toast.matches(":focus-within"))
        hideLater();
      else
        toast.remove();
    }, SHOW_MS);
  };
  var showToast = (message, action) => {
    const button = action && h("button", {
      onclick: () => {
        toast.remove();
        action.run();
      }
    }, action.label);
    toast.replaceChildren(h("span", {}, message), ...button ? [button] : []);
    dock(toast, layout());
    hideLater();
  };
  var toastHeight = () => dockedHeight(toast);

  // src/ui/overlay.ts
  var START = "data-shiori-start";
  var button = createButton(() => toggleSheet(button));
  var markStart = () => {
    const id = searchedId(location.href);
    const start = id === undefined ? undefined : findPost(id);
    for (const el of document.querySelectorAll(`[${START}]`)) {
      if (el !== start)
        el.removeAttribute(START);
    }
    start?.setAttribute(START, "");
  };
  var startOverlay = () => {
    addStyle(CSS);
  };
  var updateOverlay = (place) => {
    updateCard(place);
    if (place === undefined) {
      closeSheet();
      updateBanner(undefined);
      liftCompose(0);
      button.remove();
      return;
    }
    const { background, accent } = readColors();
    for (const [name, value] of Object.entries(palette(background, accent))) {
      document.documentElement.style.setProperty(name, value);
    }
    const current = layout();
    const toast = toastHeight();
    const lift = toast + updateBanner(toast > 0 ? undefined : current);
    liftCompose(current.mobile ? lift : 0);
    placeButton(button, layout(), lift);
    markStart();
  };

  // src/main.ts
  var previous;
  var tick = () => {
    const place = currentPlace();
    if (place !== undefined && previous === undefined)
      enterPlace();
    if (place === undefined && previous !== undefined)
      leavePlace();
    previous = place;
    updateOverlay(place);
  };
  startOverlay();
  startAutosave();
  tick();
  setInterval(tick, 500);
  finishLatest()?.then((outcome) => {
    if (outcome.ok)
      showToast("新着の範囲を更新しました", { label: "元に戻す", run: outcome.undo });
    else
      showToast("最新の投稿を読み込めませんでした");
    tick();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && currentPlace() !== undefined)
      refresh();
  });
})();
