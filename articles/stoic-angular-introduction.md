---
title: 'AIに書かせるAngularのためのLintルール stoic-angular'
published_at: '2026-12-18 00:19'
topics:
  - 'angular'
  - 'ai'
  - 'eslint'
  - 'パターン'
  - 'oss'
published: true
source: 'https://app.notion.com/p/AI-Angular-Lint-stoic-angular-4393521b014a80b38936d76f82abeb03'
type: 'tech'
emoji: '✨'
---

AngularプロジェクトをAIエージェントを使って開発する上で、コンポーネントの書き方や置き方、フレームワークの使い方の一貫性について考えることが多い。Angularは、ひとつの目的を達成するための方法を比較的絞っているほうだとは思うが、それでもある程度の自由度はあり、実装者によって揺らぐ「どっちでもいい」選択肢がある。そういう自由度はAIに書かせるうえで利点になることは少ない。指示を出した時点で「だいたいこういうコードになるだろう」という予測ができないと、細部までコードレビューしないといけなくなる。**コードを予測可能なパターンの集まりに落とし込む**ことが重要で、そのためには、そもそもパターンからの逸脱を不可能にしてしまうのが手っ取り早い。

というわけで、**stoic-angular**はAngularプロジェクトが僕好みのコードになるようにガチガチにAIを締め付けるためのLintルールプロジェクトである。フレームワークが残している選択肢を奪い、**出力コードの予測可能性を高める**ことを重視している。結果的にそれが読みやすさの面でベストになることを目指しているのではない。多少クセがあったとしても、パターンとして慣れてしまえば、あとはそのパターンに当てはめて把握できるということを優先している。なので、これは人間が書くときに使うと死ぬほど足を引っ張るはず。人間が書くなら使わないほうがいい。

僕好みにチューニングしているので当然万人向けではないが、部分的には他の人のプロジェクトでもおすすめできるものもあるので、一通り紹介する。ちなみにまるっと全部使ってみたい場合は、npmから`eslint-plugin-stoic-angular`をインストールできる。導入用プロンプトも用意しているのでREADMEからコピペしてほしい。

https://github.com/lacolaco/stoic-angular

## TypeScript一般ルール

Angular関係なくTypeScriptコード一般に適用しているのは以下のルール。

- [`call-or-pass`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/call-or-pass.md)
- [`if-only-at-start`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/if-only-at-start.md)
- [`max-function-lines`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/max-function-lines.md)
- [`no-class-inheritance`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-class-inheritance.md)
- [`no-else`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-else.md)
- [`no-inline-union`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-inline-union.md)
- [`no-switch`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-switch.md)
- [`complexity`](https://github.com/eslint/eslint/blob/main/docs/src/rules/complexity.md)
- [`no-nested-ternary`](https://github.com/eslint/eslint/blob/main/docs/src/rules/no-nested-ternary.md)
- [`no-sequences`](https://github.com/eslint/eslint/blob/main/docs/src/rules/no-sequences.md)

そもそもstoic-angularのコンセプトは『実践で学ぶコード改善の極意』に大きく影響を受けており、この本の中で書かれているルールをいくつか拝借している。

https://book.mynavi.jp/ec/products/detail/id=147499

https://www.youtube.com/watch?v=OhZtZJnkKDI

`max-function-lines`なんかはまさに「5行ルール」に対応するものだ。お気に入りは`call-or-pass`で、これはひとつのスコープの中であるオブジェクトがメソッドのレシーバになりながら別の関数の引数にもなるという書き方を禁止するものだ。

```typescript
// Incorrect
function average(arr: number[]): number {
  return sum(arr) / arr.length;
}

// Correct
function average(arr: number[]): number {
  return sum(arr) / size(arr);
}
```

## Angular専用ルール

Angularフレームワークの使い方に関してのルールは以下のもの。

- [`max-directory-entries`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/max-directory-entries.md)
- [`no-change-hooks`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-change-hooks.md)
- [`no-custom-pipe`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-custom-pipe.md)
- [`no-declarable-accessor`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-declarable-accessor.md)
- [`no-declarable-hidden-member`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-declarable-hidden-member.md)
- [`no-declarable-http-client`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-declarable-http-client.md)
- [`no-declarable-suffix`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-declarable-suffix.md)
- [`no-extra-exports`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-extra-exports.md)
- [`no-inline-styles`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-inline-styles.md)
- [`no-legacy-animations`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-legacy-animations.md)
- [`no-legacy-forms`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-legacy-forms.md)
- [`no-legacy-http`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-legacy-http.md)
- [`no-pipe-injection`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-pipe-injection.md)
- [`no-template-url`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-template-url.md)
- [`readonly-framework-field`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/readonly-framework-field.md)
- [`require-form-root`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/require-form-root.md)
- [`@angular-eslint/no-pipe-impure`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/docs/rules/no-pipe-impure.md)
- [`@angular-eslint/prefer-host-metadata-property`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-host-metadata-property.md)
- [`@angular-eslint/prefer-output-emitter-ref`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-output-emitter-ref.md)
- [`@angular-eslint/prefer-service-decorator`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-service-decorator.md)
- [`@angular-eslint/prefer-signals`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-signals.md)
- [`@angular-eslint/template/prefer-self-closing-tags`](https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin-template/docs/rules/prefer-self-closing-tags.md)

### コンポーネント宣言の強制

まず最優先で縛るのは、コンポーネントのテンプレートのインラインである。本来はTSファイル内にインラインで書いてもいいし、HTMLファイルで書いてもいいという自由度があるが、こういう「どちらでもいい」部分を片方に強制することに意味がある。stoic-angularでは`templateUrl`を構文的に禁止して、インラインで書くしかない状況を作っている。実際AIにとってもどちらでもいいと思うが、大抵コンポーネントを編集するときはTSとHTML両方扱うのでファイル読み込みの回数が減る方を選んでいる。

一方で、CSSは`styles`を禁止して外部ファイル化を強制している。こちらもインラインに倒したって別にいいのだが、TSだけ弄るという場面のほうが割合多いという体感で分離している。あと、後述するCSSのLintのためにもファイルが分かれているほうが都合がいい。

### Signal Forms強制

これは汎用性があると思うのでおすすめしたい。「Signal Formsを使え」と指示するより、それしか使えない状況を作ったほうが実効性がある。`no-legacy-forms`ルールでは、`@angular/forms`からのインポートを禁止する。エラーメッセージでSignal Formsを使えと誘導するので、何も言わなくてもうっかり古いフォームAPIを使おうとしたAIは軌道修正される。実装も簡単なので自作するといいと思う。

https://github.com/lacolaco/stoic-angular/blob/main/src/rules/angular/no-legacy-forms.ts

### Signal強制

状態管理をSignalに寄せるために、いろいろなルールを組み合わせている。`no-change-hooks`は、`ngOnChanges`と`ngDoCheck`を禁止する。Inputの変化で何かしたければ`computed`なり`effect`なりを使えということになる。これは前提としてAngular ESLintの`@angular-eslint/prefer-signals`ルールを組み合わせることが肝要。`@Input()`を残すとsetter/getterを使う道が残ってしまう。

Signalと直接関係しないが、`readonly-framework-field`ルールも便利で、Angularが提供する関数で初期化されるフィールドは`readonly`が強制される。`input()`や`inject()`で初期化するフィールドにちゃんと`readonly`付けてるかどうか気にする必要がなくなるのでおすすめ。

### Angular宣言クラスの`public`強制

これは人間が書くなら絶対やらない自信があるが、`no-declarable-hidden-member`ルールでは、コンポーネントやディレクティブなどの宣言クラスですべてのメンバーを`public`にする。`private`や`protected`を認めない。

https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-declarable-hidden-member.md

`public`なのが都合がいいとかそういうことは別に関係なく、選択の余地をなくしているだけである。特にコンポーネントについてはv22.1から`private`フィールドをテンプレートから参照できるようになったせいで、機能的に使い分ける意味がなくなっている。本当に好みの問題になってしまったので、すべて`public`に固定させている。

### 自作パイプ禁止

これはまだ実験段階ではあるが、`computed`で文字列を作るのとカスタムパイプを使うのに機能的な差がほとんどないので、`no-custom-pipe`ルールで選択肢を奪っている。パイプは組み込みのものしか使えない。

## CSS用ルール

まだCSS用ルールは模索中。現在採用しているのは以下のもの。

- [`no-hardcoded-color`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-hardcoded-color.md)
- [`no-hardcoded-length`](https://github.com/lacolaco/stoic-angular/blob/main/docs/rules/no-hardcoded-length.md)
- [`css/use-layers`](https://github.com/eslint/css/blob/main/docs/rules/use-layers.md)
- [`css/no-important`](https://github.com/eslint/css/blob/main/docs/rules/no-important.md)

CSS変数が当たり前に使えるようになった今、コンポーネントのスタイルで色や長さをハードコードする必要はないので例外なく禁止している。リテラルが許されるのは変数宣言だけである。人間ならめんどくさくて妥協しそうだが、AIなので関係ない。

`!important`をまともに撲滅するため、`use-layers`ルールですべてのスタイルをカスケードレイヤーに含めることを強制したうえで、構文的にも禁止する`no-important`ルールを入れている。構文禁止だけだと、上書きするためにあの手この手で詳細度を上げようとして大変なことになるので、カスケードレイヤーにすべてを収めることで解決を図っている。

https://developer.mozilla.org/ja/docs/Learn_web_development/Core/Styling_basics/Cascade_layers

## まとめ

まだまだ縛りきれていないことも多いので、stoic-angularは今後も拡充を続けていくつもりだが、別にこれを広く使ってもらいたいわけではない。それよりも、それぞれの開発者の好みに応じて、予測可能性の高いコード生成ができるようにツールやノウハウを磨いていくことで、Angularというフレームワークが提供する**制約の力**を、より強く活用できるのではないかと思っている。これを読んで真似した人がいたら、どんなルールを作ったのかぜひ見せてほしい。

