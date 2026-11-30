<?php

$host = "sql104.infinityfree.com";
$username = "if0_43546283";
$password = "Group1GSync";
$database = "if0_43546283_groupsync";

$conn = new mysqli($host, $username, $password, $database, 3306);

if ($conn->connect_error) {
    die("Database connection failed: " . $conn->connect_error);
}

$conn->set_charset("utf8mb4");
?>