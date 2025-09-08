import mysql from "mysql2/promise";

const mysqlConnection = mysql.createPool({
    host: "maglev.proxy.rlwy.net",
    port: 57766,
    user: "root",
    password: "KZkkEiHmwjhvNNyKjCExRwqhJveEKcPV",
    database: "railway",
});

export default mysqlConnection;