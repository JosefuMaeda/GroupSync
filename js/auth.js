// Initialize Lucide icons
lucide.createIcons();

// Get elements
const tabRegister =
  document.getElementById("tabRegister");

const tabLogin =
  document.getElementById("tabLogin");

const registerForm =
  document.getElementById("registerForm");

const loginForm =
  document.getElementById("loginForm");

const registerError =
  document.getElementById("registerError");

const registerSuccess =
  document.getElementById("registerSuccess");

const loginError =
  document.getElementById("loginError");

const registerButton =
  document.getElementById("registerButton");

const loginButton =
  document.getElementById("loginButton");

// Hide all messages
function hideMessages() {
  registerError.style.display = "none";
  registerSuccess.style.display = "none";
  loginError.style.display = "none";
}

// Show Create Account form
tabRegister.addEventListener("click", () => {
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");

  registerForm.style.display = "block";
  loginForm.style.display = "none";

  hideMessages();
});

// Show Sign In form
tabLogin.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");

  registerForm.style.display = "none";
  loginForm.style.display = "block";

  hideMessages();
});

// Create Account
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const name =
    document.getElementById("registerName")
      .value
      .trim();

  const email =
    document.getElementById("registerEmail")
      .value
      .trim();

  const password =
    document.getElementById("registerPassword")
      .value;

  const confirmPassword =
    document.getElementById("registerConfirmPassword")
      .value;

  registerError.style.display = "none";
  registerSuccess.style.display = "none";

  // Check if passwords match
  if (password !== confirmPassword) {
    registerError.textContent =
      "Passwords do not match.";

    registerError.style.display = "block";

    return;
  }

  registerButton.disabled = true;
  registerButton.textContent = "Creating Account...";

  try {
    const response = await fetch(
      "backend/api/register.php",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          name: name,
          email: email,
          password: password
        })
      }
    );

    const data = await response.json();

    // Registration successful
    if (data.success) {
      registerSuccess.textContent =
        "Account created successfully! You can now sign in.";

      registerSuccess.style.display = "block";

      registerForm.reset();

      // Switch to Sign In after registration
      setTimeout(() => {
        tabLogin.click();

        document.getElementById(
          "loginEmail"
        ).value = email;
      }, 1000);

    } else {
      registerError.textContent =
        data.message ||
        "Unable to create account.";

      registerError.style.display = "block";
    }

  } catch (error) {
    console.error(
      "Registration error:",
      error
    );

    registerError.textContent =
      "Unable to connect to the server. Make sure Apache and MySQL are running.";

    registerError.style.display = "block";
  }

  registerButton.disabled = false;
  registerButton.textContent = "Create Account";
});

// Sign In
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email =
    document.getElementById("loginEmail")
      .value
      .trim();

  const password =
    document.getElementById("loginPassword")
      .value;



  loginError.style.display = "none";

  loginButton.disabled = true;
  loginButton.textContent = "Signing In...";

  try {
    const response = await fetch(
      "backend/api/login.php",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          email: email,
          password: password
        })
      }
    );

    const data = await response.json();

    // Login successful
    if (data.success) {
      localStorage.setItem(
        "groupsync_user",
        JSON.stringify(data.user)
      );

      window.location.href =
        "dashboard.html";

    } else {
      loginError.textContent =
        data.message ||
        "Invalid email or password.";

      loginError.style.display = "block";
    }

  } catch (error) {
    console.error(
      "Login error:",
      error
    );

    loginError.textContent =
      "Unable to connect to the server. Make sure Apache and MySQL are running.";

    loginError.style.display = "block";
  }

  loginButton.disabled = false;
  loginButton.textContent = "Enter Workspace";
});

