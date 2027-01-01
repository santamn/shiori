# コードの読み方

TypeScript に馴染みがない人が、このリポジトリのコードを読み始めるための案内です。

最初に読むのは `src/state.ts` です。栞のルールがほぼすべて入っていて、画面や通信のコードは混ざっていません。ここが分かれば、残りのコードは「いつ呼ぶか」「どこに保存するか」「どう見せるか」として読めます。

## 読む順番

1. [設計書](superpowers/specs/2026-12-14-shiori-design.md)の「用語」：「周番号」はコードの `round`、「読み終わりの位置」は `boundaryId` にあたります。
2. `src/state.ts`：`State` が保存するデータ、`Op` が起こりうる操作です。`applyOp` は、今の状態と操作から次の状態を計算します。
3. `src/state.test.ts`：「auto は最新の栞より古い位置へだけ動かす」のように、テスト名が仕様の説明になっています。`applyOp` の分岐と見比べながら読みます。
4. `src/main.ts`：起動時の処理です。`tick` が一定の間隔で今いる場所を調べ、表示を更新します。
5. `src/reading/save.ts`、`src/reading/jump.ts`：前者は栞の保存、後者は「続きから読む」と「最新に戻る」です。
6. `src/store/sync.ts`、`src/store/index.ts`：Gist との同期です。短い `sync.ts` で流れをつかんでから、同期のタイミングを制御する `index.ts` に進みます。`index.ts` がこのリポジトリで一番難しい部分です。

`src/ui/` は画面の表示とボタンの処理なので、後回しにできます。`src/x.ts`（X の画面の読み取り）と `src/platform.ts`（Violentmonkey の API）は、呼び出しが出てきたときに読めば足ります。

## 栞が自動で保存されるまでの流れ

```text
スクロールが止まる
 → recordCandidate（reading/save.ts）  画面の一番上の投稿から op を作る
 → commit（store/index.ts）            op を端末内の pending に積む
 → syncOnce（store/sync.ts）           Gist を読み、op を当てて書き戻す
```

状態を直接書き換えず、操作（op）を溜めて後から当てます。通信に失敗しても op が端末内に残るので、次の機会にやり直せます。

`applyOp` は、操作を当てる条件を満たさないとき、受け取った `state` をそのまま返します。`recordCandidate` にある `applyOp(state, op) !== state` は、この性質を使って「この操作で状態が変わるか」を調べています。

## よく出てくる TypeScript の書き方

| 書き方 | 意味 |
| --- | --- |
| `const f = (a: string): number => ...` | 関数の定義。引数が `string`、戻り値が `number` |
| `type Via = 'auto' \| 'manual'` | この文字列のどれか（enum に近い） |
| `{ kind: 'undo'; ... } \| { kind: 'boundary'; ... }` | `kind` で見分ける複数の形。`switch (op.kind)` で分岐する |
| `lastLatestId?: string` | なくてもよい項目 |
| `{ ...state, round: 1 }` | `state` をコピーして `round` だけ変える |
| `const [latest, ...older] = xs` | 先頭と残りに分ける |
| `a?.b` | `a` が `null` か `undefined` なら `undefined`、それ以外は `a.b` |
| `a ?? b` | `a` が `null` か `undefined` なら `b`、それ以外は `a` |
| `void commit(op)` | 非同期処理を始めるが、完了を待たない |

`readonly` は書き換えを禁止する印です。処理の流れを追うときは読み飛ばせます。
