const axios = require('axios');

class XScraper {
  constructor(config = {}) {
    this.bearerToken = config.bearerToken || process.env.X_BEARER_TOKEN;
    this.apiBaseUrl = 'https://api.twitter.com/2';
    this.headers = {
      'Authorization': `Bearer ${this.bearerToken}`,
      'User-Agent': 'X-Resale-Scraper/1.0'
    };
  }

  /**
   * キーワードで最新のツイートを検索
   * @param {string} keyword - 検索キーワード
   * @param {number} maxResults - 最大検索件数（10-100）
   * @returns {Promise<Array>} マッチしたツイートの配列
   */
  async searchTweets(keyword, maxResults = 30) {
    try {
      if (!this.bearerToken) {
        console.warn('X API トークンが設定されていません。モード: デモモード');
        return this.generateDemoData(keyword, maxResults);
      }

      const query = this.buildSearchQuery(keyword);
      const params = {
        query,
        max_results: Math.min(maxResults, 100),
        'tweet.fields': 'created_at,author_id,public_metrics,lang',
        'expansions': 'author_id',
        'user.fields': 'username,verified,public_metrics'
      };

      const response = await axios.get(
        `${this.apiBaseUrl}/tweets/search/recent`,
        { headers: this.headers, params, timeout: 10000 }
      );

      return this.processSearchResults(response.data, keyword);
    } catch (error) {
      console.error('X API検索エラー:', error.message);
      return this.generateDemoData(keyword, maxResults);
    }
  }

  /**
   * 複数キーワードで並行検索
   * @param {Array<string>} keywords - キーワード配列
   * @returns {Promise<Array>} 全検索結果
   */
  async searchMultipleKeywords(keywords) {
    const results = [];

    for (const keyword of keywords) {
      try {
        const tweets = await this.searchTweets(keyword, 20);
        results.push(...tweets);
      } catch (error) {
        console.error(`キーワード '${keyword}' の検索エラー:`, error.message);
      }

      // レート制限対策: リクエスト間に遅延を入れる
      await this.delay(1000);
    }

    return results;
  }

  /**
   * 価格情報を抽出
   * @param {string} text - ツイート本文
   * @returns {number|null} 抽出された価格、見つからない場合はnull
   */
  extractPrice(text) {
    // 日本円の価格パターン: ¥1000, ￥1000, 1000円など
    const patterns = [
      /¥(\d+)/,
      /￥(\d+)/,
      /(\d+)円/,
      /\$(\d+)/
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return parseInt(match[1], 10);
      }
    }

    return null;
  }

  /**
   * カテゴリを推測
   * @param {string} text - ツイート本文
   * @param {string} keyword - 検索キーワード
   * @returns {string} 推定カテゴリ
   */
  categorizeItem(text, keyword) {
    const categories = {
      '電子機器': ['iPhone', 'iPad', 'MacBook', 'Apple Watch', 'AirPods', 'PS5', 'Switch', 'ゲーム機', 'GPU', 'CPU'],
      'ゲーム': ['ゲーム', 'PS5', 'Switch', 'Xbox', '限定版', 'レアドロップ'],
      '書籍': ['本', '書籍', '漫画', '雑誌', '教科書'],
      'ファッション': ['服', 'ファッション', '靴', 'スニーカー', 'ブランド', 'supreme', 'BAPE'],
      'コレクティブル': ['グッズ', 'フィギュア', 'トレカ', 'NFT', 'コレクション'],
      'その他': []
    };

    const text_lower = text.toLowerCase() + ' ' + keyword.toLowerCase();

    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(kw => text_lower.includes(kw.toLowerCase()))) {
        return category;
      }
    }

    return 'その他';
  }

  /**
   * 検索クエリを構築
   * @param {string} keyword - キーワード
   * @returns {string} 構築されたクエリ
   */
  buildSearchQuery(keyword) {
    const excludeWords = [
      '-is:retweet',
      '-is:reply',
      'lang:ja',
      '(売却 OR 売り OR 販売 OR 譲り OR せどり OR 転売 OR 安い OR 値下げ OR 格安)',
    ];

    return `${keyword} ${excludeWords.join(' ')}`;
  }

  /**
   * 検索結果を処理
   * @param {Object} data - X APIのレスポンス
   * @param {string} keyword - 検索キーワード
   * @returns {Array} 処理済みのアイテム配列
   */
  processSearchResults(data, keyword) {
    if (!data.data) return [];

    const userMap = {};
    if (data.includes?.users) {
      data.includes.users.forEach(user => {
        userMap[user.id] = user.username;
      });
    }

    return data.data.map(tweet => {
      const price = this.extractPrice(tweet.text);
      const category = this.categorizeItem(tweet.text, keyword);
      const username = userMap[tweet.author_id] || 'unknown';

      return {
        tweet_id: tweet.id,
        author: `@${username}`,
        content: tweet.text,
        price: price,
        category: category,
        item_name: keyword,
        url: `https://x.com/${username}/status/${tweet.id}`,
        engagement_count: (tweet.public_metrics?.like_count || 0) +
                         (tweet.public_metrics?.retweet_count || 0),
        created_at: tweet.created_at
      };
    });
  }

  /**
   * デモデータを生成（APIトークンがない場合のテスト用）
   * @param {string} keyword - キーワード
   * @param {number} count - 生成件数
   * @returns {Array} デモデータ
   */
  generateDemoData(keyword, count = 10) {
    const categories = ['電子機器', '書籍', 'ファッション', 'ゲーム', 'コレクティブル'];
    const items = [];

    for (let i = 0; i < count; i++) {
      const category = categories[Math.floor(Math.random() * categories.length)];
      const price = Math.round(Math.random() * 50000 + 1000);
      const username = `user${Math.random().toString(36).slice(2, 8)}`;

      items.push({
        tweet_id: `demo_${Date.now()}_${i}`,
        author: `@${username}`,
        content: `[デモ] ${keyword}を売却します。${category}。状態：${['新品未使用', '未使用', '良好', '傷あり'][Math.floor(Math.random() * 4)]}。詳細はDMで。`,
        price: price,
        category: category,
        item_name: keyword,
        url: `https://x.com/${username}/status/demo`,
        engagement_count: Math.floor(Math.random() * 100),
        created_at: new Date(Date.now() - Math.random() * 86400000).toISOString()
      });
    }

    return items;
  }

  /**
   * 遅延処理
   * @param {number} ms - ミリ秒
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * トレンドキーワードを取得
   * 注: v2 APIにはトレンド機能がないため、デモデータを返す
   * @returns {Array<string>} トレンドキーワード
   */
  getTrendingKeywords() {
    return [
      'iPhone 16',
      'PS5',
      'MacBook Pro',
      '限定グッズ',
      'Supreme',
      'トレカ',
      'AirPods Pro',
      'iPad',
      'Nintendo Switch'
    ];
  }

  /**
   * キーワードの人気度を分析
   * @param {Array<string>} keywords - キーワード配列
   * @returns {Promise<Array>} 人気度ランキング
   */
  async analyzeKeywordPopularity(keywords) {
    const popularity = [];

    for (const keyword of keywords) {
      try {
        const tweets = await this.searchTweets(keyword, 5);
        const avgEngagement = tweets.reduce((sum, t) => sum + (t.engagement_count || 0), 0) / tweets.length;

        popularity.push({
          keyword,
          tweet_count: tweets.length,
          avg_engagement: Math.round(avgEngagement),
          avg_price: this.calculateAveragePrice(tweets)
        });
      } catch (error) {
        console.error(`キーワード分析エラー (${keyword}):`, error.message);
      }

      await this.delay(500);
    }

    return popularity.sort((a, b) => b.avg_engagement - a.avg_engagement);
  }

  /**
   * 平均価格を計算
   * @param {Array} items - アイテム配列
   * @returns {number} 平均価格
   */
  calculateAveragePrice(items) {
    const priced = items.filter(item => item.price);
    if (priced.length === 0) return 0;
    const sum = priced.reduce((acc, item) => acc + item.price, 0);
    return Math.round(sum / priced.length);
  }
}

module.exports = XScraper;
