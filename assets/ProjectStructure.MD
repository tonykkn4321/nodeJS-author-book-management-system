#   Project Structure:
nodeJS-author-book-management-system/
├── models/
│   ├── authors.js   ← Author model
│   └── books.js     ← Book model
├── app.js
├── config.js


#   Initilize the project and Install dependencies:
npm init -y
npm install sequelize sqlite3

#   Add a Start Script
"scripts": {
  "start": "node app.js"
}