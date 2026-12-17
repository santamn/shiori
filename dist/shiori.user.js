// ==UserScript==
// @name         栞
// @namespace    https://github.com/santamn/shiori
// @version      0.1.1
// @match        https://x.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @noframes
// @downloadURL  https://raw.githubusercontent.com/santamn/shiori/main/dist/shiori.user.js
// @updateURL    https://raw.githubusercontent.com/santamn/shiori/main/dist/shiori.user.js
// ==/UserScript==
(() => {

  // src/platform.ts
  var getValue = (key, fallback) => GM_getValue(key, fallback);
  var setValue = (key, value) => GM_setValue(key, value);
  var addStyle = (css) => {
    GM_addStyle(css);
  };

  // src/search.ts
  var SEARCH_PREFIX = "filter:follows include:retweets max_id:";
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

  // src/snowflake.ts
  var EPOCH = 1288834974657;
  var tweetTime = (id) => Number(BigInt(id) >> 22n) + EPOCH;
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

  // src/x.ts
  var SEL = {
    post: 'article[data-testid="tweet"]',
    text: '[data-testid="tweetText"]',
    repostLabel: '[data-testid="socialContext"]',
    column: '[data-testid="primaryColumn"]',
    tabs: '[role="tablist"]',
    selectedTab: '[role="tab"][aria-selected="true"]',
    compose: 'a[href="/compose/post"]'
  };
  var currentPlace = () => {
    if (location.pathname === "/home" && document.querySelector(SEL.selectedTab)?.textContent?.trim() === "フォロー中") {
      return "following";
    }
    return searchedId(location.href) === undefined ? undefined : "search";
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
    column: document.querySelector(SEL.column)?.getBoundingClientRect()
  });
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

  // src/ui/h.ts
  var h = (tag, props = {}, ...children) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  };

  // src/ui/button.ts
  var createButton = (onClick) => h("button", { className: "shiori-button", ariaLabel: "栞", onclick: onClick }, "\uD83D\uDD16");
  var position = ({ mobile, compose, column }) => {
    if (mobile) {
      return {
        left: `${compose ? innerWidth - compose.right : 16}px`,
        right: "auto",
        bottom: `${compose ? innerHeight - compose.bottom : 72}px`
      };
    }
    if (!column)
      return { left: "auto", right: "24px", bottom: "24px" };
    const width = document.documentElement.clientWidth;
    return width - column.right >= 48 + 2 * 16 ? { left: `${column.right + 16}px`, right: "auto", bottom: "24px" } : { left: "auto", right: `${width - column.right + 16}px`, bottom: "24px" };
  };
  var placeButton = (button, layout) => {
    if (!button.isConnected)
      document.body.append(button);
    Object.assign(button.style, position(layout));
  };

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
    }
  };

  // src/store/index.ts
  var view = () => getValue("state", EMPTY_STATE);
  var commit = async (op) => {
    setValue("state", applyOp(view(), op));
  };
  var deviceName = () => navigator.userAgent.includes("Android") ? "スマホ" : "PC";

  // src/reading/jump.ts
  var pickBookmark = async (bookmark) => {
    await commit({ kind: "pick", mark: bookmark, at: Date.now(), device: deviceName() });
    location.assign(searchUrl(bookmark.tweetId));
  };

  // src/reading/save.ts
  var pin = (post) => {
    commit({ kind: "manual", mark: markOf(post), at: Date.now(), device: deviceName() });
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

  // src/ui/row.ts
  var bookmarkRow = (bookmark, now, onClick) => h("button", { className: "shiori-row", onclick: onClick }, h("span", { className: "shiori-row-body" }, h("span", {}, h("b", {}, `@${bookmark.author}`), h("span", { className: "shiori-sub" }, ` · ${monthDayTime(tweetTime(bookmark.tweetId))}`)), h("span", {}, bookmark.text), h("span", { className: "shiori-sub shiori-small" }, `${bookmark.device} · ${savedAgo(bookmark.savedAt, now)}`)), h("span", { className: "shiori-sub shiori-chevron", ariaHidden: "true" }, "›"));

  // src/ui/history.ts
  var historyView = (props) => h("div", { className: "shiori-history" }, h("div", { className: "shiori-heading" }, "栞から読む"), h("div", { className: "shiori-list" }, ...props.bookmarks.map((bookmark) => bookmarkRow(bookmark, props.now, () => props.onPick(bookmark)))));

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
  var openSheet = (anchor) => {
    const post = topPost();
    const backdrop = h("div", { className: post ? "shiori-backdrop" : "shiori-backdrop shiori-dim", onclick: closeSheet });
    const panel = panelFor(anchor);
    panel.append(historyView({
      bookmarks: view().bookmarks,
      now: Date.now(),
      onPick: (bookmark) => {
        pickBookmark(bookmark);
      }
    }));
    const onKey = (event) => {
      if (event.key === "Escape")
        closeSheet();
    };
    const unhighlight = post ? highlight(post) : () => {};
    document.body.append(backdrop, panel);
    document.addEventListener("keydown", onKey);
    return () => {
      close = undefined;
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
.shiori-sheet, .shiori-popup, .shiori-pin {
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
.shiori-sub {
  color: var(--shiori-sub);
}
.shiori-small {
  font-size: 13px;
}
.shiori-chevron {
  font-size: 20px;
}
[data-shiori-start] {
  outline: 2px solid var(--shiori-accent);
  outline-offset: -2px;
}
`;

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
    if (place === undefined) {
      closeSheet();
      button.remove();
      return;
    }
    const { background, accent } = readColors();
    for (const [name, value] of Object.entries(palette(background, accent))) {
      document.documentElement.style.setProperty(name, value);
    }
    placeButton(button, layout());
    markStart();
  };

  // src/main.ts
  var tick = () => updateOverlay(currentPlace());
  startOverlay();
  tick();
  setInterval(tick, 500);
})();
