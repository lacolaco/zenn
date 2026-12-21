---
title: 'Angular: A2UIでGenerative UIに入門する'
published_at: '2026-12-22 00:17'
topics:
  - 'angular'
  - 'ai'
  - 'ui'
  - 'angular cli'
  - 'typescript'
published: true
source: 'https://app.notion.com/p/Angular-A2UI-Generative-UI-43d3521b014a80a99cefc8cb22734514'
type: 'tech'
emoji: '✨'
---

この記事は**Angularアドベントカレンダー2026** 22日目の記事です。

https://qiita.com/advent-calendar/2026/angular

---

LLMをシステムに組み込んだソフトウェアを作ることもそれほど珍しいことではなくなった2026年、注目を集めているのはAIエージェントがユーザーに対して最適なUIを動的に構築するというアプローチだ。その中でも、オープンソースのUIフレームワークとして登場している**A2UI**は、初期からAngularサポートが提供されている。今回はA2UIのAngularプロジェクトに組み込んでみることで、Generative UIを実装するイメージを掴もうと思う。

https://a2ui.org/

## A2UI for Angularの仕組み

A2UIそれ自体はそれほど難しい仕組みではない。この記事はあくまでも入門の記録なので、A2UIの詳しい解説は割愛するが、覚えておくのは**カタログ**と、**レンダラー**だ。

https://a2ui.org/concepts/overview/

**カタログ**は、動的なUIの構成要素として使ってよいコンポーネントをAIエージェントに与えるためのJSON形式ファイルである。ファイル内では`components`フィールドの中に使用可能なコンポーネントが並ぶ。それぞれのコンポーネントがどのようなプロパティを持っているかも記述されている。

```json
{
  "protocolVersion": "1.0",
  "catalogId": "https://example.com/catalogs/travel/v1/catalog.json",
  "components": {
    "FlightCard": {
      "type": "object",
      "description": "Displays a flight segment with fare and passenger count.",
      "properties": {
        "component": {"const": "FlightCard"},
        "flightNumber": {
          "$ref": "common_types.json#/$defs/DynamicString",
          "description": "IATA flight designator, such as 'LH 454'."
        }
        // ... origin, destination, price, passengers
      },
      "required": ["component", "flightNumber", "origin", "destination", "price", "passengers"]
    }
    // ... other components and functions
  }
}
```

カタログ情報をもとにして、AIエージェントはクライアントサイドに「このようなUIを表示してください」と**メッセージ**を出してくる。それもJSON形式になっており、典型的には`createSurface`メッセージと`updateComponents`メッセージから成る。`updateComponents`メッセージの中で先ほどのカタログで定義されていたコンポーネントを呼び出している。

```json
// 描画領域の作成
{
  "version": "1.0",
  "createSurface": {
    "surfaceId": "flight-booking-surface",
    "catalogId": "https://example.com/catalogs/travel/v1/catalog.json"
  }
}
```

```json
{
  "version": "1.0",
  "updateComponents": {
    "surfaceId": "flight-booking-surface",
    "components": [
      {"id": "root", "component": "Card", "child": "layout_col"},
      {
        "id": "layout_col",
        "component": "Column",
        "children": ["flight_outbound", "flight_return", "submit_btn"]
      },
      {
        "id": "flight_outbound",
        "component": "FlightCard",
        "flightNumber": "LH 454",
        "origin": "BER",
        "destination": "SFO",
        "price": {"@path": "/outbound/price"},
        "passengers": {"@path": "/outbound/pax"}
      },
      {
        "id": "flight_return",
        "component": "FlightCard",
        "flightNumber": "UA 901",
        "origin": "SFO",
        "destination": "BER",
        "price": {"@path": "/return/price"},
        "passengers": {"@path": "/return/pax"}
      },
      {"id": "submit_label", "component": "Text", "text": "Confirm booking"},
      {
        "id": "submit_btn",
        "component": "Button",
        "child": "submit_label",
        "variant": "primary",
        "action": {
          "event": {
            "name": "confirm_booking",
            "context": {
              "outboundPax": {"@path": "/outbound/pax"},
              "returnPax": {"@path": "/return/pax"}
            }
          }
        }
      }
    ]
  }
}
```

このメッセージを受け取って実際にUIを構成するのが**レンダラー**の仕事だ。この部分がフレームワークやライブラリによる違いを吸収する部分で、Angular向けのパッケージではAngularコンポーネントを使ってUI構築してくれるわけである。

ここからは実際にAngularプロジェクトに導入しながら雰囲気を掴んでいこう。

## アプリケーションのセットアップ

`ng new`（Angular CLI 22.3.2）でプロジェクトを作成し、まずAIを組み込んでいないサポートデスクアプリを実装する。ステータス付きのチケット一覧、顧客とのやりとりを表示するスレッド、返信欄を備えた構成だ。

![AIなしのサポートデスク](/images/angular-a2ui-introduction/a2ui-01-desk.5c752e9a3c7d656e.png)
_AIなしのサポートデスク_

このアプリにA2UIを導入する。まず`@a2ui/angular`、`@a2ui/web_core`、`@a2ui/markdown-it`の3パッケージをインストールする。独自コンポーネントのスキーマ定義に使う`zod`は、コンポーネントを追加する節で導入する。

```bash
npm install @a2ui/angular @a2ui/web_core @a2ui/markdown-it
```

A2UIでは組み込みのコンポーネントにアイコンを表示するが、アイコンフォントは同梱されていない。フォントを読み込まないと`Icon`コンポーネントが`location_on`のようなアイコン名の文字列そのままに描画されてしまうため、`index.html`からMaterial Symbols Outlinedを読み込んでおく。

```html
<!-- src/index.html (excerpt) -->
<html lang="ja" class="a2ui-light">
<head>
  <!-- ... -->
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0" />
</head>
<!-- ... -->
</html>
```

アプリケーションの設定では、`provideA2UI`で基本カタログの`BasicCatalog`を登録し、`provideMarkdownRenderer`で`Text`コンポーネントのMarkdown描画を有効化する。

```typescript
// src/app/app.config.ts (excerpt)
import { BasicCatalog, provideA2UI, provideMarkdownRenderer } from '@a2ui/angular';
import { renderMarkdown } from '@a2ui/markdown-it';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideA2UI({
      catalogs: [new BasicCatalog()],
    }),
    provideMarkdownRenderer(renderMarkdown),
  ],
};
```

## Surfaceの配置

A2UIのUIをホストアプリの画面上へ配置するには、**Surface**を使う。Surfaceはエージェントが生成したUIを描画する専用の領域であり、領域外のレイアウトや状態はすべてホストアプリ側が管理する。今回のサポートデスクでは、チケット本文の隣に「AIエージェント」パネルを追加し、エージェントの応答をチャット形式で縦に並べる構成にした。エージェントの1ターンが1つのSurfaceに対応する。

Angularテンプレート上でSurfaceを配置するときは、`SurfaceComponent`をインポートして`<a2ui-v09-surface [surfaceId]>`タグを置く。ぎょっとするタグ名だが、おそらく`@a2ui/angular`のv1.0が出るころには変わっているだろう。

```typescript
// src/app/inbox.ts (excerpt)
import { SurfaceComponent } from '@a2ui/angular';

@Component({
  selector: 'app-inbox',
  imports: [SurfaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- ... -->
      <aside class="agent">
        <h2>AIエージェント</h2>
        <ol class="turns">
          @for (turn of chat.turns()[t.id] ?? []; track $index) {
            <li><a2ui-v09-surface [surfaceId]="turn.surfaceId" /></li>
          } @empty {
            <li class="hint">まだメッセージはありません。</li>
          }
        </ol>
      </aside>
    <!-- ... -->
  `,
  // ...
})
```

![Surfaceを置くAIエージェントパネル (メッセージはまだ無い)](/images/angular-a2ui-introduction/a2ui-03-panel.65e3bb2fb285c616.png)
_Surfaceを置くAIエージェントパネル (メッセージはまだ無い)_

## メッセージを流してみる

まだLLMには接続せず、まずは手書きのA2UIメッセージを流して描画を確かめる。仮のエージェントとして`MockAgent`サービスを用意し、組み立てたメッセージ配列を`A2uiRendererService.processMessages()`へ渡す。メッセージは、基本カタログIDを指定して描画領域を作る`createSurface`と、コンポーネント定義を送る`updateComponents`の2つで構成する。`updateComponents`に渡す配列はネストしたツリーではなく、各要素を`id`、`child`、`children`で結び付けたフラットな一覧だ。

この仕組みを使い、3件のチケットそれぞれに対して異なる構造のカードを描画する。二重請求と席数変更には「請求明細と対応案」を、請求書の宛名変更には「不足している情報の一覧と確認案」を、デモ依頼には「2つの候補枠とトライアル終了日」を表示する。いずれのカードもライブラリに組み込まれた基本カタログのコンポーネントだけで組み立てている。

```typescript
// src/app/mock-agent.ts (excerpt)
const createSurface = (surfaceId: string): Msg => ({
  version: VERSION,
  createSurface: { surfaceId, catalogId: BASIC_CATALOG_ID },
});

const updateComponents = (surfaceId: string, components: ComponentDef[]): Msg => ({
  version: VERSION,
  updateComponents: { surfaceId, components },
});
```

```typescript
// src/app/mock-agent.ts (excerpt)
private deliver(ticketId: string, ...messages: Msg[]) {
  this.renderer.processMessages(messages);
  // ...
}
```

```typescript
// src/app/mock-agent.ts (excerpt)
case 'address':
  return send(
    createSurface(surfaceId),
    updateComponents(surfaceId, [
      ...card(['header', 'missing_title', 'missing1', 'missing2', 'divider', 'question']),
      ...header('help', '確認が必要です'),
      { id: 'missing_title', component: 'Text', variant: 'caption', text: '問い合わせに書かれていない情報' },
      ...row('missing1', 'warning', '新しい宛名', '不明'),
      ...row('missing2', 'warning', '変更を適用する請求月', '不明'),
      { id: 'divider', component: 'Divider' },
      {
        id: 'question',
        component: 'Text',
        text: '「新しい宛名と、変更を適用する請求月をお知らせください。」と顧客に尋ねることを提案します。',
      },
    ]),
  );
```

![基本カタログのコンポーネントだけで組んだ3件のカード](/images/angular-a2ui-introduction/a2ui-04-cards.c17a976adb560e83.png)
_基本カタログのコンポーネントだけで組んだ3件のカード_

### 状態の更新

各コンポーネントのプロパティに`{"@path": "/status"}`のようなパス指定を渡すと、そのSurfaceのデータモデルにバインドされる。複数の項目を並べる`List`コンポーネントでは、`children`に`{ componentId, path }`を指定してテンプレートとなるコンポーネントを繰り返す。このときテンプレート内のコンポーネントが参照するパスは、各要素からの相対パスになる。

請求チケットのカードでこの仕組みを使うと、コンポーネント定義を再送せずに表示内容だけを更新できる。最初に`updateDataModel`で状態文言に「請求履歴を確認しています…」と空の請求一覧を入れ、その後に2回の`updateDataModel`メッセージを送って請求明細と結論の文言を順に埋めていく。

```typescript
// src/app/mock-agent.ts (excerpt)
send(
  createSurface(surfaceId),
  updateComponents(surfaceId, [
    ...card(['header', 'status', 'charges']),
    ...header('payment', '二重請求と席数の変更'),
    { id: 'status', component: 'Text', text: { '@path': '/status' } },
    { id: 'charges', component: 'List', children: { componentId: 'charge', path: '/charges' } },
    { id: 'charge', component: 'Text', text: { '@path': 'label' } },
  ]),
  updateDataModel(surfaceId, '/', {
    status: '請求履歴を確認しています…',
    charges: [],
  }),
);
await wait(1500);
send(
  updateDataModel(surfaceId, '/charges', [
    { label: 'in_8823 · 12月1日 · 48,000円' },
    { label: 'in_8824 · 12月1日 · 48,000円' },
  ]),
);
await wait(1500);
send(
  updateDataModel(
    surfaceId,
    '/status',
    '**同じ請求が2件あります。** 重複分の返金と、1月1日からの席数の変更 (20→17) を提案します。',
  ),
);
```

![updateDataModelで同じカードが更新されていく様子](/images/angular-a2ui-introduction/a2ui-05-progress.9e5a1156f96f7314.png)
_updateDataModelで同じカードが更新されていく様子_

### ユーザー操作を受け取る

エージェントが提示したカード上のボタン操作をアプリ側で受け取るには、`provideA2UI`の設定に`actionHandler`を渡す。カード内の`Button`に`action.event`を定義しておくと、クリック時にそのイベント内容が`actionHandler`へ届く。イベントにはチャット欄に載せる`userMessage`と、データモデルの現在値から解決された`context`が入るため、ユーザーがフォーム上で編集した返信文などをそのまま受け取れる。

サンプルでは、受け取った操作を`MockAgent`へ渡し、`context`から取り出した返信文でサポートデスク側の顧客スレッドに返信を追加してチケットのステータスを更新する。あわせて、エージェントは処理結果を伝えるカードを新しいSurfaceとしてチャット欄に返す。

```typescript
// src/app/app.config.ts (excerpt)
export const appConfig: ApplicationConfig = {
  providers: [
    // ...
    provideA2UI(() => {
      const injector = inject(Injector);
      return {
        catalogs: [new BasicCatalog()],
        actionHandler: (action) => injector.get(MockAgent).send({ version: '1.0', action }),
      };
    }),
    // ...
  ],
};
```

```typescript
// src/app/mock-agent.ts (excerpt)
updateComponents(surfaceId, [
  // ...
  ...button('submit', '返信する', {
    action: {
      event: {
        name: 'ask_customer',
        userMessage: 'この内容で返信して。',
        context: { reply: { '@path': '/reply' } },
      },
    },
  }),
]),
```

![ボタンの操作で返信と状態が変わり、エージェントが結果を返す](/images/angular-a2ui-introduction/a2ui-06-action.0c0c76736c7e07a6.png)
_ボタンの操作で返信と状態が変わり、エージェントが結果を返す_

## A2UIコンポーネントをスタイリングする

A2UIに同梱されている基本コンポーネントはShadow DOMではなくLight DOMへ描画され、既定スタイルは詳細度0の`:where()`内に宣言されている。そのため、ホストアプリの`styles.css`でCSS変数を設定するだけで見た目を上書きできる。用意されている変数は2階層に分かれており、色や角丸、文字サイズといった全体のトーンを決めるテーマ層（`--a2ui-color-primary`、`--a2ui-color-surface`、`--a2ui-border-radius`、`--a2ui-font-size-m`など）と、個別の見た目を変えるコンポーネント別の変数（`--a2ui-card-background`、`--a2ui-card-border`、`--a2ui-button-padding`、`--a2ui-textfield-border`など）を組み合わせて調整する。

```css
/* src/styles.css (excerpt) */
:root {
  --a2ui-color-primary: #4f46e5;
  /* ... */
  --a2ui-card-background: #fff;
  --a2ui-card-border: 1px solid #e5e7eb;
  --a2ui-card-border-radius: 10px;
  /* ... */
  --a2ui-button-border-radius: 8px;
  /* ... */
  --a2ui-textfield-border: 1px solid #d1d5db;
  /* ... */
}
```

![既定スタイル (左) とCSS変数で調整したスタイル (右)](/images/angular-a2ui-introduction/a2ui-07-styled.204cca87c1d13fa9.png)
_既定スタイル (左) とCSS変数で調整したスタイル (右)_

## 独自コンポーネントをカタログに追加する

基本カタログのコンポーネントだけでも一通りのUIは組めるが、アプリの要件に合わせて振る舞いを変えたり、専用の表示部品を用意したりしたくなる場面がある。A2UIでは、基本カタログに含まれる**コンポーネントの実装を差し替える方法**と、**アプリ独自のコンポーネントを新しいカタログとして追加する方法**の両方が用意されている。

### 基本カタログの差し替え

基本カタログの`Button`はクリックのたびにアクションを送るため、ユーザーが「返信する」ボタンをダブルクリックすると同じ返信が2回送信されてしまう。これを防ぐには、最初のクリックでボタン自身を無効化し、チェックアイコンで送信済みを示すアプリ独自の`AppButton`へ差し替える。差し替えは`new BasicCatalog({ components: { button: appButtonImplementation } })`のようにオプションへ渡すだけで行える。コンポーネントのスキーマ自体は基本カタログのまま維持されるため、エージェントが送るメッセージを変更する必要はない。

```typescript
// src/app/app.config.ts (excerpt)
provideA2UI(() => {
  const injector = inject(Injector);
  return {
    catalogs: [new BasicCatalog({ components: { button: appButtonImplementation } })],
    actionHandler: (action) => injector.get(MockAgent).send({ version: '1.0', action }),
  };
}),
```

送信済み状態の持ち方には注意が必要だ。Surfaceはチケットの切り替えなどで画面から外れると、内部のAngularコンポーネントを破棄する。送信済み状態を`AppButton`自身に持たせてしまうと、別のチケットを開いて戻ったときに再び送信できる状態に戻ってしまう。そこで`@Service()`で宣言した`SentButtons`サービスを用意し、`surfaceId`と`componentId`を組み合わせたキーで送信済み状態をコンポーネントの外側に記録している。これはちょっとイケていない。

```typescript
// src/app/app-button.ts (excerpt)
@Service()
export class SentButtons {
  private readonly keys = signal<ReadonlySet<string>>(new Set());

  has(key: string) {
    return this.keys().has(key);
  }

  add(key: string) {
    this.keys.update((keys) => new Set(keys).add(key));
  }
}

@Component({
  selector: 'app-a2ui-button',
  imports: [ComponentHostComponent, AccessibilityTargetDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      a2uiAccessibilityTarget
      type="button"
      [class]="variant()"
      [class.sent]="sent()"
      [disabled]="sent() || isValid() === false"
      (click)="handleClick()"
    >
      @if (sent()) {
        <span class="material-symbols-outlined" aria-hidden="true">check</span>
      }
      @if (child(); as childKey) {
        <a2ui-v09-component-host [componentKey]="childKey" [surfaceId]="surfaceId()" />
      }
    </button>
  `,
  // ...
})
export class AppButton extends CatalogComponent<typeof ButtonApi> {
  private readonly sentButtons = inject(SentButtons);
  private readonly key = computed(() => `${this.surfaceId()}/${this.componentId()}`);
  // ...
  readonly sent = computed(() => this.sentButtons.has(this.key()));

  handleClick() {
    const action = this.action();
    if (this.sent() || typeof action !== 'function') {
      return;
    }
    this.sentButtons.add(this.key());
    (action as () => void)();
  }
}
```

![「返信する」をダブルクリックした結果。基本の Button (左) は2回送信し、差し替えた AppButton (右) は1回で止まる](/images/angular-a2ui-introduction/a2ui-08-double-click.03ff80dcf95362e8.png)
_「返信する」をダブルクリックした結果。基本の Button (左) は2回送信し、差し替えた AppButton (右) は1回で止まる_

### コンポーネントの追加

既存のコンポーネントを差し替えるだけでなく、アプリ固有のUIを新しいコンポーネントとして追加することもできる。A2UIにおけるカタログは、IDで識別されるコンポーネントと関数の集合である。基本カタログの利用も任意で、アプリ側で定義した独自カタログを`provideA2UI`の`catalogs`へ登録できる。

独自コンポーネントのスキーマ定義には`zod`を使うため、まず`npm install zod`で追加する。サンプルでは顧客情報を表示する`CustomerCard`を用意し、`name`、`company`、`plan`、`seats`の4プロパティを持つスキーマ（`CustomerCardApi`）と、`CatalogComponent`を継承したAngularコンポーネントを定義した。これらを`AngularCatalog`と`createComponentImplementation`で独自カタログ`supportCatalog`へ登録する。エージェントが既定カタログに基本カタログを指定したSurfaceの中でこのコンポーネントを使うときは、プロトコルv1.0では該当コンポーネントの定義に`"@catalogId"`を付けてアプリのカタログを参照する。

```typescript
// src/app/customer-card.ts (excerpt)
export const CustomerCardApi = {
  name: 'CustomerCard',
  schema: z.object({
    name: DynamicStringSchema.describe('Contact name'),
    company: DynamicStringSchema.describe('Company name'),
    plan: z.enum(['Trial', 'Team', 'Business']).describe('Current plan'),
    seats: DynamicNumberSchema.describe('Number of paid seats'),
  }),
} satisfies ComponentApi;

export class CustomerCard extends CatalogComponent<typeof CustomerCardApi> {
  // ...
}

export const supportCatalog = new AngularCatalog(SUPPORT_CATALOG_ID, '1.0', [
  createComponentImplementation(CustomerCardApi, CustomerCard),
]);
```

```typescript
// src/app/mock-agent.ts (excerpt)
updateComponents(surfaceId, [
  ...card(['customer', 'header', 'slot', 'trial', 'reply', 'submit']),
  {
    id: 'customer',
    '@catalogId': SUPPORT_CATALOG_ID,
    component: 'CustomerCard',
    name: '田中 一郎',
    company: 'サンプルデザイン',
    plan: 'Trial',
    seats: 8,
  },
  // ...
]),
```

![独自カタログのCustomerCardを含むカード](/images/angular-a2ui-introduction/a2ui-09-custom.a22aa22b495dc0b8.png)
_独自カタログのCustomerCardを含むカード_

## Geminiと接続

最後に、実際にGemini APIを組み込んだバックエンドと統合してAIエージェントがUIを組み立てる様子を確認してみよう。自然言語での指示に応じて必要なUIが作られている。

[a2ui-10-gemini-headed.mp4](https://media.lacolaco.net/49f1150ea25016cb19eefd95b31021be7be60cf0128f6be9e7edf7bdadf944a6.mp4)
_Gemini が問い合わせからカードを作り、指示で返信文を直し、返信の送信後に結果を返す_

## まとめ

この記事では、既存のAngular製サポートデスクアプリにAIエージェントによる支援機能を組み込むというシナリオでA2UIに入門してみた。事前の想像では、AIエージェントがもっと動的にいろいろ生成するものかと思っていたが、案外ちゃんと制御を効かせられそうな仕組みだとわかった。

ライブラリ組み込みの基本カタログとコンポーネントにスタイルをつけるだけでも便利そうだが、カスタムカタログを活用することでかなり柔軟にUIを作れそうだ。しかしこうなってくると、ネックになるのはひとつひとつのコンポーネントというよりも、それらを動的に配置しても破綻しないレイアウトの作り方になってくる。Container Queryなども積極的に活用しないといけないだろう。

今回のサンプルコードは動く状態でGitHubに公開している。興味があれば試してみてほしい。

https://github.com/lacolaco/angular-a2ui-example

