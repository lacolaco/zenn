---
title: 'AngularプロジェクトのためのAIハーネス構築レシピ'
published_at: '2026-12-06 01:22'
topics:
  - 'angular'
  - 'agent skills'
  - 'ai'
  - 'mcp'
  - 'css'
published: true
source: 'https://app.notion.com/p/Angular-AI-42d3521b014a808fb513d6b0a82391b2'
type: 'tech'
emoji: '✨'
---

この記事はAngularアドベントカレンダー2026 6日目の記事です。

https://qiita.com/advent-calendar/2026/angular

2026年11月29日に開催されたGoogle Developer GroupのDevFest Tokyo 2026では、Angularを使ったプロジェクトでAgentic Codingを効果的におこなうためのハーネス構築についてライブデモセッションをさせてもらいました。この記事ではセッション中に紹介したAngularプロジェクト向けハーネスの構成要素を紹介します。

https://df26.gdgs.jp/tokyo/sessions/a-new-normal-in-web-frontend-dev/

## Angular Skills / MCP Server

まず一番基本のものとして、Angularのモダンな実装パターンを把握させるためのレファレンスとして、Angular Skillsは必須といっていいでしょう。`npx skills add angular/skills`でインストールできます。`angular-developer`スキルと`angular-new-app`スキルの2つがありますが、ほとんどの場合は`angular-developer`しか使わないかと思います。

https://angular.jp/ai/agent-skills

特に理由がなければAngular CLIのMCPサーバーも入れておきます。Angular Skillsの中ではツールとしてMCPサーバーを前提としているナレッジもあるので、セットでいれておくのが推奨です。

https://angular.jp/ai/mcp

## Modern Web Guidance

あわせてこちらもほぼ必須級のスキルで、GoogleのChromeチームが公開しているWebプラットフォームのモダンなベストプラクティスを詰め込んだものです。Web仕様の普及度合いを示す[Baseline](https://web.dev/baseline?hl=ja)の基準と連動しており、それぞれのプラクティスがどういうサポート状況にあるかをAIエージェントが理解しやすくなっています。

https://developer.chrome.com/docs/modern-web-guidance?hl=ja

Angular CLIでビルドする際のサポート対象ブラウザは`.browserslistrc`ファイルで管理できますが、その内容もBaseline基準にしておくことでAIエージェントがModern Web Guidanceのうちどのプラクティスを採用可能なのかを正しく判断できるように補助できます。

```
# .browserslistrc
baseline newly available
```

## MDN MCP Server

Web標準の仕様について効率よく調査するためのツールとして、MDN MCP Serverも便利です。Modern Web Guidanceに書かれていないマイナーな仕様などは、LLMのモデルに植え付けられた古い情報だけで判断せずにMDN MCP Serverで調べるよう、`AGENTS.md`などで指示しておくとよいでしょう。

> Our goal is to give LLMs and coding agents a reliable and up-to-date source of web platform documentation - so developers can get accurate information instead of potentially outdated content their LLMs were trained on.

https://developer.mozilla.org/en-US/mcp

## Chrome DevTools MCP

これも定番ですが、実装後にブラウザを使って動作確認をさせるためのChrome DevTools MCPもAngularプロジェクトには必須級でしょう。実装後の検証方法として、`ng serve`したローカルサーバーに対してChrome DevToolsで検証シナリオを実行するように指示しておきます。

https://developer.chrome.com/docs/devtools/agents/get-started?hl=ja

ただ動作確認するだけでなく、Chrome DevToolsに組み込まれているさまざまな機能が使えます。たとえば、Lighthouseで監査したり、読み込みパフォーマンスを計測したり、メモリリークを調査したりもできます。タスクの受け入れ条件として「LCP が 2.5 秒以下、CLS が 0.1 以下であること」や、特定の操作でメモリリークが発生していないことなどをChrome DevToolsで検証するよう指示に含めておけば、有効に活用してくれるでしょう。

まだ実験的ですが、Chrome DevTools MCPを通じて、AngularがDevToolsに対して提供するさまざまなデバッグ情報をAIエージェントに読ませることができます。例えば、実行中のアプリケーションの中で依存性の注入がどう解決されているかの可視化や、Signalの依存関係のグラフ構造など、[Angular DevToolsブラウザ拡張](https://angular.jp/tools/devtools)で人間が見ることのできる情報がAIエージェント向けにも用意されます。まだドキュメントも何もないので、いずれ安定版になったときにはあらためて紹介します。

## Stylelint: `use-baseline`

Angularプロジェクトのサポート対象ブラウザをBaseline基準で定義できたら、それを静的解析にも活用できます。Stylelintの`use-baseline`プラグインを使うと、Baseline範囲に照らして互換性のあるCSS機能だけを使っているかを検査できます。

```javascript
 rules: {
    'plugin/use-baseline': [true, { available: 'newly' }],
 }
```

https://github.com/ryo-manba/stylelint-plugin-use-baseline

AngularプロジェクトでStylelintを適用する場合は、コンポーネントCSSのインライン化を禁止しましょう。せっかくのLintを回避する手段を許してしまうと意味がありません。ESLintを使っていれば、`no-restricted-syntax`ルールで簡単に定義できます。

```javascript
'no-restricted-syntax': [
    'error',
    {
      selector: "Decorator[expression.callee.name='Component'] Property[key.name='styles']",
      message: 'スタイルはstyleUrlのCSSファイルに書く。',
    },
],
```

## テンプレートの強制インライン化

これは私の経験則によるもので、好みの分かれる部分かと思いますが、AngularコンポーネントのテンプレートHTMLはすべてインライン化させます。CSSと違い、AngularのコンポーネントでHTMLをいじるときにはデータバインディングと常にセットであり、TypeScriptとHTMLを別々に読ませるより単一ファイルにしておいたほうがツール呼び出しのステップが減ることを狙っています。こちらもESLintで`templateUrl`を禁止することで強制できます。

```javascript
'no-restricted-syntax': [
    'error',
    {
      selector:
        "Decorator[expression.callee.name='Component'] Property[key.name='templateUrl']",
      message: 'テンプレートはインラインで書く。',
    },
],
```

これだけだとコンポーネントのTSファイルが肥大化しやすくなるため、あわせて入れておきたいのがテンプレート内の循環的複雑度の上限設定です。Angular ESLintプラグインから提供される`@angular-eslint/template/cyclomatic-complexity`ルールによって、テンプレート内の条件分岐が複雑になることを防止できます。

```javascript
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/cyclomatic-complexity': ['error', { maxComplexity: 5 }],
    },
  },
```

これでは条件分岐のないフラットに巨大なHTMLになることは防げませんが、その場合は大抵TS側が薄いので問題になることは少ないと考えています。もし手を打ちたければ、`@angular-eslint/component-max-inline-declarations` ルールを使うことでインラインテンプレートの行数制限を付けられます。インライン化を強制されている状況下でこの上限に当たったら、AIエージェントにはコンポーネントを分割する以外の選択肢がありません。一定サイズを超えないようにコンポーネント分割を促進したい場合には有効でしょう。

## その他色々

ここまではどのAngularプロジェクトでも汎用的にいれておいて損のないものだと思います。ライブデモで実演したプロジェクトではもっといろいろ詰め込んでおり、実験的にやってみたものもあるので、好みに合わせて適宜参考にするくらいがちょうどいいです。

https://github.com/sakupi01/devfest-tokyo-2026-angular-css-public

docs/angular/style-guide.mdでは、このプロジェクト固有の実装スタイルを記述しています。特にディレクトリ構造のルール、コンポーネントの分割粒度についての指示は明示しておいたほうが、出来上がりのばらつきを小さくするのに役立ちました。

Stylelintもライブデモではもっといろいろ厳しくしていますが、前提となるデザインシステムの作りに左右される部分ですので、やれる範囲でつまみ食いしてみることをおすすめします。

あくまでもこれは2026年11月時点でのノウハウなので、あっという間に陳腐化してしまうかもしれませんが、手元のAngularプロジェクトに取り入れられそうなものがあれば試してみてください。

