# userscripts
自分用Userscripts置き場

## 共通部品

`lib/glass-panel.js` は設定メニューの共通部品で、各スクリプトが `@require` で読み込みます。URL はコミットで固定しているので、直したときは次の順で反映します。

1. `lib` の変更だけをコミットする
2. 各スクリプトの `@require` をそのコミットのハッシュ（40 桁）に変え、`@version` を上げてコミットする
