/**
 * X リアルタイム転売情報スクレイパー - 設定ファイル例
 *
 * このファイルをコピーして config.js を作成し、
 * 環境に合わせて設定をカスタマイズしてください。
 */

module.exports = {
  // === サーバー設定 ===
  server: {
    port: process.env.PORT || 3000,
    host: '0.0.0.0',
    environment: process.env.NODE_ENV || 'development',
  },

  // === X API設定 ===
  xapi: {
    bearerToken: process.env.X_BEARER_TOKEN,
    apiBaseUrl: 'https://api.twitter.com/2',
    rateLimitDelay: 1000, // リクエスト間の遅延（ミリ秒）
    timeout: 10000, // タイムアウト（ミリ秒）
  },

  // === スクレイプ設定 ===
  scraper: {
    enabled: true,
    // スクレイプ実行間隔（ミリ秒）
    // 推奨: 300000以上（5分）
    interval: parseInt(process.env.SCRAPE_INTERVAL) || 300000,

    // 単一キーワードあたりの最大検索件数
    maxResultsPerKeyword: 30,

    // 検索結果の言語フィルタ
    language: 'ja',

    // 除外ワード（リツイートなどをフィルター）
    excludePatterns: [
      '-is:retweet',
      '-is:reply',
    ],
  },

  // === データベース設定 ===
  database: {
    type: 'sqlite3',
    path: process.env.DATABASE_PATH || './resale_data.db',

    // 自動クリーンアップ設定
    autoCleanup: {
      enabled: true,
      // この日数以上古いデータを削除
      retentionDays: 90,
      // クリーンアップ実行間隔（ミリ秒）
      interval: 24 * 60 * 60 * 1000, // 1日ごと
    },
  },

  // === キーワード設定 ===
  keywords: {
    // デフォルトの監視キーワード
    default: [
      'iPhone',
      'PS5',
      'MacBook',
      '限定グッズ',
      'Supreme',
    ],

    // キーワード単位の設定
    perKeyword: {
      // キーワードごとの取得件数（オーバーライド可能）
      maxResults: 20,
      // 優先度（高いほど先に処理）
      priority: 1,
    },
  },

  // === カテゴリ分類 ===
  categories: {
    '電子機器': ['iPhone', 'iPad', 'MacBook', 'Apple Watch', 'AirPods', 'PS5', 'Switch', 'GPU'],
    'ゲーム': ['ゲーム', 'PS5', 'Switch', 'Xbox', '限定版', '新作'],
    '書籍': ['本', '書籍', '漫画', '雑誌', '教科書', '参考書'],
    'ファッション': ['服', 'ファッション', '靴', 'スニーカー', 'ブランド', 'Supreme', 'BAPE'],
    'コレクティブル': ['グッズ', 'フィギュア', 'トレカ', 'NFT', 'コレクション', '推し活'],
    'その他': [],
  },

  // === 価格抽出設定 ===
  priceExtraction: {
    // 対応する価格フォーマット
    patterns: [
      /¥(\d+)/,  // ¥1000
      /￥(\d+)/,  // ￥1000
      /(\d+)円/,  // 1000円
      /\$(\d+)/,  // $100
    ],
    // 価格の妥当性チェック
    validation: {
      minPrice: 100,  // 最低価格
      maxPrice: 10000000, // 最高価格（1000万円）
    },
  },

  // === Webhook設定 ===
  webhooks: {
    enabled: false,
    // アイテム検出時に通知を送信
    onItemDetected: false,
    // 通知先URL
    url: process.env.WEBHOOK_URL,
    // 通知条件（満たしたら通知）
    conditions: {
      minEngagement: 50, // 最低エンゲージメント
      maxPrice: 100000, // 最高価格
    },
  },

  // === 通知設定 ===
  notifications: {
    // Slack通知
    slack: {
      enabled: false,
      webhookUrl: process.env.SLACK_WEBHOOK_URL,
      channel: '#resale-alerts',
    },
    // メール通知
    email: {
      enabled: false,
      provider: 'sendgrid', // or 'smtp'
      from: 'scraper@example.com',
      recipients: [],
    },
  },

  // === ロギング設定 ===
  logging: {
    level: process.env.LOG_LEVEL || 'info', // debug, info, warn, error
    format: 'json', // json or text
    // ログファイル出力
    file: {
      enabled: false,
      path: './logs/',
      maxSize: '10m',
      maxFiles: 10,
    },
  },

  // === CORS設定 ===
  cors: {
    // 許可するオリジン
    origin: ['http://localhost:3000', 'http://localhost:3000:*'],
    credentials: true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  },

  // === WebSocket設定 ===
  websocket: {
    enabled: true,
    // ハートビート間隔（ミリ秒）
    heartbeatInterval: 30000,
    // クライアント接続タイムアウト
    clientTimeout: 60000,
  },

  // === キャッシング ===
  cache: {
    enabled: true,
    // キャッシュ保持時間（ミリ秒）
    ttl: 5 * 60 * 1000, // 5分
  },

  // === 分析設定 ===
  analytics: {
    enabled: true,
    // トレンド分析
    trends: {
      enabled: true,
      // 分析対象期間（日数）
      period: 7,
    },
    // 価格分析
    pricing: {
      enabled: true,
      // 統計計算間隔
      interval: 60 * 60 * 1000, // 1時間
    },
  },

  // === 開発者オプション ===
  development: {
    // デモモード（APIなしでモックデータを使用）
    demoMode: !process.env.X_BEARER_TOKEN,
    // デバッグロギング
    debug: process.env.NODE_ENV === 'development',
    // APIレスポンスの遅延をシミュレート
    simulateDelay: 0,
  },
};
