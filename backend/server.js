const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.7-flash',
];

function getGeminiApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const candidates = [
    path.resolve(__dirname, '../.env'),
    path.resolve(__dirname, '.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        const k = line.slice(0, eqIdx).trim();
        const v = line
          .slice(eqIdx + 1)
          .trim()
          .replace(/^['"]|['"]$/g, '');
        const kNorm = k.toLowerCase().replace(/[\s_-]+/g, '');
        if (
          (kNorm === 'geminiapikey' ||
            kNorm === 'googleapikey' ||
            kNorm === 'aikey') &&
          v
        ) {
          return v;
        }
      }
    }
  }
  return '';
}

async function callGemini(prompt, expectJson = false) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Chưa cấu hình GEMINI_API_KEY trong file .env');
  }

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.5,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  let lastError = 'AI không phản hồi';
  for (const modelName of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(9000),
      });
    } catch (fetchErr) {
      lastError = fetchErr.message || 'Timeout kết nối Gemini';
      continue;
    }

    const data = await response.json();
    if (response.ok) {
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();
      if (text) return text;
    } else {
      lastError = data?.error?.message || `Gemini HTTP ${response.status}`;
      // Retry next model on 503/429/404 or demand spike
      if (
        response.status === 503 ||
        response.status === 429 ||
        response.status === 404 ||
        lastError.toLowerCase().includes('demand') ||
        lastError.toLowerCase().includes('no longer available')
      ) {
        continue;
      }
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Database file path
const dbPath = path.resolve(__dirname, 'bookstore.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Error connecting to SQLite database:', err.message);
  } else {
    console.log('✅ Connected to SQLite database: bookstore.db');
    initDatabase();
  }
});

// Helper for promise-based queries
const dbAll = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });

const dbGet = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });

const dbRun = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });

const parseJsonSafe = (raw, fallback) => {
  if (!raw) return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const formatOrderRow = (o) => {
  if (!o) return o;
  const items = parseJsonSafe(o.items, []);
  const statusHistory = parseJsonSafe(o.statusHistory, [
    { status: 'Chờ xác nhận', at: o.createdAt },
  ]);
  return {
    ...o,
    items,
    statusHistory,
  };
};

// Initialize Tables and Initial Data
async function initDatabase() {
  try {
    // 1. Table books
    await dbRun(`
      CREATE TABLE IF NOT EXISTS books (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        category TEXT NOT NULL,
        price INTEGER NOT NULL,
        originalPrice INTEGER,
        stock INTEGER NOT NULL DEFAULT 0,
        rating REAL DEFAULT 5.0,
        reviewsCount INTEGER DEFAULT 0,
        coverImage TEXT,
        description TEXT
      )
    `);

    // 2. Table orders
    await dbRun(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        customerId TEXT,
        customerName TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        note TEXT,
        paymentMethod TEXT NOT NULL,
        items TEXT NOT NULL,
        totalAmount INTEGER NOT NULL,
        status TEXT NOT NULL,
        cancelReason TEXT,
        updatedAt TEXT,
        statusHistory TEXT,
        createdAt TEXT NOT NULL
      )
    `);

    // Safe migrations for existing bookstore.db
    const orderColumns = await dbAll('PRAGMA table_info(orders)');
    const hasCol = (name) => orderColumns.some((col) => col.name === name);
    if (!hasCol('customerId')) {
      await dbRun('ALTER TABLE orders ADD COLUMN customerId TEXT');
    }
    if (!hasCol('cancelReason')) {
      await dbRun('ALTER TABLE orders ADD COLUMN cancelReason TEXT');
    }
    if (!hasCol('updatedAt')) {
      await dbRun('ALTER TABLE orders ADD COLUMN updatedAt TEXT');
    }
    if (!hasCol('statusHistory')) {
      await dbRun('ALTER TABLE orders ADD COLUMN statusHistory TEXT');
    }

    // 3. Table customers
    await dbRun(`
      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        email TEXT,
        password TEXT,
        avatar TEXT,
        totalOrders INTEGER DEFAULT 0,
        createdAt TEXT NOT NULL
      )
    `);

    const custColumns = await dbAll('PRAGMA table_info(customers)');
    if (!custColumns.some((col) => col.name === 'password')) {
      await dbRun('ALTER TABLE customers ADD COLUMN password TEXT');
    }

    // 4. Table employees
    await dbRun(`
      CREATE TABLE IF NOT EXISTS employees (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT,
        pin TEXT NOT NULL,
        password TEXT,
        role TEXT NOT NULL,
        status TEXT DEFAULT 'Active',
        avatar TEXT,
        createdAt TEXT NOT NULL
      )
    `);

    const empColumns = await dbAll('PRAGMA table_info(employees)');
    if (!empColumns.some((col) => col.name === 'password')) {
      await dbRun('ALTER TABLE employees ADD COLUMN password TEXT');
    }
    // Ensure existing employees have a default password if null
    await dbRun(`UPDATE employees SET password = COALESCE(password, '123456')`);

    // Seed demo customer account if not exists
    const demoCust = await dbGet('SELECT id FROM customers WHERE id = ?', ['CUST-DEMO']);
    if (!demoCust) {
      await dbRun(
        `INSERT INTO customers (id, name, phone, address, email, password, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          'CUST-DEMO',
          'Nguyễn Văn Khách',
          '0988776655',
          '123 Đường Cầu Giấy, Hà Nội',
          'khachhang@gmail.com',
          '123456',
          new Date().toISOString(),
        ]
      );
    }

    // 5. Table inventory_logs (for Staff Restock tracking)
    await dbRun(`
      CREATE TABLE IF NOT EXISTS inventory_logs (
        id TEXT PRIMARY KEY,
        bookId TEXT NOT NULL,
        bookTitle TEXT NOT NULL,
        quantityAdded INTEGER NOT NULL,
        previousStock INTEGER NOT NULL,
        newStock INTEGER NOT NULL,
        note TEXT,
        createdAt TEXT NOT NULL
      )
    `);

    // Seed initial books if empty
    const bookCount = await dbGet('SELECT COUNT(*) as count FROM books');
    if (bookCount && bookCount.count === 0) {
      console.log('🌱 Seeding initial books...');
      const initialBooks = [
        {
          id: '1',
          title: 'Đắc Nhân Tâm (How to Win Friends and Influence People)',
          author: 'Dale Carnegie',
          category: 'Tâm lý',
          price: 86000,
          originalPrice: 110000,
          stock: 25,
          rating: 4.9,
          reviewsCount: 1420,
          coverImage: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=60',
          description: 'Cuốn sách nổi tiếng thế giới về nghệ thuật đối nhân xử thế và thành công.',
        },
        {
          id: '2',
          title: 'Nhà Giả Kim (The Alchemist)',
          author: 'Paulo Coelho',
          category: 'Văn học',
          price: 79000,
          originalPrice: 99000,
          stock: 18,
          rating: 4.8,
          reviewsCount: 980,
          coverImage: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500&auto=format&fit=crop&q=60',
          description: 'Câu chuyện ngụ ngôn giàu chất thơ về cậu bé chăn cừu đi tìm sứ mệnh cuộc đời.',
        },
        {
          id: '3',
          title: 'Cha Giàu Cha Nghèo (Rich Dad Poor Dad)',
          author: 'Robert T. Kiyosaki',
          category: 'Kinh tế',
          price: 115000,
          originalPrice: 145000,
          stock: 30,
          rating: 4.7,
          reviewsCount: 850,
          coverImage: 'https://images.unsplash.com/photo-1592496431122-2349e0fbc666?w=500&auto=format&fit=crop&q=60',
          description: 'Thay đổi tư duy tài chính, phân biệt tài sản và tiêu sản để đạt tự do tài chính.',
        },
        {
          id: '4',
          title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
          author: 'Robert C. Martin',
          category: 'Công nghệ',
          price: 245000,
          originalPrice: 290000,
          stock: 4,
          rating: 4.9,
          reviewsCount: 420,
          coverImage: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=500&auto=format&fit=crop&q=60',
          description: 'Cẩm nang viết code sạch, dễ bảo trì và chuẩn mực kiến trúc cho lập trình viên.',
        },
        {
          id: '5',
          title: 'Hoàng Tử Bé (Le Petit Prince)',
          author: 'Antoine de Saint-Exupéry',
          category: 'Thiếu nhi',
          price: 65000,
          originalPrice: 85000,
          stock: 3,
          rating: 4.9,
          reviewsCount: 1200,
          coverImage: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=500&auto=format&fit=crop&q=60',
          description: 'Tác phẩm văn học thiếu nhi kinh điển toàn cầu về tình bạn và lòng nhân ái.',
        },
      ];

      for (const b of initialBooks) {
        await dbRun(
          `INSERT INTO books (id, title, author, category, price, originalPrice, stock, rating, reviewsCount, coverImage, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [b.id, b.title, b.author, b.category, b.price, b.originalPrice, b.stock, b.rating, b.reviewsCount, b.coverImage, b.description]
        );
      }
    }

    // Seed initial orders if empty
    const orderCount = await dbGet('SELECT COUNT(*) as count FROM orders');
    if (orderCount && orderCount.count === 0) {
      console.log('🌱 Seeding initial orders...');
      const nowIso = new Date().toISOString();
      const initialOrders = [
        {
          id: 'ORD-1001',
          customerName: 'Nguyễn Văn An',
          phone: '0912345678',
          address: 'Số 12 Chùa Bộc, Đống Đa, Hà Nội',
          note: 'Giao giờ hành chính giúp em nhé',
          paymentMethod: 'COD',
          items: JSON.stringify([
            {
              bookId: '1',
              title: 'Đắc Nhân Tâm',
              author: 'Dale Carnegie',
              price: 86000,
              quantity: 1,
              coverImage: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=60',
            },
          ]),
          totalAmount: 106000,
          status: 'Chờ xác nhận',
          statusHistory: JSON.stringify([{ status: 'Chờ xác nhận', at: nowIso }]),
          createdAt: nowIso,
        },
      ];

      for (const o of initialOrders) {
        await dbRun(
          `INSERT INTO orders (id, customerName, phone, address, note, paymentMethod, items, totalAmount, status, statusHistory, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [o.id, o.customerName, o.phone, o.address, o.note, o.paymentMethod, o.items, o.totalAmount, o.status, o.statusHistory, o.createdAt]
        );
      }
    }

    // Seed default employee
    const empCount = await dbGet('SELECT COUNT(*) as count FROM employees');
    if (empCount && empCount.count === 0) {
      console.log('🌱 Seeding default employees...');
      await dbRun(
        `INSERT INTO employees (id, name, phone, email, pin, role, status, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['EMP-1', 'Nhân viên Quản lý', '0911223344', 'admin@bookstore.vn', '1234', 'Manager', 'Active', new Date().toISOString()]
      );
    }

    console.log('🚀 Database initialized successfully!');
  } catch (error) {
    console.error('❌ Failed to initialize database:', error);
  }
}

// ==========================================
// API ROUTES
// ==========================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'sqlite', time: new Date().toISOString() });
});

// ------------------------------------------
// BOOKS & INVENTORY API
// ------------------------------------------
app.get('/api/books', async (req, res) => {
  try {
    const books = await dbAll('SELECT * FROM books ORDER BY CAST(id AS INTEGER) DESC');
    res.json(books);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/books/:id', async (req, res) => {
  try {
    const book = await dbGet('SELECT * FROM books WHERE id = ?', [req.params.id]);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    res.json(book);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/books', async (req, res) => {
  try {
    const { title, author, category, price, originalPrice, stock, coverImage, description } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Tên sách không được để trống' });
    }
    if (!author || !String(author).trim()) {
      return res.status(400).json({ error: 'Tác giả không được để trống' });
    }
    const numPrice = Number(price);
    const numStock = stock !== undefined ? Number(stock) : 0;
    if (isNaN(numPrice) || numPrice <= 0) {
      return res.status(400).json({ error: 'Giá bán phải lớn hơn 0' });
    }
    if (isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ error: 'Số lượng tồn kho không hợp lệ' });
    }

    const id = Date.now().toString();
    await dbRun(
      `INSERT INTO books (id, title, author, category, price, originalPrice, stock, rating, reviewsCount, coverImage, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, 5.0, 0, ?, ?)`,
      [
        id,
        String(title).trim(),
        String(author).trim(),
        category || 'Văn học',
        numPrice,
        originalPrice ? Number(originalPrice) : null,
        numStock,
        coverImage || null,
        description || '',
      ]
    );
    const newBook = await dbGet('SELECT * FROM books WHERE id = ?', [id]);
    res.status(201).json(newBook);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/books/:id', async (req, res) => {
  try {
    const { title, author, category, price, originalPrice, stock, coverImage, description } = req.body;
    await dbRun(
      `UPDATE books SET 
        title = COALESCE(?, title),
        author = COALESCE(?, author),
        category = COALESCE(?, category),
        price = COALESCE(?, price),
        originalPrice = ?,
        stock = COALESCE(?, stock),
        coverImage = COALESCE(?, coverImage),
        description = COALESCE(?, description)
       WHERE id = ?`,
      [
        title !== undefined ? String(title).trim() : null,
        author !== undefined ? String(author).trim() : null,
        category !== undefined ? category : null,
        price !== undefined ? Number(price) : null,
        originalPrice !== undefined && originalPrice !== null && originalPrice !== ''
          ? Number(originalPrice)
          : null,
        stock !== undefined ? Number(stock) : null,
        coverImage !== undefined ? coverImage : null,
        description !== undefined ? description : null,
        req.params.id,
      ]
    );
    const updatedBook = await dbGet('SELECT * FROM books WHERE id = ?', [req.params.id]);
    res.json(updatedBook);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Restock endpoint for Staff
app.post('/api/books/:id/restock', async (req, res) => {
  try {
    const { quantity, note } = req.body;
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Số lượng nhập kho phải là số nguyên dương (> 0)' });
    }

    const book = await dbGet('SELECT * FROM books WHERE id = ?', [req.params.id]);
    if (!book) {
      return res.status(404).json({ error: 'Không tìm thấy sách trong kho' });
    }

    const previousStock = Number(book.stock) || 0;
    const newStock = previousStock + qty;
    const logId = `LOG-${Date.now().toString().slice(-6)}`;
    const createdAt = new Date().toISOString();

    await dbRun('UPDATE books SET stock = ? WHERE id = ?', [newStock, book.id]);
    await dbRun(
      `INSERT INTO inventory_logs (id, bookId, bookTitle, quantityAdded, previousStock, newStock, note, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [logId, book.id, book.title, qty, previousStock, newStock, note ? String(note).trim() : 'Nhập bổ sung tồn kho', createdAt]
    );

    const updatedBook = await dbGet('SELECT * FROM books WHERE id = ?', [book.id]);
    const createdLog = await dbGet('SELECT * FROM inventory_logs WHERE id = ?', [logId]);
    res.json({ book: updatedBook, log: createdLog });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get recent inventory logs
app.get('/api/inventory-logs', async (req, res) => {
  try {
    const logs = await dbAll('SELECT * FROM inventory_logs ORDER BY createdAt DESC LIMIT 50');
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/books/:id', async (req, res) => {
  try {
    const bookId = req.params.id;
    // Business rule R8: Prevent deleting book if present in active orders
    const activeOrders = await dbAll(
      `SELECT id, items, status FROM orders WHERE status IN ('Chờ xác nhận', 'Đang xử lý', 'Đang giao')`
    );
    for (const ord of activeOrders) {
      const items = parseJsonSafe(ord.items, []);
      if (items.some((i) => String(i.bookId) === String(bookId))) {
        return res.status(400).json({
          error: `Không thể xóa sách đang nằm trong đơn hàng chưa hoàn tất (${ord.id})`,
        });
      }
    }

    await dbRun('DELETE FROM books WHERE id = ?', [bookId]);
    res.json({ message: 'Deleted successfully', id: bookId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------------------------------
// ORDERS API
// ------------------------------------------
app.get('/api/orders', async (req, res) => {
  try {
    const { customerId } = req.query;
    const orders = customerId
      ? await dbAll('SELECT * FROM orders WHERE customerId = ? ORDER BY createdAt DESC', [customerId])
      : await dbAll('SELECT * FROM orders ORDER BY createdAt DESC');
    res.json(orders.map(formatOrderRow));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders/:id', async (req, res) => {
  try {
    const order = await dbGet('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(formatOrderRow(order));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { customerId, customerName, phone, address, note, paymentMethod, items, totalAmount, status } = req.body;
    const id = `ORD-${Date.now().toString().slice(-6)}`;
    const createdAt = new Date().toISOString();
    const orderItems = Array.isArray(items) ? items : [];
    const itemsJson = JSON.stringify(orderItems);
    const initialStatus = status || 'Chờ xác nhận';
    const statusHistory = JSON.stringify([{ status: initialStatus, at: createdAt }]);

    // 1. Validate stock before creating order
    for (const item of orderItems) {
      if (item.bookId && item.quantity) {
        const book = await dbGet('SELECT id, title, stock FROM books WHERE id = ?', [item.bookId]);
        if (!book) {
          return res.status(404).json({ error: `Không tìm thấy sách (ID: ${item.bookId})` });
        }
        if (book.stock < Number(item.quantity)) {
          return res.status(400).json({
            error: `Sách "${book.title}" chỉ còn ${book.stock} cuốn trong kho`,
          });
        }
      }
    }

    // 2. Insert order
    await dbRun(
      `INSERT INTO orders (id, customerId, customerName, phone, address, note, paymentMethod, items, totalAmount, status, updatedAt, statusHistory, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, customerId || null, customerName, phone, address, note || '', paymentMethod, itemsJson, Number(totalAmount), initialStatus, createdAt, statusHistory, createdAt]
    );

    // 3. Business rule: Deduct stock when order is placed
    for (const item of orderItems) {
      if (item.bookId && item.quantity) {
        await dbRun(
          'UPDATE books SET stock = MAX(0, stock - ?) WHERE id = ?',
          [Number(item.quantity), item.bookId]
        );
      }
    }

    const createdOrder = await dbGet('SELECT * FROM orders WHERE id = ?', [id]);
    res.status(201).json(formatOrderRow(createdOrder));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Strict one-way pipeline transitions (Business Rules R1 & R2)
const ALLOWED_TRANSITIONS = {
  'Chờ xác nhận': ['Đang giao', 'Đã hủy'],
  'Đang xử lý': ['Đang giao', 'Đã hủy'],
  'Đang giao': ['Hoàn thành'],
  'Hoàn thành': [],
  'Đã hủy': [],
};

app.put('/api/orders/:id/status', async (req, res) => {
  try {
    const { status, cancelReason } = req.body;
    const order = await dbGet('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });

    const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      return res.status(400).json({
        error: `Không thể chuyển trạng thái từ "${order.status}" sang "${status}"`,
      });
    }

    // Business rule: If order is cancelled, return stock to books
    if (status === 'Đã hủy' && order.status !== 'Đã hủy') {
      const items = parseJsonSafe(order.items, []);
      for (const item of items) {
        if (item.bookId && item.quantity) {
          await dbRun(
            'UPDATE books SET stock = stock + ? WHERE id = ?',
            [Number(item.quantity), item.bookId]
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const history = parseJsonSafe(order.statusHistory, [
      { status: 'Chờ xác nhận', at: order.createdAt },
    ]);
    history.push({
      status,
      at: nowIso,
      ...(cancelReason ? { note: String(cancelReason).trim() } : {}),
    });

    await dbRun(
      'UPDATE orders SET status = ?, cancelReason = COALESCE(?, cancelReason), updatedAt = ?, statusHistory = ? WHERE id = ?',
      [
        status,
        status === 'Đã hủy' ? cancelReason || 'Hủy đơn hàng' : null,
        nowIso,
        JSON.stringify(history),
        req.params.id,
      ]
    );
    const updated = await dbGet('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    res.json(formatOrderRow(updated));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------------------------------
// DASHBOARD ANALYTICS & REPORTS API
// ------------------------------------------
app.get('/api/stats', async (req, res) => {
  try {
    const range = req.query.range || '7d'; // 'today' | '7d' | '30d' | 'all'
    const [allOrdersRaw, allBooks] = await Promise.all([
      dbAll('SELECT * FROM orders ORDER BY createdAt DESC'),
      dbAll('SELECT * FROM books'),
    ]);

    const now = new Date();
    let cutoffMs = 0;
    if (range === 'today') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      cutoffMs = startOfDay.getTime();
    } else if (range === '7d') {
      cutoffMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    } else if (range === '30d') {
      cutoffMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    }

    const allOrders = allOrdersRaw.map(formatOrderRow);
    const periodOrders =
      cutoffMs > 0
        ? allOrders.filter((o) => new Date(o.createdAt).getTime() >= cutoffMs)
        : allOrders;

    const completedInPeriod = periodOrders.filter((o) => o.status === 'Hoàn thành');
    const cancelledInPeriod = periodOrders.filter((o) => o.status === 'Đã hủy');
    const revenue = completedInPeriod.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const avgOrderValue =
      completedInPeriod.length > 0 ? Math.round(revenue / completedInPeriod.length) : 0;

    const finishedTotal = completedInPeriod.length + cancelledInPeriod.length;
    const completionRate =
      finishedTotal > 0 ? Math.round((completedInPeriod.length / finishedTotal) * 100) : 100;
    const cancelRate =
      finishedTotal > 0 ? Math.round((cancelledInPeriod.length / finishedTotal) * 100) : 0;

    // Live operational counts (always current across whole store)
    const pendingCount = allOrders.filter((o) => o.status === 'Chờ xác nhận').length;
    const shippingCount = allOrders.filter((o) => o.status === 'Đang giao').length;

    // 7-day daily revenue chart data
    const dailyRevenue = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const nextD = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
      const dayOrders = allOrders.filter((o) => {
        if (o.status !== 'Hoàn thành') return false;
        const t = new Date(o.updatedAt || o.createdAt).getTime();
        return t >= d.getTime() && t < nextD.getTime();
      });
      const dayRev = dayOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
      const yyyy = d.getFullYear();
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      dailyRevenue.push({
        date: `${yyyy}-${mm}-${dd}`,
        label: `${dd}/${mm}`,
        revenue: dayRev,
        ordersCount: dayOrders.length,
      });
    }

    // Top 5 best-selling books in selected period (from Completed orders)
    const bookSalesMap = new Map();
    for (const ord of completedInPeriod) {
      for (const item of ord.items || []) {
        const key = String(item.bookId || item.title);
        const prev = bookSalesMap.get(key) || {
          bookId: String(item.bookId || ''),
          title: item.title,
          author: item.author || '',
          coverImage: item.coverImage || '',
          soldQty: 0,
          revenue: 0,
        };
        prev.soldQty += Number(item.quantity) || 0;
        prev.revenue += (Number(item.price) || 0) * (Number(item.quantity) || 0);
        bookSalesMap.set(key, prev);
      }
    }
    const topBooks = Array.from(bookSalesMap.values())
      .sort((a, b) => b.soldQty - a.soldQty || b.revenue - a.revenue)
      .slice(0, 5);

    const lowStockCount = allBooks.filter((b) => b.stock > 0 && b.stock <= 5).length;
    const outOfStockCount = allBooks.filter((b) => b.stock <= 0).length;
    const totalStockUnits = allBooks.reduce((s, b) => s + (Number(b.stock) || 0), 0);

    res.json({
      range,
      revenue,
      avgOrderValue,
      periodOrdersCount: periodOrders.length,
      completedCount: completedInPeriod.length,
      cancelledCount: cancelledInPeriod.length,
      completionRate,
      cancelRate,
      pendingCount,
      shippingCount,
      lowStockCount,
      outOfStockCount,
      totalBooksCount: allBooks.length,
      totalStockUnits,
      dailyRevenue,
      topBooks,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------------------------------
// GEMINI AI WORKFLOW ENDPOINTS (STAFF)
// ------------------------------------------
async function extractSourceContent(rawSource) {
  const trimmed = String(rawSource || '').trim();
  if (!trimmed) {
    throw new Error('Vui lòng cung cấp URL hoặc nội dung nguồn');
  }

  if (/^https?:\/\//i.test(trimmed)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(trimmed, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'text/html,text/plain;q=0.9',
        },
      });
      if (!resp.ok) {
        throw new Error(`Không đọc được URL (HTTP ${resp.status})`);
      }
      const html = await resp.text();
      const metaMatch = html.match(
        /<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i
      );
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const plainBody = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 3000);

      const combined = [
        titleMatch ? `Tiêu đề trang: ${titleMatch[1].trim()}` : '',
        metaMatch ? `Mô tả trang: ${metaMatch[1].trim()}` : '',
        plainBody ? `Nội dung trích xuất: ${plainBody}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      if (!combined) {
        throw new Error('Trang web không có nội dung văn bản để trích xuất');
      }
      return combined;
    } catch (err) {
      throw new Error(
        `Không thể tải nội dung từ URL (${err.message}). Hãy dán trực tiếp đoạn giới thiệu/mục lục.`
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return trimmed.slice(0, 4000);
}

app.post('/api/ai/book-description', async (req, res) => {
  try {
    const { title, author, category, source } = req.body || {};
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập tên sách trước khi dùng AI' });
    }
    if (!source || !String(source).trim()) {
      return res.status(400).json({ error: 'Vui lòng cung cấp URL hoặc nội dung nguồn' });
    }

    const sourceContent = await extractSourceContent(source);

    const prompt = [
      'Bạn là biên tập viên xuất bản sách chuyên nghiệp tại Việt Nam.',
      'Hãy tóm tắt và biên tập lại một đoạn mô tả sách (khoảng 3 đến 4 câu, 60-90 từ, tiếng Việt chuẩn mực, không dùng markdown hay ký tự đặc biệt) CHỈ DỰA TRÊN NGUỒN THAM KHẢO dưới đây. Không tự bịa thêm chi tiết ngoài nguồn:',
      `- Tên sách: ${String(title).trim()}`,
      author ? `- Tác giả: ${String(author).trim()}` : '',
      category ? `- Thể loại: ${String(category).trim()}` : '',
      `\n[NGUỒN THAM KHẢO]\n${sourceContent}`,
      '\nChỉ trả về đúng đoạn văn mô tả sách.',
    ]
      .filter(Boolean)
      .join('\n');

    const description = await callGemini(prompt, false);
    res.json({ description });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/ai/restock-suggestion', async (req, res) => {
  try {
    const { bookId } = req.body || {};
    if (!bookId) {
      return res.status(400).json({ error: 'Thiếu mã sách' });
    }

    const [book, allOrdersRaw] = await Promise.all([
      dbGet('SELECT * FROM books WHERE id = ?', [bookId]),
      dbAll('SELECT * FROM orders WHERE status = "Hoàn thành" ORDER BY createdAt DESC'),
    ]);

    if (!book) {
      return res.status(404).json({ error: 'Không tìm thấy sách' });
    }

    const allOrders = allOrdersRaw.map(formatOrderRow);
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    let soldLast30Days = 0;

    for (const ord of allOrders) {
      if (new Date(ord.createdAt).getTime() >= thirtyDaysAgo) {
        for (const it of ord.items || []) {
          if (it.bookId === bookId || it.title === book.title) {
            soldLast30Days += Number(it.quantity) || 0;
          }
        }
      }
    }

    const prompt = `Bạn là trợ lý AI quản lý kho nhà sách thông minh.
Dựa trên thông tin đầu sách dưới đây:
- Tên sách: ${book.title}
- Tác giả: ${book.author}
- Thể loại: ${book.category}
- Tồn kho hiện tại: ${book.stock} cuốn
- Số lượng đã bán trong 30 ngày qua: ${soldLast30Days} cuốn

Hãy phân tích và đề xuất số lượng nhập hàng phù hợp.
Trả về JSON gồm 2 trường:
{
  "suggestedQuantity": <số nguyên dương từ 5 đến 100>,
  "reason": "<1 câu lý do ngắn gọn không dùng markdown>"
}`;

    const rawJson = await callGemini(prompt, true);
    const parsed = parseJsonSafe(rawJson, null);

    if (parsed && typeof parsed === 'object') {
      const suggestedQty = Math.max(
        1,
        parseInt(parsed.suggestedQuantity, 10) || (book.stock <= 5 ? 20 : 10)
      );
      return res.json({
        suggestedQuantity: suggestedQty,
        reason: String(parsed.reason || 'Dựa trên tốc độ bán và lượng tồn kho hiện tại'),
      });
    }

    const fallbackQty = book.stock <= 5 ? 20 : 10;
    return res.json({
      suggestedQuantity: fallbackQty,
      reason: `Tồn kho hiện tại còn ${book.stock} cuốn, đề xuất bổ sung +${fallbackQty} cuốn`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------------------------------
// UNIFIED AUTH API (CUSTOMER & STAFF)
// ------------------------------------------
app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    const idTrim = String(identifier || '').trim();
    const pwdTrim = String(password || '').trim();

    if (!idTrim || !pwdTrim) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu' });
    }

    // 1. Check Employees table first (by phone or email)
    const emp = await dbGet(
      `SELECT id, name, phone, email, pin, password, role, status
       FROM employees
       WHERE (phone = ? OR LOWER(email) = LOWER(?)) AND status = 'Active'`,
      [idTrim, idTrim]
    );

    if (emp) {
      const validStaffPwd = pwdTrim === emp.password || pwdTrim === emp.pin;
      if (!validStaffPwd) {
        return res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không chính xác' });
      }
      return res.json({
        user: {
          id: emp.id,
          name: emp.name,
          phone: emp.phone,
          email: emp.email || '',
          role: 'staff',
          staffRole: emp.role,
        },
      });
    }

    // 2. Check Customers table (by phone or email, must have password registered)
    const cust = await dbGet(
      `SELECT id, name, phone, email, address, password
       FROM customers
       WHERE (phone = ? OR LOWER(email) = LOWER(?)) AND password IS NOT NULL AND password != ''`,
      [idTrim, idTrim]
    );

    if (cust && cust.password === pwdTrim) {
      return res.json({
        user: {
          id: cust.id,
          name: cust.name,
          phone: cust.phone,
          email: cust.email || '',
          address: cust.address || '',
          role: 'customer',
        },
      });
    }

    return res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không chính xác' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, phone, email, address, password, deviceCustomerId } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanEmail = String(email || '').trim();
    const cleanAddress = String(address || '').trim();
    const cleanPwd = String(password || '').trim();

    if (!cleanName) {
      return res.status(400).json({ error: 'Vui lòng nhập họ và tên' });
    }
    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(cleanPhone)) {
      return res.status(400).json({
        error: 'Số điện thoại không hợp lệ (10 chữ số, bắt đầu bằng 03/05/07/08/09)',
      });
    }
    if (cleanPwd.length < 4) {
      return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 4 ký tự' });
    }

    // Check collision with staff phone/email
    const empConflict = await dbGet(
      `SELECT id FROM employees WHERE phone = ? OR (? != '' AND LOWER(email) = LOWER(?))`,
      [cleanPhone, cleanEmail, cleanEmail]
    );
    if (empConflict) {
      return res.status(400).json({ error: 'Số điện thoại hoặc email này đã được sử dụng' });
    }

    // Check collision with registered customers
    const custConflict = await dbGet(
      `SELECT id, password FROM customers WHERE (phone = ? OR (? != '' AND LOWER(email) = LOWER(?))) AND password IS NOT NULL AND password != ''`,
      [cleanPhone, cleanEmail, cleanEmail]
    );
    if (custConflict) {
      return res.status(400).json({ error: 'Số điện thoại hoặc email này đã đăng ký tài khoản' });
    }

    const targetId =
      deviceCustomerId && String(deviceCustomerId).trim()
        ? String(deviceCustomerId).trim()
        : `CUST-${Date.now().toString().slice(-6)}`;

    const existingDeviceRow = await dbGet('SELECT id FROM customers WHERE id = ?', [targetId]);
    if (existingDeviceRow) {
      await dbRun(
        `UPDATE customers SET name = ?, phone = ?, email = ?, address = ?, password = ? WHERE id = ?`,
        [cleanName, cleanPhone, cleanEmail || null, cleanAddress, cleanPwd, targetId]
      );
    } else {
      await dbRun(
        `INSERT INTO customers (id, name, phone, email, address, password, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [targetId, cleanName, cleanPhone, cleanEmail || null, cleanAddress, cleanPwd, new Date().toISOString()]
      );
    }

    return res.status(201).json({
      user: {
        id: targetId,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        address: cleanAddress,
        role: 'customer',
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Legacy PIN verify endpoint kept for backwards compatibility
app.post('/api/auth/staff-pin', async (req, res) => {
  try {
    const { pin } = req.body;
    const emp = await dbGet('SELECT * FROM employees WHERE pin = ? AND status = "Active"', [pin]);
    if (emp) {
      res.json({ success: true, employee: emp });
    } else {
      res.status(401).json({ success: false, message: 'Mã PIN không chính xác' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ------------------------------------------
// CUSTOMERS API (Device-based profile)
// ------------------------------------------
app.get('/api/customers/:id', async (req, res) => {
  try {
    const customer = await dbGet('SELECT id, name, phone, address, createdAt FROM customers WHERE id = ?', [req.params.id]);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(customer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/customers/:id', async (req, res) => {
  try {
    const { name, phone, address } = req.body;
    const id = req.params.id;
    const existing = await dbGet('SELECT id FROM customers WHERE id = ?', [id]);
    if (existing) {
      await dbRun(
        'UPDATE customers SET name = ?, phone = ?, address = ? WHERE id = ?',
        [name || '', phone || '', address || '', id]
      );
    } else {
      await dbRun(
        `INSERT INTO customers (id, name, phone, address, createdAt)
         VALUES (?, ?, ?, ?, ?)`,
        [id, name || '', phone || '', address || '', new Date().toISOString()]
      );
    }
    const updated = await dbGet('SELECT id, name, phone, address, createdAt FROM customers WHERE id = ?', [id]);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`=========================================`);
  console.log(`🚀 BookStore SQLite Backend Running!`);
  console.log(`📡 URL: http://localhost:${PORT}`);
  console.log(`📚 Database file: ${dbPath}`);
  console.log(`=========================================`);
});
