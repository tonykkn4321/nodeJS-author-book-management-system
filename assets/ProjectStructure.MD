#   Project Structure:
nodeJS-author-book-management-system/
├── models/
│   ├── authors.js   ← Author model
│   └── books.js     ← Book model
├── app.js
├── config.js


#   Initilize the project and Install dependencies:
npm init -y
npm install sequelize sqlite3 dotenv morgan
npm install --save-dev nodemon
npm install mysql2
npm install pg pg-hstore  (for Postgret)

#   Add a Start Script
"scripts": {
  "start": "node app.js",
  "dev": "nodemon app.js"
}