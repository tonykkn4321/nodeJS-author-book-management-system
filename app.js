const http = require('http');
const url = require('url');
const qs = require('querystring');
const sequelize = require('./lib/db'); // ✅ Environment-aware Sequelize instance
const Author = require('./models/authors');
const Book = require('./models/books');

// === Define associations ===
Author.hasMany(Book, { foreignKey: 'author_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Book.belongsTo(Author, { foreignKey: 'author_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });

// === Sync models ===
(async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected');

    await sequelize.sync({ alter: true });  // Auto-create the authors and books tables
    console.log('✅ Models synced');
  } catch (err) {
    console.error('❌ Database error:', err);
  }
})();

const server = http.createServer((req, res) => {
  let { pathname } = url.parse(req.url, true);
  const method = req.method;

  if (!pathname.endsWith('/')) pathname += '/';

  if (method === 'OPTIONS') {
    setCORSHeaders(res);
    res.writeHead(204);
    return res.end();
  }

  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', async () => {
    setCORSHeaders(res);

    if (!body.trim() && ['POST', 'PUT', 'PATCH'].includes(method)) {
      return respondJSON(res, 400, { error: 'Request body is empty' });
    }

    let data = {};
    const contentType = req.headers['content-type'] || '';

    try {
      if (contentType.includes('application/json')) {
        data = JSON.parse(body);
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        data = qs.parse(body);
      }
    } catch (err) {
      console.error('[Body Parsing Error]', err.message);
      return respondJSON(res, 400, { error: 'Invalid request body' });
    }

    console.log(`[${method}] ${pathname}`);
    console.log('[Parsed Request Body]', data);

    // === AUTHORS ===
    if (pathname === '/authors/' && method === 'GET') {
      try {
        const authors = await Author.findAll({ include: Book });
        return respondJSON(res, 200, authors);
      } catch (err) {
        console.error('[GET /authors/] Error:', err);
        return respondJSON(res, 500, { error: 'Failed to fetch authors' });
      }
    }

    if (pathname === '/authors/' && method === 'POST') {
      const first_name = (data.first_name || '').trim();
      const last_name = (data.last_name || '').trim();

      if (!first_name || !last_name) {
        return respondJSON(res, 400, { error: 'Missing required fields: first_name and last_name' });
      }

      try {
        const author = await Author.create({ first_name, last_name });
        return respondJSON(res, 201, author);
      } catch (err) {
        console.error('[POST /authors/] Error:', err);
        return respondWithValidationError(res, err);
      }
    }

    const authorIdMatch = pathname.match(/^\/authors\/(\d+)\/$/);
    if (authorIdMatch) {
      const id = authorIdMatch[1];

      if (method === 'GET') {
        try {
          const author = await Author.findByPk(id, { include: Book });
          return respondJSON(res, 200, author || { error: 'Author not found' });
        } catch (err) {
          console.error(`[GET /authors/${id}/] Error:`, err);
          return respondJSON(res, 500, { error: 'Failed to fetch author' });
        }
      }

      if (method === 'PUT' || method === 'PATCH') {
        if (!data.first_name && !data.last_name) {
          return respondJSON(res, 400, { error: 'No fields provided for update' });
        }

        try {
          await Author.update(data, { where: { id } });
          return respondJSON(res, 200, { message: 'Author updated' });
        } catch (err) {
          console.error(`[${method} /authors/${id}/] Error:`, err);
          return respondWithValidationError(res, err);
        }
      }

      if (method === 'DELETE') {
        try {
          await Author.destroy({ where: { id } });
          return respondJSON(res, 200, { message: 'Author deleted' });
        } catch (err) {
          console.error(`[DELETE /authors/${id}/] Error:`, err);
          return respondJSON(res, 400, { error: err.message });
        }
      }
    }

    // === BOOKS ===
    if (pathname === '/books/' && method === 'GET') {
      try {
        const books = await Book.findAll();
        return respondJSON(res, 200, books);
      } catch (err) {
        console.error('[GET /books/] Error:', err);
        return respondJSON(res, 500, { error: 'Failed to fetch books' });
      }
    }

    if (pathname === '/books/' && method === 'POST') {
      const title = (data.title || '').trim();
      const year = parseInt(data.year, 10);
      const author_id = parseInt(data.author_id, 10);

      if (!title || isNaN(year) || isNaN(author_id)) {
        return respondJSON(res, 400, { error: 'Missing or invalid fields: title, year, author_id' });
      }

      try {
        const authorExists = await Author.findByPk(author_id);
        if (!authorExists) {
          return respondJSON(res, 400, { error: 'Author does not exist' });
        }

        const book = await Book.create({ title, year, author_id });
        return respondJSON(res, 201, book);
      } catch (err) {
        console.error('[POST /books/] Error:', err);
        return respondWithValidationError(res, err);
      }
    }

    const bookIdMatch = pathname.match(/^\/books\/(\d+)\/$/);
    if (bookIdMatch) {
      const id = bookIdMatch[1];

      if (method === 'GET') {
        try {
          const book = await Book.findByPk(id);
          return respondJSON(res, 200, book || { error: 'Book not found' });
        } catch (err) {
          console.error(`[GET /books/${id}/] Error:`, err);
          return respondJSON(res, 500, { error: 'Failed to fetch book' });
        }
      }

      if (method === 'PUT' || method === 'PATCH') {
        if (!data.title && !data.year && !data.author_id) {
          return respondJSON(res, 400, { error: 'No fields provided for update' });
        }

        try {
          await Book.update(data, { where: { id } });
          return respondJSON(res, 200, { message: 'Book updated' });
        } catch (err) {
          console.error(`[${method} /books/${id}/] Error:`, err);
          return respondWithValidationError(res, err);
        }
      }

      if (method === 'DELETE') {
        try {
          await Book.destroy({ where: { id } });
          return respondJSON(res, 200, { message: 'Book deleted' });
        } catch (err) {
          console.error(`[DELETE /books/${id}/] Error:`, err);
          return respondJSON(res, 400, { error: err.message });
        }
      }
    }

    const booksByAuthorMatch = pathname.match(/^\/books\/author\/(\d+)\/$/);
    if (booksByAuthorMatch && method === 'GET') {
      const author_id = booksByAuthorMatch[1];
      try {
        const books = await Book.findAll({ where: { author_id } });
        return respondJSON(res, 200, books);
      } catch (err) {
        console.error(`[GET /books/author/${author_id}/] Error:`, err);
        return respondJSON(res, 500, { error: 'Failed to fetch books by author' });
      }
    }

    // === 404 ===
    respondJSON(res, 404, { error: 'Route not found' });
  });
});

// === CORS Headers Helper ===
function setCORSHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:8000');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
}

// === Response Helper ===
function respondJSON(res, status, data) {
  setCORSHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// === Validation Error Helper ===
function respondWithValidationError(res, err) {
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    const messages = err.errors.map(e => e.message);
    return respondJSON(res, 400, {
      error: 'Validation error',
      details: messages
    });
  }
  return respondJSON(res, 400, { error: err.message });
}

// === Start Server ===
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
