---
title: 'Angular: Signal Forms対応したSegmented Controlの実装'
published_at: '2026-12-16 06:00'
topics:
  - 'angular'
  - 'ui'
  - 'パターン'
  - 'ai'
  - 'signal forms'
published: true
source: 'https://app.notion.com/p/Angular-Signal-Forms-Segmented-Control-4363521b014a80de8498ed5d0f1e04fd'
type: 'tech'
emoji: '✨'
---

この記事は**Angularアドベントカレンダー2026** 16日目の記事です。

https://qiita.com/advent-calendar/2026/angular

---

AngularのSignal Formsは、HTML標準の入力コントロール要素に標準で対応しているため、それぞれのコントロールの入力値を自動的にモデルに反映できる。たとえば、テキスト入力であれば文字列だし、`type=number`になっていれば数値型、チェックボックスであれば真偽値型としてデータバインディングされる。一方、独自のコントロール要素に対しては、`FormValueControl<T>`インターフェースを使って組み込みのHTML要素と同じようなフォームモデルとの連携を実装できる。

独自のコントロールというのはアプリケーションやプロジェクト固有のものもあれば、一般的なUIパターンとして存在しつつHTML標準に存在しないために独自実装しているものもある。今回はその代表例として**SegmentedControl**というUIをAngularプロジェクトで採用するにあたって、Signal Formsとの連携をどのように作るのかという典型例を解説する。

## SegmentedControl

**Segmented Control**は、2つ以上の選択肢をひと続きのボタンとして横一列に並べたUIコントロールである。各区画（セグメント）がひとつの選択肢に対応し、通常はその中からひとつを選ぶ。選択中のセグメントは背景色などで区別されるため、どの選択肢が有効かをひと目で確認できる。[[1]](https://developer.apple.com/design/human-interface-guidelines/segmented-controls.md)

現代のアプリでよく見かける例が、UIテーマの設定である。「システム設定」「ライト」「ダーク」の3つからひとつを選ぶ。

![UIテーマを切り替えるSegmentedControlの例](/images/angular-signal-forms-segmented-control/segmented-theme.b51b51ee2fcdb615.png)
_UIテーマを切り替えるSegmentedControlの例_

このUIパターンは、HTML意味論的にはラジオボタングループである。DOM構造としては`fieldset`要素と`input[type=radio]`要素で表現され、CSSで見た目を横並びのセグメントにすれば実装できる。

```html
<fieldset>
  <legend>UIテーマ</legend>

  <label>
    <input type="radio" name="theme" value="system">
    システム設定
  </label>
  <label>
    <input type="radio" name="theme" value="light" checked>
    ライト
  </label>
  <label>
    <input type="radio" name="theme" value="dark">
    ダーク
  </label>
</fieldset>
```

## 3値入力のFormValueControl

UIとしての実装はそれほど難しくないが、SegmentedControlを再利用可能なAngularコンポーネントとして、Signal Formsと連携できるコントロール要素となるように実装するためには、ひと手間が必要だ。

まず、選択肢の値の型をジェネリック型パラメータ `T` とした `SegmentedControl<T>` を実装する。コンポーネントがフォームに公開するのは、各ラジオボタンの真偽値ではなく、選択中の項目を表すひとつの `value` である。

```typescript
import { Component, input, model } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

@Component({
  selector: 'ui-segmented-control',
  template: `
    <fieldset>
      <legend>{{ label() }}</legend>
      @for (option of options(); track option.value) {
        <label>
          <input
            type="radio"
            [name]="name()"
            [checked]="option.value === value()"
            (change)="value.set(option.value)"
          />
          {{ option.label }}
        </label>
      }
    </fieldset>
  `,
})
export class SegmentedControl<T> implements FormValueControl<T> {
  readonly value = model.required<NoInfer<T>>();
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly { value: T; label: string }[]>();
}
```

フォーム側から `value` が変わると、対応するラジオボタンの `checked` が更新される。逆に、ユーザーが別のラジオボタンを選ぶと、`change` イベントで `value` が更新される。グループ内のラジオボタンには同じ `name` を割り当てる。`name` は `FormValueControl` が定める入力のひとつで、`[formField]` でフィールドとつなぐと、フォームとフィールドごとに一意な名前が自動で渡される。そのため、使う側で `name` を指定する必要はない。

`value` の型を `NoInfer<T>` にしているのは、`T` を `options` の型だけから推論させるためである。`NoInfer` がなければ、`[formField]` が `value` に渡すフィールドの型も `T` の推論に使われる。その場合、選択肢が `ThemeOption` 型なのに `string` 型のフィールドを渡すと、`T` が `string` に広がってエラーにならない。`NoInfer` を付けると、`T` は選択肢から決まり、選択肢の値の型に合わないフィールドを渡したところでテンプレートの型チェックがエラーを出す。

### 設定コンポーネントで使う

設定コンポーネントでは、選択値を `ThemeOption` 型で表す。`themeOptions` を `[options]` に渡すと、テンプレートの型チェックでは `SegmentedControl<T>` の `T` が `ThemeOption` として推論される。`[formField]` には、同じ型の値を持つ `settingsForm.theme` を渡す。

```typescript
import { Component, computed, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { SegmentedControl } from './segmented-control';

type ThemeOption = 'system' | 'light' | 'dark';

@Component({
  selector: 'app-settings',
  imports: [FormField, SegmentedControl],
  template: `
    <ui-segmented-control
      label="UIテーマ"
      [options]="themeOptions"
      [formField]="settingsForm.theme"
    />
  `,
})
export class Settings {
  protected readonly themeOptions: readonly {
    value: ThemeOption;
    label: string;
  }[] = [
    { value: 'system', label: 'システム設定' },
    { value: 'light', label: 'ライト' },
    { value: 'dark', label: 'ダーク' },
  ];

  private readonly settings = signal<{ theme: ThemeOption }>({ theme: 'light' });
  protected readonly settingsForm = form(this.settings);

  // Signal<ThemeOption> と推論される。
  readonly selectedTheme = computed(() => this.settingsForm.theme().value());
}
```

フォーム側では `form()` がモデルの型を引き継ぐため、`settingsForm.theme().value()` の戻り値も `ThemeOption` になる。

## AIにパターンを教える

ただ実装するだけならここまでの内容で終わりだが、SegmentedControlという汎用的なUIパターンを、毎回このようにAI Agentに書かせるには、残念ながらAIモデル側の知識がまだ足りない。試してもらえばわかるが、Signal FormsでSegmentedControlを実装するように指示すると毎回ちょっと違う形になる。`FormValueControl<T>`の形にしてくれるのはまれだ。

ということで、そのプロジェクトの中で採用されているUIパターンがあるのなら、そのパターンの典型的な実装例をコンテキストに与えておくのをおすすめする。与え方にはいろいろあるが、膨大でなければ`AGENTS.md`的な初期読み込みのコンテキストの中にファイルへのポインタを埋め込んでおけばいいだろう。

以下の例は、GDG DevFest Tokyo 2026のデモプロジェクトで使っていたドキュメントである。ファイルの書き方自体はそれほど練ったものではないので改善の余地は大いにあるが、これがあるとないとではAIが実装するコードの振れ幅が大きく違った。真似してほしい実装パターンがあるなら、なんらかの形でお手本を示すのが重要である。そして、その後は誰もが常にこのパターンをSegmentedControlという一貫した名前で呼ぶのが重要だ。そうでなければパターンとしての力は損なわれる。

https://github.com/sakupi01/devfest-tokyo-2026-angular-css-public/blob/main/docs/angular/best-practices.md

```markdown
// AGENTS.md

// ...

## Angular

コードを書く前に次を読む。

- angular-cli MCP の `get_best_practices`
- `angular-developer` スキルの references のうち、使う機能の文書
- `docs/angular/style-guide.md`
- `docs/angular/best-practices.md`
```

