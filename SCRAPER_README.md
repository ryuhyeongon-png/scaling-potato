# X（Twitter）リアルタイム転売情報スクレイパー

X（Twitter）の転売・せどり関連の投稿をリアルタイムで自動収集・分析するシステムです。

## 機能

### 🔍 リアルタイム監視
- **キーワード監視**: 複数のキーワードをX上で監視
- **自動収集**: 5分ごと（設定可能）に新しい投稿を自動スクレイプ
- **リアルタイム通知**: WebSocketでブラウザに即座にアップデートを配信
- **データ保存**: SQLiteデータベースにすべてのデータを永続保存

### 📊 データ分析
- **価格抽出**: 投稿から自動的に価格情報を抽出（¥、円、$対応）
- **カテゴリ分類**: AIで商品をカテゴリに自動分類
- **統計情報**: 平均価格、最高価格、カテゴリ別集計
- **エンゲージメント追跡**: いいね数・リツイート数を記録

### 📥 データ管理
- **検索・フィルター**: 価格、カテゴリ別にフィルター
- **ソート**: 最新、価格、エンゲージメント順にソート
- **エクスポート**: CSV形式でデータをダウンロード
- **バックアップ**: データベースのバックアップ・復元機能

### 🎨 ダッシュボード
- **リアルタイム表示**: 収集データをリアルタイムで表示
- **統計ダッシュボード**: 重要な指標を視覚化
- **ログ表示**: スクレイプ実行履歴を記録・表示

## インストール

### 前提条件
- Node.js 14以上
- npm または yarn
- X (Twitter) API v2 アクセス（オプション）

### セットアップ

1. **依存関係をインストール**
```bash
npm install
```

2. **設定ファイルを作成**
```bash
cp .env.example .env
```

3. **環境変数を設定** (`.env`)
```env
# X API設定（オプション - なくてもデモモードで動作）
X_BEARER_TOKEN=your_bearer_token_here

# サーバー設定
PORT=3000
SCRAPE_INTERVAL=300000  # 5分ごとにスクレイプ
```

## 使い方

### サーバーの起動

```bash
# 本番モード
npm start

# 開発モード（自動再起動）
npm run dev
```

サーバーは `http://localhost:3000` で起動します。

### ダッシュボードへアクセス

ブラウザで以下にアクセス:
```
http://localhost:3000/scraper-dashboard.html
```

### 基本操作

#### 1. キーワード監視を開始
- ダッシュボードの「監視キーワード管理」セクションにキーワードを入力
- 「追加」ボタンをクリック
- そのキーワードでリアルタイムスクレイプが開始されます

```例：
- iPhone 16
- PS5
- 限定グッズ
- supreme
- トレカ
```

#### 2. リアルタイムデータを確認
- 「リアルタイム収集データ」セクションで新しく収集されたアイテムを表示
- アイテムをクリックして詳細情報を表示

#### 3. 統計情報を確認
- 「統計情報」セクションで:
  - 収集済みアイテム総数
  - 平均価格
  - 最高価格
  - カテゴリ別集計

#### 4. データをエクスポート
- 「データをエクスポート」ボタンをクリック
- CSV形式でダウンロード
- ExcelやGoogleスプレッドシートで分析可能

## API エンドポイント

### アイテム取得
```
GET /api/items?limit=50&category=電子機器&sort=recent
```
- `limit`: 取得件数（デフォルト: 50）
- `category`: カテゴリフィルター（オプション）
- `sort`: ソート順（recent/price_high/engagement）

### キーワード管理
```
GET /api/keywords              # 全キーワード取得
POST /api/keywords             # キーワード追加
DELETE /api/keywords/{id}      # キーワード削除
```

### 統計情報
```
GET /api/stats                 # 統計情報取得
GET /api/logs                  # スクレイプログ取得
```

## X API との連携

### APIアクセスの取得

1. [X Developer Portal](https://developer.twitter.com) でアカウントを作成
2. プロジェクトとアプリケーションを作成
3. v2 API へのアクセスを申請
4. Bearer Token を取得

### トークンの設定

`.env` ファイルに Bearer Token を設定:
```env
X_BEARER_TOKEN=your_bearer_token_here
```

### API 仕様

本システムでは X API v2 の以下の機能を使用:

- **Recent Search**: 過去7日間のツイートを検索
- **Tweet Fields**: ツイートの詳細情報を取得
- **User Fields**: ユーザーの情報を取得

### レート制限

- 無料プラン: 450 requests/15分
- 自動的にリクエスト間に遅延を挿入してレート制限に対応

## データベース構造

### テーブル: `resale_items`
```
- id: 主キー
- tweet_id: ツイートID（ユニーク）
- author: 投稿者名
- content: ツイート本文
- price: 抽出された価格
- category: 商品カテゴリ
- item_name: 商品名（検索キーワード）
- collected_at: 収集日時
- url: ツイートURL
- engagement_count: エンゲージメント数
```

### テーブル: `keywords`
```
- id: 主キー
- keyword: 監視キーワード
- monitoring: 監視状態（1=有効, 0=無効）
- created_at: 作成日時
```

### テーブル: `scrape_logs`
```
- id: 主キー
- status: スクレイプ結果（success/error）
- items_found: 検出アイテム数
- timestamp: 実行日時
```

## 設定オプション

### `SCRAPE_INTERVAL`
スクレイプの実行間隔（ミリ秒）

- デフォルト: 300000 (5分)
- 推奨: 300000 以上（X APIのレート制限対策）
- 最小: 60000 (1分)

```env
# 10分ごとにスクレイプ
SCRAPE_INTERVAL=600000

# 30分ごとにスクレイプ
SCRAPE_INTERVAL=1800000
```

### `PORT`
サーバーのポート番号

```env
PORT=3000  # デフォルト
```

## トラブルシューティング

### "WebSocket接続エラー"
- サーバーが起動しているか確認
- ファイアウォールがポート3000をブロックしていないか確認
- `http://localhost:3000` でサーバーが応答しているか確認

### "X APIキーが無効です"
- X API のアクセスを申請したか確認
- Bearer Token を正しく `.env` に設定したか確認
- Token の有効期限を確認

### スクレイプが動作しない
- ブラウザの開発者ツール（F12）でコンソールを確認
- サーバーのログを確認
- キーワードが正しく入力されているか確認

### データが表示されない
- 最低1つ以上のキーワードが監視中か確認
- 数分待機（デフォルト5分ごとにスクレイプ実行）
- ブラウザをリロード

## 開発

### プロジェクト構成
```
.
├── server.js              # メインサーバー
├── x-scraper.js           # X APIラッパー
├── scraper-dashboard.html # ダッシュボードUI
├── package.json           # 依存関係
├── .env.example           # 環境変数テンプレート
└── resale_data.db         # SQLiteデータベース
```

### ローカル開発
```bash
# 開発サーバーを起動（nodemonで自動再起動）
npm run dev

# ブラウザで確認
open http://localhost:3000/scraper-dashboard.html
```

### テスト用キーワード
以下のキーワードでテストできます（APIなしでもデモデータが生成されます）:

```
iPhone 16
PS5
MacBook Pro
限定グッズ
Supreme
トレカ
AirPods Pro
```

## セキュリティに関する注意

⚠️ **重要**: 以下の対策を講じてください

1. **API キーの保護**
   - `.env` ファイルを `.gitignore` に追加
   - リモートリポジトリに `.env` をアップロードしない

2. **データベース**
   - `resale_data.db` をバックアップ
   - アクセス権限を制限

3. **本番運用**
   - HTTPS を有効化
   - 認証メカニズムを追加
   - レート制限をさらに厳しくする

## パフォーマンス最適化

### データベースのインデックス
大量のデータが蓄積される場合、インデックスを追加:

```sql
CREATE INDEX idx_item_name ON resale_items(item_name);
CREATE INDEX idx_category ON resale_items(category);
CREATE INDEX idx_price ON resale_items(price);
CREATE INDEX idx_collected_at ON resale_items(collected_at DESC);
```

### データベースのクリーンアップ
古いデータを定期的に削除:

```sql
DELETE FROM resale_items WHERE collected_at < datetime('now', '-30 days');
VACUUM;
```

## ライセンス

このプロジェクトはMITライセンスの下で提供されています。

## サポート

問題が発生した場合:
1. ブラウザの開発者ツールでエラーを確認
2. サーバーのログを確認
3. `.env` ファイルの設定を確認
4. GitHub Issuesでバグを報告

## 更新予定

将来の改善予定:

- [ ] リアルタイム価格変動追跡
- [ ] 高度な分析ダッシュボード
- [ ] メール/Slack通知機能
- [ ] クラウドストレージ連携
- [ ] 機械学習による価格予測
- [ ] モバイルアプリ版
- [ ] 多言語対応
