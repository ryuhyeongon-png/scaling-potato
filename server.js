const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const axios = require('axios');
const WebSocket = require('ws');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// ミドルウェア設定
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// データベース初期化
const db = new sqlite3.Database('./resale_data.db', (err) => {
  if (err) console.error(err);
  else console.log('SQLiteデータベースに接続しました');
});

// テーブル作成
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS resale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tweet_id TEXT UNIQUE,
      author TEXT,
      content TEXT,
      price REAL,
      category TEXT,
      item_name TEXT,
      collected_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      url TEXT,
      engagement_count INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS keywords (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword TEXT UNIQUE,
      monitoring BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS scrape_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      status TEXT,
      items_found INTEGER,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

// WebSocket サーバー設定
const wss = new WebSocket.Server({ noServer: true });

wss.on('connection', (ws) => {
  console.log('WebSocketクライアント接続');

  ws.on('message', (message) => {
    const data = JSON.parse(message);
    if (data.type === 'subscribe') {
      ws.keyword = data.keyword;
      console.log(`キーワード監視開始: ${data.keyword}`);
    }
  });

  ws.on('close', () => {
    console.log('WebSocketクライアント切断');
  });
});

// === API エンドポイント ===

// 1. 収集済みデータ一覧
app.get('/api/items', (req, res) => {
  const { limit = 50, category, sort = 'recent' } = req.query;
  let query = 'SELECT * FROM resale_items';
  const params = [];

  if (category) {
    query += ' WHERE category = ?';
    params.push(category);
  }

  if (sort === 'price_high') {
    query += ' ORDER BY price DESC';
  } else if (sort === 'engagement') {
    query += ' ORDER BY engagement_count DESC';
  } else {
    query += ' ORDER BY collected_at DESC';
  }

  query += ' LIMIT ?';
  params.push(parseInt(limit));

  db.all(query, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

// 2. 単一アイテム取得
app.get('/api/items/:id', (req, res) => {
  db.get('SELECT * FROM resale_items WHERE id = ?', [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else if (!row) {
      res.status(404).json({ error: 'アイテムが見つかりません' });
    } else {
      res.json(row);
    }
  });
});

// 3. キーワード管理
app.post('/api/keywords', (req, res) => {
  const { keyword } = req.body;
  if (!keyword) return res.status(400).json({ error: 'キーワードは必須です' });

  db.run(
    'INSERT OR IGNORE INTO keywords (keyword) VALUES (?)',
    [keyword],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        res.json({ id: this.lastID, keyword, monitoring: true });
      }
    }
  );
});

// 4. 監視中キーワード一覧
app.get('/api/keywords', (req, res) => {
  db.all('SELECT * FROM keywords WHERE monitoring = 1', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows || []);
    }
  });
});

// 5. キーワード削除
app.delete('/api/keywords/:id', (req, res) => {
  db.run('DELETE FROM keywords WHERE id = ?', [req.params.id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json({ deleted: this.changes > 0 });
    }
  });
});

// 6. スクレイプ統計
app.get('/api/stats', (req, res) => {
  db.serialize(() => {
    let stats = {};

    db.get('SELECT COUNT(*) as total FROM resale_items', (err, row) => {
      stats.total_items = row.total;
    });

    db.get(
      'SELECT AVG(price) as avg_price, MAX(price) as max_price FROM resale_items',
      (err, row) => {
        stats.avg_price = row.avg_price;
        stats.max_price = row.max_price;
      }
    );

    db.all('SELECT category, COUNT(*) as count FROM resale_items GROUP BY category', (err, rows) => {
      stats.by_category = rows;
      res.json(stats);
    });
  });
});

// 7. 最新スクレイプログ
app.get('/api/logs', (req, res) => {
  db.all('SELECT * FROM scrape_logs ORDER BY timestamp DESC LIMIT 20', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows || []);
    }
  });
});

// === リアルタイム スクレイプ機能 ===

async function scrapeResaleData() {
  try {
    const keywords = await new Promise((resolve, reject) => {
      db.all('SELECT keyword FROM keywords WHERE monitoring = 1', (err, rows) => {
        if (err) reject(err);
        else resolve(rows.map(r => r.keyword));
      });
    });

    if (keywords.length === 0) {
      console.log('監視中のキーワードがありません');
      return;
    }

    console.log(`スクレイプ開始: ${keywords.length}個のキーワードで監視中`);

    // 模擬データを生成（実際のX API接続の代わり）
    const mockItems = generateMockResaleData(keywords);

    let itemsFound = 0;
    mockItems.forEach(item => {
      db.run(
        `INSERT OR IGNORE INTO resale_items
        (tweet_id, author, content, price, category, item_name, url, engagement_count)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [item.tweet_id, item.author, item.content, item.price, item.category, item.item_name, item.url, item.engagement_count],
        (err) => {
          if (!err) itemsFound++;
        }
      );
    });

    db.run(
      'INSERT INTO scrape_logs (status, items_found) VALUES (?, ?)',
      ['success', mockItems.length]
    );

    // WebSocketで接続クライアントに通知
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'update',
          itemsFound: mockItems.length,
          timestamp: new Date().toISOString()
        }));
      }
    });

    console.log(`スクレイプ完了: ${mockItems.length}件のアイテムを検出`);
  } catch (error) {
    console.error('スクレイプエラー:', error);
    db.run('INSERT INTO scrape_logs (status, items_found) VALUES (?, ?)', ['error', 0]);
  }
}

// 模擬データ生成
function generateMockResaleData(keywords) {
  const categories = ['電子機器', '書籍', 'ファッション', 'ゲーム', 'コレクティブル', 'その他'];
  const items = [];

  keywords.forEach(keyword => {
    for (let i = 0; i < Math.random() * 3; i++) {
      items.push({
        tweet_id: `tweet_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        author: `@user${Math.random().toString(36).slice(2)}`,
        content: `売却: ${keyword} 状態良好 ${Math.random() < 0.5 ? '値下げ検討中' : '即購入OK'}`,
        price: Math.round(Math.random() * 50000 + 1000),
        category: categories[Math.floor(Math.random() * categories.length)],
        item_name: keyword,
        url: `https://x.com/user/status/${Date.now()}`,
        engagement_count: Math.floor(Math.random() * 100)
      });
    }
  });

  return items;
}

// スクレイプタスクを定期実行（デフォルト: 5分ごと）
const SCRAPE_INTERVAL = parseInt(process.env.SCRAPE_INTERVAL) || 5 * 60 * 1000;
setInterval(scrapeResaleData, SCRAPE_INTERVAL);

// 初回実行
scrapeResaleData();

// === サーバー起動 ===

const server = app.listen(PORT, () => {
  console.log(`サーバー起動: http://localhost:${PORT}`);
  console.log('WebSocket エンドポイント: ws://localhost:' + PORT);
});

// WebSocket アップグレード処理
server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

// プロセス終了時のクリーンアップ
process.on('SIGINT', () => {
  db.close();
  server.close();
  console.log('サーバーをシャットダウンしました');
  process.exit(0);
});
