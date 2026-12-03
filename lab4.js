const https = require("node:https");

const API_URL = "https://jsonplaceholder.typicode.com";

function getJson(path, callback) {
  let finished = false;

  function finish(error, data) {
    if (finished) return;
    finished = true;
    callback(error, data);
  }

  const request = https.get(
    API_URL + path,
    {
      signal: AbortSignal.timeout(15000),
    },
    (response) => {
      response.on("error", finish);

      if (response.statusCode !== 200) {
        response.resume();
        finish(new Error(`GET ${path}: HTTP ${response.statusCode}`));
        return;
      }

      response.setEncoding("utf8");
      let body = "";
      response.on("data", (chunk) => {
        body += chunk;
      });
      response.on("end", () => {
        let data;
        try {
          data = JSON.parse(body);
          if (!Array.isArray(data)) throw new Error("ожидался массив");
        } catch (error) {
          finish(new Error(`GET ${path}: ${error.message}`));
          return;
        }
        finish(null, data);
      });
    },
  );

  request.on("error", (error) => {
    finish(new Error(`GET ${path}: ${error.message}`, { cause: error }));
  });
}

function getJsonPromise(path) {
  return new Promise((resolve, reject) => {
    getJson(path, (error, data) => {
      if (error) reject(error);
      else resolve(data);
    });
  });
}

function sortPostsByTitleLength(posts) {
  return [...posts].sort(
    (first, second) => second.title.length - first.title.length,
  );
}

function sortCommentsByName(comments) {
  return [...comments].sort((first, second) =>
    first.name.localeCompare(second.name, "en"),
  );
}

function selectUserFields(users) {
  return users.map(({ id, name, username, email, phone }) => ({
    id,
    name,
    username,
    email,
    phone,
  }));
}

function filterIncompleteTodos(todos) {
  return todos.filter(({ completed }) => !completed);
}

function getPostsCallback(callback) {
  getJson("/posts", (error, posts) => {
    if (error) return callback(error);
    callback(null, sortPostsByTitleLength(posts));
  });
}

function getCommentsCallback(callback) {
  getJson("/comments", (error, comments) => {
    if (error) return callback(error);
    callback(null, sortCommentsByName(comments));
  });
}

function getUsersPromise() {
  return getJsonPromise("/users").then(selectUserFields);
}

function getIncompleteTodosPromise() {
  return getJsonPromise("/todos").then(filterIncompleteTodos);
}

async function getPostsAsync() {
  const posts = await getJsonPromise("/posts");
  return sortPostsByTitleLength(posts);
}

async function getCommentsAsync() {
  const comments = await getJsonPromise("/comments");
  return sortCommentsByName(comments);
}

async function getUsersAsync() {
  const users = await getJsonPromise("/users");
  return selectUserFields(users);
}

async function getIncompleteTodosAsync() {
  const todos = await getJsonPromise("/todos");
  return filterIncompleteTodos(todos);
}

function showResult(label, records) {
  console.log(`\n${label} (${records.length} записей, первые 3):`);
  console.log(JSON.stringify(records.slice(0, 3), null, 2));
}

function reportError(error) {
  console.error(error.message);
  process.exitCode = 1;
}

async function runAsyncExamples() {
  const [posts, comments, users, todos] = await Promise.all([
    getPostsAsync(),
    getCommentsAsync(),
    getUsersAsync(),
    getIncompleteTodosAsync(),
  ]);
  showResult("C · GET /posts", posts);
  showResult("C · GET /comments", comments);
  showResult("C · GET /users", users);
  showResult("C · GET /todos", todos);
}

getPostsCallback((error, posts) => {
  if (error) reportError(error);
  else showResult("A · GET /posts", posts);
});

getCommentsCallback((error, comments) => {
  if (error) reportError(error);
  else showResult("A · GET /comments", comments);
});

getUsersPromise()
  .then((users) => showResult("B · GET /users", users))
  .catch(reportError);

getIncompleteTodosPromise()
  .then((todos) => showResult("B · GET /todos", todos))
  .catch(reportError);

runAsyncExamples().catch(reportError);
