<?php

require_once "../db.php";

header("Content-Type: application/json");

$sql = "SELECT user_id, name, email, role, created_at FROM users";

$result = $conn->query($sql);

$users = [];

if ($result) {
    while ($row = $result->fetch_assoc()) {
        $users[] = $row;
    }
}

echo json_encode($users);

$conn->close();

?>