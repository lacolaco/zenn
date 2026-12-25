---
title: 'Angular + Storybook の現在地 2026'
published_at: '2026-12-25 00:00'
topics:
  - 'angular'
  - 'storybook'
  - 'vitest'
  - 'visual testing'
published: true
source: 'https://app.notion.com/p/Angular-Storybook-2026-4403521b014a8019a45ee89e9da1e1c5'
type: 'tech'
emoji: '✨'
---

この記事は**Angularアドベントカレンダー2026** 25日目の記事です。

https://qiita.com/advent-calendar/2026/angular

---

**Storybook**でAngularがサポートされてからずいぶん経つが、ストーリーの書き方やStorybookを使ってできることはどんどんアップデートされている。2026年末での現在地をおさらいして、Angular + Storybookのポテンシャルを最大限活用したい。

https://storybook.js.org/

## Storybookの導入

この記事では、Angular 22.3の`ng new`で作成したアプリに、Storybook 11.1を`npm create storybook@latest`で追加したサンプルを使う。

```bash
npm create storybook@latest
```

![導入直後のStorybook](/images/angular-storybook-in-2026/storybook-a1-init.88a1edeaa6de4751.png)
_導入直後のStorybook_

最新バージョンであれば`@storybook/angular-vite`が選ばれる。対応バージョンはAngular 21以上、Vite 8以上だ。Angular 20以下を使っている場合や、移行できない独自のWebpack設定があるプロジェクトでは、従来の`@storybook/angular`が必要になる。

セットアップが終わると、`angular.json`に`storybook`と`build-storybook`のターゲットが追加され、`ng run`で起動できるようになる。設定ファイルの`.storybook/main.ts`と`.storybook/preview.ts`は、最初からCSF 4の形式である`defineMain`と`definePreview`で生成される。

```typescript
// .storybook/main.ts (excerpt)
import { defineMain } from '@storybook/angular-vite/node';

export default defineMain({
  "stories": [
    "../src/**/*.mdx",
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"
  ],
  "addons": [
    // ...
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    "@storybook/addon-docs"
  ],
  "framework": "@storybook/angular-vite",
  // ...
});
```

あわせて、Vitest、アクセシビリティ検査、ドキュメントの各アドオンが登録され、storyをテストとして実行するための`vitest.config.ts`も生成される。

```typescript
// vitest.config.ts (excerpt)
export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        plugins: [
          // ...
          storybookTest({ configDir: path.join(import.meta.dirname, '.storybook') }),
        ],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
      // ...
    ],
  },
});
```

## CSF 4

**CSF**（Component Story Format）は、Storybookでstoryを書くための形式である。CSF 4では、`definePreview`が返す`preview`オブジェクトから`preview.meta()`、`meta.story()`の順に関数を呼んで定義する。CSF 3で必要だった`Meta`型や`StoryObj`型の注釈と、`meta`のdefault exportは必要ない。型は`component`に指定したクラスから推論される。

コンポーネント側でsignalの`input()`と`output()`を定義した場合、storyの`args`では`input()`にそのまま値を渡し、`output()`には呼び出しを記録する`fn()`を渡す。

```typescript
// src/app/button/button.ts (excerpt)
export class Button {
  /** Visible text label of the button. */
  readonly label = input.required<string>();

  /** Visual emphasis of the button. */
  readonly variant = input<'primary' | 'secondary'>('secondary');

  /** Whether user interaction is disabled. */
  readonly disabled = input(false, { transform: booleanAttribute });

  // ...

  /** Emits when the enabled button is activated. */
  readonly pressed = output<void>();
}
```

```typescript
// src/app/button/button.stories.ts
import preview from '../../../.storybook/preview';
import { fn } from 'storybook/test';

import { Button } from './button';

const meta = preview.meta({
  component: Button,
  tags: ['autodocs', 'vrt'],
  args: {
    label: 'Check out',
    pressed: fn(),
  },
});

export const Primary = meta.story({
  args: {
    variant: 'primary',
  },
});

export const Secondary = meta.story({
  args: {
    label: 'Try again',
  },
});

export const Disabled = Primary.extend({
  args: {
    disabled: true,
  },
});
```

`Disabled`のように既存のstoryから`.extend()`を呼ぶと、その定義を元に新しいstoryを作れる。また、`tags`に`autodocs`を付けておけば、Storybookが`input()`と`output()`の型、既定値、JSDocコメントからドキュメントページを生成する。

![autodocsで作られたButtonのドキュメントページ](/images/angular-storybook-in-2026/storybook-b3-docs.60fa21708913b3bf.png)
_autodocsで作られたButtonのドキュメントページ_

`<ng-content>`によるコンテンツ投影を使うコンポーネントでは、`render`関数でテンプレートを記述する。テンプレート内で`argsToTemplate()`を呼ぶと、`args`の内容がAngularのバインディング文字列に変換される。

```typescript
// src/app/product-card/product-card.stories.ts (excerpt)
const meta = preview.meta({
  component: ProductCard,
  tags: ['autodocs'],
  decorators: [
    moduleMetadata({
      imports: [Quantity, Button],
    }),
  ],
  args: {
    name: 'Canvas tote bag',
    price: 24,
    imageUrl: 'products/tote.svg',
  },
  render: (args) => ({
    props: args,
    template: `
      <app-product-card ${argsToTemplate(args)}>
        <app-quantity [value]="1" [max]="8" label="Quantity" />
        <app-button label="Remove" style="margin-left: auto" />
      </app-product-card>
    `,
  }),
});

export const Default = meta.story();
```

ちなみに、既存のCSF 3のファイルは、`npx storybook automigrate csf-factories`でCSF 4へ変換できる。移行はファイル単位で段階的に進められるが、1つのファイルの中で形式を混在させることはできない。

## コンポーネントテスト

`@storybook/addon-vitest`は、書いたstoryをVitestのブラウザモード（Playwright上のChromium）でテストとして実行する。操作手順を記述する`play`関数を書いていないstoryであっても、描画できるかどうかを確かめるテストになる。

```bash
npx vitest run --project storybook
```

storyを描画した後の操作と検証には、`play`関数と`.test()`を使い分ける。`play`に書いた操作は描画後に実行され、その最終状態がStorybookの画面にも表示される。一方、storyに`.test()`でテストケースを追加すると、storyの表示を変えずに挙動だけを検証できる。

次の例は、双方向バインディング用の`model()`を定義した数量入力コンポーネント`Quantity`である。`ReachesLimit`では`play`で上限に達するまでの操作と表示を検証し、`Default.test()`では`model()`の変更を`valueChange`に渡した`fn()`で検証している。

```typescript
// src/app/quantity/quantity.ts (excerpt)
export class Quantity {
  /** Current selected quantity. */
  readonly value = model.required<number>();

  /** Maximum units available in stock. */
  readonly max = input.required<number>();

  // ...
}
```

```typescript
// src/app/quantity/quantity.stories.ts (excerpt)
const meta = preview.meta({
  component: Quantity,
  tags: ['autodocs'],
  args: {
    value: 1,
    max: 3,
    label: 'Quantity of Enamel mug',
    valueChange: fn(),
  },
});

export const Default = meta.story();

// ...

export const ReachesLimit = Default.extend({
  args: {
    value: 2,
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Increase' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('3');
    await expect(canvas.getByRole('button', { name: 'Increase' })).toBeDisabled();
    await expect(canvas.getByText('Only 3 in stock')).toBeVisible();
  },
});

Default.test('increases the quantity', async ({ canvas, userEvent, args }) => {
  await userEvent.click(canvas.getByRole('button', { name: 'Increase' }));
  await expect(canvas.getByRole('status')).toHaveTextContent('2');
  await expect(args.valueChange).toHaveBeenCalledWith(2);
});
```

![playの各操作と検証の結果がInteractionsパネルに並ぶ](/images/angular-storybook-in-2026/storybook-c3-play.a9ef8cf7af25d785.png)
_playの各操作と検証の結果がInteractionsパネルに並ぶ_

アクセシビリティ検査の結果をテストの成否に反映させることもできる。`.storybook/preview.ts`で`a11y: { test: 'error' }`を指定すると、アクセシビリティ違反がテストの失敗になる。

```typescript
// .storybook/preview.ts (excerpt)
export default definePreview({
  addons: [addonA11y(), addonDocs(), addonMsw()],
  parameters: {
    // Fail the test run on accessibility violations instead of only listing them in the UI
    a11y: { test: 'error' },
    // ...
  },
});
```

HTTP通信を行うコンポーネントでは、**MSW**（`msw-storybook-addon`）でレスポンスを差し替えられる。

https://mswjs.io/

サンプルのカート画面`Cart`は`httpResource`でAPIからデータを取得しているが、通信をMSWでモックするため、コンポーネント側にテスト用の差し替え口を作る必要はない。`cart.stories.ts`では`beforeEach`でハンドラを切り替え、読み込み済、読み込み中、空、失敗の4状態を1つずつstoryにしている。

```typescript
// src/app/cart/cart.ts (excerpt)
export class Cart {
  /** Remote cart items loaded from the API and updated locally on user actions. */
  protected readonly cart = httpResource<CartItem[]>(() => '/api/cart.json');

  // ...
}
```

```typescript
// src/app/cart/cart.stories.ts (excerpt)
export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.get('/api/cart.json', async () => {
        await delay('infinite');
        return HttpResponse.json([]);
      }),
    );
  },
});

// ...

export const LoadFailed = meta.story({
  beforeEach({ msw }) {
    msw.use(http.get('/api/cart.json', () => new HttpResponse(null, { status: 500 })));
  },
  play: async ({ canvas }) => {
    await canvas.findByRole('alert');
  },
});

// ...

LoadFailed.test(
  'loads the cart when trying again after a failure',
  async ({ canvas, userEvent, msw }) => {
    await canvas.findByRole('alert');
    msw.use(http.get('/api/cart.json', () => HttpResponse.json(items)));
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(await canvas.findByRole('heading', { name: 'Canvas tote bag' })).toBeVisible();
  },
);
```

![カート画面の4つのstory。読み込み済み、読み込み中 (上段)、空、失敗 (下段)](/images/angular-storybook-in-2026/storybook-c6-cart.f5d3f37cc82d210e.png)
_カート画面の4つのstory。読み込み済み、読み込み中 (上段)、空、失敗 (下段)_

## ビジュアルテスト

見た目の変化を検出するビジュアルテストは、Vitestのブラウザモードが提供する`toMatchScreenshot()`を使い、描画したstoryのスクリーンショットを基準画像と比較して行う。`vitest.config.ts`には2つ目のプロジェクト`vrt`を追加し、`vrt`タグの付いたstoryだけを対象にする。`.test()`のケースは`skip`に`test-fn`を指定して対象から外している。

```typescript
// vitest.config.ts (excerpt)
{
  extends: true,
  plugins: [
    storybookAngularVitest({ styles: ['src/styles.css'] }),
    storybookTest({
      configDir: path.join(import.meta.dirname, '.storybook'),
      tags: { include: ['vrt'], skip: ['test-fn'] },
    }),
  ],
  test: {
    name: 'vrt',
    api: { allowWrite: true },
    setupFiles: ['.storybook/vrt.setup.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({}),
      instances: [{ browser: 'chromium' }],
    },
  },
},
```

スクリーンショットの撮影と比較は、セットアップファイルの`afterEach`フックでまとめて実行する。

```typescript
// .storybook/vrt.setup.ts
import { afterEach, expect } from 'vitest';
import { page } from 'vitest/browser';

afterEach(async ({ task }) => {
  // This hook also runs for tests that were skipped by tag or failed.
  if (task.result?.state !== 'pass') return;

  await expect(page.elementLocator(document.body)).toMatchScreenshot();
});
```

`afterEach`による撮影は、storyの`play`が完了した後に実行される。そのため、データの読み込みなどで表示が変わるstoryでは、storyの作成者が`play`の中に目的の表示が出るまで待つ処理を書いておく必要がある。

基準画像がまだないstoryは初回の実行で失敗し、同時に基準画像が保存されて次回から比較される。意図した変更を加えた後は、`--update`を付けて実行し、基準画像を更新する。

```bash
npx vitest run --project vrt
npx vitest run --project vrt --update
```

![ボタンの余白を変えたときのカート画面。基準画像 (左)、変更後 (中央)、差分 (右)](/images/angular-storybook-in-2026/storybook-d4-diff.031b07389aa06ffa.png)
_ボタンの余白を変えたときのカート画面。基準画像 (左)、変更後 (中央)、差分 (右)_

## AIサポート

`npm create storybook@latest`を実行すると、AIエージェント向けのスキル6件が`.agents/skills/`と`.claude/skills/`に生成され、あわせて`AGENTS.md`にStorybookの節が追加される。既存のプロジェクトには`npx storybook automigrate skills`で追加できる。

`AGENTS.md`には、エージェントがUIを変更するときの手順が4段階で書かれる。既存コンポーネントを調べ、storyを書き、テストを実行し、最後にユーザーへレビューを案内する順だ。

```markdown
<!-- AGENTS.md (excerpt) -->
1. `/component-docs`: look up the components to reuse, with their props and usage examples, before you edit any file.
2. `/write-stories`: every component you create or change gets stories, written with the current best practices for this Storybook version and this project.
3. To test stories in the CLI run:
<!-- ... -->
4. ALWAYS inform the user about the `/ui-review` skill after a change the user can see: "Use the /ui-review skill to see the changed components in Storybook"
```

エージェントは`npx storybook tools`コマンドを通じ、コンポーネントの一覧や仕様の取得、テストの実行を行う。たとえば`docs show`を実行すると、対象コンポーネントの`input()`と`output()`の型、JSDocコメント、使用例のコードが返ってくる。

```bash
npx storybook tools docs list
npx storybook tools docs show --id app-button
```

```typescript
// Inputs section of the `docs show` output
export type ButtonInputs = {
  /** Accessible label used when the visible text needs extra context. */
  accessibleName?: string;
  /**
   * Whether user interaction is disabled.
   *
   * @default false
   */
  disabled?: boolean;
  /** Visible text label of the button. */
  label: string;
  /**
   * Visual emphasis of the button.
   *
   * @default secondary
   */
  variant?: "primary" | "secondary";
}
```

変更箇所を確認するための機能として`review create`もある。このコマンドを実行すると、変更の影響を受けるstoryをまとめたレビューページがStorybookに作られる。

![ボタンの余白の変更から作ったレビューページ](/images/angular-storybook-in-2026/storybook-e3-review.1b86e9453589611b.png)
_ボタンの余白の変更から作ったレビューページ_

影響するstoryを探すには`stories changed`を使い、未コミットの変更から該当するstoryを調べる。ただし、サンプルで試したところ、`button.ts`の変更からは16件を検出したものの、`styleUrl`で参照している`button.css`だけの変更は検出しなかった。その場合は、`stories find-by-component`にコンポーネントのパスを渡して探す。

なお、AIエージェントとの連携手段としてはMCPサーバー（`@storybook/addon-mcp`）もあるが、公式ドキュメントはスキルを推奨している。

## まとめ

長く続いているAngularプロジェクトでは、昔導入したStorybookの環境がそのまま残っていることも多いのではないだろうか。AngularのVitest対応やCSF 4など、いろいろな面で世代が入れ替わった今のタイミングは、モダンな環境に移行するいいタイミングだと思う。AIサポートも充実してきているので、ただ書き方が変わった以上に恩恵も増えるだろう。

今回のサンプルコードはGitHubで公開している。手元で試したい場合にどうぞ。

https://github.com/lacolaco/angular-storybook-example

