---
title: 'AngularプロジェクトにOxfmtを導入する'
published_at: '2026-12-01 17:03'
topics:
  - 'angular'
  - 'agent skills'
  - 'oxfmt'
  - 'rust'
published: true
source: 'https://app.notion.com/p/Angular-Oxfmt-4293521b014a80d0a10dda7bd978b680'
type: 'tech'
emoji: '✨'
---

12月1日にリリースされた Oxfmt v0.81.0にて、AngularのテンプレートHTMLのフォーマッターがRustネイティブ実装となった。これまでは内部でPrettierにデリゲートされていたため、Oxfmtらしい高速化の恩恵を受けられていなかったが、ようやく第一級サポートとなった。

https://x.com/Cameron_C2/status/2127533763894841809?a=_iMFflGlJxDli_Xx54Y&s=20

## サンプルプロジェクト

実際にAngular CLIで作ったプロジェクトにOxfmtを導入したサンプルを用意した。このプロジェクトでは、ng newコマンドで作成してデフォルトのPrettierが有効な状態から、Tailwind CSSを導入し、アプリケーションコードがある状態でOxfmtへの移行を行った。

https://github.com/lacolaco/angular-oxfmt-playground

Oxfmtへの移行のプルリクエストを見ると、ほぼフォーマットの差分なしに導入できることがわかる。手順も、パッケージをインストールしたうえで公式のマイグレーションコマンドを実行、あとは少し設定を調整するだけだ。

https://github.com/lacolaco/angular-oxfmt-playground/pull/10

いまどき人手で移行することもないと思うのでスキルも作ってある。`lacolaco/skills`レポジトリから`migrate-angular-oxfmt`スキルをインストールしてもらえればOKだ。中身をそのままコピペしてもいいだろう。好きに活用してほしい。

```shell
> npx skills add lacolaco/skills --skill migrate-angular-oxfmt
```

https://github.com/lacolaco/skills/blob/main/docs/angular/migrate-angular-oxfmt.md

## 高速化される？

サンプルプロジェクトは規模がとても小さいのでベンチマークとしては参考にならないが、一応計測をしてみた。100回フォーマットしたときの中央値では、キャッシュがない状態のPrettierよりは優位に速くなりそうだ。キャッシュがあるとさすがに速いが、逆に言えば、キャッシュなしでキャッシュありのPrettier水準のスピードに近いのはすごい。ところで、Tailwind CSSのクラスを並べ替える処理はどちらにとっても重いようである。

![image](/images/angular-oxfmt-migration/format-time.b52d1c8bd0b334c7.png)

数百〜数千コンポーネントあるような大規模なプロジェクトではもっと差が開くのではないかと思うので、そのようなケースでの実測データを計測できた人がいたらぜひブログやZennなどで発信してほしい。

