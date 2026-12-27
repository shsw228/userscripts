# ASOBI STAGE コメントビューア

アーカイブ視聴中に公式ページが受信したコメントを、動画上に流して書き出すユーザースクリプト（Tampermonkey 向け）。

- スクリプトからはリクエストを送らない。公式の WebSocket の送受信を読むだけにする
- 保存できるのは視聴した範囲。ブラウザ内（IndexedDB）に貯まり、次回の視聴分と合算される
- 「小窓で見る」で、コメントごと Document Picture-in-Picture に移す（Chromium 系のみ）
- スタンプは `[スタンプ]` と表示する

## 導入

Tampermonkey を入れた状態で [comment-viewer.user.js](https://raw.githubusercontent.com/shsw228/userscripts/main/asobistage/comment-viewer.user.js) を開いてインストールする。視聴ページを再読み込みして再生すると、左下に「コメント設定」が出る。

## テスト

```sh
node --test test/core.test.mjs
```
